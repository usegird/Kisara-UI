# Open and save workflows

Open a workflow from a file, the ComfyUI user folder, or a template. Save an edited workflow to the ComfyUI user folder, or export it as a Workflow JSON file (the format in which ComfyUI saves workflows).

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))

## Open a workflow

1. Click the menu icon (three horizontal lines) at the upper left of the screen. The workflow list opens. In a tab with no open workflow, the list is always displayed while you are connected to ComfyUI
2. Choose how to open a workflow from the following table

| Source | What to do |
| --- | --- |
| An empty workflow | Click "Open empty" |
| A file | Click "Open from file" and select a workflow JSON file or an image that contains a workflow. You can also drag and drop the file onto the screen |
| A template | Click "Open from templates" (see the next section) |
| A workflow saved in the ComfyUI user folder | Click its row in the list. To narrow down the list, type part of the name in the field below "Open from templates" |

The workflow opens, and the name of the tab changes to the name of the workflow.

If the displayed tab already has a workflow, "Open empty", "Open from file", and "Open from templates" open the workflow in a new tab. If you click a row in the list, that workflow replaces the contents of the displayed tab. To keep the displayed tab, click the "Open in another tab" icon (arrow leaving a square) at the right end of the row.

**Important:** If you click a row in the list while the tab has unsaved changes, "Your changes are not saved. Switch anyway?" appears. If you switch, the unsaved changes are deleted.

## Open from a template

Templates are the sample workflows included with KisaraUI and the workflows that come with ComfyUI.

1. In the workflow list, click "Open from templates". The "Open from templates" dialog opens
2. Click a category in the list on the left. "KisaraUI" shows the sample workflows, and the other categories show the templates that come with ComfyUI
3. Click the card of a template. Information such as its description, tags, and models appears. For templates that come with ComfyUI, it also shows whether you have all the required nodes
4. Click "Apply". You can also double-click a card to open it

In the filter field, you can type part of a title, description, tag, or model name. In "Sort", you can select "Default", "Popular", "Newest", "Name", or "Smallest models".

**Note:** Your ComfyUI may not have the models that a template uses. After you open it, select the models again ([Choose models, LoRAs, and images](3-3-pick-model-lora-image.md)).

## Save to the ComfyUI user folder

1. Right-click the tab of the workflow you want to save. A menu opens
2. Click "Save as…". The "Save as" dialog opens
3. Enter a name and click "Save"

"Saved to ComfyUI" appears at the top of the screen, and the workflow is saved in the workflows folder of ComfyUI. The values you entered in App inputs ([Change values and run](3-2-run-with-values.md)) are saved with the workflow.

From the second save onward, click "Save" in the tab menu to save to the same file.

**Note:** "Save" can overwrite only files that were saved from KisaraUI ([Limits on overwriting and deleting](#limits-on-overwriting-and-deleting)).

## Delete a saved workflow

**Important:** A deleted workflow cannot be restored.

1. In the workflow list, point to the workflow you want to delete. Icons appear at the right end of the row
2. Click the "Delete" icon (trash can). The "Delete this workflow?" dialog appears
3. Click "Delete"

The workflow file is deleted from the workflows folder of ComfyUI. If the workflow is open in a tab, the contents of the tab are not deleted.

**Note:** You can delete only files that were saved from KisaraUI ([Limits on overwriting and deleting](#limits-on-overwriting-and-deleting)).

## Limits on overwriting and deleting

So that you do not accidentally lose files created in other ways, KisaraUI can overwrite and delete only the files that were saved from KisaraUI to ComfyUI.

| File | Overwrite | Delete |
| --- | --- | --- |
| A workflow saved from KisaraUI | Yes | Yes |
| A workflow created on the ComfyUI screen | No | No |
| A file exported from KisaraUI that you put in the workflows folder yourself | No | No |

- **If you edited a workflow that cannot be overwritten**, save it under another name with "Save as…". From then on, the saved file can be overwritten and deleted
- **To delete a workflow that KisaraUI cannot delete**, delete it on the ComfyUI screen
- **If you connected to a different ComfyUI after opening the workflow**, even a file saved from KisaraUI cannot be overwritten. Save it with "Save as…"

**Important:** A workflow saved from KisaraUI can still be overwritten and deleted from KisaraUI after you edit and save it on the ComfyUI screen. To keep the edits you made on the ComfyUI screen, close the tab that is open in KisaraUI and reopen the workflow from the list before you edit it.

## Export to a file

1. Right-click the tab of the workflow you want to export
2. Click "Export"

A Workflow JSON file is saved to the download location of your browser. You can also open this file on the ComfyUI screen.

## Troubleshooting

- **If a message says that a workflow with the same name exists**, choose whether to overwrite it if it was saved from KisaraUI. A file created on the ComfyUI screen cannot be overwritten, so enter another name
- **If "This file is also open in another tab. Overwrite it anyway?" appears**, another tab has the same file open. If you overwrite it, the contents of the displayed tab are saved to the file
- **If "Could not load the workflow" appears**, the file is not in a workflow format. If it is an image, it either contains no workflow or is not a PNG, JPEG, or WebP image. The file name and the reason are also shown
- **If the list shows "Could not fetch the list: HTTP 404 Not Found"**, the connected ComfyUI does not have the `workflows` folder for saving workflows yet. When you save one workflow, the folder is created and the list appears

## Related information

- [Change values and run](3-2-run-with-values.md)
- [Sample workflows](7-4-builtin-workflows.md)
- [Where your data is stored](5-1-where-data-is-stored.md)
- [Work with multiple tabs](4-1-multiple-tabs.md)
