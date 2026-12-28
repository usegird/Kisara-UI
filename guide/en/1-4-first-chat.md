# Start your first chat

Select a model, send one message, and receive a reply.

## What you need

- A connection to an LLM ([Connect to an LLM](1-3-connect-llm.md))
- At least one model available on the server

## 1. Select a model

1. Click the "New chat" tab. "Hello" and the message box appear in the center
2. Click "Select a model" at the lower right of the message box. The "Choose a model" dialog opens
3. Click the model you want to use in the list, then click "Apply". To narrow down the list, type part of the name in the filter field

The name of the selected model appears at the lower right of the message box.

**Tip:** If the server has only one model, it is selected automatically, and its name appears instead of "Select a model". In that case, go to the next step. With a cloud service, the "Choose a model" dialog also shows the approximate price of each model.

![The "New chat" tab. "Hello" and the message box are in the center, with the model name at the lower right of the message box and the send button at its right end](images/1-4-chat-start-light.jpg)

## 2. Send a message

1. Type a message in the message box. Example: `Introduce yourself in three lines`
2. Press `Enter`, or click the "Send" button (paper plane) at the right end of the message box. To start a new line, press `Shift` + `Enter`

The reply appears little by little. While the reply is being received, the "Send" button changes to "Stop" (square). To stop partway, click this button or press `Esc`.

![A chat tab after sending a message. The LLM's reply appears below the message that was sent](images/1-4-chat-response-light.jpg)

## Result

The reply is displayed, and the chat appears in the chat list in the left column. The beginning of the first message is used as the name of the chat and of the tab.

## Troubleshooting

- **If clicking the button at the right end of the message box (unplugged plug) opens the "Connect to an LLM" dialog**, you are not connected to an LLM. Connect by following [Connect to an LLM](1-3-connect-llm.md)
- **If "No model list (type a model name)" appears**, the server returned no model list. Type a model name in the filter field to use the model with that name
- **If an error appears instead of a reply**, it shows the cause and what to check next. Read it, then click "Try again"

## Next steps

- To regenerate or edit replies and organize chats: [Continue and organize chats](2-1-continue-organize-chat.md)
- To add image generation: complete [Connect to ComfyUI](1-5-connect-comfyui.md) and [Generate your first image](1-6-first-image.md), then go to [Generate images from a chat](4-2-image-from-chat.md)
