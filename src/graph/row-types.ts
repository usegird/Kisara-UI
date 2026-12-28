import type { BorrowedSource } from '@/graph/frontend-nodes/value-definition';
import type { NumberSpec } from '@/graph/number-spec';
import type { LinkId, NodeId, NoteNotation } from '@/graph/types';
import type { ValuePart } from '@/graph/widget-summary';

export type NodeRowKind =
  | 'widget'
  | 'link'
  | 'socket'
  | 'unresolved';

export interface RowSource {
  readonly linkId: LinkId;
  readonly nodeId: NodeId;
  readonly slot: number;
  readonly type: string;
  readonly label: string;
  readonly values: readonly ValuePart[];
  readonly muted: boolean;
  readonly sourceIndex: string | null;
}

export type RowTarget =
  | {
      readonly kind: 'node';
      readonly nodeId: NodeId;
      readonly classType: string;
      readonly borrowed?: BorrowedSource | undefined;
    }
  | {
      readonly kind: 'subgraph';
      readonly subgraphId: string;
      readonly innerNodeId: NodeId;
      readonly innerClassType: string;
      readonly widgetName?: string;
      readonly entryNodeId?: NodeId;
    }
  | {
      readonly kind: 'instance';
      readonly nodeId: NodeId;
      readonly slot: number;
      readonly innerNodeId: NodeId;
      readonly innerClassType: string;
    };

export interface NodeRow {
  readonly name: string;
  readonly label: string;
  readonly type: string;
  readonly slotType?: string;
  readonly kind: NodeRowKind;
  readonly required: boolean;
  readonly value: unknown;
  readonly source: RowSource | null;
  readonly options: readonly unknown[] | null;
  readonly target: RowTarget | null;
  readonly widgetName: string;
  readonly appInput: boolean;
  readonly inputSlot: number | null;
  readonly linkable: boolean;
  readonly multiline: boolean;
  readonly notation?: NoteNotation | undefined;
  readonly number: NumberSpec | null;
  readonly height: number | null;
  readonly imageUpload: boolean;
  readonly optionsUnlisted: boolean;
}
