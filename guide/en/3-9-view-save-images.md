# View, save, and reuse generated images

View generated images at a larger size in the viewer, and save them to the output folder of ComfyUI. You can also pass an image to another workflow and run that workflow.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- The "Tasks" tab shows a task whose image generation is complete ([Check progress and results](3-8-progress-results.md))

## View images in the viewer

The viewer is a screen that shows only the generated images, at a large size.

1. In the "Tasks" tab, click the image on a task card. If the task details are open, click the "Open in viewer" icon (stacked images)
2. Move to the previous or next image with the `←` and `→` keys, or with the arrows on either side of the image. `←` moves to the newer image

The following controls are at the top of the viewer.

| Control | Details |
| --- | --- |
| Follow new images (stars) | While this is on, the viewer moves to the next image each time a new image is generated |
| Slideshow (right-pointing triangle) | Moves toward newer images at the interval you set, in seconds |
| View at actual size / Fit to screen (two diagonal arrows) | Switches between showing the image at actual size and fitting it in the frame. You can also press `F` |
| Rows (square divided into rows) and Columns (square divided into columns) | Changes the number of images shown vertically and horizontally. When several images are shown, click one to show only that image |
| Image types | Selects which images to show: "All", "temp", or "output" |
| Open in a separate window (arrow leaving a square) | Shows the viewer in a separate browser window |

![The viewer with two images side by side, with the number of columns set to 2. Icons for the controls are at the top, and the "Run the workflow with this image" and "Save to the output folder" icons are at the upper right of the image](images/3-9-viewer-light.jpg)

To close the viewer, press `Esc`.

## Save an image to the output folder

ComfyUI writes preview images to the Temp folder and saved images to the output folder. The nodes used in the workflow determine which folder is used.

**Important:** Images in the Temp folder are deleted when ComfyUI restarts.

1. Display the image you want to save in the task details or the viewer. In the task details, the row above an image in the Temp folder shows "Temporary (temp)"
2. Click the "Save to the output folder" icon (folder with an arrow) at the upper right of the image. In the viewer, the icon appears when you point to the image
3. Make sure that "Saved to the output folder" appears

The image is saved in the output folder of ComfyUI. To change the destination folder and the file name, use "Viewer transfer destination" in the "Settings" tab of the right column.

## Pass an image to another workflow and run it

Pass a generated image to an image field of an open workflow and run that workflow. You can pass it to any image field in the selected tab, and to the image fields in App inputs of the other open tabs.

**Note:** When you click an item in the list, the run starts immediately without a confirmation.

1. Display the image you want to pass in the task details or the viewer. In the viewer, the icons appear when you point to the image
2. Click the "Run the workflow with this image" icon (two stacked squares with a right arrow) at the upper right of the image. A list of the fields that can receive the image opens. Each item is shown in the form `<tab name> - #<number> <node name>`
3. Click the item for the field that you want to pass the image to. The displayed tab stays the same, and the workflow runs in the tab that has that field

The image is used only for that run. The values entered in the receiving tab do not change.

**Tip:** For example, you can keep generating small images in a workflow that uses Preview Image, and pass only the images you choose to a workflow that upscales them or turns them into videos.

## Start a chat with an image as the avatar

Open a new chat with a generated image as the avatar.

1. Display the image you want to use as the avatar in the task details or the viewer. In the viewer, the icons appear when you point to the image
2. Click the "Start a new chat with this image as the avatar" icon (person with a +) at the upper right of the image. A new chat tab opens, and the avatar appears. The same image is also attached to the message box

The image is copied into this browser. Even if the image is deleted from ComfyUI, the avatar is not deleted.

**Tip:** Setting an image as the avatar does not, by itself, tell the LLM what is in the image. Along with the image attached to the message box, send a message that tells the LLM to reflect the contents of the image in the prompt ([Plan an outline and write long text](2-5-outline-writing.md)).

## Troubleshooting

- **If "Cannot open a separate window" appears**, the browser is blocking pop-ups. Allow pop-ups for the KisaraUI page, then click again
- **If you cannot click the "Save to the output folder" or "Start a new chat with this image as the avatar" button**, the image has been deleted from ComfyUI
- **If you cannot click "Run the workflow with this image"**, point to the icon to see the reason. If "No open workflow has an image field in its app inputs" appears, open the workflow that should receive the image in another tab, and add its image field to App inputs

## Related information

- To try passing an image to another workflow with a tour: [Upscale a generated image with another workflow](4-4-upscale-tour.md)
- To check images you generated before: [Look back at past runs](3-10-history.md)
- For the settings: [Settings](7-2-settings.md)
