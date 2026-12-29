# Connect to an LLM

Connect KisaraUI to an LLM. You can connect to a local LLM server that runs on your own PC or to a cloud service.

## Prerequisites

- The server supports the OpenAI-compatible Chat Completions API ([What you need before you start](1-2-requirements.md))
- For a local LLM server: you can change its launch command or its settings
- For a cloud service: you can create an API key in that service

## Connect to a local LLM server

1. Click the "New Chat tab" button (`+`) at the left end of the row of tabs at the top of the screen. If you are not connected yet, the "Connect to an LLM" dialog appears
2. Under "1. Start the LLM server", click the name of the server you use (Ollama, LM Studio, llama.cpp, or vLLM). The dialog shows the launch command and whether a CORS setting is needed
3. Start the local LLM server, using the displayed command as a guide
4. Under "2. Connect", enter the address of the LLM server in the "Base URL" field. Enter the address up to, but not including, `/chat/completions`. In most cases, it ends with `/v1`. If you leave the field empty, KisaraUI connects to the default address of the server you selected in step 2
5. Click "Connect". If the browser asks for permission to access your local network, choose "Allow"
6. If "Connected - N models" appears to the right of the button, the connection succeeded. Click "Start a chat"

![The "Connect to an LLM" dialog. Server names are listed under "1. Start the LLM server", and "2. Connect" has the "Base URL" field and the "Connect" button](images/1-3-connect-dialog-light.jpg)

CORS is a mechanism by which a server's settings tell the browser whether to block requests from pages at a different address. Whether you need the setting depends on the server, and step 2 shows it. If it is needed, the command shown includes an option that allows requests from the KisaraUI page.

![The "Connect to an LLM" dialog after clicking a server name. It shows the launch command and whether a CORS setting is needed](images/1-3-connect-dialog-command-light.jpg)

## Connect to a cloud service

**Important:** What you enter and your settings are sent to the service. Before you connect, check the fees and how the service handles the information you enter.

**Important:** Do not tell others your API key or let it appear in a shared screen or a screenshot. Anyone who knows your API key can use the service with your account, and you are charged for it.

1. Create an API key in the service. Set an expiration date and a spending limit in case the key leaks
2. Under "2. Connect", enter the address of the service in the "Base URL" field
3. Click "Set API key". The first time, the "Notice on external cloud services" dialog appears. Read it, then click "Agree and connect"
4. "Set API key" opens in a separate window. Enter the API key in the "API key" field, then click "Connect"
5. When "Connected successfully." appears, click "Close"
6. Back in the "Connect to an LLM" dialog, make sure that "API key verified" appears to the right of "Set API key", then click "Start a chat"

A window that is separate from KisaraUI itself receives the API key and keeps it only while the page is open. For security, it is not saved in browser storage (the area where sites save their data). It is erased when you reload the page or close the browser tab, so enter it again from "Set API key". To use the same API key next time, save it in your browser's password manager.

## Result

The "Connect to an LLM" dialog closes, and you can send messages from the message box.

## Troubleshooting

- **If "Connected - no model list (type the model name)" appears**, the connection succeeded, but the server returned no model list. With a local LLM server, download a model, then click "Reconnect". With a server that does not provide a list, continue as is, and type the model name in the "Choose a model" dialog
- **If a message says that CORS rejected the request**, the LLM server is running but does not allow requests from the KisaraUI page. Restart it with the command from step 2
- **If a message says that there is no response from the server**, check that the LLM server is running and that the address and port are correct
- **If "No API key" appears**, you connected without an API key to a server that needs one. Click "Set API key" and enter the API key
- **If the window for entering the API key does not open**, the browser is blocking pop-ups. Allow pop-ups for the KisaraUI page, then click again
- **If you changed the server but KisaraUI still uses the previous one**, you closed the "Connect to an LLM" dialog without clicking "Start a chat". Connect again, then click "Start a chat"
- **If you closed the "Connect to an LLM" dialog**, click the button at the right end of the message box (unplugged plug) to open it again

## Next step

- [Start your first chat](1-4-first-chat.md)
