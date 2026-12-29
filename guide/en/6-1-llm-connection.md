# Cannot connect to the LLM, or the LLM does not reply

If you cannot connect to the LLM, or if you send a message and get no reply, the cause appears on the screen. Connection failures appear to the right of the "Connect" button in the "Connect to an LLM" dialog and in the "Settings" tab in the right column of a chat tab. Sending failures appear in a box below the text of the message. For how to connect, see [Connect to an LLM](1-3-connect-llm.md).

## What to check, in order

1. In the "Settings" tab in the right column of a chat tab, check "Base URL" and the connection status. If "Not connected" or the cause of a failure is shown, click "Reconnect". The "Connect to an LLM" dialog opens
2. For a local LLM server, check that the server is running
3. Check the base URL. Enter the part up to just before `/chat/completions`, which usually ends with `/v1`
4. For a local LLM server, check the CORS setting. For a cloud service, check the API key
5. Check that a model is selected beside the message box

## The server cannot be reached

| Message | Cause | What to do |
| --- | --- | --- |
| "No response from the server. …" | The LLM server is not running, the base URL or port is wrong, or you denied the browser's permission prompt | Check that the server is running, and check the base URL and port. If the browser asks for permission to access your local network, choose "Allow" |
| "The server responded but refused requests from this page (…) (CORS). …" | The LLM server is running but does not allow requests from the KisaraUI page | Restart the server with the command shown under "1. Start the LLM server" in the "Connect to an LLM" dialog |
| "This page is served over https, so the browser blocks http addresses other than this computer. …" | The browser is blocking requests from a page opened over `https` to an `http` server on another PC | Open KisaraUI at an `http` address, or make the server use `https` |
| "Nothing was found at this address. …" | The path of the base URL is wrong, or you connected without an API key to a server that needs one, such as Gemini | Check whether the base URL should end with `/v1`. If an API key is needed, click "Set API key" in the "Connect to an LLM" dialog and enter it |
| "The server redirected to another URL. …" | The server returned a redirect to another address. The API key is not sent to the redirect target | Enter the address of the redirect target as the base URL |

## API key and model

| Message | Cause | What to do |
| --- | --- | --- |
| "No API key" | You connected without an API key to a server that needs one | Click "Set API key" in the "Connect to an LLM" dialog and enter it |
| "The server refused the API key (…). Check the API key." | The API key is wrong, has been revoked, or is no longer kept | Check the state of the API key in the service, then enter it again from "Set API key" |
| "Connected - no model list (type the model name)" | The connection succeeded, but the server returned no model list | With a local LLM server, download a model, then click "Reconnect". With a server that does not provide a list, type the model name in the "Choose a model" dialog |
| "Not sent, because you have not yet agreed to the notice on connecting to external cloud services. …" | You have not agreed to the "Notice on external cloud services" | Connect again in the "Connect to an LLM" dialog, read the notice that appears, and click "Agree and connect" |

The API key is kept only while the page is open. After you reload the page or close the browser tab, enter it again from "Set API key".

## The reply stops partway or fails with an error

**Note:** "Try again" sends the same contents again.

| Message | Cause | What to do |
| --- | --- | --- |
| "The server did not respond in time, so the request was stopped. …" | No response arrived from the server for a certain time. What was received is kept | Check that the server is running and not overloaded, then click "Try again". If this keeps happening with a local LLM server, turn on `max_tokens` in the "Parameters" tab of the right column and enter a small value |
| "The connection was cut while receiving. What was received is kept." | The connection was lost while the reply was being received | Check the state of the server, then click "Try again" |
| "The server is busy (429). …" | The server is limiting the number of requests | Wait a while, then click "Try again" |
| "The server failed (…). Check the server log." | An error occurred inside the server | For a local LLM server, check the server log |
| "The server rejected the request: …" | The server rejected what was sent. The reason returned by the server appears after the colon | Check the reason and what was sent ([Check what was sent and the token counts](2-8-inspect-request-cost.md)) |
| "The server's reply could not be read as a chat response." | The server did not respond in the format of the OpenAI-compatible Chat Completions API | Check that the base URL points to a server that supports it |

## The message is not sent

| Message | Cause | What to do |
| --- | --- | --- |
| "Stopped because a large number of requests and replies continued in a short time. …" | The recent total of what was sent and received exceeded the limit | Choose an option in the "Continue sending to the LLM?" dialog, then send again ([How sending and runs stop automatically](5-3-guards.md)) |
| "Not sent: the content to send is too large …" | The contents of one request exceeded the limit | Summarize the history, or reduce the attached content |
| "This chat is over the … MB limit, so you can no longer send messages in it. Continue in a new chat." | The size of the chat exceeded "Limit per session (chat text)" in the "Settings" tab | Continue in a new chat |
| "Browser storage is full, so this chat cannot be saved. …" | This browser has no free space to save the chat | Click "Tidy up chats" and delete chats you do not need ([Export, import, and clean up chats and data](5-2-export-import-cleanup.md)) |

## If this does not solve the problem

- Check what was actually sent and what was received from the server ([Check what was sent and the token counts](2-8-inspect-request-cost.md))
- For failures of the service or server itself, see the information from its provider
- If you think the problem is in KisaraUI, you can report it by following [Report a problem](6-5-report-bug.md)
