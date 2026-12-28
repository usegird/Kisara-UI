# Keys and commands

A list of the keys you can use in chat tabs and image generation tabs, and the commands you can use in the message box of a chat. Keys that differ on Mac are shown in parentheses.

## Tab bar

| Key | Action |
| --- | --- |
| Left and right arrow keys | Move the focus to the adjacent tab |
| `Delete` | Closes the tab that has the focus |
| Menu key or `Shift` + `F10` | Opens the menu of the tab. To reorder tabs, use "Move left" and "Move right" in the menu |

## Chat

| Where | Key | Action |
| --- | --- | --- |
| Message box | `Enter` | Sends the message |
| Message box | `Shift` + `Enter` | Starts a new line |
| Message box | `Esc` | Stops receiving the reply |
| Message | Left and right arrow keys | Switch between candidates when there are two or more |
| While editing a message | `Enter`, `Esc` | `Enter` confirms the edit, and `Esc` cancels it |

**Note:** Pressing `Enter` in the message box sends the message to the LLM.

## Chat commands

![The message box with / typed in it. Above the message box, /compact, /remember, /purge, and /clear are suggested with descriptions](images/7-3-commands-light.jpg)

If you type a command in the message box of a chat and send it, the command runs and is not sent as a message. Commands also work when typed in full-width characters.

**Important:** `/compact` sends the chat history to the LLM to summarize it. `/remember` sends the new messages of the chat and the entries already remembered to the LLM to extract what to remember. Running `/purge` deletes the summary of the chat. Running `/clear` deletes all the messages and the summary of the chat, and they cannot be restored.

| Command | Action | What you can add after it |
| --- | --- | --- |
| `/compact` | Has the LLM summarize the chat history and compacts it | Instructions on how to summarize |
| `/remember` | Saves what you asked to be remembered in the chat to the shared dictionary `#memory` ([Have KisaraUI remember things from a chat](2-4-lorebook.md#have-kisaraui-remember-things-from-a-chat)) | What you want remembered |
| `/purge` | Keeps the chat history on the screen but stops sending everything before this point to the LLM. Click "Undo" on the divider to go back | The next message to send |
| `/clear` | Shows a confirmation, then deletes the whole chat history | None |

In the LLM pane, you can use only `/clear`.

| Key | Action |
| --- | --- |
| `/` | Shows command suggestions when typed at the beginning of the message box |
| Up and down arrow keys | Move between suggestions |
| `Tab` | Enters the selected suggestion |
| `Esc` | Closes the suggestions |

## Card column

| Key | Action |
| --- | --- |
| `Ctrl` + click (`⌘` + click on Mac) | Adds the card to the selection. Removes it if it is already selected |
| `Ctrl` + `Enter` | When a node name has the focus, adds that card to the selection |
| `Ctrl` + `C` → `Ctrl` + `V` | Duplicates the selected cards |
| `Delete` | Deletes all the selected cards. If a connection line is selected, deletes only that connection. Does not work inside a text field |
| `Ctrl` + `Z` (`⌘` + `Z` on Mac) | Undoes one action |
| `Ctrl` + `Y` or `Ctrl` + `Shift` + `Z` | Redoes one undone action |
| `Ctrl` + `S` (`⌘` + `S` on Mac) | Confirms the value being typed in a multi-line field |
| `Tab`, `Shift` + `Tab` | Move through the value fields only |
| Menu key or `Shift` + `F10` | When pressed in a value field, opens the menu for that row and card |
| `Enter`, `Esc` | While editing a comment, `Enter` confirms the edit, and `Esc` cancels it |
| `Esc` | Cancels the reordering or connection being dragged |

In the App inputs column too, `Tab`, the menu key, `Ctrl` + `Z`, and `Ctrl` + `Y` work in the same way. Inside a text field, `Ctrl` + `Z` and `Ctrl` + `Y` apply to what you typed in that field.

## Prompt fields

| Key | Action |
| --- | --- |
| `Enter`, `Tab` | When tag suggestions are displayed, enters the selected tag |
| `Esc` | Closes the tag suggestions |
| `Ctrl` + `Space` (`⌃` + `Space` on Mac) | Shows tag suggestions |
| `Ctrl` + `↑`, `Ctrl` + `↓` (`⌘` + `↑`, `⌘` + `↓` on Mac) | Increases or decreases the weight by 0.1 |

## Column zoom

| Key | Action |
| --- | --- |
| `Ctrl` + wheel | Changes the zoom of the column under the pointer by one step |
| `Alt` + `+` | Zooms in the target column by one step |
| `Alt` + `-` | Zooms out the target column by one step |
| `Ctrl` + `0` | Returns the target column to 100% |

The target column is the column that you clicked and selected. If no column is selected, it is the column under the pointer.

The zoom ranges from 40% to 200%, and one step is 20%.

## Selection dialogs and the viewer

You can use these keys in the dialogs for choosing models, LoRAs, images, and templates, and in the viewer.

| Where | Key | Action |
| --- | --- | --- |
| Selection dialog | Arrow keys | Select the adjacent item |
| Selection dialog | `Enter` | Applies the selected item |
| Selection dialog | `Esc` | Deselects the item if one is selected. Otherwise, closes the dialog |
| Viewer | `←` | Moves one page toward newer images |
| Viewer | `→` | Moves one page toward older images |
| Viewer | `F` | Switches between the actual size and fitting the screen |
| Viewer | `Esc` | Closes the viewer |
