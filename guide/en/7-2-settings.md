# Settings

A list of the items in the "Settings" tab of the right column. Chat tabs and image generation tabs show different items. The settings are saved in this browser.

## Shared settings

These appear in "Settings" of both types of tabs.

| Item | Details | Default |
| --- | --- | --- |
| Theme | The colors of the screen. Select "Follow system", "Light", or "Dark" | "Follow system" |
| Keep chat tabs on the left | When on, chat tabs are placed to the left of image generation tabs. Turning it off does not restore the previous order | On |
| Wrap tabs that do not fit onto more rows | When on, tabs that do not fit in the tab bar continue on the next row. When off, the tab bar scrolls horizontally | Off |

| Item | Details |
| --- | --- |
| Language | The language of the screen. The page reloads when you change it |
| Browser data | Opens the "Storage" dialog. Click "> See storage" in a chat tab, or "Manage storage" in an image generation tab |
| Safeguards | The limits on sending and runs. Click "Show" to see them. They cannot be changed on the screen ([How sending and runs stop automatically](5-3-guards.md)) |
| Log level | How much to record in the logs. Logs are kept only while the page is open. This applies to the LLM logs in a chat tab, and to the ComfyUI logs in an image generation tab. Use "> Export logs" to export a file for a problem report |
| Terms and notices | Links to the Terms of Use and the Privacy Policy, and the date and time you agreed to them |

## Settings of chat tabs

| Item | Details | Default |
| --- | --- | --- |
| Limit per session (chat text) | The maximum size of one chat (MB). You can no longer send messages in a chat that exceeds it. 1 to 400 | 10 |
| Messages rendered at once | The number of messages shown in the chat log at one time | 100 |

| Item | Details |
| --- | --- |
| Base URL | The URL of the connected LLM server. Display only |
| Reconnect | Opens the "Connect to an LLM" dialog. Change the server and the API key in this dialog |
| "Save copies to ComfyUI" under "Backup" | When on, chats, presets, system prompt templates, additional dictionaries, and avatars are also saved in `kisara/` of the ComfyUI user folder. A confirmation appears when you turn it on |

**Important:** When you turn on "Save copies to ComfyUI", the contents of your chats are saved in the ComfyUI user folder. On a shared ComfyUI, its administrator and other users may be able to read them.

## Settings of image generation tabs

| Item | Details | Default |
| --- | --- | --- |
| LoRA prompt format | The format for inserting a LoRA into a prompt. Specify a key name in `[]`. If you separate keys with `\|`, the key on the right is used when the one on the left has no value. `\n` is a line break | `<lora:[name]:[preferred weight\|1]> [activation text\|ss_tag_frequency]\n` |
| Also show lines to passed nodes | When on, also shows connection lines whose target card has scrolled out of view above the column | Off |
| Slideshow interval (seconds) | The interval between images in the viewer's slideshow. 1 to 99 | 5 |
| Viewer transfer destination | Where images are saved when you save them from the viewer to the output folder of ComfyUI. `%date:yyyy-MM-dd%` is replaced with the date and `%session%` with the session name, and a sequence number and the extension are added at the end | `extras/%date:yyyy-MM-dd%_%session%` |
| Keep prompt history | When on, the records of runs are saved in the `kisara/history` folder of the ComfyUI user folder. Turning it off does not delete files that are already saved | Off |
| Runs kept per session | The number of runs recorded in one session. When it is exceeded, the oldest runs are deleted first. 1 to 10000 | 100 |

| Item | Details |
| --- | --- |
| ComfyUI backend | A list of ComfyUI URLs and their connection statuses. The one used by the displayed tab is marked with ▶. Click the URL on another row to switch the ComfyUI that this tab uses. Click a connection status to open the "Connect to ComfyUI" dialog |
| "Show UI control nodes" under "Node display" | Whether to show nodes for controlling the UI, such as those that toggle groups, in the card column |
| "Show unconnected nodes" under "Node display" | Whether to show nodes that are not connected to any node, such as notes, in the card column |
