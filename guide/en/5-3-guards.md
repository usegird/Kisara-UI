# How sending and runs stop automatically

When sending to the LLM or repeated runs reach a limit, KisaraUI stops automatically or asks whether to continue. The limits are shown under "Safeguards" in the "Settings" tab of the right column.

## Why there are limits

Sending to a cloud LLM incurs fees, and running on ComfyUI uses the GPU. If exchanges with the LLM continue automatically, or if runs that fail immediately are repeated, fees and GPU use may go on without you noticing. The limits stop such behavior partway.

**Important:** These safeguards are a minimum level of protection for expected cases. They do not guarantee that excessive sending or runs are prevented. When you use KisaraUI, always watch the runs yourself and set a spending limit (quota) in the service you connect to.

## Conditions for stopping

| Applies to | Condition (default value) | What happens |
| --- | --- | --- |
| One request to the LLM | The estimated size of the contents exceeds 524,288 tokens | It is not sent |
| Total sent to the LLM | In the last 30 minutes, the input exceeded 100 million tokens or the output exceeded 10 million tokens | Stops the reply being received and shows the "Continue sending to the LLM?" dialog |
| A reply from the LLM | No content arrives for 5 minutes | Stops receiving. What has been received is kept |
| Times the LLM continues automatically after receiving a tool result | 3 times for each message you send | Shows "The LLM used all of its automatic follow-ups. Continue?" |
| Workflows run by the LLM (when the confirmation is skipped) | 1 for each reply | Waits for your approval from the second one on |
| Repeated runs | 5 failures in a row | Stops repeating |
| Repeated runs | 1000 runs since repeating started | Stops repeating |
| Repeated runs | Less than 1000 milliseconds have passed since the previous run | Waits until 1000 milliseconds have passed before sending the next run |

A token is the unit in which an LLM counts text. Repeated runs also stop when ComfyUI does not accept a run and when you close the tab.

## When a confirmation appears

- **The "Continue sending to the LLM?" dialog**: If you click "Continue", the total is counted again from zero, and you can send again. The request that was stopped is not sent again automatically. If you click "Keep stopped", the confirmation appears again the next time you try to send. If you did not expect this, check your usage in the service you connect to
- **"The LLM used all of its automatic follow-ups. Continue?"**: If you click "Continue (3 more)", the LLM continues from where it stopped. If you click "Stop here", the tool calls that were waiting are not run

## Confirmations before sending and running

Apart from the limits, a confirmation appears before the following actions.

| Action | Confirmation |
| --- | --- |
| Connecting to a cloud LLM service for the first time | The "Notice on external cloud services" dialog. Nothing is sent until you agree |
| Connecting to a ComfyUI outside your own PC or home network | The "Notice on connecting to an external ComfyUI" dialog |
| The LLM calls a workflow | Shows "Approve" and "Reject" for each call. The workflow does not run until you click "Approve" |

## What changes when you skip confirmations

If you turn on "Skip confirmation before running" in the "Features" tab in the right column of a chat tab, the "Skip workflow run confirmation" dialog appears. If you click "I understand", workflows called by the LLM run without you clicking "Approve".

- Depending on the LLM's reply, workflows you did not intend to run may run and use the GPU of ComfyUI
- If you use a ComfyUI on paid hosting, each run may incur a fee

If you turn on "Prompt/dictionary updates", changes that the LLM makes to the prompt composition and dictionaries are applied without confirmation. To undo a change, click "Undo" on the card below the reply.

## Before you use it

- **These limits are not limits on fees.** With a model that has a high unit price, the fees incurred before the stop are also high. Use an API key for which you have set a spending limit in the service you connect to
- **Token counts are estimates.** They may differ from the number actually used. The request that exceeded the limit is completed before the stop
- **Totals are counted only while the page is open.** They start again from zero when you reload the page. If you have several browser tabs open, each browser tab is counted separately
- **You cannot change the values under "Safeguards" on the screen.**

## Related information

- For errors shown after a stop: [Cannot connect to the LLM, or the LLM does not reply](6-1-llm-connection.md)
- For calling workflows from the LLM: [Generate images from a chat](4-2-image-from-chat.md)
- For how to use repeated runs: [Change values and run](3-2-run-with-values.md)
