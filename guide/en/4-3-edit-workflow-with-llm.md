# Edit a workflow with an LLM

In an image generation tab, ask the LLM to change the workflow. Proposed changes are not applied to the workflow until you confirm them. You do this in the LLM pane, a chat area that you open in the tab.

## Prerequisites

- You are connected to an LLM and have selected a model ([Start your first chat](1-4-first-chat.md)). The LLM server and the model are the same as in chat tabs
- A workflow is open in an image generation tab

## Ask the LLM for changes

**Important:** The workflow contents in the scope you select with the checkboxes are sent to the LLM server.

1. Click the speech bubbles icon ("Talk with the LLM") to the right of "Settings" in the tabs of the right column. The LLM pane opens
2. Click "Edit the workflow" above the message box. The necessary checkboxes below the message box are selected, and a guidance message appears
3. Review the scope to send in the checkboxes below the message box. Click "What is sent" to see what will be sent
4. Type your request in the message box and press `Enter`. Example: `Add a node that upscales the image by 2 before it is saved`

When the LLM edits the workflow, a bar for the proposed changes appears above the card column, and labels such as "Added" and "Changed" appear on the changed parts.

| Checkbox | What is sent when it is selected |
| --- | --- |
| Edit tools | The definitions of the tools for proposing changes. Without it, the LLM cannot propose changes |
| Workflow of this tab | The nodes, titles, connections, groups, App inputs, and input values of this tab. Includes file paths set in inputs, such as models and images. Does not include multi-line text |
| Entered text | Multi-line text such as prompts |
| Other tabs | The names and workflows of the other image generation tabs. Includes file paths set in inputs. Does not include multi-line text |
| Node definitions | The names, inputs, and outputs of the nodes on the connected ComfyUI |
| Model list | The file names of the models that appear as options in inputs |

To discuss how to write a prompt, click "Discuss the prompt" in step 2. "Empty chat" clears all the checkboxes and sends only the message you type and the system prompt selected in the heading.

In "(system prompt)" in the heading, you can select a saved system prompt template. If you select one, its text is sent at the beginning of the chat in the LLM pane of this tab. If you do not, no system prompt is sent.

## Check the proposed changes

While there are proposed changes, the card column shows them instead of the original workflow.

| Label | Meaning |
| --- | --- |
| Added | An added node or App inputs item |
| Changed | A node whose values or connections were changed. On a changed row, the original value is shown with a strikethrough, and the new value is shown below it |
| Removed | A node that will be deleted. It is dimmed in its original position |
| Moved | A reordered node |

1. Click the "Previous change" (up arrow) and "Next change" (down arrow) icons at the left end of the bar to check the changed parts one by one
2. If the bar shows "N remaining problems", click it to see the details. You can confirm the changes even if there are problems
3. To ask for corrections, send your next message without confirming. They are applied on top of the same proposed changes

While there are proposed changes, you cannot edit nodes or App inputs, start a run, save, or export in that tab. You can do so after you confirm or discard the changes.

## Confirm or discard the proposed changes

**Important:** If you click "Discard", the proposed changes are deleted without a confirmation. The chat in the LLM pane is not deleted, so you can make the same request again.

- **To apply all the changes**, click "Confirm" on the bar. "The proposal was applied." appears
- **To apply the changes to one node only**, click "Accept" on its card. The other changes remain as proposed changes
- **If you do not want to apply the changes**, click "Discard" on the bar. The original workflow appears

Confirmed changes are applied to the workflow in this tab. To save it to the ComfyUI user folder, save the workflow after you confirm ([Open and save workflows](3-1-open-save-workflow.md)).

## Close the LLM pane or delete the chat

- To close the LLM pane, click the "Close the LLM pane" icon (×) at the right end of the heading, or press `Esc`. The chat and the proposed changes are kept, and you can continue when you open it again
- To delete the chat, click the "Clear the chat" icon (eraser), or type `/clear` in the message box and send it. The "Clear this chat?" dialog appears. If you confirm, any proposed changes you have not confirmed are discarded too

**Important:** Each image generation tab has one chat in the LLM pane, and the chat is not saved anywhere. If you close the tab or reload the page, the chat and any proposed changes you have not confirmed are deleted.

## Troubleshooting

- **If the LLM only replies and no proposed changes appear**, check that "Edit tools" and "Workflow of this tab" are selected
- **If a warning icon (! in a triangle) appears on a checkbox**, the LLM is asking for a scope that is not selected. If you do not mind sending it, select the checkbox before you send a message
- **If "The LLM used all of its automatic follow-ups. Continue?" appears**, the LLM is repeatedly retrieving information and editing. To continue, click "Continue (N more)". To stop, click "Stop here"
- **If "The workflow changed after the proposal was made, so it was not applied." appears**, discard the proposed changes and make the request again
- **If you cannot click the speech bubbles icon**, the selected tab shows an image file that contains no workflow. Select an image generation tab

## Related information

- [Add, reorder, and delete nodes](3-5-edit-nodes.md)
- [Check what was sent and the token counts](2-8-inspect-request-cost.md)
- [How sending and runs stop automatically](5-3-guards.md)
