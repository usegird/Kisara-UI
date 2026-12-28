import type { ToolDefinition } from '@/port/llm-port';

export const LOOK_UP_TOOL = 'look_up';
export const EDIT_WORKFLOW_TOOL = 'edit_workflow';
export const CREATE_WORKFLOW_TOOL = 'create_workflow';

const TEXT = { type: 'string' } as const;

const ACTION_FIELDS = [
  'Fields by action (? = optional).',
  'addNode: classType, ref?, title?, after?.',
  'removeNode: node, keepLinks?.',
  'setInput: node, input, value.',
  'addAppInput: node, input, before?.',
  'setAppInput: node, input, width?, height?, before?.',
  'removeAppInput: node, input.',
  'connect: from, output, node, input; replaces the link into that input.',
  'disconnect: node, input.',
  'setNode: node, title?, mode?, color?.',
  'moveNode: node, after.',
  'group: nodes, title?, color?.',
  'setGroup: group, title?, color?.',
  'ungroup: group.',
].join(' ');

const OPERATION_FIELDS = {
  action: {
    type: 'string',
    description: ACTION_FIELDS,
    enum: [
      'addNode',
      'removeNode',
      'setInput',
      'setNode',
      'moveNode',
      'connect',
      'disconnect',
      'group',
      'setGroup',
      'ungroup',
      'addAppInput',
      'removeAppInput',
      'setAppInput',
    ],
  },
  node: {
    ...TEXT,
    description:
      'Card number ("#12", or "#12.3" inside a subgraph) or a ref. Numbers stay as in the ' +
      'latest user message, even after edits. connect: the receiving node.',
  },
  input: { ...TEXT, description: 'Input name on node.' },
  from: { ...TEXT, description: 'connect: number or ref of the giving node.' },
  output: { ...TEXT, description: 'connect: output name on from.' },
  value: {
    anyOf: [{ type: 'number' }, { type: 'boolean' }, { type: 'string' }],
    description: 'New value, in the type of the input.',
  },
  classType: { ...TEXT, description: 'Node class.' },
  ref: {
    ...TEXT,
    description:
      'Your name for the new node, starting with a letter. Use it to name the node later.',
  },
  after: {
    ...TEXT,
    description:
      'Place after this node; "" is the top. addNode: leave it out, the links decide the place.',
  },
  keepLinks: {
    type: 'boolean',
    description: 'true joins the links before and after the removed node.',
  },
  title: TEXT,
  mode: { type: 'string', enum: ['active', 'mute', 'bypass'] },
  color: { ...TEXT, description: '#rrggbb, or "" for none.' },
  nodes: { type: 'array', items: TEXT, description: 'Numbers or refs to group.' },
  group: { ...TEXT, description: 'Group key from look_up.' },
  before: { ...TEXT, description: 'Place before this app input ("#12/input").' },
  width: { type: 'integer', description: '1 to 12.' },
  height: { type: 'integer', description: 'In pixels.' },
} as const;

const OPERATIONS = {
  type: 'array',
  description: 'Applied in order, up to 100. One that fails is reported; the rest still apply.',
  items: { type: 'object', properties: OPERATION_FIELDS, required: ['action'] },
} as const;

const TITLE = {
  ...TEXT,
  description: 'What this does, in one short line for the user, without node numbers.',
};

export const WORKFLOW_CHAT_TOOLS: readonly ToolDefinition[] = [
  tool(
    LOOK_UP_TOOL,
    'Read the open workflow and the node definitions of the connected ComfyUI. Ask for everything ' +
      'you need in one call; long results are cut.',
    {
      requests: {
        type: 'array',
        description: '1 to 10 requests, answered in order.',
        items: {
          type: 'object',
          properties: {
            kind: {
              type: 'string',
              enum: ['workflow', 'tabs', 'search', 'definition'],
              description:
                'workflow: the nodes named in nodes, in full, or another tab. The overview of this ' +
                'tab already comes with the latest user message. ' +
                'definition: inputs, outputs and options of one class. ' +
                'search: find classes by name or type; only when you do not know the class name. ' +
                'tabs: list the other open workflows (read only).',
            },
            nodes: {
              type: 'array',
              items: TEXT,
              description: 'workflow: only these, in full. Card numbers or refs.',
            },
            tab: { ...TEXT, description: 'workflow: a tab from tabs; leave out for this tab.' },
            query: { ...TEXT, description: 'search: words in the name.' },
            inputType: { ...TEXT, description: 'search: has an input of this type (LATENT).' },
            outputType: { ...TEXT, description: 'search: has an output of this type.' },
            withDefinitions: {
              type: 'boolean',
              description: 'search: add the definitions of the best matches.',
            },
            classType: { ...TEXT, description: 'definition: node class.' },
            optionsQuery: {
              ...TEXT,
              description: 'definition: only options containing this text.',
            },
          },
          required: ['kind'],
        },
      },
    },
    ['requests'],
  ),
  tool(
    EDIT_WORKFLOW_TOOL,
    'Edit a proposal made from the open workflow. The workflow changes only when the user ' +
      'confirms. The app sets positions.',
    { title: TITLE, operations: OPERATIONS },
    ['title', 'operations'],
  ),
  tool(
    CREATE_WORKFLOW_TOOL,
    'Propose a new workflow built from nothing. Replaces the current proposal; the open ' +
      'workflow stays as it is.',
    {
      name: { ...TEXT, description: 'File name of the new workflow, without extension.' },
      title: TITLE,
      operations: OPERATIONS,
    },
    ['name', 'title', 'operations'],
  ),
];

function tool(
  name: string,
  description: string,
  properties: Readonly<Record<string, unknown>>,
  required: readonly string[],
): ToolDefinition {
  return {
    type: 'function',
    function: { name, description, parameters: { type: 'object', properties, required } },
  };
}
