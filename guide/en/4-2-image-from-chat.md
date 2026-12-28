# Generate images from a chat

Have the LLM call a workflow during a chat, and generate one image. You check the prompt written by the LLM, then run the workflow on ComfyUI. The generated image appears in the chat.

## What you need

- You are connected to an LLM and can chat ([Start your first chat](1-4-first-chat.md))
- You are connected to ComfyUI and can generate images with "SDXL (WebUI like)" ([Generate your first image](1-6-first-image.md))

## 1. Check the settings for calling the workflow

The LLM can call only workflows for which "Call settings from LLM" have been saved. "SDXL (WebUI like)" already contains settings that have the LLM pass one prompt.

1. Open "SDXL (WebUI like)" in an image generation tab and select a checkpoint
2. Click the "Call settings from LLM" icon (robot) beside the left column. The "Call settings from LLM" dialog opens
3. Check that the fields contain the values in the following table. The descriptions are in English because they are text sent to the LLM
4. If you made changes, scroll to the bottom of the screen and click "Save". If not, just close the dialog

| Field | Details | Initial value |
| --- | --- | --- |
| Function name (letters, digits, hyphen, underscore) | The name the LLM uses to call the workflow. Use a name that no other workflow uses | `generate_image` |
| Workflow description | An explanation of the workflow, and when to call it | That it generates an image from a prompt with an SDXL model, and that it should be called when the user asks for an image |
| The argument for `string_b` of "Positive Prompt" | The name of the item you ask the LLM to provide | `prompt` |
| The description of the argument on the same row | What you ask the LLM to provide | To write the scene to draw as comma-separated English tags, without quality tags |
| How to put the value, on the same row | How the data received from the LLM is used. With "Overwrite", the value set in the workflow is ignored | "Overwrite" |

To have the LLM call another workflow, fill in these fields on the same screen and click "Save".

![The "Call settings from LLM" dialog. The function name is generate_image, the argument name for string_b is prompt, and a description is entered for each](images/4-2-call-settings-light.jpg)

When you change and save the settings, ` *` appears after the name of the tab. For fields with no argument name, the workflow runs with the values entered in the tab.

**Note:** These settings are part of the workflow and are included in the Workflow JSON. Clicking "Save" only applies them to the workflow you are editing in this tab. To keep the settings in a file, also save the workflow ([Open and save workflows](3-1-open-save-workflow.md)). You can follow the steps on this page without saving the workflow.

## 2. Turn on workflow calls

1. Click a chat tab
2. Click the "Features" tab in the right column
3. Click the "Comfy Workflow" checkbox to turn it on
4. Click the "Prompt" tab in the right column
5. Click the "Comfy Workflow" row to open it
6. Click the icon at the right end of the `generate_image` row to turn it on. The strikethrough disappears

The workflows you turn on are recorded for each chat. In a new chat, workflows are listed but turned off. When you close the image generation tab, its workflow is no longer listed and cannot be run.

## 3. Send a message

**Important:** In addition to the contents of the chat, the function name and description of the workflow, and the names and descriptions of its arguments, are sent to the LLM server.

1. Type a message in the message box and press `Enter`. Example: `Generate an image of a cat walking along the beach at sunset`

When the LLM calls the workflow, "Waiting for approval : Comfy Workflow - generate_image" appears below the reply. At this point, ComfyUI has not started the run.

## 4. Check the contents and run

1. Click the triangle at the left of the "Waiting for approval" row. The arguments passed by the LLM appear
2. Check the value of `prompt`. To change it, edit the value field
3. Click "Approve". If you do not want to run the workflow, click "Reject"

![The "Waiting for approval : Comfy Workflow - generate_image" row opened. It has the value of prompt passed by the LLM and the "Approve" and "Reject" buttons](images/4-2-approval-light.jpg)

The row changes to "Generating the image", then to "Done" when the generation is complete. The generated image appears above the "Done" row. Click the image to open the viewer on the right side of the screen.

![The generated image of a cat walking along the beach at sunset appears in the chat. Below it are "Done : Comfy Workflow - generate_image" and the value of prompt used for the run](images/4-2-result-light.jpg)

## Result

You generated one image from a chat. The value passed by the LLM is used only for that run. The values entered in the image generation tab do not change.

## Run again

1. To change the arguments, open the call row and edit them
2. Click "Run again" to the right of the function name on the call row. When the generation is complete, a new image appears

The previous image is not deleted, and you can switch between the images with `‹` and `›` below the image.

## Change the settings shared by all workflows

The settings in step 1 are specific to each workflow. The following settings apply to all the workflows you have turned on.

| Setting | Where | Details |
| --- | --- | --- |
| Extra instructions | Click the "Comfy Workflow" row in the "Prompt" tab of the right column to open it | Instructions for the LLM, such as when to call workflows. They are sent after the description of each workflow. Set for each chat. Example: `Run generate_image when the scene changes or a big action happens.` |
| Skip confirmation before running | The "Comfy Workflow" card in the "Features" tab of the right column | Workflows run without you clicking "Approve". Applies to all chats. Before you turn it on, read [How sending and runs stop automatically](5-3-guards.md) |

## Troubleshooting

**Note:** If you select a function name in "Run a workflow" on a reply, the LLM creates the arguments, and the run starts immediately without a confirmation.

- **If "Open workflows" in the "Features" tab shows "No open workflow has LLM call settings."**, you have closed the image generation tab, or the open workflow has no call settings. A copy of "SDXL (WebUI like)" that you saved earlier does not contain the settings, so enter the contents of the table in step 1 and click "Save"
- **If the LLM does not call the workflow**, check that the workflow is turned on in the "Comfy Workflow" row of the "Prompt" tab. If it is on and still not called, point to the reply, click "Run a workflow", and select the function name. The LLM creates the arguments, and the run starts
- **If you cannot click "Approve"**, you are not connected to ComfyUI. Connect in the image generation tab ([Connect to ComfyUI](1-5-connect-comfyui.md))
- **If "Cannot run" appears**, the workflow was not found, or the arguments passed by the LLM do not match the settings. Open the row to see the reason. Edit the arguments and click "Run again"
- **If the reply has no text**, click "Write the reply" below the call row
- **If "Generating the image" stays displayed for a long time**, the LLM server and ComfyUI may be running on the same PC without enough memory. Change the LLM server's model to a smaller one, or close other apps
- **If "Failed" appears**, open the row to see the reason. See [Runs fail, do not finish, or show errors](6-3-run-errors.md)

## Next steps

- For other features you can use in a chat: [Use web search](2-6-web-search.md), [Use choices, dice, and expressions](2-7-choices-dice-expression.md)
- To have the LLM edit the workflow itself: [Edit a workflow with an LLM](4-3-edit-workflow-with-llm.md)
- For what happens when you skip the confirmation: [How sending and runs stop automatically](5-3-guards.md)
