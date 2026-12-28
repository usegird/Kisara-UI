# Use web search

Set up the LLM so that it searches the web and bases its replies on the results. For each reply, the LLM decides whether to search.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md))
- You are using a model that supports tool calls (a mechanism by which the LLM, in its reply, asks for a predefined function to be run)
- You are connected to OpenRouter. Web search uses a feature of OpenRouter, so it does not work with other servers

The settings in the "Features" tab apply to all chats.

## Turn on web search

**Important:** When web search is on, each time you send a message, OpenRouter searches and fetches pages as many times as the LLM decides is necessary. Searches and fetches incur additional fees, separate from the token fees. The text of fetched pages also counts as input tokens, so some pages use a large number of tokens. The searches run inside OpenRouter, so you cannot choose whether to allow each one. Set a spending limit in OpenRouter.

1. Click the "Features" tab in the right column
2. In "Tool" on the "Web search" card, select the service to use for searches. The fees depend on the service you select
3. In the `max_tool_calls` field, enter the maximum number of searches and fetches for each message you send. You can enter a value from 1 to 30
4. In the `max_content_tokens` field, enter the maximum amount of text (in tokens) to pass to the LLM from one fetched page. You can enter a value from 256 to 200000
5. Click the "Web search" checkbox in the heading of the card. The "Turn on web search?" dialog appears
6. Read it, then click "Turn on". If you do not want to turn it on, click "Cancel"

![The "Turn on web search?" dialog. It explains the additional fees, setting a spending limit, and information not to enter in the chat, and has the "Cancel" and "Turn on" buttons](images/2-6-web-search-confirm-light.jpg)

Web search is used from the next message you send. If a search takes time, "Running tools" appears while the reply is being received. After the search results arrive, "N search results" is displayed until the reply is complete. Below the reply, the pages that were referred to are listed under the heading "Sources". Click a row in the list to open that page in another browser tab.

![A reply that used web search. Below the text, the heading "Sources" lists the names and domains of the five pages that were referred to, with numbers](images/2-6-web-search-result-light.jpg)

To see the number of web searches and the number of tokens used, click the "Show response information" icon (i in a circle) below the reply.

**Important:** The checked state of "Web search" is saved in this browser and does not change when you close the page. The next time you open KisaraUI, web search is still on. KisaraUI does not show the confirmation, and web search is used for the messages you send. If you do not want to use it, clear the checkbox.

## Troubleshooting

- **If the LLM does not search even though web search is on**, check that you are connected to OpenRouter and that "Tool" is not set to "Disabled". The LLM decides whether to search, so it does not search for some questions

## Related information

- [Check what was sent and the token counts](2-8-inspect-request-cost.md)
- [Adjust what is sent to the LLM](2-3-tune-request.md)
- [How sending and runs stop automatically](5-3-guards.md)
