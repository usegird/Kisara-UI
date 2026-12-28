# Group and hide nodes

When you put several nodes in one group, you can reorder them together and exclude them from runs together. This page also explains how to hide nodes that are not part of the run, and how to switch the display of subgraphs (several nodes combined into one node).

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- A workflow is open ([Open and save workflows](3-1-open-save-workflow.md))

## Select several nodes

1. In the card column, click the first card. A selection frame appears around the card
2. Hold down `Ctrl` (`⌘` on Mac) and click the cards you want to add. Click a card again to deselect it

Right-click any of the selected cards to open a menu that acts on all of them.

| Menu item | Action |
| --- | --- |
| Group | Puts the selected cards in one group |
| Clone | Adds cards with the same contents as the selected cards after the last selected card |
| Delete node | Deletes all the selected cards. The `Delete` key does the same |

## Create a group

1. Select the cards you want to group
2. Right-click any of the selected cards and click "Group". The selected cards are enclosed in one frame, and a tab with the group name appears at the upper left of the frame
3. Click the name on the tab, type a name for the group, and press `Enter`

In the Variables panel too, the outputs of the nodes in the same group are enclosed in a band of the same color.

![Two cards in a group. In both the card column and the Variables panel, the two nodes are enclosed in a frame of the same color](images/3-7-group-light.jpg)

**Important:** If you click "Delete group and members", all the cards in the group are deleted without a confirmation. If you delete them by mistake, press `Ctrl` + `Z` to restore them.

After you create a group, you can do the following.

| Purpose | What to do |
| --- | --- |
| Reorder the whole group | Drag the left end of the tab |
| Add a card to the group | Drag the card into the frame |
| Remove a card from the group | Drag the card out of the frame. A frame with no cards left is deleted |
| Create a group inside a group | Drag the left end of the group's tab into the frame of another group |
| Change the color | Right-click the tab and select a color from "Color" |
| Remove only the frame | Right-click the tab and click "Ungroup". The cards do not change |
| Delete the group with its cards | Right-click the tab and click "Delete group and members" |

## Bypass a node

A bypassed node does not run. If it has an input and an output of the same type, the input is passed to the output as is. A muted node does not run either, but its input is not passed to its output, so the nodes after it receive no input.

1. Right-click the card and select "Bypass" from "Mode"
2. Make sure that the name of the card has a strikethrough and that "Bypass" appears to its right

To return the node to normal, select "Normal" from "Mode".

To switch all the nodes in a group at once, right-click the tab of the group and click "Bypass all" or "Enable all". "Enable all" also returns muted nodes to normal.

## Hide nodes that are not part of the run

When you open a workflow, the following two kinds of nodes are not shown in the card column. To show or hide each kind, use the two buttons at the upper right of the card column.

| Button | Applies to |
| --- | --- |
| Show UI control nodes (horizontal lines with knobs) | Nodes that have no definition on the connected ComfyUI and are not connected to anything, such as nodes used to control the UI |
| Show unconnected nodes (sticky note) | Nodes that are not connected to anything, such as notes |

While the nodes are hidden, the icon of the button has a slash through it. The outputs of hidden nodes are still shown in the Variables panel.

## Show the nodes in a subgraph

A subgraph is shown as one card at first.

1. On the card of the subgraph, click the ">" icon to the right of the number. The nodes inside it appear indented below the card. Their numbers follow the number of the subgraph, as in `3.1`
2. To return to one card, click the downward-pointing icon in the same position

![An open subgraph. Below the "Hires. fix" card numbered 12, the cards numbered 12.1, 12.2, and 12.3 are enclosed in a frame](images/3-7-subgraph-light.jpg)

You can edit the cards inside in the same way as other cards. However, you cannot move cards or make connections between the inside and the outside. If the same subgraph is used in several places in the workflow, changes inside it apply to all of them. The number of places appears in the heading of the card in the form `×2`.

You can convert between groups and subgraphs.

| Conversion | What to do |
| --- | --- |
| From a group to a subgraph | Right-click the tab of the group and click "Convert to subgraph" |
| From a subgraph to a group | Right-click the card of the subgraph and click "Convert to group" |

## Related information

- To add, reorder, and delete one node, and to undo actions: [Add, reorder, and delete nodes](3-5-edit-nodes.md)
- How to read the Variables panel: [Connect nodes](3-6-connect-nodes.md)
