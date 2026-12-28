# KisaraUI

KisaraUI is a prompt-focused web UI for the [ComfyUI](https://github.com/comfyanonymous/ComfyUI)
you already run: tag autocomplete, a LoRA browser, saved styles and wildcards. It opens your
existing workflows and runs entirely in your browser. It has no server of its own.

You can also connect an LLM to edit workflows or to chat. Chat works without ComfyUI.

**[Open KisaraUI](https://kisara-ui.com)** | [Connect to ComfyUI](guide/en/1-5-connect-comfyui.md) | [Guide in Japanese](guide/ja/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="guide/en/images/1-6-workflow-dark.jpg">
  <img src="guide/en/images/1-6-workflow-light.jpg" alt="A workflow open in KisaraUI: prompts and other chosen inputs in a column on the left, the nodes in a list in the middle">
</picture>

## Features

- **Prompting:** tag autocomplete, `Ctrl` + `Up` / `Down` to change weights, and dialogs to insert
  LoRAs, styles and wildcards.
- **Chosen inputs in one column:** pick the inputs you change often and keep them next to the workflow.
- **Workflow edits with an LLM (optional):** ask for a change, review the proposed nodes and values,
  then accept all of them or one node at a time.
- **Chat with an LLM (optional):** characters with avatars, and image generation through your
  ComfyUI workflows.

Nodes are shown as a simple list. Build complex graphs in ComfyUI, then open them here.

## Getting started

1. Start ComfyUI with `--enable-cors-header https://kisara-ui.com`. The
   [connection guide](guide/en/1-5-connect-comfyui.md) shows where to add it.
2. Open [kisara-ui.com](https://kisara-ui.com) in a browser on the same PC and accept the terms.
3. Connect to ComfyUI and open a workflow.

## Requirements

- For image generation: ComfyUI 0.4.0 or later. If you open KisaraUI from another address, such as
  your own deployment, use that address in `--enable-cors-header`. Prefer a specific address over `*`.
- For the built-in "SDXL (WebUI like)" workflow: an SDXL checkpoint. LoRA tags and wildcards in the
  prompt need Impact Pack, and Face Detailer also needs Impact Subpack.
- For tag autocomplete: tags in the KisaraUI tag dictionary, or the tag list from the pysssss
  custom nodes.
- For chat and workflow edits: an LLM server or service with an OpenAI-compatible Chat Completions API.

KisaraUI is tested in Chrome.

## Development

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Before sending a change, run:

```bash
pnpm lint && pnpm exec tsc --noEmit && pnpm test && pnpm build
```

The Node.js version is pinned in `.nvmrc`, and the package manager is pnpm.

## Privacy

Usegrid institute does not collect personal information through KisaraUI. What you enter stays in your
browser, or in the user folder of the ComfyUI you connect to, and is sent only to the servers
you specify. The full privacy policy is shown in the app.

## License

KisaraUI is distributed under the Functional Source License, Version 1.1, MIT Future License
([FSL-1.1-MIT](LICENSE)). It is source-available, not Open Source. Each version becomes
available under the MIT License two years after we make it available.

- You may use, modify and redistribute it for any purpose other than a Competing Use. This
  includes internal use at a company and free, non-commercial deployments by individuals.
- A Competing Use is making it available to others in a commercial product or service that
  substitutes for KisaraUI or offers the same or substantially similar functionality.

This is a summary. The text in [`LICENSE`](LICENSE) governs.

Images, text and other content you generate with KisaraUI are not restricted by this license.
However, the models you use may have their own licenses or terms, and some of them also cover
the content you generate. Check the license of each model and comply with it.

The Terms of Service and the Privacy Policy in [`legal/`](legal/) are **not** part of the
licensed software: they are (c) Usegrid institute, all rights reserved, and apply only to the official
deployment. If you deploy or redistribute KisaraUI, replace them with your own texts
(see [`legal/README.md`](legal/README.md)).

## Contributing and security

- Contributions: see [`CONTRIBUTING.md`](CONTRIBUTING.md). Contributions are accepted under
  the MIT License.
- Bug reports and feature requests: open an issue using one of the templates. Issues are
  public: do not post personal information, API keys, or the URLs of your servers, including
  in screenshots.
- Vulnerabilities: see [`SECURITY.md`](SECURITY.md). Report them privately through GitHub
  private vulnerability reporting, not in issues.
- Questions and other feedback: use the contact form (https://contact.kisara-ui.com).

## Trademarks

KisaraUI is not affiliated with or endorsed by ComfyUI or by any LLM server or service it can
connect to. Their names are used only to describe compatibility.
