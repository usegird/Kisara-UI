# Write prompts

In multi-line prompt fields, you can complete tags and use keys to increase or decrease weights. You can choose LoRAs, styles, and wildcards from a list and insert them into the prompt.

## Prerequisites

- You are connected to ComfyUI ([Connect to ComfyUI](1-5-connect-comfyui.md))
- A workflow that has a prompt field is open ([Open and save workflows](3-1-open-save-workflow.md))
- For tag completion: your tag dictionaries contain tags, or the pysssss custom nodes are installed on ComfyUI
- For wildcards: Impact Pack is installed on ComfyUI

## Complete tags

Tag completion suggests tags that match the word you are typing. It works in the multi-line fields of cards and App inputs.

1. Type two or more characters of a tag in the prompt field. A list of suggestions appears below the cursor
2. Select a suggestion with the `↑` and `↓` keys
3. Press `Enter` or `Tab`. The selected tag is entered

| Action | Keys |
| --- | --- |
| Close the list of suggestions | `Esc` |
| Show the list of suggestions (even for one character) | `Ctrl` + `Space` |
| Increase or decrease the weight of a word by 0.1 | `Ctrl` + `↑` or `Ctrl` + `↓` (`⌘` + `↑` or `⌘` + `↓` on Mac) |

When you change the weight, the word at the cursor takes the form `(word:1.1)`. If you have selected a range, the weight applies to that range. When the weight returns to 1.0, the parentheses are removed.

**Note:** What you type in a multi-line field is applied when you click outside the field or press `Ctrl` + `S` (`⌘` + `S` on Mac).

## Edit tag dictionaries

A tag dictionary is a list of the tags, aliases, and priorities used as suggestions in tag completion. When you type an alias, its tag is suggested too.

1. Click the "Open tag dictionaries" icon (underlined ab). The "Tag dictionaries" dialog opens
2. Click the dictionary you want to edit, such as "KisaraUI", in the list on the left
3. Enter a tag, aliases, and a priority in the empty row at the end of the table. To change an existing row, edit its fields directly
4. Click "Confirm"

Your edits are saved in the `kisara/tags` folder of the ComfyUI user folder. They are not saved until you click "Confirm".

## Insert LoRAs, styles, and wildcards

**Important:** LoRAs and wildcards are inserted into the prompt as text in a fixed format. In nodes such as `CLIP Text Encode (Prompt)`, inserting this text alone has no effect. The workflow must include a node that processes this format, e.g. ImpactWildcardEncode, ImpactWildcardProcessor, or PC: Schedule LoRAs.

The sample workflow "SDXL (WebUI like)" includes `ImpactWildcardEncode`.

The icons for inserting are lined up vertically at the upper right of the App inputs column. The text is inserted into the multi-line field that has the cursor.

1. In the prompt field, click the position where you want to insert the item
2. Click an icon from the following table. A list dialog opens, and a green bar in the prompt field shows the insertion position
3. Select the item you want to insert and follow the instructions in the rightmost column of the table. The item is inserted, and the list dialog closes

![The "Insert LoRA" dialog, with the card of a LoRA selected. In the prompt field on the left, a green bar shows the insertion position](images/3-4-insert-lora-light.jpg)

If the list dialog covers the prompt field, click the "Dock" icon (square with a divided top and left) at the upper right of the list dialog. The list dialog moves to the right of the App inputs column.

| Icon | Inserted text | Insert and close |
| --- | --- | --- |
| Insert LoRA (book with a magnifying glass) | Text determined by "LoRA prompt format" | Click a card, then click "Apply" |
| Open styles (brush) | The positive or negative text saved in the style | Click a style, then click "Positive" or "Negative" |
| Insert wildcard (* in a square) | `__name__` | Click a wildcard, then click "Apply" |

When you click a wildcard, the list of options in its file appears. When you run the workflow, one of the options is chosen and replaces the `__name__` part.

**Note:** The contents of a wildcard file cannot be read directly, so the list shows the options after ComfyUI has processed them. An option that contains another wildcard (`__name__`) or a choice such as `{a|b}` is shown with the values chosen at random, not as it is written in the file.

![The list opened with "Insert wildcard", with samples/flower selected. The options, which are names of flowers, are listed on the right](images/3-4-wildcard-light.jpg)

To insert without closing the list dialog, double-click an item in the list, or drag and drop it onto the prompt field. This is useful when you insert several items in a row. You can undo an insertion with `Ctrl` + `Z`.

## Change the text inserted for a LoRA

To change the text that is inserted for a LoRA, use "LoRA prompt format" in the "Settings" tab of the right column. The default is as follows.

```text
<lora:[name]:[preferred weight|1]> [activation text|ss_tag_frequency]\n
```

Inside `[]`, enter the name of an item in the model information ([Choose models, LoRAs, and images](3-3-pick-model-lora-image.md)). If you separate items with `|`, the item on the right is used when the item on the left has no value. `\n` is a line break.

For example, if you saved `1.2` as the `preferred weight` and `pixel art` as the `activation text` of `pixel-art-xl`, inserting it enters `<lora:pixel-art-xl:1.2> pixel art` and a line break.

## Save a style

A style is a prompt that you use often, saved with a name.

1. Click the "Open styles" icon (brush). The "Edit styles" dialog opens
2. Click "Add style" at the top of the list
3. Enter a name, and the positive and negative text
4. Click "Save"

Styles are saved in the `kisara/styles` folder of the ComfyUI user folder. If the ComfyUI user folder has a `styles.csv` file, its styles also appear in the list.

**Important:** If you click "Delete" and confirm, the style is deleted from the list and cannot be restored.

## Troubleshooting

- **If no tag suggestions appear**, the tag dictionaries have no tags, and the tag list of the pysssss custom nodes could not be loaded either. Suggestions also do not appear while you are composing text with an input method editor (IME), such as for Japanese input
- **If an icon has a slash through it and cannot be clicked**, you are not connected to ComfyUI, or the connected ComfyUI does not have that feature. Point to the icon to see the reason

## Related information

- [Add, reorder, and delete nodes](3-5-edit-nodes.md)
- [Sample workflows](7-4-builtin-workflows.md)
- [Settings](7-2-settings.md)
- [Keys and commands](7-3-keys-commands.md)
