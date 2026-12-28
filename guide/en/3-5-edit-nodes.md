# Add, reorder, and delete nodes

In the card column, add, reorder, and delete the nodes of a workflow. This page also explains how to change the comment and settings of a node, and how to undo actions.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- A workflow is open ([Open and save workflows](3-1-open-save-workflow.md))

## Add a node

1. Depending on where you want to add the node, click one of the places in the following table. The node search dialog opens

| Where to add | What to click | Connection |
| --- | --- | --- |
| End of the column | "Add node" at the end of the column | Not connected |
| Between two cards | The ⊕ that appears when you point to the gap between the cards | Not connected |
| After an output | The triangle of an output on a card | Connects that output to an input of the added node |
| Before an input | The triangle on an input row of a card | Connects an output of the added node to that input. If the input already has a connection, the node is inserted into it |
| In the middle of a line | The ⊕ at the center of the line | Inserts the node into that connection |

2. Type part of the name of the node in the "Search by node name" field
3. Select the node you want to add from the list of results. Point to a result to see a preview of the card of that node

The card of the node is added to the column. If two or more inputs or outputs can be connected, the "Where should it connect?" dialog appears. Choose the target there.

![The node search dialog opened from a LATENT output. LATENT is selected in "Input". Categories are on the left, the list of results is in the center, and a preview of the card of the node under the pointer is on the right](images/3-5-node-search-light.jpg)

You can also narrow down the results in the following ways. If you opened the search from the triangle of an output or input, only the nodes that can be connected to that type are shown from the start.

| Filter | Details |
| --- | --- |
| Categories on the left | "Frequently used", "In use", "All", and the node categories |
| Input and Output | Nodes that accept that type, and nodes that output that type |
| Include * | Whether to include nodes that have an input or an output that can be connected to any type |

**Note:** After you add custom nodes to ComfyUI, click the "Reload node definitions" icon (two circular arrows) in the node search dialog. The added nodes then appear in the results.

To add a copy of a node, right-click the card of the node and click "Clone". You can also select the card and press `Ctrl` + `C`, then `Ctrl` + `V`.

## Reorder nodes

1. Drag the handle at the left end of the card heading to where you want to move the card

With the keyboard, move the focus to the handle, press `Space` or `Enter`, move the card with the arrow keys, and press `Space` or `Enter` again. Press `Esc` to return the card to its original position.

To rearrange the whole workflow in processing order, click the "Sort by execution order" icon (down arrow with horizontal lines) at the upper right of the card column, and click "Sort" in the confirmation.

**Note:** The order of the cards corresponds to the horizontal positions of the nodes on the ComfyUI screen. If you reorder the cards, the positions of the nodes on the ComfyUI screen change too.

## Change comments and settings

| Purpose | What to do |
| --- | --- |
| Write a comment | Click to the right of the node name in the heading, type the comment, and press `Enter`. On the ComfyUI screen, the comment appears as the title of the node |
| Collapse a card | Click the sequence number in the heading |
| Change the position, size, or pinning | Right-click the card, click "Settings…", and change `x`, `y`, "Width", "Height", or "Pinned" |
| Change the color | Right-click the card and select a color from "Color" |
| Change whether the node runs | Right-click the card and select "Normal", "Bypass", or "Mute" from "Mode" ([Group and hide nodes](3-7-group-hide-nodes.md)) |

## Delete a node

**Important:** Nodes are deleted without a confirmation. You can restore a deleted node as described in the next section.

1. Right-click the card of the node you want to delete
2. Click "Delete node"

The card is deleted from the column. The nodes before and after the deleted node are reconnected if their types match. Items added to App inputs from that node are deleted too.

To delete several cards, hold down `Ctrl` and click the cards to select them, then press `Delete` outside the input fields.

## Undo actions

| Action | Keys |
| --- | --- |
| Undo | `Ctrl` + `Z` (`⌘` + `Z` on Mac) |
| Redo | `Ctrl` + `Y` or `Ctrl` + `Shift` + `Z` |

Undo reverses actions on the workflow one at a time, starting with the most recent: adding and deleting nodes, changing values, comments, connections, order, and groups, changing App inputs, and so on. You can undo up to 100 actions.

Inside an input field, `Ctrl` + `Z` works differently, as follows.

- **Multi-line fields**: Undoes the text you typed. If you press `Ctrl` + `Z` outside the field after your input has been applied, the whole applied change is undone at once
- **Single-line fields**: While you are typing, undoes what you typed. Otherwise, undoes the last action

The undo history is deleted when you reload the browser tab.

## Troubleshooting

- **If the added node was not connected**, it has no input or output of a matching type. You can change connections later ([Connect nodes](3-6-connect-nodes.md))

## Related information

- [Connect nodes](3-6-connect-nodes.md)
- [Keys and commands](7-3-keys-commands.md)
- [Edit a workflow with an LLM](4-3-edit-workflow-with-llm.md)
