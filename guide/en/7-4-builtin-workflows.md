# Sample workflows

Sample workflows are the workflows that come with KisaraUI. You can open them from the screen for selecting a template and from the cards in a tab with no open workflow. After you open them, you can edit and save them in the same way as other workflows.

## List

| Name | Purpose | Required nodes | ComfyUI version |
| --- | --- | --- | --- |
| SDXL (WebUI like) | Generates images from a prompt. Hires. fix and Face Detailer are turned on and off with switches | Standard nodes, Impact Pack, Impact Subpack | 0.4.0 or later |
| SDXL i2i Upscale | Upscales the selected image and redraws the details | Standard nodes only | Any |
| LTX-2.3 i2v | Generates a video from the selected image. Upscaling and audio are turned on and off with switches | Standard nodes only | 0.26.0 or later |

Standard nodes are the nodes that ComfyUI includes from the start. Impact Pack and Impact Subpack are custom nodes that you add to ComfyUI.

You can run "SDXL (WebUI like)" even on a ComfyUI without Impact Pack if you choose to bypass the nodes concerned (skip them without running them) in the confirmation before the run. In that case, `<lora:…>` tags in the prompt are not applied, wildcards are not expanded, and Face Detailer does not work. If you installed Impact Pack but not Impact Subpack, only Face Detailer does not work.

## SDXL (WebUI like)

### Required models

| Type | Default file name | Notes |
| --- | --- | --- |
| Checkpoint | `sd_xl_base_1.0.safetensors` | You can also select another SDXL checkpoint |
| LoRA | `dmd2_sdxl_4step_lora.safetensors` | For generating with fewer steps. Bypassed at first |
| Face detection model | `bbox/face_yolov8m.pt` | Used when Face Detailer is turned on |

Models that the connected ComfyUI does not have are listed with their sources in the "Errors" tab of the right column when you open the workflow.

### App inputs

| Item | Details |
| --- | --- |
| `value` of Quality tag - shared face detailer | Quality tags. Also used as the prompt when Face Detailer redraws faces |
| `string_b` of Positive Prompt | The prompt of the scene. Contains an example |
| `text` of Negative prompt | The negative prompt |
| `sampler_name`, `steps`, `scheduler`, and `cfg` of KSampler | The sampler settings |
| `switch` of Enable Hires. fix | Turns Hires. fix on and off |
| `scale_by` | The upscale factor of Hires. fix |
| `switch` of Enable Face Detailer | Turns Face Detailer on and off |
| `denoise` of Hires. fix | How strongly Hires. fix redraws the image |

The checkpoint, LoRA, image size, and seed are changed on the cards, not in App inputs.

### Call settings from LLM

The settings for calling this workflow from an LLM are already entered. The function name is `generate_image`, and the LLM passes only the prompt for `string_b` of Positive Prompt. For the other items, the workflow runs with the values entered in the tab. For how to use it, see [Generate images from a chat](4-2-image-from-chat.md).

### Default values

| Item | Value |
| --- | --- |
| Image size | 1024 × 1024, 1 image |
| `steps` and `cfg` | 20 and 7 |
| `sampler_name` and `scheduler` | `euler_ancestral` and `simple` |
| seed | Random for each run |
| Clip skip | -2 |
| Hires. fix | Off. Factor 2, `steps` 20, `denoise` 0.7 |
| Face Detailer | Off. `denoise` 0.4 |
| Image output | Written to the Temp folder by Preview Image. Save Image is bypassed, so images are not saved to the output folder |

If you stop bypassing Save Image, images are saved to the output folder with file names that start with `KisaraUI/txt2img`.

## SDXL i2i Upscale

You can run this workflow with the prompt left empty.

### Required models

| Type | Default file name |
| --- | --- |
| Checkpoint | `sd_xl_base_1.0.safetensors` |

### App inputs

| Item | Details |
| --- | --- |
| `image` of Image | The image to upscale |
| `scale_by` and `denoise` | The upscale factor, and how strongly the image is redrawn |
| `text` of Prompt | The prompt |
| `text` of Negative prompt | The negative prompt |
| `sampler_name`, `steps`, `scheduler`, and `cfg` of KSampler | The sampler settings |

### Default values

| Item | Value |
| --- | --- |
| Upscale | Factor 2, `upscale_method` is `lanczos` |
| `steps`, `cfg`, and `denoise` | 20, 7, and 0.35 |
| `sampler_name` and `scheduler` | `euler_ancestral` and `simple` |
| Clip skip | -2 |
| Image output | Saved to the output folder by Save Image, with file names that start with `KisaraUI/img2img` |

## LTX-2.3 i2v

Generates a video with the selected image as the first frame. The video is first generated at a small size, then upscaled, and its details are redrawn.

### Required models

| Type | Default file name |
| --- | --- |
| Checkpoint | `ltx-2.3-22b-dev-fp8.safetensors` |
| LoRA | `ltx_2.3_22b_distilled_1.1_lora_dynamic_fro09_avg_rank_111_bf16.safetensors` |
| Text encoder | `gemma_3_12B_it_fp4_mixed.safetensors` |
| Upscale model (2x) | `ltx-2.3-spatial-upscaler-x2-1.1.safetensors` |
| Upscale model (1.5x) | `ltx-2.3-spatial-upscaler-x1.5-1.0.safetensors` |

### App inputs

| Item | Details |
| --- | --- |
| `image` of Image | The image to use as the first frame. It is cropped from the center to match the aspect ratio of the video |
| `text` of Prompt | The prompt for the contents and motion of the video. Contains an example |
| `value` of Width and Height | The size of the video before upscaling. Rounded to a multiple of 32 (a multiple of 64 when upscaling by 1.5x) |
| `value` of Upscale 1.5x | Turns upscaling on and off. When on, the video is upscaled by 1.5x |
| `value` of Raise upscale to 2x | Changes the upscale factor to 2x. Has an effect only when Upscale 1.5x is on |
| `value` of Length | The number of frames. Enter a multiple of 8 plus 1 |
| `value` of Generate audio | Whether to generate audio. When off, a video without audio is generated in less time |
| `text` of Negative prompt | The negative prompt |

The models, LoRA, number of steps, and seed are changed on the cards, not in App inputs.

### Default values

| Item | Value |
| --- | --- |
| Video size | 576 × 1024. Upscaled by 2x and output at 1152 × 2048 |
| Length | 121 frames (about 5 seconds at 24 fps) |
| Audio | Off |
| `sampler_name` | `euler` |
| seed | Random for each run in the first generation. Fixed at 42 when redrawing after the upscale |
| Video output | Saved to the output folder by Save Video, with file names that start with `KisaraUI/ltx_i2v` |

## Related information

- [Generate your first image](1-6-first-image.md)
- [Upscale a generated image with another workflow](4-4-upscale-tour.md)
- [Runs fail, do not finish, or show errors](6-3-run-errors.md)
