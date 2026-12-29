# KisaraUI

KisaraUI is a web UI for chatting with LLMs and generating images with ComfyUI. It runs in your
browser, and no additional server is needed. Connect it to the LLM server, cloud API or ComfyUI you
already use. You can use chat alone, image generation alone, or both together.

KisaraUI is plain HTML and JavaScript, so you can use it without installing anything. The easiest
way is to open the version served from our CDN:

**<https://kisara-ui.com>**

To run it on your own PC instead, see [Run it locally](#run-it-locally).

[Documentation](guide/en/) | [日本語ガイド](guide/ja/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="guide/en/images/2-2-reply-dark.jpg">
  <img src="guide/en/images/2-2-reply-light.jpg" alt="A chat with a character in KisaraUI: the conversation in the middle, the character's image next to it, and the prompt items sent to the LLM on the right">
</picture>

## Features

### Chat with an LLM

- **Prompt control:** reorder and edit the items sent to the LLM, and check the raw request and token counts.
- **Dictionaries:** add lore and terms to the request only when their trigger words appear in the chat.
- **Long text:** plan an outline with the LLM, then write a story or a report along it.
- **Long chats:** regenerate replies, edit messages, branch a chat, and summarize it when it gets long.
- **Characters:** open Character Card files (PNG or JSON) and show the character's image next to the chat.

### Generate images with ComfyUI

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="guide/en/images/1-6-workflow-dark.jpg">
  <img src="guide/en/images/1-6-workflow-light.jpg" alt="A workflow open in KisaraUI: prompts and other chosen inputs in a column on the left, the nodes in a list in the middle">
</picture>

- **Your existing workflows:** open them, change the values and run them. Nodes are shown as a simple
  list, so build complex graphs in ComfyUI.
- **Prompting:** tag autocomplete, `Ctrl` + `Up` / `Down` to change weights, and dialogs to insert
  LoRAs, styles and wildcards.
- **Chosen inputs in one column:** pick the inputs you change often and keep them next to the workflow.

### Use both together

- **Images in a chat:** the LLM writes a prompt, and you check it before your ComfyUI workflow runs.
- **Workflow edits with an LLM:** ask for a change, review the proposed nodes and values, then accept
  all of them or one node at a time.

## Getting started (CDN version)

1. Open [kisara-ui.com](https://kisara-ui.com) in a browser and accept the terms.
2. Connect to what you want to use:
   - **LLM:** click `+` for a new chat tab. The dialog shows the launch command for a local LLM server.
     For a cloud service, enter its base URL and API key. See [Connect to an LLM](guide/en/1-3-connect-llm.md).
   - **ComfyUI:** start ComfyUI with `--enable-cors-header https://kisara-ui.com`, then click `+` for a
     new image generation tab. See [Connect to ComfyUI](guide/en/1-5-connect-comfyui.md).
3. Send a message, or open a workflow and run it.

## Run it locally

You can also run KisaraUI on your own PC instead of using kisara-ui.com.

1. Install [Git](https://git-scm.com), [Node.js](https://nodejs.org) 24.22.1 or later, and pnpm:

   ```bash
   npm install -g pnpm@11.25.0
   ```

2. Download KisaraUI, build it and start it:

   ```bash
   git clone https://github.com/usegird/Kisara-UI.git
   cd Kisara-UI
   pnpm install --frozen-lockfile
   pnpm build
   pnpm preview --port 5173
   ```

3. Open `http://localhost:5173` and check the usage notice. Keep the terminal open while you use KisaraUI.
4. Connect to what you want to use:
   - **Local LLM server:** allow requests from `http://localhost:5173`. The connection dialog shows the command.
   - **Cloud LLM service:** enter the API key in the window that opens from the connection dialog.
   - **ComfyUI:** start it with `--enable-cors-header http://localhost:5173`.

To start KisaraUI again later, run only `pnpm preview --port 5173`. To update, stop KisaraUI, run
`git pull`, `pnpm install --frozen-lockfile` and `pnpm build`, then start it again.

## Differences from the CDN version

A build of this repository differs from [kisara-ui.com](https://kisara-ui.com) in two ways:

- **Documents that are not in this repository:** kisara-ui.com shows its own terms, privacy policy and
  contact link. They are kept in [another repository](https://github.com/usegird/kisara-ui-policy) and apply
  only to kisara-ui.com. Without them, KisaraUI shows a usage notice instead.
- **A separate domain for API keys:** kisara-ui.com serves the page that holds API keys (the gateway) from
  `gw.kisara-ui.com`, out of reach of scripts running in the app. By default, a build serves it from the
  same origin as the app.

To do the same on your own site, prepare your own versions and point the build to them:

1. Prepare a folder outside this repository. [`tests/fixtures/deployment`](tests/fixtures/deployment/) is a sample.

   | File | Contents |
   | --- | --- |
   | `deployment.json` | The app origin, the gateway origin, the contact and source URLs, and the revision and dates of your terms |
   | `legal/<locale>/terms.txt`, `legal/<locale>/privacy.txt` | Your own terms and privacy policy, for every locale in the sample |
   | `messages/<locale>.json` | Interface texts you want to replace (optional) |

2. To separate the gateway, prepare a second domain and set it as `gatewayOrigin`. Otherwise set
   `gatewayOrigin` to `null`.
3. Set the environment variable `KISARA_DEPLOYMENT` to the absolute path of the folder, then build:
   - `pnpm build` writes the app to `dist`.
   - `pnpm build:gateway` writes the gateway to `dist-gateway`. Run it only if you set `gatewayOrigin`, and
     serve the output from that domain.

## Requirements

For chat and workflow edits with an LLM:

- An LLM server or service with an OpenAI-compatible Chat Completions API.

For image generation:

- ComfyUI 0.4.0 or later. If you open KisaraUI from another address, such as your own deployment, use
  that address in `--enable-cors-header`. Prefer a specific address over `*`.
- For the built-in "SDXL (WebUI like)" workflow: an SDXL checkpoint. LoRA tags and wildcards in the
  prompt need Impact Pack, and Face Detailer also needs Impact Subpack.
- For tag autocomplete: tags in the KisaraUI tag dictionary, or the tag list from the pysssss
  custom nodes.

KisaraUI is tested in Chrome.

## Development

Install KisaraUI as in [Run it locally](#run-it-locally), and use `pnpm dev` to see your changes as you edit.
Before sending a change, run:

```bash
pnpm lint && pnpm exec tsc --noEmit && pnpm test && pnpm build
```

The Node.js version is pinned in `.nvmrc`, and the package manager is pnpm.

## Privacy

Usegrid institute does not collect personal information through KisaraUI. What you enter stays in your
browser, or in the user folder of the ComfyUI you connect to, and is sent only to the servers
you specify. The full privacy policy is shown at kisara-ui.com.

## License

KisaraUI is distributed under the Functional Source License, Version 1.1, MIT Future License
([FSL-1.1-MIT](LICENSE)). It is source-available. Each version becomes available under
the MIT License two years after we make it available.

- You may use, modify and redistribute it for any purpose other than a Competing Use. This
  includes internal use at a company and free, non-commercial deployments by individuals.
- A Competing Use is making it available to others in a commercial product or service that
  substitutes for KisaraUI or offers the same or substantially similar functionality.

This is a summary. The text in [`LICENSE`](LICENSE) governs.

Images, text and other content you generate with KisaraUI are not restricted by this license.
However, the models you use may have their own licenses or terms, and some of them also cover
the content you generate. Check the license of each model and comply with it.

The Terms of Use and the Privacy Policy of kisara-ui.com are not part of this repository. A build you
make yourself does not include them. If you deploy KisaraUI for others, see
[Differences from the CDN version](#differences-from-the-cdn-version).

## Contributing and security

- Contributions: see [`CONTRIBUTING.md`](CONTRIBUTING.md). Contributions are accepted under
  the MIT License, to keep the reserved rights from being spread across many holders.
- Bug reports and feature requests: open an issue using one of the templates. Issues are
  public: do not post personal information, API keys, or the URLs of your servers, including
  in screenshots.
- Vulnerabilities: see [`SECURITY.md`](SECURITY.md). Report them privately through GitHub
  private vulnerability reporting, not in issues.
- Questions and other feedback: use the contact form (https://contact.kisara-ui.com).

## Trademarks

KisaraUI is not affiliated with or endorsed by ComfyUI or by any LLM server or service it can
connect to. Their names are used only to describe compatibility.
