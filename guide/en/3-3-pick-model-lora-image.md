# Choose models, LoRAs, and images

Choose models such as checkpoints and LoRAs (small files that add a style, a character, and so on to a model), and the images to use as input, from a list of cards with previews. You can also check information about a model, edit the notes of a LoRA, and upload images.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- A workflow that has a model or image field is open ([Open and save workflows](3-1-open-save-workflow.md))

## Choose a model

1. In the card column or App inputs, click a model field, such as `ckpt_name` of "Load Checkpoint". A dialog for choosing a model opens, such as the "Choose Model" dialog. The card of the current value has a ✓
2. Click the card of the model you want to use
3. Click "Apply". You can also double-click the card, or select it and press `Enter`

The dialog closes, and the name of the selected file appears in the field.

![The "Choose Model" dialog. The folder list is on the left, the model cards are in the center, and information about the selected model is on the right. The "Apply" button is at the upper left](images/3-3-model-picker-light.jpg)

You can narrow down and sort the list in the following ways.

| Purpose | What to do |
| --- | --- |
| Filter by name | Type part of the name in the filter field. You can also filter by folder name |
| Filter by folder | Click the folder icon to show the folder list, then click a folder |
| Sort | Select "Name", "Date modified", "Date created", or "Size" |

**Note:** Clicking × at the right end of a field clears it. If you run the workflow with an empty model field, ComfyUI rejects the run. The model field of a node that you have just added is empty.

## Check information about a model

1. In the dialog for choosing a model, click a card. Information about the model appears to the right of or below the list

| Item | Details |
| --- | --- |
| `name` | The name of the file, including its folder and without the extension |
| `type` | The extension |
| `base model` | The name of the base model, as embedded in the model |
| `ss_tag_frequency` | The words used most often in training, embedded in the model |
| `JSON` | The contents of the `.json` file that has the same name as the LoRA (LoRA only) |
| `txt` | The contents of the `.txt` file that has the same name as the LoRA (LoRA only) |
| `model data` | The size, the created and modified dates, and all the items embedded in the model |

To change where the information is displayed, use the "Show info below" (square with a divided bottom) and "Show info on the right" (square with a divided right side) icons.

## Edit the notes of a LoRA

You can save notes for each LoRA, such as how to use it.

1. In the dialog for choosing a LoRA, click the card of the LoRA
2. Click the "Edit txt" icon (pencil) to the right of the `txt` heading in the information
3. Enter the notes
4. Click the "Save txt" icon (floppy disk). "Saved" appears to the right of the heading

![The "Choose LoRA" dialog with the card of a LoRA selected. The information on the right has the saved activation text, preferred weight, and txt](images/3-3-lora-notes-light.jpg)

The notes are saved in the `kisara/notes` folder of the ComfyUI user folder. The `.txt` and `.json` files that have the same name as the LoRA and are in the same folder are loaded if the pysssss custom nodes are installed on ComfyUI. KisaraUI does not change these original files.

You can edit `activation text`, `negative text`, and `preferred weight` under `JSON` in the same way. By default, `activation text` and `preferred weight` are used when you insert a LoRA into a prompt ([Write prompts](3-4-write-prompt.md)).

## Choose an image

1. In the card column or App inputs, click a field that loads an image. The "Choose an image" dialog opens
2. Click the card of the image you want to use
3. Click "Apply"

The selected image appears below the field. You can also click this image to open the "Choose an image" dialog.

## Upload an image

**Important:** Uploaded images are saved in the Temp folder of ComfyUI and are deleted when ComfyUI restarts. To use an image after a restart, save it to the input folder in step 3.

1. In the "Choose an image" dialog, click the "Upload images" icon (up arrow) and select image files. You can select several files. You can also drag and drop files onto the dialog
2. When the upload is complete, the last uploaded image is selected

   ![The "Choose an image" dialog. The card of the uploaded image is selected, and the "Save to the input folder" icon is at the upper right of the card](images/3-3-image-upload-light.jpg)

3. To save the image to the input folder, click the "Save to the input folder" icon (folder with an arrow) on the card of the image
4. Click "Apply"

You can upload image files of 20 MB or less. If a file with the same name exists, it is not overwritten, and the new file is saved under another name.

## Troubleshooting

- **If the value of a field is shown as a value that is not among the options**, the file that the workflow specifies is not on ComfyUI. If you run the workflow as is, ComfyUI rejects the run. Click the field and choose again
- **If a model you added is not in the list**, click the "Reload Model list" icon (two circular arrows)
- **If you click "Apply" but the dialog does not close, and a message says that the image is not on ComfyUI**, the image in the Temp folder was deleted when ComfyUI restarted. Choose another image, or upload the image again

## Related information

- [Write prompts](3-4-write-prompt.md)
- [What you need before you start](1-2-requirements.md)
- [Upscale a generated image with another workflow](4-4-upscale-tour.md)
