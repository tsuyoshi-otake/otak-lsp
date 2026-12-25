"""同梱の量子化 ONNX から、層ごとの推論に必要な構造と重みの位置を取り出す。"""

import argparse
import base64
import hashlib
import json
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper
from onnx.reference import ReferenceEvaluator

RESOURCES = Path(__file__).resolve().parents[2] / "resources" / "contextual-nouns"
SHA256 = {
    "detector": "1b1d7e49b76c2dc463b44a24efc3fbd3d081de48f9541ee4ecf1771692f28764",
    "mlm": "57f2b840ad97c559581e724a99fd6bb05b624253ba25300df807cd9cad696c66",
}
HIDDEN_SHAPE = [1, "length", 256]


def offsets(data, tensors):
    """ファイル順に一度だけ走査する。バイト位置は必ずしも4の倍数ではない。"""
    cursor = 0
    for tensor in tensors:
        raw = tensor.raw_data
        start = data.find(raw, cursor)
        if not raw or start < 0:
            raise ValueError(f"{tensor.name} の重みを特定できません。")
        yield tensor, start
        cursor = start + len(raw)


def extract(model):
    graph = model.graph
    result = onnx.utils.Extractor(model).extract_model(
        [v.name for v in graph.input], [v.name for v in graph.output],
    )
    result.graph.ClearField("value_info")
    return result


def without_vocabulary(model, mlm):
    """埋め込みは呼び出し側から受け取り、MLM は全語彙への射影の直前で返す。"""
    graph = model.graph
    norm, = (n for n in graph.node if n.op_type == "LayerNormalization"
             and n.input[1] == "network.model.embeddings.norm.weight")
    norm.input[0] = "inputs_embeds"
    graph.input.append(helper.make_tensor_value_info("inputs_embeds", TensorProto.FLOAT, HIDDEN_SHAPE))
    if mlm:
        quantize, = (n for n in graph.node if n.op_type == "DynamicQuantizeLinear")
        graph.ClearField("output")
        for name, dtype, shape in zip(
            quantize.output, (TensorProto.UINT8, TensorProto.FLOAT, TensorProto.UINT8),
            ([1, "masks", 256], [], []), strict=True,
        ):
            graph.output.append(helper.make_tensor_value_info(name, dtype, shape))
    result = extract(model)
    if mlm:
        # もとの出力層の定数 zero が除かれてから、公開名に変更する。
        quantize, = (n for n in result.graph.node if n.op_type == "DynamicQuantizeLinear")
        quantize.output[:] = ["values", "scale", "zero"]
        for output, name in zip(result.graph.output, quantize.output, strict=True):
            output.name = name
    return result


def fold_matrices(model):
    """線形層の定数式を ONNX で評価し、展開した行列と元の量子化重みを対応付ける。"""
    graph = model.graph
    constants = {t.name: numpy_helper.to_array(t) for t in graph.initializer}
    sources = {name: name.removesuffix(".values") for name in constants if name.endswith(".values")}
    matrices = {}
    for node in graph.node:
        if node.op_type in {"Constant", "Cast", "Mul", "Reshape", "Concat", "Transpose"}:
            if not all(name in constants for name in node.input):
                continue
            inputs = {name: constants[name] for name in node.input}
            outputs = ReferenceEvaluator(node).run(None, inputs)
            constants.update(zip(node.output, outputs, strict=True))
            if node.input and node.input[0] in sources:
                sources[node.output[0]] = sources[node.input[0]]
        elif node.op_type == "MatMul" and node.input[1] in sources:
            weight = node.input[1]
            name = f"linear_{len(matrices)}.weight"
            matrices[name] = sources[weight]
            graph.initializer.append(numpy_helper.from_array(constants[weight], name))
            node.input[1] = name
    if len(matrices) != sum(name.endswith(".values") for name in constants):
        raise ValueError("線形層と量子化重みが対応しません。")
    return extract(model), matrices


def split_layers(model, cuts):
    """次の層の正規化より前で分ける。位置と局所注意の範囲は各段で再計算する。"""
    graph = model.graph
    norms = {n.input[1]: n.input[0] for n in graph.node if n.op_type == "LayerNormalization"}
    boundaries = [norms[f"network.model.layers.{i}.attn_norm.weight"] for i in cuts]
    for hidden in boundaries:
        graph.value_info.append(helper.make_tensor_value_info(hidden, TensorProto.FLOAT, HIDDEN_SHAPE))
    extractor = onnx.utils.Extractor(model)
    for i in range(len(cuts) + 1):
        inputs = ["input_ids", boundaries[i - 1] if i else "inputs_embeds"]
        if i < len(cuts):
            outputs = [boundaries[i]]
        else:
            outputs = [v.name for v in graph.output]
            if any(v.name == "mask_positions" for v in graph.input):
                inputs.append("mask_positions")
        part = extractor.extract_model(inputs, outputs)
        part.graph.ClearField("value_info")
        names = {}
        if i:
            names[inputs[1]] = "hidden_in"
        if i < len(cuts):
            names[outputs[0]] = "hidden"
        for tensor in (*part.graph.input, *part.graph.output):
            tensor.name = names.get(tensor.name, tensor.name)
        for node in part.graph.node:
            for ports in (node.input, node.output):
                for index, name in enumerate(ports):
                    if name in names:
                        ports[index] = names[name]
        onnx.checker.check_model(part, full_check=True)
        yield part


def restore(data, part):
    """実行時と同じく元のバイト列から32要素ごとに係数を適用して転置する。"""
    output = bytearray(part["length"])
    for block in part["blocks"]:
        start = block["offset"]
        content = base64.b64decode(block["data"], validate=True)
        output[start:start + len(content)] = content
    for matrix in part["matrices"]:
        rows, cols = matrix["rows"], matrix["cols"]
        size = rows * cols
        values = np.frombuffer(data, "i1", size, matrix["values"])
        scales = np.frombuffer(data, "<f4", size // 32, matrix["scales"])
        target = np.frombuffer(output, "<f4", size, matrix["offset"])
        target.reshape(cols, rows)[:] = (values.reshape(-1, 32) * scales[:, None]).reshape(rows, cols).T
    return output


def describe_part(data, model, matrices, positions):
    """展開した重みを除く ONNX の断片だけを JSON に含める。"""
    payload = model.SerializeToString()
    part = {"length": len(payload), "blocks": [], "matrices": []}
    weights = (t for t in model.graph.initializer if t.name in matrices)
    cursor = 0
    for tensor, offset in offsets(payload, weights):
        source = matrices[tensor.name]
        cols, rows = tensor.dims
        part["blocks"].append({
            "offset": cursor, "data": base64.b64encode(payload[cursor:offset]).decode("ascii"),
        })
        part["matrices"].append({
            "offset": offset, "values": positions[source + ".values"],
            "scales": positions[source + ".scale"], "rows": rows, "cols": cols,
        })
        cursor = offset + len(tensor.raw_data)
    if cursor < len(payload):
        part["blocks"].append({
            "offset": cursor, "data": base64.b64encode(payload[cursor:]).decode("ascii"),
        })
    if restore(data, part) != payload:
        raise ValueError("重みを復元した ONNX が元の分割結果と一致しません。")
    return part


def layout(data, name, cuts):
    digest = hashlib.sha256(data).hexdigest()
    if digest != SHA256[name]:
        raise ValueError(f"{name}.onnx の SHA-256 が一致しません。")
    model = onnx.load_model_from_string(data)
    tensors = (t for t in model.graph.initializer if t.name in {"words", "scales", "network.decoder.bias"}
               or t.name.endswith((".values", ".scale")))
    positions = {t.name: start for t, start in offsets(data, tensors)}
    result = {"sha256": digest, "words": positions["words"], "scales": positions["scales"]}
    if name == "mlm":
        result["bias"] = positions["network.decoder.bias"]
    folded, matrices = fold_matrices(without_vocabulary(model, name == "mlm"))
    result["parts"] = [
        describe_part(data, part, matrices, positions) for part in split_layers(folded, cuts)
    ]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=RESOURCES, help="元の ONNX のディレクトリ")
    parser.add_argument("--output", type=Path, default=RESOURCES, help="配置情報の保存先")
    parser.add_argument("--cuts", type=int, nargs="+", default=[2, 4, 6, 8], help="候補比較モデルを分割する層の番号")
    args = parser.parse_args()
    if args.cuts != sorted(set(args.cuts)) or not 1 <= min(args.cuts) <= max(args.cuts) <= 9:
        parser.error("分割位置は1〜9を昇順で指定してください。")
    layouts = {
        name: layout((args.source / f"{name}.onnx").read_bytes(), name, args.cuts if name == "mlm" else [])
        for name in SHA256
    }
    args.output.mkdir(parents=True, exist_ok=True)
    for name, info in layouts.items():
        path = args.output / f"{name}.json"
        path.write_text(json.dumps(info, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
        print(f"{path.name} {len(info['parts'])}分割 {path.stat().st_size}バイト")


if __name__ == "__main__":
    main()
