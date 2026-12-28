# Change the screen layout

Change the column widths and zoom of the workflow screen, the position of the right column, and how dialogs are displayed. Your changes are saved in this browser, and the screen looks the same the next time you open it.

## Prerequisites

- A workflow is open ([Open and save workflows](3-1-open-save-workflow.md))

## Change the width of a column

From left to right, the workflow screen shows the App inputs column, the card column, and the Variables panel. Each column scrolls vertically on its own.

1. Point to the right edge of a column. A thin line appears at the boundary
2. Drag the line left or right. The width of the column to the left of the line changes

You can change the space between columns in the same way. Point to the right edge of the space and drag the line that appears.

When you widen a column, the columns to its right do not become narrower but move to the right. To see a column that does not fit on the screen, scroll the screen horizontally or narrow the columns to its left. You can also scroll the screen horizontally by dragging an area that has no cards or input fields.

## Change the zoom of a column

You can display the App inputs column, the card column, and the Variables panel at different zoom levels. Changing the zoom does not change the width of the column.

1. Point to the column whose zoom you want to change
2. Do one of the following

| Action | Result |
| --- | --- |
| Turn the mouse wheel while holding down `Ctrl` | Changes the zoom by one step |
| `Alt` + `+` | Zooms in by one step |
| `Alt` + `-` | Zooms out by one step |
| `Ctrl` + `0` | Returns to 100% |

The zoom ranges from 40% to 200% in steps of 20%.

**Note:** When you use the keys, the column that you clicked and selected takes priority over the column you are pointing to. If nothing happens after you click the right column or elsewhere, click a blank area of the column whose zoom you want to change, then press the keys.

If you do the same while pointing to a dialog, the zoom inside the dialog changes instead of the column. The zoom of a dialog is not saved and returns to 100% when you close the dialog.

## Change the position of the right column

You can place the right column, which has the "Tasks", "History", "Errors", and "Settings" tabs, at the right or the bottom of the screen.

1. Click the "Move to bottom" icon (square with a divided bottom) at the lower right corner of the right column. The right column appears as a wide band at the bottom of the screen
2. To move it back to the right, click the "Move to right" icon (square with a divided right side) at the upper right corner of the band

To change the width of the right column, drag its left edge. To change the height of the band at the bottom, drag the line at its top.

While you are not using the right column, you can collapse it to a narrow column of icons.

1. Click the "Unpin (collapse to icons)" icon (pin) in the right column. The right column becomes a column with only the tab icons
2. Click the icon of the tab you want to show: a checklist for "Tasks", a clock for "History", a ! in a circle for "Errors", and a gear for "Settings". The contents of the tab appear over the screen. Click outside them or press `Esc` to close them
3. To return to the original column, click the "Pin open" icon (pin) in the column that appears over the screen

Running tasks and repeated runs continue while the column is collapsed.

## Change how dialogs are displayed

Dialogs such as the task details can be displayed in two ways.

| Display | Where it appears | Features |
| --- | --- | --- |
| Docked | The whole area to the right of the App inputs column (the right column is covered too) | Does not cover the App inputs column, so you can change values and run while you check the results. Only one can be displayed at a time |
| Floating | Over the screen | You can move it by dragging its heading, and resize it by dragging its edges and corners. Several can be displayed at the same time |

1. Click the icon to the left of × at the right end of the dialog heading. The icon is "Float" (arrow leaving a square) when the dialog is docked, and "Dock" (square with a divided top and left) when it is floating
2. Make sure that the display has changed. The display you choose, and the position and size of a floating dialog, are saved for each type of dialog

The viewer cannot float. Instead, you can show it in a separate browser window with the "Open in a separate window" icon (arrow leaving a square).

## Use KisaraUI on a narrow screen

If the display area is less than 768px wide, the three columns are shown together in one area.

- When you scroll the screen vertically or horizontally, the three columns move together. If you scroll vertically over the App inputs column or the Variables panel, only that column moves
- The three columns share one zoom level. Change it with the "Zoom in" (magnifying glass with a +) and "Zoom out" (magnifying glass with a −) icons at the lower right of the screen
- The widths of the columns are set automatically and cannot be changed
- Docked dialogs take up the full width of the screen

On a touch device, to reorder cards or drag connections, press and hold the item before you move it. If you move it without holding, the screen scrolls.

## Troubleshooting

- **If the whole page zooms when you use `Ctrl` and the wheel**, the pointer is over the right column or the row of tabs at the top of the screen. Point to a column or a dialog first
- **If the "Move to bottom" icon does not appear**, a chat tab is displayed. In a chat tab, the right column is fixed on the right

## Related information

- For the names of the parts: [Names of the screen parts](7-1-screen-parts.md)
- For a list of keys: [Keys and commands](7-3-keys-commands.md)
- For the settings that are saved and where they are saved: [Where your data is stored](5-1-where-data-is-stored.md)
