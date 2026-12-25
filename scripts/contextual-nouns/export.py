"""固定した日本語 ModernBERT 2種をローカルの資材から WASM 用 ONNX に変換する。"""

import argparse
import hashlib
import os
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"

import onnx
import onnxruntime as ort
import torch
from tokenizers import Tokenizer
from torch import nn
from transformers import ModernBertForMaskedLM, ModernBertForTokenClassification

OUTPUT = Path(__file__).resolve().parents[2] / "resources" / "contextual-nouns"
MAX_LENGTH = 128
SHA256 = {
    "detector": {
        "config.json": "9305fa06a819bdb8bcc978e0f4dd0a78c9047a23a3b3c0eae5eb004013174b5f",
        "model.safetensors": "bb3c9bd0d4e491ceab5c4c4b579c2b0658a49b22a0affbcdf5984becf99f0893",
        "tokenizer.json": "6a0734cf21c802169defaffe719bc2ef12bb9d0be37e54b61ed27aa89394723d",
    },
    "mlm": {
        "config.json": "aa9491de9d1a655d7afbfc31b13d7f2bb18199a41281c5caa82563cffccc6f00",
        "model.safetensors": "de292c27183e6b158bafbe91e61afd4c107aeed702b94394ac643f2f6aa62065",
        "tokenizer.json": "0a94ac9a0a02c067bdef25b72ae9f4ee33f48f552e55988d444f6d25eeb1d062",
    },
}


def quantize_rows(weight):
    scale = weight.abs().amax(1, keepdim=True).clamp_min(1e-9) / 127
    return (weight / scale).round().to(torch.int8), scale


class QuantizedLinear(nn.Module):
    def __init__(self, linear):
        super().__init__()
        self.shape = linear.weight.shape
        # 外れ値による丸め誤差を抑えるため、各行をさらに32要素単位に区切る。
        values, scale = quantize_rows(linear.weight.reshape(-1, 32))
        self.register_buffer("values", values)
        self.register_buffer("scale", scale)
        self.bias = linear.bias

    def forward(self, x):
        # WASM がセッション初期化時に定数として展開できる Cast と Mul を使う。
        weight = (self.values.float() * self.scale).reshape(self.shape)
        return nn.functional.linear(x, weight, self.bias)


class OnnxModel(nn.Module):
    def __init__(self, model):
        super().__init__()
        self.network = model
        values, scales = quantize_rows(model.get_input_embeddings().weight)
        self.register_buffer("words", values)
        self.register_buffer("scales", scales)
        self.register_buffer("zero", torch.tensor(0, dtype=torch.int8))
        for name, layer in list(model.named_modules()):
            if isinstance(layer, nn.Linear) and name != "decoder":
                model.set_submodule(name, QuantizedLinear(layer))

    def forward(self, input_ids, mask_positions=None):
        # バッチはパディングなしの1文。入力に現れた語だけを復元する。
        words = nn.functional.embedding(input_ids, self.words)
        scales = nn.functional.embedding(input_ids, self.scales)
        # 全域の層では全位置、局所の層では前後64位置までを参照する。
        pos = torch.arange(input_ids.shape[1])
        local = torch.where(
            (pos[:, None] - pos).abs() > self.network.config.sliding_window,
            torch.finfo(torch.float32).min, 0.0,
        )
        hidden = self.network.model(
            inputs_embeds=words.float() * scales,
            attention_mask={"full_attention": None, "sliding_attention": local},
        ).last_hidden_state
        if mask_positions is None:
            return self.network.classifier(self.network.head(hidden))

        # 全位置×全語彙の出力を作らず、指定位置だけを入力埋め込みと共有の重みで採点する。
        selected = self.network.head(torch.index_select(hidden, 1, mask_positions))
        values, scale, zero = torch.onnx.ops.symbolic_multi_out(
            "DynamicQuantizeLinear", (selected,),
            dtypes=(torch.uint8, torch.float32, torch.uint8),
            shapes=(selected.shape, (), ()),
        )
        product = torch.onnx.ops.symbolic(
            "MatMulInteger", (values, self.words.T, zero, self.zero),
            dtype=torch.int32, shape=(1, mask_positions.shape[0], self.words.shape[0]),
        )
        return product.float() * (scale * self.scales.T) + self.network.decoder.bias


def examples(model, tokenizer, mlm):
    # 量子化前のモデルを通常どおり実行し、境界長と複数マスクの順序も照合する。
    for text, size in [
        ("誤字が残っていたため原稿の公正をやり直した。", None),
        ("商品を発送するときに宛先を確認する。", None),
        ("商品を発想するときに宛先を確認する。", None),
        ("例", 1), ("会議で資料を配布した。", 65),
        ("実施した検査の結果を報告する。", 66), ("試験の結果を集計した。", MAX_LENGTH),
    ]:
        tokens = tokenizer.encode(text).ids
        if size is not None:
            tokens = (tokens[1:-1] * size)[:size]
        ids = torch.tensor([tokens], dtype=torch.int32)
        inputs = {"input_ids": ids}
        if mlm:
            positions = [len(tokens) - 2, 1] if size != 1 else [0]
            inputs["mask_positions"] = torch.tensor(positions, dtype=torch.int32)
            ids[:, positions] = tokenizer.token_to_id("<mask>")
        logits = model(ids).logits
        if mlm:
            logits = logits[:, positions]
        yield inputs, logits


def verify(data, cases):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    session = ort.InferenceSession(data, options, providers=["CPUExecutionProvider"])
    for inputs, expected in cases:
        result, = session.run(["logits"], {k: v.numpy() for k, v in inputs.items()})
        actual = torch.from_numpy(result)
        if actual.shape != expected.shape or not torch.isfinite(actual).all():
            raise ValueError(f"出力の形状または値が不正です。{actual.shape}")
        error = (actual.softmax(-1) - expected.softmax(-1)).abs().max()
        if error > 0.05:
            raise ValueError(f"量子化前後の確率差が大きすぎます。{error}")
        # 文脈のないマスク1個では上位語が入れ替わるため、境界長では確率差だけを調べる。
        if inputs["input_ids"].shape[1] > 1:
            torch.testing.assert_close(actual.argmax(-1), expected.argmax(-1))
        print(f"{tuple(actual.shape)} 最大確率差 {error:.6f}")


@torch.no_grad()
def export(source, name):
    mlm = name == "mlm"
    model_type = ModernBertForMaskedLM if mlm else ModernBertForTokenClassification
    model = model_type.from_pretrained(
        source, local_files_only=True, use_safetensors=True, attn_implementation="eager",
    ).eval()
    tokenizer = Tokenizer.from_file(str(source / "tokenizer.json"))
    cases = list(examples(model, tokenizer, mlm))
    inputs = cases[0][0]
    dynamic = {"input_ids": {1: torch.export.Dim("length", min=1, max=MAX_LENGTH)}}
    if mlm:
        dynamic["mask_positions"] = {0: torch.export.Dim("masks", min=1, max=MAX_LENGTH)}
    # 変換時に定数を展開すると、配布物に浮動小数点の重みが入ってしまう。
    program = torch.onnx.export(
        OnnxModel(model).eval(), tuple(inputs.values()), input_names=list(inputs),
        output_names=["logits"], dynamic_shapes=dynamic, opset_version=18, optimize=False,
    )
    proto = program.model_proto
    # 変換環境のパスを含むトレース情報と中間テンソルの説明は配布しない。
    onnx.helper.strip_doc_string(proto)
    graph = proto.graph
    graph.ClearField("value_info")
    for item in (proto, graph, *graph.node, *graph.initializer, *graph.input, *graph.output):
        item.ClearField("metadata_props")
    graph.initializer.sort(key=lambda value: value.name)
    onnx.checker.check_model(proto)
    data = proto.SerializeToString()
    if len(data) > 40_000_000:
        raise ValueError(f"{name} の重みの量子化または共有を確認してください。")
    verify(data, cases)
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="detector/ と mlm/ を含むディレクトリ")
    parser.add_argument("--output", type=Path, default=OUTPUT, help="ONNX の保存先")
    args = parser.parse_args()
    torch.set_num_threads(2)
    for name, hashes in SHA256.items():
        for filename, expected in hashes.items():
            with (args.source / name / filename).open("rb") as file:
                if hashlib.file_digest(file, "sha256").hexdigest() != expected:
                    raise ValueError(f"{name}/{filename} の SHA-256 が一致しません。")
    models = {name: export(args.source / name, name) for name in SHA256}
    args.output.mkdir(parents=True, exist_ok=True)
    for name, data in models.items():
        path = args.output / f"{name}.onnx"
        path.write_bytes(data)
        print(f"{path.name} {len(data)} バイト SHA-256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
