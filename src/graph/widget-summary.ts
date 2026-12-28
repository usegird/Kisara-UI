import { NODE_MODE, type NodeDefinition, type WorkflowNode } from '@/graph/types';
import { resolveWidgetValues, widgetValueEntries } from '@/graph/widgets';
import { formatValue } from '@/lib/text';

export interface AppValueRef {
  readonly promptNodeId: string;
  readonly widgetName: string;
  readonly label: string | null;
}

export interface ValuePart {
  readonly text: string;
  readonly label: string;
  readonly bypassed: boolean;
  readonly app?: AppValueRef;
}

export function summarizeValues(
  node: WorkflowNode,
  definition: NodeDefinition | undefined,
  appRefOf: (name: string | null, index: number) => AppValueRef | undefined = () => undefined,
): readonly ValuePart[] {
  const named = definition ? namedWidgets(node, definition) : null;
  const entries = named ?? widgetValueEntries(node);

  const bypassed = node.mode === NODE_MODE.bypass;

  return entries
    .map((entry, index) =>
      withAppRef(
        valuePartOf(entry.name, entry.value, bypassed),
        appRefOf(named === null ? null : entry.name, index),
      ),
    )
    .filter((part) => part.text.length > 0 || part.app !== undefined);
}

export function withAppRef(part: ValuePart, app: AppValueRef | undefined): ValuePart {
  return app === undefined ? part : { ...part, app };
}

export function withEnteredValues(
  parts: readonly ValuePart[],
  entered: readonly unknown[],
): readonly ValuePart[] {
  return parts
    .map((part, index) => {
      const value = entered[index];
      if (part.app === undefined || value === undefined) return part;
      return withAppRef(valuePartOf(part.app.label, value, part.bypassed), part.app);
    })
    .filter((part) => part.text.length > 0);
}

export function valuePartOf(name: string | null, value: unknown, bypassed: boolean): ValuePart {
  return labelled(name, value, formatValue(value), bypassed);
}

function namedWidgets(
  node: WorkflowNode,
  definition: NodeDefinition,
): { name: string | null; value: unknown }[] | null {
  const widgets = resolveWidgetValues(node, definition);
  if (!widgets.ok) return null;

  return widgets.inputs
    .filter((input) => input.isWidget)
    .map((input) => ({ name: input.name, value: widgets.byInput.get(input.name) }));
}

function labelled(name: string | null, value: unknown, text: string, bypassed: boolean): ValuePart {
  const needsName = name !== null && (typeof value === 'number' || typeof value === 'boolean');

  return { text, label: needsName ? `${name}: ${text}` : text, bypassed };
}
