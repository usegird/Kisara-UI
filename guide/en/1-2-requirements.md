# What you need before you start

KisaraUI provides only the interface, so you need to provide an LLM for chat and ComfyUI for image generation separately. You can also use only one of them.

## Supported browsers

You need the latest version of a browser such as Chrome, Edge, Firefox, or Safari. KisaraUI is tested only in Chrome.

## What you need for chat

| What you need | Details |
| --- | --- |
| An LLM server | One that supports the OpenAI-compatible Chat Completions API: a local LLM server (e.g. Ollama, LM Studio, llama.cpp, or vLLM) or a cloud service (e.g. OpenRouter) |
| An API key | Needed when you use a cloud service. Issued by that service |

For the requirements of the PC that runs a local LLM server, see the documentation of the server and the model you use.

## What you also need to generate images

| What you need | Details |
| --- | --- |
| ComfyUI | A ComfyUI that you can start yourself, version 0.4.0 or later. Add one launch option ([Connect to ComfyUI](1-5-connect-comfyui.md)) |
| A checkpoint | The main file of an image generation model. "SDXL (WebUI like)", the first workflow you use, needs one SDXL checkpoint |
| Custom nodes (optional) | Extensions that you add to ComfyUI. You can run workflows without them, but some features require Impact Pack, Impact Subpack, or pysssss ([Generate your first image](1-6-first-image.md)) |

Put checkpoint files in the `models/checkpoints` folder of ComfyUI. If you do not have an SDXL checkpoint, you can use [`sd_xl_base_1.0.safetensors`](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0), which Stability AI publishes on Hugging Face.

For the requirements of the PC that runs ComfyUI, such as its GPU, see the [ComfyUI system requirements](https://docs.comfy.org/installation/system_requirements).

## Agreement on the first screen

When you open KisaraUI for the first time, a screen asks you to read the notices and agree to the Terms of Use and the Privacy Policy. After you agree, you can start using KisaraUI.

## Fees

**Important:** If you use a cloud LLM service or a ComfyUI on paid hosting, its provider charges you. Every action that sends a request to the LLM or ComfyUI may incur a fee.

- Requests are sent not only when you send a message or run a workflow, but also when you regenerate a reply, summarize a chat, save to memory, or use web search, and when the LLM uses a tool. One action may send several requests
- Fees are determined by the provider's terms, based on factors such as the amount of data sent and received and the content of the request. Check the provider's pricing before you use the service
- To prevent unexpected charges, set a spending limit in the provider's service

This notice applies to the actions on every page of this documentation. The other pages do not repeat it for each action.

## GPU use

**Important:** When you run a workflow, the GPU of the PC that runs ComfyUI is used. If you run an LLM server on your own PC, generating replies may also use the GPU.

This notice also applies to the actions on every page, and the other pages do not repeat it for each action.

## Next steps

- To chat with an LLM: [Connect to an LLM](1-3-connect-llm.md)
- To generate images: [Connect to ComfyUI](1-5-connect-comfyui.md)
