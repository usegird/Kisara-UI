# Report a problem

Create a file to attach to a problem report (diagnostics file) with the "Export logs" dialog. KisaraUI does not send the logs anywhere. You provide the file yourself through the contact form.

## Prerequisites

- The page where the problem occurred is still open and has not been reloaded. Logs are kept only while the page is open and are cleared when you reload it
- You have checked that [Find by symptom](6-0-find-by-symptom.md) does not solve the problem

## Record detailed logs

By default, only errors are recorded. If you can reproduce the problem, record more before you reproduce it. The file then also includes what happened before and after the error.

1. Click the "Settings" tab in the right column. For a problem with chats, do this in a chat tab. For a problem with image generation, do this in an image generation tab
2. Select "Info" or "Debug" in "Log level"
3. Repeat the action that causes the problem

| Log level | What is recorded |
| --- | --- |
| Error (default) | Errors that occurred |
| Warning | In addition to the above, the causes of connection failures, reconnections, and the reasons runs were rejected |
| Info | In addition to the above, changes in the connection status, the results of requests, and screen changes |
| Debug | In addition to the above, a record of each notification, and the opening and closing of dialogs |

"Debug" returns to "Warning" when you reload the page.

## Export the diagnostics file

**Important:** The diagnostics file includes the type of your browser, some of your settings, and the URLs you connect to. Check the contents in "Content of the file" before you export it.

1. Click "> Export logs" under "Log level" in the "Settings" tab. The "Export logs" dialog opens
2. In "Included in the file", review the items to include in the file. Clear the checkboxes of items you do not want to include. You can turn off "Destination URL" here
3. In "Content of the file", check the full text that will be saved in the file
4. Click "Export". A file named `kisara-diagnostics-<date>-<time>.json` is saved

| Item | Details |
| --- | --- |
| Always included | "File type, export time and log levels" and "Errors that occurred (message, where, and stack trace)" |
| Included by default | "KisaraUI version", the type and language of the browser, the screen size, the amount of CPU and memory, settings chosen with switches and options, the operation log, "ComfyUI version and GPU name", the connection status, the destination URLs, and the numeric generation settings |
| Not included by default | The types and number of nodes in the open workflow, and the names of the installed custom nodes |
| Never included | The text of chats and prompts, workflow values, tab names, file paths, model names, API keys, and images |

Error messages are recorded exactly as they were received from outside, such as from a server, so they may contain URLs and the like. Check the full text in step 3 before you decide whether to provide the file.

## Report the problem

1. Click the "contact form" link in the description of the "Export logs" dialog. The contact form opens in a new browser tab
2. Enter the symptom, the message that appeared, and what you did before it occurred, attach the diagnostics file, and send the form

For how the information you provide is handled, see the Privacy Policy.

## Export directly from an error notice or screen

- **If a notice says "Unexpected failure in …"**, click "Export logs" in the notice to open the "Export logs" dialog
- **If "The screen could not be displayed" appears**, click "Export logs". The full text that will be saved appears there. Check it, then click "Save". In this case, the destination URLs and the ComfyUI version are not included

## Related information

- [Where your data is stored](5-1-where-data-is-stored.md)
