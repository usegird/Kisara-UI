# Connect nodes

Connect the output of a node to the input of another node. You can see what an input is connected to from the chip on its row, and from the Variables panel to the right of the card column.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- A workflow is open ([Open and save workflows](3-1-open-save-workflow.md))

## Parts that show connections

KisaraUI shows each node as a card and stacks the cards vertically. The following parts show the connections between cards.

| Part | Where | Details |
| --- | --- | --- |
| Outputs | Bottom of a card | The names of the outputs of the node. The text of unconnected outputs is dimmed |
| Output anchor | Lower right of a card | The point where the lines to the Variables panel start. There is only one, regardless of the number of outputs |
| Variables panel | Right of the card column | A column with the outputs of all nodes, in the same order as the cards |
| Variable box | In the Variables panel | The box for one output. Shows the name of the output and an indication of the entered value |
| Chip | Input row | The name of the source output, shown instead of the value field on the row of a connected input |
| Connection line | Over the columns | A curve that joins an output and an input. Its color shows the type of the output |

When both the output and the input are on the screen, the connection line passes to the right of the cards and joins them directly. When one of them is off the screen, a dashed line runs from the output anchor to the variable box, and a solid line with an arrow runs from the variable box to the input row.

## Connect an output to an input

1. At the bottom of the source card, drag the name of the output. If the source card is off the screen, drag the variable box of that output in the Variables panel
2. Move it over an input row of the target card. A frame appears on rows that can be connected
3. Release it while the frame is displayed. A chip appears on the input row, and a connection line appears

You can connect them when the type of the output matches the type of the input. No frame appears on rows whose type does not match, and releasing there does not connect them.

You can also connect to rows of text, number, and option parameters. When connected, the row shows a chip instead of the value field and receives the value of the source output.

**Tip:** If you drag close to the top or bottom edge of a column, that column scrolls.

To connect the same output to another input as well, drag the chip on the connected input row to the other input row. The connection of the original row does not change.

## Change a connection

1. Drag another output over the connected input row
2. Release it while the frame is displayed. The previous connection is removed and replaced with the new output

## Delete a connection

You can delete a connection in the following ways.

| Method | What to do |
| --- | --- |
| From the chip | Point to the chip on the input row and click the "Disconnect" button (×) that appears at its right end |
| From the menu of the connection line | Right-click the connection line and click "Delete connection". If it is a dashed line that leads from one output to several inputs, all of its connections are deleted |
| With the keyboard | Click a connection line that passes to the right of the cards to select it, then press `Delete` |

## Show the source card

- Double-click the chip on an input row to bring the source card to the top of the card column
- In the Variables panel, double-click the heading above the outputs of a card to bring that card to the top of the card column
- Click a connection line between the Variables panel and a card to scroll the Variables panel and the card column until the line is horizontal

## Troubleshooting

- **If the connection line from a variable box to an input row does not appear**, the target card is above the visible part of the card column. Turn on "Also show lines to passed nodes" in the "Settings" tab of the right column to show such lines too
- **If the Variables panel does not line up with the cards**, you have scrolled the Variables panel. Scroll the card column to the same position, and the Variables panel scrolls together with the card column again

## Related information

- [Group and hide nodes](3-7-group-hide-nodes.md)
- To add a node in the middle of a connection line or after an output: [Add, reorder, and delete nodes](3-5-edit-nodes.md)
- For the names of the parts: [Names of the screen parts](7-1-screen-parts.md)
