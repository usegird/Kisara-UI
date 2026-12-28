# Continue and organize chats

You can regenerate replies, edit messages, branch a chat, and summarize a chat that has become long. In the chat list, you can rename, duplicate, and delete chats.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md))
- You have a chat in which you have sent at least one message

## Regenerate a reply

![A chat tab with the pointer on a reply. Below the reply are icons such as copy, response information, edit, regenerate, and delete](images/2-1-response-actions-light.jpg)

1. Point to the last reply. Icons appear below it. Point to an icon to see its name
2. Click the "Regenerate" icon (two circular arrows). The previous reply is not deleted, and the new reply is added as another candidate
3. Click `‹` (previous candidate) or `›` (next candidate) on either side of the number to the left of the icons (such as "2/2") to switch between candidates. The displayed candidate is used to continue the chat

To say how the reply should be changed, type an instruction in the message box. The name of the "Regenerate" button changes to "Redo with the input as instruction". When you click it, the displayed candidate is rewritten according to your instruction. The instruction is not added to the chat as a message, and the message box is cleared.

## Edit messages and branch a chat partway through

When you point to a message, the following icons appear. None of them sends anything to the LLM.

**Important:** Clicking "Delete" deletes the message from the chat. Clicking "Roll back" deletes that message and all the messages after it. Be careful, because these actions cannot be undone.

| Icon | Applies to | Action |
| --- | --- | --- |
| Copy (two overlapping squares) | All | Copies the text of the message |
| Edit (pencil) | All | Turns the message into an input field. Press `Enter` to confirm or `Esc` to cancel |
| Delete (trash can) | All | Deletes the message |
| Roll back (arrow turning left) | Sent messages | Deletes that message and everything after it, and returns its text and images to the message box |
| Fork (branching lines) | Replies | Opens a new chat, copied up to that reply, in a new tab. The original chat is not changed |

The forked chat is named "(original name) (fork)". If a chat with the same name exists, a number is added at the end. In the chat list, the forked chat appears indented under the original chat. You cannot fork while a reply is being received.

## Organize chats in the chat list

In a chat tab, the left column shows the chat list. Chats are listed with the most recently updated first and are saved in this browser.

- To start a new chat, click "New chat". It uses the same server and model as the previous chat
- To open another chat, click its row in the list

To choose one of the following actions, point to a row and click the menu icon (three dots in a row) that appears at its right end. Right-clicking the row opens the same menu.

| Menu | Action |
| --- | --- |
| Open in another tab | Opens the chat in a new tab without changing the chat you have displayed |
| Rename | Turns the row into an input field. Press `Enter` to confirm or `Esc` to cancel |
| Duplicate chat | Adds a chat named "(original name) (copy)" to the list. The copy is not opened |
| Export | Saves the chat to a file |
| Detach from original chat | Moves a forked chat back to a row without indentation. The contents and name of the chat are not changed. Appears only on indented rows |
| Delete | Deletes the chat from this browser |

**Important:** When you click "Delete", the "Delete this chat?" dialog appears. If you click "Delete" there, the chat is deleted and cannot be restored. Tabs that have the chat open are closed too. Chats forked from it are not deleted. If there is a backup in the ComfyUI user folder, the backup is not deleted.

## Summarize a long chat

When a chat becomes longer than the limit that can be sent to the model, KisaraUI excludes old history from what it sends. If you summarize the chat, a short summary is sent in place of the old messages, so you can continue without excluding old history. The text shown in the chat log does not change. Images and files attached to messages are deleted. For text files, KisaraUI tries to include the main points of their contents in the summary. In a long chat, the contents of images may not be included in the summary.

**Note:** To generate the summary, KisaraUI sends old messages to the LLM.

1. Click the "Prompt" tab in the right column
2. Click the "Session history" row to open it
3. Click "Summarize". "Summarizing…" appears, and when it is complete, the "Session summary" row shows "Summary of N messages"

All messages except the latest 4 are summarized. To check or edit the text of the summary, open the "Session summary" row. If you clear the text, the summary is not sent, and the original messages are sent instead.

You can also run the same summary by typing `/compact` in the message box and sending it. Any text after `/compact` is used as instructions on how to summarize.

## Troubleshooting

- **If "Approaching the input limit. Summarize to keep going without excluding old messages." appears**, click "Summarize" below it. Do the same if a notice says that old history was excluded from what was sent
- **If you cannot click "Summarize"**, there are no old messages to summarize. You cannot summarize a chat with 4 messages or fewer, or while a reply is being received
- **If the chat list is not displayed**, click the menu icon (three horizontal lines) at the upper left of the screen. The list appears
- **If you click a row in the list and a message says that the chat is open in another browser tab**, close the chat in that browser tab, then click the row again

## Related information

- [Start a chat from a character card](2-2-character-chat.md)
- [Adjust what is sent to the LLM](2-3-tune-request.md)
- [Export, import, and clean up chats and data](5-2-export-import-cleanup.md)
- [Where your data is stored](5-1-where-data-is-stored.md)
- [Keys and commands](7-3-keys-commands.md)
