# What is KisaraUI

KisaraUI is an interface for chatting with an LLM. You open it in a browser. If you connect it to ComfyUI, you can also generate images. KisaraUI itself generates neither text nor images. It sends requests to the servers you specify, then receives and displays the results.

## What you can do

| Purpose | Connects to | Details |
| --- | --- | --- |
| Chat with an LLM | A local LLM server or a cloud service | Send messages and receive replies. You can also chat with characters and write long text |
| Generate images | Your own ComfyUI | Open a workflow, change its values, and run it |
| Use both together | Both | Generate images from a chat. Consult an LLM to edit a workflow |

You can use only chat or only image generation.

## How the screen is organized

In KisaraUI, you work in tabs lined up in a row. One tab corresponds to one chat or one workflow. You specify which ComfyUI to connect to in each image generation tab.

In this documentation, "tab" means a tab inside KisaraUI, and "browser tab" means a tab of the browser.

## How communication works

KisaraUI has no server that receives and processes your requests. When you open the page, the program is loaded into your browser. After that, the browser communicates directly with the servers you connect to.

![Diagram of the system. The top row has "Where this page is served from" and "External cloud". In the bottom row, the "Your device" frame contains "Browser", "LLM server", and "ComfyUI". Only the screen files go from the page's host to the browser, and the browser communicates directly with the external cloud, the LLM server, and ComfyUI](images/1-1-system-light.png)

What you enter and the results are not sent to the host that serves KisaraUI. For the data that is sent to the servers you connect to, see [Where your data is stored](5-1-where-data-is-stored.md).

## Before you use it

- **You provide the LLM and ComfyUI yourself.** KisaraUI does not include them ([What you need before you start](1-2-requirements.md))
- **You do not need to install anything or create an account.** Just open the page in your browser
- **You add one setting when you start each server.** The connection pages explain how ([Connect to an LLM](1-3-connect-llm.md), [Connect to ComfyUI](1-5-connect-comfyui.md))
- **Fees depend on what you connect to.** KisaraUI itself is free, but if you use a cloud LLM service or paid hosting, its provider charges you
- **Your data is saved as site data in the browser.** Open tabs, chats, and settings do not carry over to another browser or another PC. If you delete the browser data, they are deleted too. Image generation workflows can also be saved to the ComfyUI user folder or as files

## Next steps

| Purpose | Reading order |
| --- | --- |
| Chat with an LLM | [What you need before you start](1-2-requirements.md) → [Connect to an LLM](1-3-connect-llm.md) → [Start your first chat](1-4-first-chat.md) |
| Generate images | [What you need before you start](1-2-requirements.md) → [Connect to ComfyUI](1-5-connect-comfyui.md) → [Generate your first image](1-6-first-image.md) |
| Use both | Complete the two rows above, then [Work with multiple tabs](4-1-multiple-tabs.md) → [Generate images from a chat](4-2-image-from-chat.md) |
