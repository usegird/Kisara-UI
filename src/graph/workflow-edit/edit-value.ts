import { MODEL_FILE } from '@/graph/model-files';
import type { NodeRow } from '@/graph/rows';
import type { InputDefinition } from '@/graph/types';
import { closestNames } from '@/graph/workflow-edit/edit-target';
import { EditError } from '@/graph/workflow-edit/edit-types';
import { isRecord, isUnknownArray } from '@/lib/guards';

const FILE_VALUE = /\.[a-z][a-z0-9]{1,11}$/i;
const PLACE_MARK = /\s\[\w+\]$/;
const UPLOAD_CONFIG = /_upload$/;

export function isFileValue(value: unknown): boolean {
  return typeof value === 'string' && FILE_VALUE.test(value.replace(PLACE_MARK, ''));
}

export type FileKind = 'none' | 'model' | 'other';

export function fileKindOf(options: readonly unknown[] | null, uploads: boolean): FileKind {
  if (uploads) return 'other';
  if (options?.some(isModelValue) === true) return 'model';
  return options?.some(isFileValue) === true ? 'other' : 'none';
}

export function isUploadInput(input: Pick<InputDefinition, 'config'>): boolean {
  return Object.entries(input.config).some(
    ([key, value]) => UPLOAD_CONFIG.test(key) && value !== false,
  );
}

export function isModelValue(value: unknown): value is string {
  return typeof value === 'string' && MODEL_FILE.test(value);
}

export function checkRowValue(row: NodeRow, value: unknown): void {
  if (row.type === 'COMBO') return checkOption(row, value);
  if (row.number !== null) return checkNumber(row, value);
  if (row.type === 'BOOLEAN') return expectType(typeof value === 'boolean', 'boolean');
  if (row.type === 'STRING') return expectType(typeof value === 'string', 'string');
  expectType(!isRecord(value) && !isUnknownArray(value) && value !== null, row.type);
}

function expectType(ok: boolean, wanted: string): void {
  if (!ok) throw new EditError('wrong_value_type', wanted);
}

function checkOption(row: NodeRow, value: unknown): void {
  if (row.options === null || row.optionsUnlisted) throw new EditError('options_unavailable');
  if (row.options.includes(value)) return;
  const names = row.options.map(String);
  const kind = fileKindOf(row.options, row.imageUpload);
  throw new EditError('not_an_option', undefined, {
    kind: kind === 'none' ? 'definition' : kind,
    names: closestNames(String(value), names),
  });
}

function checkNumber(row: NodeRow, value: unknown): void {
  const spec = row.number;
  if (spec === null) return;
  const wanted = spec.integer ? 'integer' : 'number';
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new EditError('wrong_value_type', wanted);
  }
  if (spec.integer) expectType(Number.isInteger(value), wanted);
  const low = spec.min !== null && value < spec.min;
  const high = spec.max !== null && value > spec.max;
  if (low || high) {
    throw new EditError('out_of_range', `${String(spec.min ?? '')}..${String(spec.max ?? '')}`);
  }
}
