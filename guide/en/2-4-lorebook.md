# Give the LLM lore and terms with dictionaries

When you register lore (details of a fictional world and its characters) and terms in an additional dictionary, KisaraUI adds them to what is sent to the LLM only when the chat contains their trigger words. Because the lore is loaded only when it is needed, it does not influence the whole chat too strongly.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md))
- A chat tab is open

## Create a dictionary

![The "New dictionary" dialog. It has the "Name" field, "Trigger scan range", the "Shared dictionary" checkbox, and a list of entries. When you open an entry, the "Condition" and "Content to add" fields appear below its row](images/2-4-lorebook-dialog-light.jpg)

1. Click the "Prompt" tab in the right column, and scroll down to the "Additional dictionaries" section
2. Click the "New" icon (+ in a circle). A dialog opens for a dictionary named "New dictionary"
3. Enter the name of the dictionary in the "Name" field
4. Click "Add". One entry row is added
5. Enter the title of the entry in the "Definition" field. This is a comment that helps you tell the entries apart in the list
6. Click the triangle at the left of the row. The "Condition" and "Content to add" fields appear below the row
7. Enter trigger words in the left field of "Condition". Trigger words are the words that cause this entry to be sent. Separate multiple words with "," or "、". If the chat contains any one of them, the entry is sent
8. Enter the text to send to the LLM in the "Content to add" field
9. Click "OK"

Your changes are not saved to the dictionary until you click "OK". The dictionary is saved in the displayed chat and used from the next message you send.

To create a dictionary from an existing file, click the "Open JSON" icon (open folder) and select the file.

## Set the conditions for sending

In the dictionary dialog, you can set the following for each entry.

| Field | Details |
| --- | --- |
| Checkbox at the left of the row | Entries whose checkbox is cleared are not sent |
| Definition | The title of the entry. This is a comment that helps you tell the entries apart in the list. It is not used to decide whether the entry is sent |
| Left field of "Condition" (trigger words) | An entry with `*` is always sent |
| Center list and right field of "Condition" (additional condition) | A condition used together with the trigger words. The entry is sent when the chat contains any of the words ("OR"), all of them ("AND"), none of them ("NOR"), or not all of them ("NAND") |
| Chance % | The probability (0 to 100%) that the entry is sent when its conditions are met. The default is 100 |
| Insert at | The position within what is sent. "Additional dictionary" is the "Additional dictionary" row of "Prompt composition", "Start of history" is before the chat history, and "End of history" is a position counted from the end of the history |
| Position and Speaker | Appear only when "Insert at" is "End of history". They set how many messages before the end to insert the text, and as which speaker's message |
| Similar | When checked, the entry is sent if the text in "Content to add" is close in meaning to the chat, even without an exact match with the trigger words ([Match by closeness in meaning](#match-by-closeness-in-meaning)) |

By default, KisaraUI looks for trigger words in three messages: the message you are typing and the 2 messages before it. For each dictionary, you can set how many messages back to search with "Trigger scan range" in the dialog.

## Check which entries will be sent

1. Type a message that contains a trigger word in the message box
2. In the "Prompt" tab of the right column, look at the "Additional dictionary" row under "Prompt composition". If any entry meets its conditions, the row shows "N additional info"
3. Click the row to open it. The entries that will be sent are listed one per row in the form `<dictionary name>:<title>(<reason>)`. The number at the right end is an estimate of the token count of the content

The reason shows the trigger word that was found in the chat. It shows "always" for entries that are always sent, and "semantic" for entries chosen by closeness in meaning. For entries whose "Chance %" is less than 100, the chance is shown first, as in `30%: gatekeeper`. Such an entry may not be sent even if its conditions are met. Point to the row to see the full text of the content.

Entries whose "Insert at" is "Start of history" or "End of history" appear when you open the "Session history" row.

## Use a dictionary in other chats

Converting a dictionary in a chat to a shared dictionary makes it available in other chats too.

**Important:** After you convert a dictionary to a shared dictionary, you cannot turn it back into a dictionary of the chat. If you delete a shared dictionary, it is deleted from the other chats too.

1. In the "Additional dictionaries" section, click the "Edit" icon (pencil) on the row of the dictionary
2. Select the "Shared dictionary" checkbox in the dialog. The "Convert to a shared dictionary" dialog appears
3. Click "Convert", then click "OK" in the dialog

Shared dictionaries appear in the "Additional dictionaries" section of every chat. To use one in another chat, select the checkbox on its row in that chat.

## Match by closeness in meaning

If you turn on similarity, KisaraUI can also send entries whose "Content to add" is close in meaning to the chat, even when the chat does not contain their trigger words.

**Important:** When you turn on similarity for the first time, KisaraUI downloads the embedding model used for matching from an external site (Hugging Face) and saves it in this browser. Memory use also increases while similarity is on. The confirmation shows the name and size of the model.

1. Click the "Features" tab in the right column, then click the "Similarity" checkbox
2. If the "Turn on similarity?" dialog appears, read it, then click "Turn on". When the model has loaded, its row shows "Loaded"
3. In the "Prompt" tab of the right column, click the "Edit" icon (pencil) on the row of the dictionary in the "Additional dictionaries" section. The dictionary dialog opens
4. Select the "Similar" checkbox of the entries you want to match by meaning, then click "OK"

Trigger words and additional conditions still apply to entries whose "Similar" checkbox is selected. An entry is sent either when its conditions are met or when its meaning is close.

### Change the maximum number of entries sent

Similarity can also pick entries that have little to do with the chat. To keep many of these from being sent, the number of entries sent by closeness in meaning is limited. The default is 3 entries each time you send a message.

To change the limit, use "Send limit for additional dictionaries" under "Similarity" in the "Features" tab. You can set it from 1 to 30 entries. With a higher limit, entries that have little to do with the chat are more likely to be sent, and more tokens are sent. When few entries are close to the chat, fewer entries than the limit are sent.

Entries sent only because their trigger word conditions are met do not count toward this limit.

## Have KisaraUI remember things from a chat

If you ask in a message for something to be remembered, KisaraUI has the LLM extract it and saves it in a shared dictionary named `#memory`. In the chat where you asked, the checkbox on the `#memory` row is selected automatically, and the remembered entries are sent under the same conditions as other additional dictionaries.

To use what was remembered in another chat, select the checkbox on the `#memory` row in the "Additional dictionaries" section of that chat.

**Important:** There is only one `#memory` for all chats. In a chat where its checkbox is selected, what was remembered in other chats is also sent to the LLM.

**Note:** Each time something is remembered, KisaraUI sends the new messages of the chat and the entries already remembered to the LLM, separately from the reply. These entries include those remembered in other chats.

1. In the "Features" tab of the right column, click the "Prompt/dictionary updates" checkbox to turn it on
2. Send a message that includes a phrase such as "remember this" or "make a note of this"

   ```text
   Remember that the main character's sister is named Mio.
   ```

3. Make sure that "Remembered:" and the title of the remembered entry appear below the reply

Click "Open" on the "Remembered:" row to open the `#memory` dictionary dialog, where you can check and change what was remembered. Click "Undo" to go back to the state before it was remembered. "Undo" appears only on the last remembered row, and disappears when you change the dictionary or reload the page.

You can also have something remembered by typing `/remember` in the message box and sending it. In that case, you do not need to turn on "Prompt/dictionary updates". To specify what to remember, type it after `/remember` and a space.

**Tip:** If you turn on similarity, remembered entries are sent when their meaning is close, even if the chat does not contain their trigger words.

## Let the LLM update dictionaries

If you turn on "Prompt/dictionary updates" in the "Features" tab, the LLM changes the prompt items and additional dictionaries during the chat.

**Important:** The changes are applied without confirmation. If an additional dictionary that is used in all chats is changed, the other chats are affected too.

1. In the "Features" tab of the right column, click the "Prompt/dictionary updates" checkbox to turn it on
2. When the LLM makes a change, a card appears below the reply. Compare "Before" and "After" to check it. To undo the change, click "Undo"

## Troubleshooting

- **If "No entries match yet." appears when you open the "Additional dictionary" row**, no entry meets its conditions. Check that the checkboxes of the entry and the dictionary are selected, and that a message within the "Trigger scan range" contains a trigger word
- **If "Skipped N entries over the limit" appears**, the entries that meet their conditions add up to more than 25% of the model's context length. Point to the row to see which entries are not sent. Shorten the content, or clear the checkboxes of entries you do not use
- **If an entry in the list is sometimes not sent**, check whether its reason starts with a chance such as `30%:`. For an entry with a chance, whether it is sent is decided by probability for each reply
- **If an entry whose "Similar" checkbox is selected is not sent even when the chat is close in meaning**, check that "Similarity" is on in the "Features" tab and that the model shows "Loaded"
- **If "Remembered:" does not appear**, check that "Prompt/dictionary updates" is on, or use `/remember`. If "There was nothing new to remember." appears, send `/remember` followed by what you want remembered

## Related information

- [Plan an outline and write long text](2-5-outline-writing.md)
- [Keys and commands](7-3-keys-commands.md)
- [Check what was sent and the token counts](2-8-inspect-request-cost.md)
- [Adjust what is sent to the LLM](2-3-tune-request.md)
- [Where your data is stored](5-1-where-data-is-stored.md)
