# Runs fail, do not finish, or show errors

If you cannot run a workflow, or if a run ends in an error, the "Errors" tab in the right column shows the cause for each node. This page explains the cause and what to do for each message.

## What to check first

![The "Errors" tab in the right column of a screen with a workflow open. Models that were not found and nodes with no definition are shown on a card for each node. The "Find with ComfyUI-Manager" button is at the top](images/6-3-errors-tab-light.jpg)

1. Click the "Errors" tab in the right column. The tab shows the number of items
2. Click the name of the node in the heading of a card. The card column moves to the card of that node
3. Find the message shown on the card among the headings on this page

The "Errors" tab shows both the causes that prevent a run (failures) and the things to check that do not prevent it (warnings). To close one item, point to its card and click the × that appears.

## "Some nodes cannot be processed"

The workflow uses custom nodes (extensions that you add to ComfyUI) that are not installed on the connected ComfyUI. The "Errors" tab shows "Node definition not found: …".

- **To run without those nodes**, click "Bypass and run". The workflow runs and skips (bypasses) those nodes, so their features are not applied
- **To install the custom nodes**, follow these steps

**Important:** Installing adds files to the ComfyUI server. When ComfyUI restarts, running and waiting tasks stop, and other people who use that ComfyUI are disconnected too.

1. In the "Errors" tab, click "Find with ComfyUI-Manager". The packs that contain the missing nodes appear
2. Click "Install" on the pack you want to install, read the confirmation, and proceed
3. When "Installed (restart to use)" appears, click "Restart ComfyUI"
4. After KisaraUI reconnects, click "Reload node definitions"

If "ComfyUI-Manager is not installed on the connected ComfyUI. Install the missing node packs yourself." appears, install the custom nodes on ComfyUI by following the instructions of their distributor.

## "… was not found on the connected ComfyUI"

The connected ComfyUI does not have the model file that the workflow specifies.

- If a source is shown, click "Open download page" to get the file, and put it in the folder shown in "Put it in: models/…/"
- After you put it there, click the field of that model to open the selection screen, click the icon that reloads the list (such as "Reload Model list"; two circular arrows), then select the model
- To use another model, select it in the field of that model

## "The connected ComfyUI has this model under another name: …"

The connected ComfyUI has a file with the same name in another folder.

- In the field of that model, select the model with the name shown

## "Not found in the root folder, so changed to …"

The file specified in the field was not in the list, and there was exactly one file with the same name in another folder, so KisaraUI changed the value of the field. This does not affect the run. To undo the change, press `Ctrl` + `Z`.

## "… keeps its values in the extension's UI, so they cannot be sent as they are. It can be converted to standard nodes."

This custom node keeps its values in the ComfyUI user interface, so KisaraUI cannot send them.

- Click "Convert to standard nodes". The node is replaced with standard ComfyUI nodes that do the same thing. Information that only the custom node holds is not carried over. You can undo the conversion with `Ctrl` + `Z`

## "Not accepted: …"

ComfyUI validated the workflow that was sent and rejected it. The reason returned by ComfyUI appears after the colon.

- If the card shows the name of a node, check the input values and connections of that node
- If the reason includes the name of a model, its source and the folder to put it in are shown. Follow the same steps as for "… was not found on the connected ComfyUI"

## "ComfyUI rejected the run from this page (403)."

A launch option of ComfyUI is missing. See [Cannot connect to ComfyUI](6-2-comfyui-connection.md).

## "An error occurred while running the node"

A ComfyUI node returned an error during the run.

- Check the error shown in the "Errors" tab and the output of the ComfyUI console
- If the cause is on the ComfyUI side, such as insufficient memory or slow generation, see [ComfyUI troubleshooting](https://docs.comfy.org/troubleshooting/overview) and the documentation of the custom node

## "Status unknown: …"

KisaraUI could not confirm the result of a run that was sent. The run has not necessarily failed.

- Check that ComfyUI is running, click the connection status in the "Settings" tab of the right column, then click "Connect". After KisaraUI reconnects, if the ComfyUI history has the result, the task shows that result instead

## The run does not finish

- If the task shows a message such as "Retry (4/10)", KisaraUI is trying to reconnect. Check that ComfyUI is running
- If the "Run" button shows "Connect", you are not connected to ComfyUI. See [Cannot connect to ComfyUI](6-2-comfyui-connection.md)
- If other runs are ahead in the queue, your run starts after they are complete. Check the queue in the "Tasks" tab of the right column
- If repeated runs stopped, see [How sending and runs stop automatically](5-3-guards.md)

## If this does not solve the problem

- Open and run the same workflow on the ComfyUI screen, and check whether the same error occurs. If it does, the problem is in ComfyUI or the custom nodes
- If it occurs only in KisaraUI, you can report it by following [Report a problem](6-5-report-bug.md)
