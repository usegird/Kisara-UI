# Export, import, and clean up chats and data

Export a chat to a file, and import it in another browser or on another PC. You can also back up chats, presets, and so on to the ComfyUI user folder, and check and delete saved data in the "Storage" dialog.

## Prerequisites

- A chat tab is open ([Start your first chat](1-4-first-chat.md))
- To back up to ComfyUI or restore from a backup: you are connected to ComfyUI

## Export a chat

1. In the chat list in the left column of a chat tab, point to the row of the chat you want to export. The menu icon (three dots in a row) appears at the right end of the row
2. Click the menu icon and select "Export"

One chat is saved to one file. The file includes the messages, candidates, prompt composition, persona, and the chat's own additional dictionaries. It does not include the API key, connection profiles, model, generation settings, or system prompt.

## Import a chat

1. Click "Open from file" above the chat list
2. Select the chat file

The imported chats are saved in this browser as new chats, and the first one opens. If you import the same file twice, you get two chats with the same contents.

| File format | What is imported |
| --- | --- |
| A chat exported from KisaraUI | The same chat as when it was exported |
| `conversations.json` in an export from ChatGPT or Claude | All the chats. If it is a ZIP file, extract it first, then select `conversations.json` in it |

From chats of other products, `system` messages, tool calls, images, attachments, the model, and the generation settings are not imported. You can import files of up to 512 MB.

## Back up to ComfyUI

**Important:** Backups are saved in the `kisara` folder of the user folder of the connected ComfyUI. On a shared ComfyUI, its administrator and other users may be able to read the backups.

1. Click the "Settings" tab in the right column of a chat tab
2. Turn on "Save copies to ComfyUI" under "Backup". The "Write backups to ComfyUI?" dialog appears
3. Read it, then click "Turn on"

While this is on, each time you change a chat, preset, system prompt template, additional dictionary, or avatar, that item is saved to the ComfyUI user folder if you are connected to ComfyUI. For a chat that has a backup, an icon appears to the right of its name in the chat list. Stacked layers mean that the chat is both in this browser and in a backup, and a server means that it is only in a backup.

## Restore from a backup

1. In the "Settings" tab in the right column of a chat tab, click "> See storage" under "Browser data". The "Storage" dialog opens
2. In the left column, click the type of data you want to restore, such as "Chats" or "Presets"
3. In the "Backup" column of the row you want to restore, click the icon (arrow turning left) that restores it from the backup
4. Click "Apply"
5. If "Reload page" appears, click it. After the page reloads, the restored data appears on the screen

If the browser has the same data and the copy in the browser is newer, the data is not restored.

## Check and delete saved data

**Important:** Data that you delete in the "Storage" dialog cannot be restored. Export the data you need first.

1. Open the "Storage" dialog. In an image generation tab, click "Manage storage" in the "Settings" tab of the right column
2. Click "Overview" in the left column. The dialog shows the number and size of items for each type, and the usage and limit of this site
3. In the left column, click the type of data you want to delete
4. Click the delete icon (trash can) of the row you want to delete. The row gets a strikethrough. At this point, it is not deleted yet
5. Click "Apply". The data with a strikethrough is deleted

| Action | Details |
| --- | --- |
| Export | Saves the data of the selected type to one file (`.jsonl.gz`). Available for "Chats", "Presets", "System templates", "Additional dictionaries", "localStorage", and "sessionStorage" |
| Open file | Opens a file saved with "Export" and shows it in the backup column. You can restore from it in the same way as from a backup |
| Delete all | Marks all the rows of the selected type for deletion |
| Back up | Backs up that item to the ComfyUI user folder immediately |

Deleting data in the browser does not delete the backups on ComfyUI. Deleting backups does not delete the data in the browser.

## Clean up old backups

If "Tidy up old data" appears in the chat list, ComfyUI has backups whose original data is not in the browser and that were last changed 30 or more days ago.

**Important:** Deleted backups cannot be restored. The original data is not in the browser, so you cannot recover the data after you delete the backup.

1. Click "Tidy up old data". "ComfyUI backups" in the "Storage" dialog opens, and the backups are listed under "Cleanup"
2. Click the delete icon (trash can) of the backups you want to delete. To delete them all, click "Delete all"
3. Click "Apply"

## Related information

- [Where your data is stored](5-1-where-data-is-stored.md)
- [Chats or settings are missing](6-4-missing-data.md)
- To save and export workflows: [Open and save workflows](3-1-open-save-workflow.md)
