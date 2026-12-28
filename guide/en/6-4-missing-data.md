# Chats or settings are missing

This page explains the causes and what to do when chats, settings, or tabs that you used before do not appear. KisaraUI saves data in this browser, so in most cases you have opened it in another browser, or the browser data was deleted ([Where your data is stored](5-1-where-data-is-stored.md)).

## What to check first

1. Check that you are using the same browser on the same PC as before. Data in this browser does not carry over to another browser or another PC
2. Open the "Storage" dialog and click "Chats" in the left column. The chats in this browser and the backups on ComfyUI are listed one by one ([Export, import, and clean up chats and data](5-2-export-import-cleanup.md))
3. To check the backups, connect to ComfyUI. If you are not connected, "Connect to ComfyUI to see the backups." appears

## A chat does not appear in the list

| Cause | What to do |
| --- | --- |
| You have not sent any messages in the chat | No action is needed. Chats with no messages are neither listed nor saved |
| You deleted the browser's site data, or the browser deleted it automatically | Chats in this browser cannot be restored. If you have a backup on ComfyUI or an exported file, restore them from it |
| The chat is only in a backup on ComfyUI | In the "Storage" dialog, click the icon (arrow turning left) that restores from the backup in the "Backup" column of the chat, then click "Apply" |
| You created it in another browser or on another PC | Export the chat in the environment where you created it, then click "Open from file" in this environment to import it |

## A chat cannot be opened

| Message | Cause | What to do |
| --- | --- | --- |
| "This chat is open in another browser tab. Close it there first." | The same chat can be open in only one browser tab | Close the chat tab in the browser tab that has the chat open |
| "This chat is saved in the ComfyUI at …. Connect to it to open the chat." | The chat is only in the user folder of the ComfyUI shown | Connect to that ComfyUI |
| "Could not read this chat from the ComfyUI at … (…)." | The chat could not be loaded from ComfyUI | Check the reason in the parentheses, then click "Reload" |
| "This chat was not found. It may have been deleted elsewhere." | The chat was deleted, for example in another browser tab | If there is a backup, restore it in the "Storage" dialog |
| "This chat is damaged and cannot be opened. Export it or clear it from the menu in the chat list." | The saved data of the chat cannot be loaded | Select "Export" from the menu in the chat list to save it to a file |

In a newly opened browser tab, chat tabs that are open in other browser tabs are not restored.

## Settings or changes are not saved

| Message | Cause | What to do |
| --- | --- | --- |
| "Could not save settings to this browser", "Could not save the open workflows to this browser", or "Could not save to this browser" | This browser does not have enough free space, or the browser settings do not allow saving. You can use the data while the page is open, but it is deleted when you reload the page | Delete data you do not need in the "Storage" dialog. Check that the browser settings allow this site to save data |
| "This chat could not be saved. It is kept only on this screen." | The chat could not be saved in this browser | If you need the chat, save it to a file with "Export" in the menu of the chat list |
| "… was changed in another tab" | You changed the same preset or dictionary in another browser tab. The changes in this browser tab are not saved | To save the contents of this browser tab, click "Overwrite with this tab's version". To use the contents of the other browser tab, close the notice and reload the page |
| "The temporary save of … was updated by another browser tab (…)" | While the KisaraUI page was closed, the contents of the same workflow tab were changed in another browser tab | Check that the contents of the displayed workflow are what you intended |

Settings changed in another browser tab are not applied to this browser tab until you reload the page.

## Generated images or results of runs do not appear

- **If you reloaded the page**, the displayed results of runs are cleared. If "Keep prompt history" is on, you can check past runs in the "History" tab of the right column ([Look back at past runs](3-10-history.md))
- **If the name of an image shows "(not on ComfyUI any more)"**, the image has been deleted from ComfyUI. Images in the Temp folder of ComfyUI are deleted when ComfyUI restarts
- **If the name of an image shows "(shown when connected to ComfyUI)"**, the image appears when you connect to ComfyUI

## "The screen could not be displayed" appears

If the data of an open workflow cannot be loaded, the same screen appears even after you reload the page.

**Important:** If you click "Clear saved tabs and reload", the open tabs and their order, and the workflows you are editing, are deleted. Workflows saved to the ComfyUI user folder or to files, and chats, are not deleted.

1. Click "Reload"
2. If the same screen appears, click "Export logs" to save the logs ([Report a problem](6-5-report-bug.md)), then click "Clear saved tabs and reload"

## If this does not solve the problem

- For how to save chats for the future, see [Export, import, and clean up chats and data](5-2-export-import-cleanup.md)
