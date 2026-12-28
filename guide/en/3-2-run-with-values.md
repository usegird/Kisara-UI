# Change values and run

Change values such as the prompt and the model, and run the workflow. You can also interrupt a running task, and run the workflow repeatedly until you stop it.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- A workflow is open ([Open and save workflows](3-1-open-save-workflow.md))

## Change values

Change values in App inputs in the left column, or on the cards in the card column. App inputs are the inputs you change often, taken from the cards and placed in the left column.

1. In the left column, click the field of the input you want to change
2. Enter a value. For a field with options, select a value from the list

An App inputs field in which you have not entered a value shows the value of the card in dim text. If you run the workflow in this state, the value of the card is used as is.

For an input that is not in App inputs, find the card of its node in the card column and change the value in the field on the card. You can add inputs that you change often to App inputs ([Add an item to App inputs](#add-an-item-to-app-inputs)).

## Run the workflow

1. Click "Run" in the Run panel, which is at first the box at the bottom of the App inputs column

A task card is added to the "Tasks" tab in the right column, and the image appears when the generation is complete ([Check progress and results](3-8-progress-results.md)).

While a task is running, the button shows "Queue" instead. If you click "Queue", a task is added to the queue (the tasks waiting to run), and it runs after the running task is complete.

## Interrupt a task

1. Click the "Tasks" tab in the right column
2. Point to the card of the running task. The "Interrupt" icon (square) appears at the upper right of the card
3. Click the "Interrupt" icon

Only that task stops. To cancel a task that is waiting to run, point to its card and click the "Remove from queue" icon (×) that appears at the upper right. No confirmation appears.

## Run repeatedly

**Important:** Repeated runs continue until you stop them. Stop them before you step away from your PC.

1. Click the "Run repeatedly" icon (two circular arrows) at the right end of the "Run" button

The repeated runs start, and the icon rotates. "Repeating" and the number of runs appear at the top of the "Tasks" tab. Each time the ComfyUI queue becomes empty, KisaraUI sends the next run. Values that are set to change with each generation, such as seed, change for each run, so each result is different.

![The screen during the sixth of the repeated runs. "Repeating Run 6" is shown at the top of the "Tasks" tab, with the running task and the completed tasks below it](images/3-2-repeat-light.jpg)

To stop, click the spinning icon (it changes to ■ when you point to it), or click "Stop repeating" in the "Tasks" tab. The running task continues until it is complete. To stop the running task too, follow the steps in "Interrupt a task".

Repeated runs stop automatically after 5 failures in a row, after 1000 runs, when you close the tab in which they are running, or when you reload the page ([How sending and runs stop automatically](5-3-guards.md)).

## Add an item to App inputs

1. In the card column, find the card that has the input you want to add
2. Click the icon (square with a divided top and left) to the left of the parameter name

A field for that input is added to the left column. Items added from the same card are grouped in one box, with the sequence number and the node name at its upper left.

| Purpose | What to do |
| --- | --- |
| Reorder items | Drag an item |
| Change the width of an item | Drag the right border of the field |
| Change the height of a multi-line field | Drag the bottom border of the field |
| Copy the value of the card to a multi-line field | Click the icon (left arrow to a vertical line) in the heading of the field |
| Remove all the items in a box from App inputs | Click × at the upper right of the box. The values of the card are not deleted |
| Undo a change to a value | Press `Ctrl` + `Z` outside the input fields |

**Note:** An input that you have added to App inputs cannot be edited on the card. Edit it in the left column. If you connect the output of another node to an input, the input is removed from App inputs.

## Troubleshooting

- **If the button shows "Connect"**, you are not connected to ComfyUI. Click "Connect" and connect again in the "Connect to ComfyUI" dialog
- **If the "Some nodes cannot be processed" dialog appears**, custom nodes that the workflow uses are not installed on ComfyUI. Click "Bypass and run" to run the workflow and skip (bypass) those nodes
- **If the run fails**, the "Errors" tab in the right column shows the cause for each node ([Runs fail, do not finish, or show errors](6-3-run-errors.md))
- **If the time taken is 0.0 seconds and the same image as before appears**, the run is exactly the same as the previous one, so ComfyUI returned the previous result. Change a value and run again to generate a new image

## Related information

- [Choose models, LoRAs, and images](3-3-pick-model-lora-image.md)
- [Write prompts](3-4-write-prompt.md)
- [How sending and runs stop automatically](5-3-guards.md)
- [Look back at past runs](3-10-history.md)
