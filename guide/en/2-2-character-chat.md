# Start a chat from a character card

Open a character card file and start a chat that contains the character's details. You set your own name, display the character's image (avatar) on the chat screen, and send one message.

A character card is a file that contains a character's name, description, first message, and so on. KisaraUI can read PNG and JSON files in the Character Card format (V1, V2, and V3).

## What you need

- A connection to an LLM, with a model selected ([Start your first chat](1-4-first-chat.md))
- One character card file (PNG or JSON)

## 1. Open the character card

1. In a chat tab, click "Open from file" in the left column
2. Select the character card file. You can also drag and drop the file onto the KisaraUI screen

A new chat opens, named after the character. If the card has a first message, it appears above the message box. If there are two or more first messages, you can switch between them with `‹` and `›`. With a PNG card, the image of the card appears as the avatar to the right of the chat.

![The screen after opening the character card Nagi. The first message and a 1/2 switch are above the message box, the avatar is to the right of the chat, and the "Prompt" tab in the right column has items such as "Char Description"](images/2-2-card-opened-light.jpg)

## 2. Check what was loaded

1. Look at the "Prompt" tab in the right column. The field at the top shows the name of the preset created from the card
2. Look at the rows under "Prompt composition", such as "Char Description". The items that have contents in the card are shown open

A preset is the character's details saved in this browser so that you can use them in other chats too. The chat holds a copy of the preset's contents. If you edit the items on this screen, only this chat changes, and the preset does not. To save your edits to the preset, click the "Save (overwrite)" icon (floppy disk) to the right of the preset name.

## 3. Set your name and description

1. Scroll down the "Prompt" tab. In the field to the right of `{{user}}` under "Variables / replacements", enter the name you want to use in the chat. The field contains `User` at first
2. To tell the character what kind of person you are, click the "Persona Description" row under "Prompt composition" to open it, and enter a description

When the text of the card is sent, `{{user}}` is replaced with your name and `{{char}}` with the character's name. If you change your name before you send a message, the name in the first message changes too.

## 4. Set an avatar

If you opened a PNG card, the avatar is already displayed. If you opened a JSON card, or want to change the image, set it from the icon.

1. In the "Prompt" tab, click the "Avatar settings" icon (person), which is below "Show raw request data", to the left of the total token count. The "Avatar images" dialog opens. If an avatar is displayed, you can also open it by pointing to the avatar and clicking the "Choose an image" icon (image with a +) at the upper right
2. Click the "Upload images" icon (up arrow) and select the image file you want to use. You can also drag and drop the file onto the "Avatar images" dialog. The image is added to the list and selected
3. Click "Apply". The avatar appears to the right of the chat

In a tab connected to ComfyUI, the "Avatar images" dialog also shows the images in the `input`, `output`, and `temp` folders of ComfyUI. Use the folder list on the left to narrow them down. If the folder list is not displayed, click the folder icon at the top. If you select a ComfyUI image and click "Apply", the image is copied into this browser and set as the avatar.

When you point to the avatar, icons appear at its upper right. Drag the "Move the avatar" icon (four-way arrow) to move the avatar to the left or right of the chat, above the chat, above the message box, or into the chat background. The position of the avatar is shared by all chats. The height is saved for each image.

## 5. Send a message

**Note:** The details loaded into the prompt composition and the contents of the chat are sent to the LLM along with your message.

1. Type a message in the message box and press `Enter`

A reply that follows the details loaded into the prompt composition appears.

![The first message, the message that was sent, and the reply written in character are shown in order. Your name is used in the first message and the reply](images/2-2-reply-light.jpg)

## Result

You started a chat from a character card, displayed an avatar, and received a reply. The contents of the card are saved in this browser as a preset. Next time, you can click the preset name field in the "Prompt" tab of a new chat and select the preset from the list.

## Troubleshooting

- **If "(file name) is not a character card" appears**, the file has no character card information. Select a PNG or JSON file that is distributed as a character card
- **If the avatar does not appear**, widen the browser window. On a narrow screen, avatars to the left and right of the chat are not displayed

## Next steps

- To reorder prompt items and change generation settings: [Adjust what is sent to the LLM](2-3-tune-request.md)
- To send lore and terms only when they are needed: [Give the LLM lore and terms with dictionaries](2-4-lorebook.md)
- To change the avatar's expression to match the reply: [Use choices, dice, and expressions](2-7-choices-dice-expression.md)
- To generate images from the chat: [Generate images from a chat](4-2-image-from-chat.md)
