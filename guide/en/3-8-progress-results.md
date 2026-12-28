# Check progress and results

Check the progress of a workflow that you ran, and the details of completed tasks. One run is called a "task". Tasks appear as cards in the "Tasks" tab of the right column.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- You have run a workflow ([Change values and run](3-2-run-with-values.md))

## Check the progress

1. Click the "Tasks" tab in the right column. The cards of the tasks you ran are shown newest first
2. Check the progress on the card of the running task

The card shows the last generated image, the number of completed nodes and the total (in the form `3/12`), the node being processed, the elapsed time in seconds, and a progress bar.

![The "Tasks" tab in the right column. The card of the running task shows the number of completed nodes, the node being processed, and a progress bar, with the cards of completed tasks below it](images/3-8-running-light.jpg)

The "Tasks" tab shows the tasks that were run from this browser tab. Tasks run from other browser tabs or the ComfyUI screen do not appear as cards. While such tasks are running or waiting, the counts appear above the cards, as in "Other runs: 1 running, 2 waiting".

To stop a task, see [Change values and run](3-2-run-with-values.md).

## Check the details of a task

1. In the "Tasks" tab, click a task card anywhere except on its image. The task details open to the right of the App inputs column
2. On the left, check what was run. The generated images are shown on the right, newest first

| Heading on the left | Details |
| --- | --- |
| Models, LoRAs, and others | The model files that were used |
| Prompts | The prompts that were run, and the nodes in which they were entered. Divided into "Positive" and "Negative" |
| Output text | The text returned by nodes that output text. Not shown if there is no such node |
| Run order, duration, and settings | The time each node took, and settings such as seed and steps |

![Task details. The model, prompts, run order, and durations are on the left, and the generated image is on the right](images/3-8-task-detail-light.jpg)

To move to the next or previous task, use `<` and `>` in the heading, or the `←` and `→` keys. `←` moves to the newer task. If you turn on the "Follow new tasks" icon (stars), the details switch to each task when it is complete. This is off by default.

**Note:** The time each node took is shown only for tasks that were run while KisaraUI was open.

## Troubleshooting

- **If the border and number of a task card are red**, click the card to open the task details. They show the node that stopped and the error. For what to do, see [Runs fail, do not finish, or show errors](6-3-run-errors.md)

## Related information

- [Look back at past runs](3-10-history.md)
- To view images at a larger size and save them: [View, save, and reuse generated images](3-9-view-save-images.md)
