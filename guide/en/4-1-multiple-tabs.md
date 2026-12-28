# Work with multiple tabs

You can open chats and workflows in separate tabs and switch between them as you work. This page explains how to add, rename, reorder, and close tabs. The tabs here are the ones at the top of the KisaraUI screen, not browser tabs.

## Types of tabs

| Type | What one tab opens |
| --- | --- |
| Chat tab | One chat |
| Image generation tab | One workflow |

You specify which ComfyUI to connect to in each image generation tab. If another tab is connected to a ComfyUI, its URL is listed in the "Connect to ComfyUI" dialog, and you can click it to switch to the same one.

The "Tasks" tab in the right column shows the same contents even when you switch between image generation tabs.

## Add a tab

1. To add a chat tab, click the "+" at the left end of the row of tabs. An empty chat tab opens at the left end
2. To add an image generation tab, click the "+" at the right end of the row of tabs. A tab with no open workflow opens and shows the cards for opening a workflow

**Note:** If "Keep chat tabs on the left" is off in the settings, there is only one "+", to the right of the row of tabs. Click it to show a list of types, then select "Chat" or "Image generation".

## Switch tabs

1. Click a tab. Its contents appear

The following symbols and icons appear on tabs.

| Symbol | Meaning |
| --- | --- |
| ` *` after the name | There are unsaved edits |
| Spinning icon after the name | In a chat tab, a reply is being received. In an image generation tab, a run started from that tab is in progress |

## Rename a tab

1. Double-click the tab. Its name becomes editable
2. Enter a name

The name of an image generation tab is used as the file name when you save or export the workflow. Tabs that you have not named show "Untitled".

## Reorder tabs

1. Drag a tab left or right

You can also move a tab from its menu. Right-click the tab, or select it with the keyboard and press `Shift` + `F10`, to open the menu, then select "Move left" or "Move right".

When "Keep chat tabs on the left" is on (the default), chat tabs are placed to the left of image generation tabs. In this case, you cannot move a tab across the boundary between them.

## Close a tab

**Important:** When you close an image generation tab, any changes to the workflow that you have saved neither to the ComfyUI user folder nor to a file are deleted. The chat in the LLM pane of that tab and any proposed changes you have not confirmed are deleted too.

1. Right-click the tab. A menu opens
2. Click "Close"

You can also close the selected tab by pressing `Delete`. If there are unsaved edits, "Your changes are not saved. Close anyway?" appears. When you close the last tab, one empty tab appears.

Closing a chat tab does not delete the chat. You can open it again from the chat list in the left column.

**Important:** "Delete" in the menu of a chat tab does not just close the tab. It deletes the chat itself. If you confirm the deletion in the "Delete this chat?" dialog, the chat cannot be restored.

## When you have many tabs

- **If the tabs do not fit on one row**, scroll the row of tabs left or right. If you turn on "Wrap tabs that do not fit onto more rows" in the settings, the tabs continue on the next row instead
- **If "More than 20 tabs are open" appears**, close the tabs you are not using. With many tabs open, KisaraUI takes longer to display the screen and to save. You can continue working while this notice is displayed

"Keep chat tabs on the left" and "Wrap tabs that do not fit onto more rows" are under "Tab layout" in the "Settings" tab of the right column.

## Related information

- [Continue and organize chats](2-1-continue-organize-chat.md)
- [Upscale a generated image with another workflow](4-4-upscale-tour.md)
- [Open and save workflows](3-1-open-save-workflow.md)
- [Settings](7-2-settings.md)
