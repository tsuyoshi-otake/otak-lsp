# 作業項目

- [x] 既定値・設定反映と全文解析の接続。 `npm test -- contextualNouns` で既定、無効化、マスク、文書版、診断の重複を確認する。
- [x] 重み、トークン化、読み索引の生成と候補採点。 [再生成手順](../../../docs/contextual-nouns.md) で2モデルと語彙のハッシュが一致し、`npm run compile` で読み索引を出力する。
- [x] 非同期実行、障害時の復旧、ワーカーの停止。 `npm test -- service.test.ts` で旧版、異常終了、時間切れ、再起動、破棄時に要求が残らない。
- [x] 配布物、ライセンス、設定・開発文書と回帰テスト。 `npm run package` の配布物だけで動作し、`npm run lint`、`npm run check:consistency`、`npm run compile:tsc`、`npm test` が成功する。
- [x] 新規用例と既存の比較資料、性能と誤検出の測定。 `node verification/proofreading/score.cjs --round21` で未出名詞103/155、公文書の誤検出22/300、`node verification/proofreading/round21/holdout.cjs` で追加60組の候補一致46件を確認する。
- [x] 辞書とモデルのメモリー最適化。ビルド後の `node --test --test-concurrency=1 --test-timeout=90000 scripts/contextual-nouns/kuromoji.test.cjs scripts/contextual-nouns/model.test.cjs` で全語の情報と各試験文の全得点が一致する。
- [x] 第21回の入力で `measure.cjs --paired` と `--memory` を組み合わせ、公開診断・修正候補の不変性、解析時間、最大と待機時の RSS を照合する。公開結果の差は `score.cjs --compare` で検出する。
