# Adjust what is sent to the LLM

Check and change what KisaraUI sends to the LLM every time: the prompt items and their order, the system prompt, the generation settings, and the model. Your changes are used from the next message you send.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md))
- A chat tab is open

Some settings belong to each chat, and others are shared by all chats.

| Setting | Where | Scope |
| --- | --- | --- |
| Prompt items and prefill | "Prompt" tab in the right column | The displayed chat |
| System prompt and generation settings | "Parameters" tab in the right column | All chats |
| Model | Lower right of the message box | All chats |

## Check what will be sent

1. Click the "Prompt" tab in the right column. Under "Prompt composition", what will be sent is shown one row at a time, in the order in which it is sent
2. Click a row to open it and check its contents. Click "Expand all" to open all the rows

The number at the right end of each row is an estimate of its token count (the unit in which an LLM counts text). To see the exact data sent to the LLM and the total token count, see [Check what was sent and the token counts](2-8-inspect-request-cost.md).

| Row | Contents |
| --- | --- |
| System prompt | The text entered in the "Parameters" tab. It is sent first. You can only view it in this row |
| (Custom items) | Instructions for the LLM, and text that describes characters, lore, and so on. You can add, reorder, and delete them |
| Additional dictionary | Text added from dictionaries according to the contents of the chat ([Give the LLM lore and terms with dictionaries](2-4-lorebook.md)) |
| Session summary | The summary of old messages ([Continue and organize chats](2-1-continue-organize-chat.md)) |
| Session history | The messages so far |
| Message to send | The message you are typing in the message box |
| Prefill | Text that you specify as the beginning of the reply |
| Comfy Workflow | The definitions of the workflows that the LLM can call ([Generate images from a chat](4-2-image-from-chat.md)) |
| Auxiliary tools | The definitions of the features that the LLM can use, such as dice, choices, and web search ([Use choices, dice, and expressions](2-7-choices-dice-expression.md), [Use web search](2-6-web-search.md)) |

The "Comfy Workflow" and "Auxiliary tools" rows appear only when you turn on the corresponding features, for example in the "Features" tab.

Rows with gray text are not sent because they are empty or disabled.

## Add and change prompt items

1. In the "Prompt" tab, click "Add item". "New item" is added just before "Session history", ready for you to enter its name
2. Enter the name of the item and press `Enter`
3. In the content field of the item, enter instructions for the LLM. Example: `Reply in three sentences or fewer`
4. To change the order of the items, drag the left end of a row. Rows with a lock icon at the left end cannot be moved

When you point to a row, an icon that temporarily disables the item (crossed-out eye) and a delete icon (trash can) appear at the right end. A disabled item stays in the list with a strikethrough but is no longer sent. You can undo adding and deleting with `Ctrl` + `Z`. To rename an item, double-click its name or press `F2`.

## Specify the beginning of the reply (prefill)

If you enter text in the prefill, the LLM starts its reply as a continuation of that text.

1. In the "Prompt" tab, click the "Prefill" row to open it
2. Enter the beginning of the reply in the field

## Set the system prompt

The system prompt is a high-priority instruction that is inserted at the beginning. Because a saved system prompt can also be used in other chats, use it to describe things such as how you want the model to behave by default.

![The "Parameters" tab in the right column. The template name field is at the top, with the system prompt field below it, followed by items such as max_tokens, temperature, and top_p, each with a checkbox and a value field](images/2-3-parameters-light.jpg)

1. Click the "Parameters" tab in the right column
2. Enter instructions in the "System prompt" field. Example: `Answer concisely in English`

What you enter is used in all chats, from the next message you send.

### Save it as a template

You can name a system prompt and save it as a template. If you save one for each purpose, you can switch between them by selecting from the list. A template also includes the generation settings at that time, and is saved in this browser.

1. Enter a template name in the field at the top of the "Parameters" tab
2. Press `Enter`

You can do the following with saved templates.

| Action | How |
| --- | --- |
| Use | Select it from the list in the field at the top. The system prompt and generation settings are replaced with those of the template |
| Overwrite | With the template selected, change the contents and click the save icon (floppy disk). If you changed the name, the template is renamed too |
| Save as a separate template | Enter a name and click the "Save as new" icon (stacked floppy disks) |
| Delete | With the template selected, click the delete icon (trash can). The contents of the fields remain |

**Note:** Selecting a template replaces the system prompt you are editing if you have not saved it. To keep it, save it first.

## Change the generation settings

1. Click the "Parameters" tab in the right column
2. Below the system prompt field, move the slider of the item you want to change, or enter a number

The generation settings are `max_tokens` (the maximum length of the reply), `temperature`, `top_p`, `top_k`, `min_p`, `repeat_penalty`, `repetition_penalty`, `presence_penalty`, `frequency_penalty`, `seed`, and `stop`. Dimmed items are not sent to the LLM, and the server's default values are used for them. The dimmed numbers are placeholders, not the server's defaults. When you change a value, the item is sent from then on. To stop sending it, clear its checkbox.

Whether you can use the following four items depends on the server. A server that does not support them either ignores them without showing an error or rejects the request.

| Item | Details | Available on |
| --- | --- | --- |
| `top_k` | How many candidates for the next word to keep, from the most probable. `0` means no limit | llama.cpp, LM Studio, vLLM, OpenRouter |
| `min_p` | Excludes candidates with low probability, as a ratio to the most probable candidate | llama.cpp, vLLM, OpenRouter |
| `repeat_penalty` | Reduces repetition of the same expressions. `1` means no reduction | llama.cpp, LM Studio |
| `repetition_penalty` | Works the same as `repeat_penalty` under a different name | vLLM, OpenRouter |

Ollama supports none of the four. OpenRouter ignores items that the model's provider does not support. This table is based on the official documentation of each product (as of December 2026). The actual behavior has not been tested.

If you turn on "Squash system messages" under "Model compatibility", consecutive system messages are combined into one before they are sent.

## Change the model

1. Click the model name at the lower right of the message box. The "Choose a model" dialog opens
2. Click the model you want to use in the list, then click "Apply"

If the server provides model information, clicking a model shows its description on the right.

**Note:** If pricing information is provided, it is shown as is, but the amounts are not guaranteed. Check the service provider's website for the official prices.

## Troubleshooting

- **If the total appears in a warning color**, the estimated size of what will be sent exceeds the limit. Point to the total to see the breakdown. Disable some items or summarize the chat ([Continue and organize chats](2-1-continue-organize-chat.md))
- **If you added an item but the replies do not change**, check that the item is not shown in gray text. Items with no text and disabled items are not sent
- **If the model you want to use is not in the list**, type its name in the filter field of the "Choose a model" dialog, and click the row that appears at the top of the list

## Related information

- [Give the LLM lore and terms with dictionaries](2-4-lorebook.md)
- [Plan an outline and write long text](2-5-outline-writing.md)
- [Check what was sent and the token counts](2-8-inspect-request-cost.md)
- [Settings](7-2-settings.md)
