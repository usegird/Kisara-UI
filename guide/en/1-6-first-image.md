# Generate your first image

Open "SDXL (WebUI like)", a sample workflow of KisaraUI, and generate one 1024×1024 image. A workflow is a set of connected processing steps (nodes) that generate an image.

## What you need

- A connection to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- One SDXL checkpoint in the `models/checkpoints` folder of ComfyUI ([What you need before you start](1-2-requirements.md))

## 1. Open the workflow

1. Among the cards for opening a workflow, click "SDXL (WebUI like)"

The workflow opens, and the name of the tab changes to "SDXL (WebUI like)". From left to right, the screen shows the following.

| Column | Position | Contents |
| --- | --- | --- |
| App inputs column | Left end | Only the inputs you change often (App inputs), such as prompts |
| Card column | Center | Each node as a card, arranged roughly in processing order |
| Variables panel | Right of center | The outputs of all nodes, in the same order as the cards |
| Right column | Right end | A column whose contents you switch with the following tabs and icon |
| &emsp;- Tasks | Right-side tab | The progress of the running task and a list of completed tasks |
| &emsp;- History | Right-side tab | Records of past runs |
| &emsp;- Errors | Right-side tab | A list of errors, such as models and nodes that were not found. The tab shows the number of errors |
| &emsp;- Settings | Right-side tab | The settings of image generation tabs ([Settings](7-2-settings.md)) |
| &emsp;- Chat | Right-side tab | Opens the "Talk with the LLM" chat dialog ([Edit a workflow with an LLM](4-3-edit-workflow-with-llm.md)) |

![The screen with "SDXL (WebUI like)" open. From left to right are the App inputs column, the card column, the Variables panel, and the right column. The "Run" button is at the bottom of the App inputs column](images/1-6-workflow-light.jpg)

**Note:** If your ComfyUI does not have the custom nodes or LoRAs that this workflow uses, a count appears on the "Errors" tab. You can still follow the steps on this page.

## 2. Select a model

1. On the "Load Checkpoint" card at the top of the card column, click the `ckpt_name` field. The "Choose Model" dialog opens
2. Click the SDXL checkpoint you want to use, then click "Apply". To narrow down the list, type part of the name in the filter field

The name of the selected file appears in the `ckpt_name` field.

**Note:** `sd_xl_base_1.0.safetensors` is selected in this workflow at first. If a file with the same name is in a folder inside `models/checkpoints`, that file is selected automatically. If ComfyUI has no file with that name, runs fail until you select another one here. If a file that you added after starting ComfyUI is not in the list, click "Reload Model list" in the "Choose Model" dialog.

## 3. Check the prompts

1. Look at the two fields at the top of the App inputs column. As examples, `value` of "Quality tag - shared face detailer" contains words that specify the image quality, and `string_b` of "Positive Prompt" contains the scene to draw
2. Edit `string_b`. If you do not change it, you can continue with the example as is

## 4. Run the workflow

1. Click "Run" in the Run panel (the box that initially appears at the bottom of the App inputs column)
2. If the "Some nodes cannot be processed" dialog appears, click "Bypass and run"

The "Some nodes cannot be processed" dialog appears when the custom nodes that this workflow uses, such as Impact Pack, are not installed on ComfyUI. When you click "Bypass and run", the workflow runs and skips (bypasses) those nodes. The features of the skipped nodes are not applied: `<lora:…>` tags in the prompt, wildcards, and Face Detailer.

![The "Some nodes cannot be processed" dialog. It has a list of the nodes that cannot run, and the "Cancel" and "Bypass and run" buttons](images/1-6-missing-nodes-light.jpg)

## 5. Check the result

1. Click the "Tasks" tab in the right column. When the generation is complete, the task card shows the image and the time it took
2. Click the task card. The task details open and show the model and prompts used, the time each node took, and the generated image
3. To view the image at a larger size, click the "Open in viewer" icon (stacked images)

## Result

One 1024×1024 image was generated and written to the Temp folder of ComfyUI.

**Important:** Images in the Temp folder are deleted when ComfyUI restarts. You can save an image to the output folder of ComfyUI by clicking the "Save to the output folder" icon (folder with an arrow).

## Troubleshooting

- **If the "Run" button shows "Connect"**, you are not connected to ComfyUI. Connect again by following [Connect to ComfyUI](1-5-connect-comfyui.md)
- **If the run fails**, the "Errors" tab in the right column shows the cause for each node
- **If the image was generated but the "Errors" tab still shows a count**, it tells you that the definitions of the skipped nodes, and the files that bypassed nodes refer to, were not found. This does not affect the generated image

## Next steps

- To change values and generate repeatedly: [Change values and run](3-2-run-with-values.md)
- To generate images from a chat: [Generate images from a chat](4-2-image-from-chat.md)
- To upscale the generated image: click "Tour: Upscale a generated image in another workflow" among the cards for opening a workflow, and follow the guide on the screen
