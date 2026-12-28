# Names of the screen parts

A list of the names of the parts of the KisaraUI screen and the terms used in this documentation.

## The whole screen

| Name | Where | Description |
| --- | --- | --- |
| Header | Top of the screen | The area with the logo and the tab bar |
| Tab bar | Header | The row of tabs. Add tabs with the + buttons |
| Tab | Tab bar | A unit of work in KisaraUI. Corresponds to one chat or one workflow. Different from a browser tab |
| Main area | Below the header | The contents of the displayed tab |
| Right column | Right end of the screen | A column whose contents depend on the type of tab. In an image generation tab, it can also be placed below the main area |

## Chat tab

![A chat tab. The chat list is on the left, the chat log and the message box are in the center, and the right column shows the contents of the "Prompt" tab](images/7-1-chat-tab-light.jpg)

| Name | Where | Description |
| --- | --- | --- |
| Chat list | Left column of the main area | A list of the chats saved in this browser |
| Chat log | Center of the main area | The area where messages are listed from the oldest at the top |
| Message box | Below the chat log | The field for typing and sending messages. The model field is beside it |
| Avatar | Left of, right of, or above the chat log, above the message box, or in the background | The image set for the chat |

The right column has the following tabs.

| Tab | Contents |
| --- | --- |
| Prompt | The prompt composition and presets. These settings belong to the displayed chat |
| Parameters | The system prompt and generation settings. Shared by all chats |
| Features | Features used from a chat. Shared by all chats |
| Settings | The settings of chat tabs ([Settings](7-2-settings.md)). Shared by all chats |

## Image generation tab

The main area has three columns, from left to right: App inputs, cards, and the Variables panel.

![An image generation tab. From left to right are the App inputs column, the card column, the Variables panel, and the right column](images/1-6-workflow-light.jpg)

| Name | Where | Description |
| --- | --- | --- |
| App inputs | Left column of the main area | The rows of inputs you change often, taken from the cards |
| Run panel | Over the main area. At first, at the bottom of the App inputs column | The box with the "Run" and "Run repeatedly" buttons. You can drag it to move it |
| Card | Center column of the main area | One node shown as one box. Cards are listed from the top roughly in processing order |
| Chip | Input row of a card | The variable name shown instead of the value on an input connected to the output of another node |
| Output anchor | Lower right of a card | A point that represents the outputs of the node. There is only one, regardless of the number of outputs |
| Connection line | Between the cards and the Variables panel | A line that shows the connection between an output and an input of nodes |
| Variables panel | Right of the card column | The column that lists the outputs of the nodes |
| Variable box | Variables panel | One output listed in the Variables panel |
| Viewer | Over the main area, or in a separate browser window | The part that shows only the result images at a large size |
| LLM pane | Over the right column | The chat area for consulting the LLM about a workflow. Different from a chat tab |

The right column has the following tabs.

| Tab | Contents |
| --- | --- |
| Tasks | A list of the tasks that were run |
| History | Records of past runs |
| Errors | A list of errors. The tab shows the number of errors |
| Settings | The settings of image generation tabs ([Settings](7-2-settings.md)) |

## Terms

| Term | Description |
| --- | --- |
| Chat | One series of messages exchanged with an LLM. Corresponds to one chat tab |
| Candidate | Each of the regenerated texts for one reply |
| Connection profile | The settings for one LLM server (base URL, whether an API key is needed, and the default model). Does not include the API key itself |
| Prompt composition | How the contents sent to the LLM are put together. The sequence of prompt items and the prefill |
| Prompt item | One row of the prompt composition. Either text, or a position where the chat history or other contents are inserted |
| Prefill | Text specified as the beginning of the reply. The LLM's reply continues from it |
| Preset | A set of settings copied into a chat when it starts (such as the assistant's name, description, and first message) |
| Additional dictionary | A collection of terms and definitions. When it is on, entries that match the conditions are sent to the LLM |
| Persona | The name and description of the user who talks to the LLM |
| Outline | One of the dictionaries of a chat. Each entry corresponds to one section of the text, and the enabled entry shows the part being written |
| Sample workflow | A workflow that comes with KisaraUI ([Sample workflows](7-4-builtin-workflows.md)) |
| Session | A unit for the records of runs. Each image generation tab has one, and you can switch to a new one |
| Session name | A name given to a session. Optional |
| Unknown | The state in which the result of a run that was sent is not known. Different from a failure. It changes to success or failure when the result arrives |
| Proposed changes | Edits made by the LLM in the LLM pane that have not been applied to the workflow yet |
| Docked | A way to display a dialog, fixed in the position of the card column and the Variables panel |
| Floating | A way to display a dialog over the screen, where you can move and resize it |
| Tour | A guide that surrounds parts of the screen with a dotted frame one by one and explains what to do in a callout |
| Diagnostics file | A JSON file that you export to attach to a problem report. Does not include workflows or the text of chats |
