# Plan an outline and write long text

Before you write a long text such as a story or a report, consult the LLM to decide how to proceed and how to divide it into chapters. What you decide is applied to the chat as the prompt composition (the sequence of prompt items sent to the LLM every time) and as an outline. An outline is a dictionary that has one entry for each unit of writing, such as a chapter of a story or a question to research.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md))
- For letting the LLM change the prompt composition and dictionaries: you are using a model that supports tool calls. With a model that does not, the LLM gives its proposals as text, and you enter them in the "Prompt" tab yourself

## Start the consultation

1. Click the "New chat" tab. Above the message box, the cards "Research & report", "Learning & explanation", "Co-writing", "Plot progression", "Role-play", and "Game master" appear
2. Click the "Features" tab in the right column, then click the checkbox in the heading of the "Prompt/dictionary updates" card to turn it on. The LLM can now change the prompt composition and dictionaries
3. Among the cards above the message box, click the template that suits what you want to write. To write a story after planning its chapters, click "Plot progression". Questions from the LLM appear in the chat as the first message
4. Type your answers to the questions in the message box. An example answer appears in dim text in the message box. If you press `Tab` while the message box is empty, the example is entered. Example for "Plot progression": `Give each chapter only a goal and let the contents follow the flow. Genre: a present-day family story, quiet and a little bittersweet. In a small harbor town, an estranged brother and sister return to their family home after their father dies. Use the four-part structure. I will leave the details to you.`

**Note:** In the consultation, the current prompt composition and the contents of the dictionaries are sent too.

5. Press `Enter` to send. The LLM replies with a proposal

**Tip:** To use a template after a chat has started, click the "Show templates" icon (checklist) in the "Prompt" tab of the right column. The "Templates" dialog appears.

## Check the applied changes

When the LLM changes the prompt composition or a dictionary, the change is applied without confirmation, and a card appears below the reply. While the reply is being received, "Drafting the composition proposal" is displayed. If there are several changes, a card appears for each of them.

![Cards for changes below a reply. Each card has the name and text of the changed item and an "Undo" button](images/2-5-proposals-light.jpg)

1. On the card, compare the "Before" and "After" text of each changed part. In the "Prompt" tab of the right column, only the changed items are open
2. To undo the change, click "Undo". Only the parts changed by that card go back to how they were
3. Then answer the next question. In "Plot progression", you repeatedly check changes and answer questions about the way to proceed, the premise, the characters and setting, and the chapters, in this order

**Note:** When you send the next message, the "Before" text is no longer displayed. You can use "Undo" until you reload the page. If you edited the same part yourself afterward, "Undo" also reverts your edits.

## Start writing the text

**Important:** Running `/purge` deletes the summary of the chat.

1. After you check the changes, send a message such as `I would like to start writing with this composition`. The LLM suggests a first message for starting the text. The suggestion appears in dim text in the message box
2. Press `Tab` while the message box is empty. A `/purge` line and the first message are entered. `/purge` is a command that keeps the earlier consultation on the screen but stops sending it to the LLM
3. Press `Enter` to send. The "Not used for inference above this line" divider appears in the chat, and the LLM starts writing

![The chat after the prompt composition and dictionaries were changed. In the message box, the `/purge` line and the suggested first message appear in dim text](images/2-5-start-suggestion-light.jpg)

If no suggestion appears, type only `/purge` in the message box and send it, then send your first message.

## Use the outline to switch what the LLM writes

When the LLM creates an outline, a dialog appears beside the chat. Its heading is the name of the dictionary (such as the list of chapters). The dialog has one row for each entry, with a checkbox and a title. At first, only the first entry is checked.

![An outline dialog with four chapters appears to the right of the chat, and only the first chapter is checked. The chat shows the "Not used for inference above this line" divider and the text of chapter 1](images/2-5-outline-light.jpg)

Depending on what the LLM changed, the dialog may not appear automatically. If it does not appear, or if you closed it, click the button that shows the dictionary in a dialog, on the row of the dictionary under "Additional dictionaries" in the "Prompt" tab of the right column.

1. To go on to the next chapter, select the checkbox of the next entry in the dialog
2. Clear the checkbox of the entry you have finished writing
3. Send a message asking the LLM to continue

Only the text of the checked entries is sent to the LLM. If you check several entries, all of them are sent. You can change the checkboxes even while the LLM is generating a reply.

## Result

The prompt composition and the outline are saved in the chat, and the LLM writes the text according to the checked entries.

## Troubleshooting

- **If no card appears and the LLM wrote the changes as text**, "Prompt/dictionary updates" is off in the "Features" tab, or the model does not support tool calls. Turn on "Prompt/dictionary updates" and click the "Regenerate" icon (two circular arrows), or enter the contents of the text in the "Prompt" tab yourself
- **If the LLM described the changes in text and asked for your confirmation**, ask it to present the proposal, for example `Please present the proposal with these contents`
- **If "Could not read this proposal" appears**, the format of the LLM's proposal is not correct. Click "Regenerate" on the reply
- **If "Not applied" appears**, the proposal could not be applied to the current prompt composition or dictionaries. The reason is shown for each part that the LLM tried to change. Ask the LLM to present the proposal again

## Related information

- [Use choices, dice, and expressions](2-7-choices-dice-expression.md)
- [Check what was sent and the token counts](2-8-inspect-request-cost.md)
- [Give the LLM lore and terms with dictionaries](2-4-lorebook.md)
- [Adjust what is sent to the LLM](2-3-tune-request.md)
