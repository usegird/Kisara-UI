import type { NodeId, Workflow } from '@/graph/types';

export type AppInputValues = ReadonlyMap<string, Readonly<Record<string, unknown>>>;

export type FloatingNodes = ReadonlyMap<NodeId, NodeId | null>;

export interface EditDraft {
  readonly workflow: Workflow;
  readonly values: AppInputValues;
  readonly refs: ReadonlyMap<string, NodeId>;
  readonly cards: ReadonlyMap<NodeId, string>;
  readonly floating: FloatingNodes;
}

export const EDIT_ACTIONS = [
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
] as const;

export type EditAction = (typeof EDIT_ACTIONS)[number];

export interface EditOperation {
  readonly action: EditAction;
  readonly ref?: string | undefined;
  readonly classType?: string | undefined;
  readonly after?: string | undefined;
  readonly before?: string | undefined;
  readonly node?: string | undefined;
  readonly nodes?: readonly string[] | undefined;
  readonly keepLinks?: boolean | undefined;
  readonly input?: string | undefined;
  readonly output?: string | undefined;
  readonly from?: string | undefined;
  readonly title?: string | undefined;
  readonly mode?: string | undefined;
  readonly color?: string | undefined;
  readonly group?: string | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly hasValue: boolean;
  readonly value: unknown;
}

export type EditErrorCode =
  | 'unreadable'
  | 'missing_field'
  | 'unknown_node'
  | 'unknown_class'
  | 'unknown_input'
  | 'unknown_output'
  | 'unknown_group'
  | 'bad_ref'
  | 'input_is_linked'
  | 'input_needs_link'
  | 'input_unresolved'
  | 'not_app_input'
  | 'already_app_input'
  | 'app_input_unavailable'
  | 'wrong_value_type'
  | 'out_of_range'
  | 'not_an_option'
  | 'options_unavailable'
  | 'type_mismatch'
  | 'makes_cycle'
  | 'crosses_subgraph'
  | 'not_linked'
  | 'unknown_mode'
  | 'unknown_color'
  | 'nothing_changed';

export type CandidateKind = 'definition' | 'model' | 'other';

export interface EditCandidates {
  readonly kind: CandidateKind;
  readonly names: readonly string[];
}

export type EditOutcome =
  | {
      readonly ok: true;
      readonly index: number;
      readonly action: string;
      readonly node?: string | undefined;
      readonly group?: string | undefined;
      readonly value?: unknown;
      readonly leftAppInputs?: boolean | undefined;
    }
  | {
      readonly ok: false;
      readonly index: number;
      readonly action: string;
      readonly error: EditErrorCode;
      readonly detail?: string | undefined;
      readonly candidates?: EditCandidates | undefined;
      readonly node?: string | undefined;
    };

export class EditError extends Error {
  readonly code: EditErrorCode;
  readonly detail: string | undefined;
  readonly candidates: EditCandidates | undefined;

  constructor(code: EditErrorCode, detail?: string, candidates?: EditCandidates) {
    super(code);
    this.name = 'EditError';
    this.code = code;
    this.detail = detail;
    this.candidates = candidates;
  }
}
