# Stable Diffusion web UI との対応表

Stable Diffusion web UI（AUTOMATIC1111）の txt2img の画面の項目が、KisaraUI のワークフロー「SDXL (WebUI like)」のどこに当たるかの一覧です。

「左の列」はアプリ入力（よく触る入力を抜き出した列）、「カード」はその右に縦に並ぶノードのカードを指します。

## 基本の項目

| web UI | 場所 | KisaraUI での名前 |
| --- | --- | --- |
| Stable Diffusion checkpoint | カード | 「Load Checkpoint」の `ckpt_name` |
| Prompt | 左の列 | 「Quality tag - shared face detailer」の `value`（画質の語）と「Positive Prompt」の `string_b`（描く場面）。2 つを `, ` でつないで使う |
| Negative prompt | 左の列 | 「Negative prompt」の `text` |
| Sampling method | 左の列 | 「KSampler」の `sampler_name` |
| Schedule type | 左の列 | 「KSampler」の `scheduler` |
| Sampling steps | 左の列 | 「KSampler」の `steps` |
| CFG Scale | 左の列 | 「KSampler」の `cfg` |
| Width・Height | カード | 「Empty Latent Image」の `width`・`height` |
| Batch size | カード | 「Empty Latent Image」の `batch_size` |
| Seed | カード | 「KSampler」の seed。初めは実行のたびに変わる設定（web UI の -1 に当たる） |
| Clip skip | カード | 「Clip skip」の `stop_at_clip_layer`。web UI の 2 が -2 に当たる |

## 実行と結果

| web UI | KisaraUI |
| --- | --- |
| Generate | 「実行」 |
| Interrupt | 「中断」 |
| Batch count | 「繰り返し実行」。枚数は決めず、止めるまで続けて実行する（設定の上限の回数で止まる） |
| 結果の画像の一覧 | 右の列の「タスク」のタブ |
| 画像の自動保存 | 無い。画像は ComfyUI の一時フォルダに出る。残す画像は、タスクの詳細の「output フォルダに保存」のボタンで保存する |

毎回 output フォルダに保存するには、「Save Image」のカードのバイパスを外します。

## Hires. fix と ADetailer

| web UI | 場所 | KisaraUI での名前 |
| --- | --- | --- |
| Hires. fix のチェック | 左の列 | 「Enable Hires. fix」の `switch` |
| Upscale by | 左の列 | 「Upscale Latent By」の `scale_by` |
| Denoising strength | 左の列 | 「Hires. fix」の `denoise` |
| ADetailer のチェック | 左の列 | 「Enable Face Detailer」の `switch` |
| ADetailer のプロンプト | 左の列 | 「Quality tag - shared face detailer」の `value`。画質の語だけを使う |

「Enable Face Detailer」を使うには、ComfyUI に Impact Pack と Impact Subpack が要ります。

## プロンプトの書き方

| web UI | KisaraUI |
| --- | --- |
| `<lora:名前:重み>` | 同じ書き方をプロンプトの欄に書く。「LoRA を差し込む」のボタンで、一覧から選んで書き込める |
| Dynamic Prompts の `__名前__`・`{a\|b}` | 同じ書き方をプロンプトの欄に書く。「ワイルドカードを差し込む」のボタンで書き込める |
| Styles | 「スタイルを開く」のボタン。web UI と同じ形の `styles.csv` を使う |

`<lora:…>` とワイルドカードの書き方は、ComfyUI に Impact Pack があるときに働きます。無いときは、「処理できないノードがあります」の確認で「バイパスにして実行」を押すと、これらを読まずに実行します。

## 既定の値

「SDXL (WebUI like)」を開いた直後の値です。

| 項目 | 値 |
| --- | --- |
| 大きさ | 1024×1024 |
| `steps` | 20 |
| `cfg` | 7 |
| `sampler_name` | `euler_ancestral` |
| `scheduler` | `simple` |
| 「Enable Hires. fix」 | OFF。入れたときの倍率は 2、`denoise` は 0.7 |
| 「Enable Face Detailer」 | OFF。入れたときの `denoise` は 0.4 |
