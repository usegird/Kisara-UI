# Use choices, dice, and expressions

In the "Features" tab of the right column of a chat tab, turn on the choice dialog, dice, and switching of the avatar's expression. You can turn on only the features you need.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md))
- For choices and dice: you are using a model that supports tool calls (a mechanism by which the LLM, in its reply, asks for a predefined function to be run)

The settings in the "Features" tab apply to all chats. For each reply, the LLM decides whether to use choices or dice.

![The "Features" tab in the right column. The "Comfy Workflow", "Choice dialog", "Prompt/dictionary updates", "Dice", and "Similarity" cards are listed, each with a checkbox in its heading](images/2-7-features-light.jpg)

## Turn on the choice dialog

1. In the "Features" tab, click the checkbox in the heading of the "Choice dialog" card to turn it on
2. Send a message. When the LLM offers choices, the "Choices" dialog appears beside the chat with a question and numbered choices
3. Click a choice. It is sent as a message in the form `<number>. <choice>`

![The "Choices" dialog appears to the right of the chat, with three numbered choices below a question](images/2-7-choices-light.jpg)

**Note:** When you click a choice, it is sent immediately, and the LLM starts generating a reply. To edit a choice without sending it, point to it and click "Copy to the message box" at the right end of the row. The choice is entered in the message box.

The "Choices" dialog closes when you send the next message. Instead of using a choice, you can also type your own words in the message box and send them.

## Turn on dice

When dice are on, the LLM does not decide the results of checks and chance events by itself. Instead, KisaraUI rolls the dice, and the LLM receives the result and continues writing.

**Note:** When the LLM uses dice, KisaraUI sends the result to the LLM and receives the continuation, so the LLM generates one more time for that message.

1. In the "Features" tab, click the checkbox in the heading of the "Dice" card to turn it on
2. Send a message. When the LLM uses dice, "Rolling the dice: 2d6" appears in the reply, followed by the result in the form "2d6 → 3, 5". `2d6` means rolling two six-sided dice

If the LLM specified a target value, the total, the modifier, the target value, and the outcome appear after the result in the form "check 10(+0) / 7 Success". After the result appears, the LLM continues the reply according to it. To show an animation while the dice are rolling, select "Show a screen effect when rolling".

![The reply shows the reason for the roll, the result "2d6 → 1, 2", and a failed check whose total did not reach 7, followed by the continuation written by the LLM](images/2-7-dice-light.jpg)

## Switch the avatar image to match the reply

If you have an image for each expression, you can switch the avatar's image to match the reply. First, set an avatar for the chat ([Start a chat from a character card](2-2-character-chat.md)).

1. Point to the avatar and click the "Expressions" icon (smiley face) at the upper right. A dialog with the name of the avatar opens
2. Click "Add files" and select the expression images. The file name becomes the label of the expression (`joy` for `joy.png`). To change a label, click the pencil icon to the right of the image name and enter a label such as `joy` or `sadness`
3. Close the dialog, then click the "Features" tab in the right column
4. Click the checkbox in the heading of the "Avatar expression" card to turn it on

If "Method" is "Tool", the LLM chooses an expression along with its reply. This method works with models that support tool calls. From the next reply, the avatar's expression changes to match the reply.

![An avatar with a sad expression is displayed beside the reply to a farewell scene. In the "Features" tab of the right column, "Avatar expression" is checked, and "Tool" is selected for "Method"](images/2-7-expression-light.jpg)

## Troubleshooting

- **If choices are written in the reply instead of in the "Choices" dialog**, the LLM did not use the tool. Type a number or your own words in the message box and send it
- **If text such as `<call:…>` appears in the reply**, the LLM could not call the tool in the correct format. Click the "Regenerate" icon (two circular arrows) on the reply
- **If "Could not read the dice to roll" appears**, the number of dice or the number of sides that the LLM specified is not valid. Click "Regenerate" on the reply
- **If the LLM writes the dice results by itself even though dice are on**, the LLM did not use the dice. Ask it in a message to use dice for checks
- **If the expression does not change**, check that "Avatar expression" is on in the "Features" tab and that you have added expression images to the avatar. If "Method" is "Tool", also check that you have selected a model that supports tool calls. If the expression does not change even with such a model, select another model or change "Method" to "Similarity". To select "Similarity", you must first turn on "Similarity" in the "Features" tab ([Give the LLM lore and terms with dictionaries](2-4-lorebook.md))

## Related information

- Running workflows from a chat (the "Comfy Workflow" card): [Generate images from a chat](4-2-image-from-chat.md)
- Preparing a story that uses choices and dice: [Plan an outline and write long text](2-5-outline-writing.md)
- [How sending and runs stop automatically](5-3-guards.md)
