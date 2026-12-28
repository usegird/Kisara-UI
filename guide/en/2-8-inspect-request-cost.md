# Check what was sent and the token counts

Check what KisaraUI sent to the LLM, what it received from the LLM, and the token counts of each reply. A token is the unit in which an LLM counts text. The fees of cloud services are usually based on the number of input and output tokens.

## Prerequisites

- You have sent at least one message ([Start your first chat](1-4-first-chat.md))

The actions on this page only display information. They do not send anything to the LLM.

## Check the contents before sending

1. Click the "Prompt" tab in the right column
2. Click "Show raw request data" at the bottom of the tab. The "What will be sent" dialog opens and shows, as JSON, what will be sent next. It includes the message you are typing in the message box
3. In the row below "Show raw request data", check "Total ≈N tokens". If the limit of the connected model is known, "Total ≈N / limit tokens" appears

If you change items in the "Prompt" tab while the "What will be sent" dialog is open, its contents are updated. The total token count is an estimate. The actual number may be about 0.5 to 2 times the estimate, so use it only as a guide. The number of input tokens that were actually used by the last request is shown as "Last sent: N" in the row above the total.

**Important:** When the LLM uses a feature (such as dice, or editing a workflow in the LLM pane), KisaraUI sends everything again with the result added to the history. As a result, the total amount sent for one message grows to about two times, three times, and so on, with each additional request. This is not included in the estimated total.

## Check what was sent

1. In the chat, point to a message that you sent. Icons appear below the message
2. Click the "Show sent raw data" icon (file with braces). The "Sent data" dialog opens and shows, as JSON, what was sent to get the reply to that message
3. If you regenerated the reply, select the number of a candidate in "Candidate to show". The displayed contents change to those of the selected candidate
4. If the LLM used a feature and two or more requests were sent, use `‹` and `›` to switch between them in the order in which they were sent. The last request is shown first
5. To copy the contents, click "Copy the sent raw data"

The sent data includes the model name, the generation settings, the messages of the prompt composition and history, and the definitions of the features you turned on. The API key and the address of the server are not shown.

## Check what was received

1. Point to a reply from the LLM and click the "Show received raw data" icon (file with a down arrow). The "Received data" dialog opens and shows exactly what was received from the server
2. If there were two or more responses, use `‹` and `›` to switch between them in the order in which they were received
3. To copy the contents, click "Copy the received raw data"

**Note:** KisaraUI keeps the sent and received data only while the page is open and does not save it. The data is deleted when you reload the page, and the icons no longer appear for earlier messages. For how the service handles the data, see the information that it provides.

## Check the token counts of each reply

![A reply with its response information open. The input and output token counts and the throughput are shown below the reply](images/2-8-response-stats-light.jpg)

Point to a reply from the LLM and click the "Show response information" icon (i in a circle). The response information appears below the icon.

| Item | Details |
| --- | --- |
| Responses | The number of times the LLM generated text to make one reply. Appears only when it is 2 or more, in which case the other items are totals |
| Tokens | The number of input and output tokens. The input includes cached tokens |
| Cache read | The number of input tokens that were read from the server's cache. Not shown when it is 0 |
| Cache write | The number of input tokens that were written to the server's cache. Not shown when it is 0 |
| Throughput | The number of output tokens per second |
| Web search, Web fetch, and Tool calls | The number of searches, page fetches, and tool calls that the server ran. Shown only for replies that used web search |

The response information is saved in this browser along with the chat and is still shown after you reload the page. If the server does not return token counts, the corresponding items are not shown.

## Troubleshooting

- **If the "Show sent raw data" or "Show received raw data" icon does not appear**, the page was reloaded after that message was sent. Send the message again, or use "Show raw request data" to check what will be sent next

## Related information

- [Adjust what is sent to the LLM](2-3-tune-request.md)
- [Use web search](2-6-web-search.md)
- [How sending and runs stop automatically](5-3-guards.md)
- [Cannot connect to the LLM, or the LLM does not reply](6-1-llm-connection.md)
