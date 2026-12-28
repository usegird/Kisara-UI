import { isApiPrompt, workflowFromApiPrompt } from '@/graph/from-api-prompt';
import type { NodeDefinitionMap } from '@/graph/types';
import { t } from '@/i18n';
import { readExifTexts } from '@/lib/exif-text';
import { MEGABYTE } from '@/lib/file-size';
import { isPngData, readPngTextChunks } from '@/lib/png-text';

const WORKFLOW_KEY = 'workflow';
const PROMPT_KEY = 'prompt';
const IMAGE_SIGNATURES = [
  { type: 'JPEG', at: 0, text: '\xff\xd8\xff' },
  { type: 'GIF', at: 0, text: 'GIF8' },
  { type: 'WebP', at: 8, text: 'WEBP' },
] as const;
const WORKFLOW_FILE_MAX_MEGABYTES = 100;

type OpenedFile =
  | { readonly kind: 'workflow'; readonly source: unknown }
  | { readonly kind: 'image'; readonly texts: ReadonlyMap<string, string> };

export const WORKFLOW_FILE_MAX_BYTES = WORKFLOW_FILE_MAX_MEGABYTES * MEGABYTE;

export function readOpenedFile(buffer: ArrayBuffer, definitions: NodeDefinitionMap): OpenedFile {
  if (isPngData(buffer)) {
    const chunks = readPngTextChunks(buffer);
    const source = embeddedWorkflow(chunks, definitions);
    if (source !== undefined) return { kind: 'workflow', source };
    if (chunks.size > 0) return { kind: 'image', texts: chunks };
    throw new Error(t('graph.png.empty'));
  }

  const type = imageTypeOf(new Uint8Array(buffer));
  if (type === undefined) return { kind: 'workflow', source: readJsonFile(buffer) };
  if (type === 'GIF') throw new Error(t('graph.file.image', { type }));
  const source = embeddedWorkflow(readExifTexts(buffer), definitions);
  if (source === undefined) throw new Error(t('graph.file.noWorkflow', { type }));
  return { kind: 'workflow', source };
}

function embeddedWorkflow(
  texts: ReadonlyMap<string, string>,
  definitions: NodeDefinitionMap,
): unknown {
  const text = texts.get(WORKFLOW_KEY);
  if (text !== undefined) return JSON.parse(text) as unknown;

  const prompt = texts.get(PROMPT_KEY);
  const parsed = prompt === undefined ? undefined : parseOrText(prompt);
  return isApiPrompt(parsed) ? workflowFromApiPrompt(parsed, definitions) : undefined;
}

function readJsonFile(buffer: ArrayBuffer): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(buffer)) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(t('graph.file.notJson', { reason }), { cause: error });
  }
}

function imageTypeOf(bytes: Uint8Array): (typeof IMAGE_SIGNATURES)[number]['type'] | undefined {
  return IMAGE_SIGNATURES.find(({ at, text }) =>
    [...text].every((char, index) => bytes[at + index] === char.charCodeAt(0)),
  )?.type;
}

function parseOrText(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
