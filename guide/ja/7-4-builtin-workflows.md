# サンプルワークフロー

サンプルワークフローは、KisaraUI に同梱されているワークフローです。テンプレートを選択する画面と、ワークフローを開いていないタブのカードから開けます。開いた後は、ほかのワークフローと同じように編集と保存ができます。

## 一覧

| 名前 | 用途 | 必要なノード | ComfyUI のバージョン |
| --- | --- | --- | --- |
| SDXL (WebUI like) | プロンプトから画像を生成します。Hires. fix と Face Detailer をスイッチで切り替えられます | 標準ノード、Impact Pack、Impact Subpack | 0.4.0 以上 |
| SDXL i2i Upscale | 選択した画像を拡大し、細部を描き直します | 標準ノードのみ | 指定なし |
| LTX-2.3 i2v | 選択した画像から動画を生成します。拡大と音声をスイッチで切り替えられます | 標準ノードのみ | 0.26.0 以上 |

標準ノードは ComfyUI に最初から含まれているノード、Impact Pack と Impact Subpack は ComfyUI に後から追加するカスタムノードです。

「SDXL (WebUI like)」は、Impact Pack をインストールしていない ComfyUI でも、実行の前の確認で該当するノードをバイパス（ノードを実行せずに通過させる設定）にすると実行できます。その場合、プロンプトの中の `<lora:…>` の指定は無効になり、ワイルドカードは展開されず、Face Detailer は動作しません。Impact Pack だけをインストールし、Impact Subpack をインストールしていない場合は、Face Detailer だけが動作しません。

## SDXL (WebUI like)

### 必要なモデル

| 種類 | 既定のファイル名 | 補足 |
| --- | --- | --- |
| チェックポイント | `sd_xl_base_1.0.safetensors` | ほかの SDXL 系のチェックポイントも選択できます |
| LoRA | `dmd2_sdxl_4step_lora.safetensors` | 少ないステップ数で生成するためのもの。最初はバイパスになっています |
| 顔の検出モデル | `bbox/face_yolov8m.pt` | Face Detailer を有効にする場合に使用します |

接続先の ComfyUI に無いモデルは、ワークフローを開いた時点で、右の列の「エラー」のタブに取得先と一緒に表示されます。

### アプリ入力

| 項目 | 内容 |
| --- | --- |
| Quality tag - shared face detailer の `value` | クオリティタグ。Face Detailer で顔を描き直すときのプロンプトにも使用します |
| Positive Prompt の `string_b` | 場面のプロンプト。例文が入力されています |
| Negative prompt の `text` | ネガティブプロンプト |
| KSampler の `sampler_name`・`steps`・`scheduler`・`cfg` | サンプラーの設定 |
| Enable Hires. fix の `switch` | Hires. fix のオンとオフ |
| `scale_by` | Hires. fix の拡大の倍率 |
| Enable Face Detailer の `switch` | Face Detailer のオンとオフ |
| Hires. fix の `denoise` | Hires. fix で描き直す強さ |

チェックポイント・LoRA・画像のサイズ・seed は、アプリ入力ではなくカードで変更します。

### LLM からの呼び出し設定

LLM から呼び出すための設定が、最初から入力されています。機能名は `generate_image` で、LLM は Positive Prompt の `string_b` に入れるプロンプトだけを渡します。ほかの項目は、タブに入力されている値で実行されます。使用する手順は [チャットから画像を生成する](4-2-image-from-chat.md) を参照してください。

### 既定の値

| 項目 | 値 |
| --- | --- |
| 画像のサイズ | 1024 × 1024、1 枚 |
| `steps`・`cfg` | 20・7 |
| `sampler_name`・`scheduler` | `euler_ancestral`・`simple` |
| seed | 実行ごとにランダム |
| Clip skip | -2 |
| Hires. fix | オフ。倍率 2、`steps` 20、`denoise` 0.7 |
| Face Detailer | オフ。`denoise` 0.4 |
| 画像の出力 | Preview Image で Temp フォルダに出力します。Save Image はバイパスになっており、output フォルダには保存されません |

Save Image のバイパスを解除すると、画像は `KisaraUI/txt2img` で始まるファイル名で output フォルダに保存されます。

## SDXL i2i Upscale

プロンプトは空のままで実行できます。

### 必要なモデル

| 種類 | 既定のファイル名 |
| --- | --- |
| チェックポイント | `sd_xl_base_1.0.safetensors` |

### アプリ入力

| 項目 | 内容 |
| --- | --- |
| Image の `image` | 拡大する画像 |
| `scale_by`・`denoise` | 拡大の倍率と、描き直す強さ |
| Prompt の `text` | プロンプト |
| Negative prompt の `text` | ネガティブプロンプト |
| KSampler の `sampler_name`・`steps`・`scheduler`・`cfg` | サンプラーの設定 |

### 既定の値

| 項目 | 値 |
| --- | --- |
| 拡大 | 倍率 2、`upscale_method` は `lanczos` |
| `steps`・`cfg`・`denoise` | 20・7・0.35 |
| `sampler_name`・`scheduler` | `euler_ancestral`・`simple` |
| Clip skip | -2 |
| 画像の出力 | Save Image で、`KisaraUI/img2img` で始まるファイル名で output フォルダに保存されます |

## LTX-2.3 i2v

選択した画像を最初のフレームにして、動画を生成します。最初に小さいサイズで生成し、拡大してから細部を描き直します。

### 必要なモデル

| 種類 | 既定のファイル名 |
| --- | --- |
| チェックポイント | `ltx-2.3-22b-dev-fp8.safetensors` |
| LoRA | `ltx_2.3_22b_distilled_1.1_lora_dynamic_fro09_avg_rank_111_bf16.safetensors` |
| テキストエンコーダー | `gemma_3_12B_it_fp4_mixed.safetensors` |
| 拡大モデル（2 倍） | `ltx-2.3-spatial-upscaler-x2-1.1.safetensors` |
| 拡大モデル（1.5 倍） | `ltx-2.3-spatial-upscaler-x1.5-1.0.safetensors` |

### アプリ入力

| 項目 | 内容 |
| --- | --- |
| Image の `image` | 最初のフレームにする画像。動画の縦横比に合わせて、中央を基準に切り抜かれます |
| Prompt の `text` | 動画の内容と動きのプロンプト。例文が入力されています |
| Width・Height の `value` | 拡大する前の動画のサイズ。32 の倍数に丸められます（1.5 倍に拡大する場合は 64 の倍数） |
| Upscale 1.5x の `value` | 拡大のオンとオフ。オンにすると 1.5 倍に拡大します |
| Raise upscale to 2x の `value` | 拡大の倍率を 2 倍に変更します。Upscale 1.5x がオンの場合だけ有効 |
| Length の `value` | フレーム数。8 の倍数に 1 を加えた値を入力します |
| Generate audio の `value` | 音声を生成するかどうか。オフにすると、音声のない動画を短い時間で生成します |
| Negative prompt の `text` | ネガティブプロンプト |

モデル・LoRA・ステップ数・seed は、アプリ入力ではなくカードで変更します。

### 既定の値

| 項目 | 値 |
| --- | --- |
| 動画のサイズ | 576 × 1024。2 倍に拡大し、1152 × 2048 で出力します |
| 長さ | 121 フレーム（24 fps で約 5 秒） |
| 音声 | オフ |
| `sampler_name` | `euler` |
| seed | 最初の生成は実行ごとにランダム。拡大後の描き直しは 42 で固定 |
| 動画の出力 | Save Video で、`KisaraUI/ltx_i2v` で始まるファイル名で output フォルダに保存されます |

## 関連情報

- [最初の画像を生成する](1-6-first-image.md)
- [生成した画像を別のワークフローで拡大する](4-4-upscale-tour.md)
- [実行できない・完了しない・エラーになる](6-3-run-errors.md)
