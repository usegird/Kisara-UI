# Where your data is stored

The data you create in KisaraUI is saved either in this browser or in the user folder of the connected ComfyUI. The type of data determines which one is used.

The ComfyUI user folder is where ComfyUI saves the files of each user. KisaraUI writes only to the `kisara` folder in it and to the `workflows` folder, where workflows are saved.

**Note:** This page describes how KisaraUI works at present. It may change without notice.

## Types of data and where they are saved

| Data | Where it is saved | When it is deleted |
| --- | --- | --- |
| Settings such as server addresses, display, and language, and the record of your agreement | In this browser | When you delete the browser's site data |
| The open tabs and their order, and the workflows you are editing | In this browser | When you close the tab, or delete the browser's site data |
| Chats, presets, system prompt templates, additional dictionaries, and avatars | In this browser. If "Save copies to ComfyUI" is on, also in the `kisara` folder of the ComfyUI user folder | When you delete them in a list (backups on ComfyUI are not deleted), or delete the browser's site data |
| Images and files attached to chats | In this browser, only while the browser tab is open. Not included in backups on ComfyUI or exported files | When you summarize the chat (the images and files of the summarized messages), delete the chat, or close the browser tab |
| Workflows | When you save them, in the `workflows` folder of the ComfyUI user folder or in a file | When you delete them yourself |
| Records of runs | In the `kisara/history` folder of the ComfyUI user folder, only when "Keep prompt history" is on | When you delete them in the "History" tab, when the number of runs in one session exceeds the limit (from the oldest run), or when you delete them in the "Storage" dialog |
| Model notes, styles, and tag dictionaries | In the `kisara` folder of the ComfyUI user folder | When you delete them in the "Storage" dialog |
| Generated images | In the Temp folder or the output folder of ComfyUI. KisaraUI does not save images | Images in the Temp folder: when ComfyUI restarts |
| API key | Held by a window separate from KisaraUI itself. Not saved in browser storage | When you close the browser tab |
| Chats in the LLM pane of an image generation tab (the area in the right column for chatting with the LLM) | Not saved | When you close the tab or reload the page |
| Logs | Not saved (kept only while the page is open) | When you reload the page |

To see what is saved in this browser, open the "Storage" dialog, which shows the number and size of items for each type ([Export, import, and clean up chats and data](5-2-export-import-cleanup.md)).

## Data that leaves the browser

KisaraUI sends data directly from the browser to the servers you specify.

| Destination | What is sent | Actions that send it |
| --- | --- | --- |
| The LLM server | The contents of the chat, the prompt composition, the generation settings, and the API key | Sending a message, summarizing, remembering, planning an outline, and so on |
| ComfyUI | The workflow and the values you entered, uploaded images, and data saved in the user folder | Running, saving, choosing images, and so on |
| The distributor of the embedding model | The request to download the model | Turning on similarity |

Logs are not sent automatically. They reach others only if you save them to a file with the "Export logs" dialog and send the file yourself ([Report a problem](6-5-report-bug.md)).

For how personal information is handled, see the Privacy Policy. You can open it from "Terms and notices" in the "Settings" tab of the right column.

## Before you use it

- **Data in this browser does not carry over to another browser or another PC.** To use it in another environment, restore it from exported files or from backups on ComfyUI
- **If you delete the browser's site data, all the data in this browser is deleted.** Export the chats you need before you delete it
- **The browser may delete data automatically when free space runs low.** This applies if "Overview" in the "Storage" dialog shows "The browser may clear this data automatically when space runs low."
- **On a shared ComfyUI, its administrator and other users may be able to read the data in the user folder.** Turn on "Save copies to ComfyUI" only with a ComfyUI that you alone use
- **Data in the ComfyUI user folder is not deleted when you delete the browser's site data.** When you no longer need it, delete it in the "Storage" dialog

## Related information

- [Export, import, and clean up chats and data](5-2-export-import-cleanup.md)
- [Chats or settings are missing](6-4-missing-data.md)
