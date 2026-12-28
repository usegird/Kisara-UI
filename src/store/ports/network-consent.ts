import { t } from '@/i18n';
import { isRemoteHost } from '@/lib/remote-host';
import type { AnnouncementPort } from '@/port/announcement-port';
import type { ComfyPort } from '@/port/comfy-port';
import type { EmbeddingPort } from '@/port/embedding-port';
import type { LlmEndpoint, LlmPort, LlmResult } from '@/port/llm-port';
import { failureCategoryOf } from '@/queue/failure-category';
import { useSettingsStore } from '@/store/use-settings-store';
import { cloudAgreed, comfyRemoteAgreed, termsAccepted } from '@/store/use-terms-store';

export class ConsentRequiredError extends Error {}

export class UnreachableError extends Error {}

export interface ComfyReachability {
  readonly reachable: (baseUrl: string) => boolean;
  readonly onUnreachable: (baseUrl: string) => void;
}

let reach: ComfyReachability = { reachable: () => true, onUnreachable: () => undefined };

export function setComfyReachability(next: ComfyReachability): void {
  reach = next;
}

export function isComfyReachable(baseUrl: string): boolean {
  return reach.reachable(baseUrl);
}

type Use = 'request' | 'connect' | 'socket' | 'url' | 'key' | 'local';

const WITHOUT_REACH: ReadonlySet<Use> = new Set(['connect', 'socket', 'key']);

type Plan<P> = { readonly [G in keyof P]: { readonly [K in keyof P[G]]-?: Use } };

const COMFY_PLAN: Plan<ComfyPort> = {
  connection: { check: 'connect', diagnose: 'connect', failureOf: 'local', systemStats: 'request' },
  definitions: { fetchAll: 'request', fetchOne: 'request', fetchFrequency: 'request' },
  run: { submit: 'request', interrupt: 'request', rejectionOf: 'local' },
  events: { connect: 'socket' },
  queue: {
    fetchQueue: 'request',
    deleteQueued: 'request',
    fetchHistory: 'request',
    fetchHistoryItem: 'request',
    fetchPromptFromImage: 'request',
    fetchWorkflowFromImage: 'request',
    fetchOutputImage: 'request',
    outputSrc: 'key',
    entryNodesOf: 'local',
    entryFailureOf: 'local',
    entryCachedOf: 'local',
    entryTextsOf: 'local',
    entryOutputsOf: 'local',
    promptNodesOf: 'local',
  },
  workflows: {
    list: 'request',
    fetch: 'request',
    save: 'request',
    saveFailure: 'local',
    ownerOf: 'request',
    remove: 'request',
    listTemplates: 'request',
    fetchTemplate: 'request',
    templateThumbnailSrc: 'url',
  },
  models: {
    fetchFiles: 'request',
    fetchMetadata: 'request',
    listNotes: 'request',
    fetchNotes: 'request',
    fetchPysssssNotes: 'request',
    hasNotesRoute: 'request',
    fetchModelJson: 'request',
    fetchJsonEdits: 'request',
    saveJsonEdits: 'request',
    saveNotes: 'request',
    previewSrc: 'url',
  },
  inputImages: {
    upload: 'request',
    uploadTemp: 'request',
    uploadOutput: 'request',
    src: 'url',
    probe: 'request',
  },
  assets: {
    fetchStyleTable: 'request',
    fetchSavedStyles: 'request',
    fetchSavedStyle: 'request',
    saveStyle: 'request',
    fetchWildcards: 'request',
    fetchWildcardEntries: 'request',
  },
  tags: {
    fetchPysssss: 'request',
    fetchDictionaries: 'request',
    fetchDictionary: 'request',
    fetchOverrides: 'request',
    saveDictionary: 'request',
    saveOverrides: 'request',
  },
  runHistory: {
    list: 'request',
    fetch: 'request',
    save: 'request',
    sourcesOf: 'local',
    fetchImageFiles: 'request',
    saveImageFiles: 'request',
  },
  chats: {
    listMetas: 'request',
    fetchChat: 'request',
    saveChat: 'request',
    removeChat: 'request',
    isFull: 'local',
  },
  library: { list: 'request', save: 'request', fetchImage: 'request', remove: 'request' },
  userFiles: { list: 'request', read: 'request', remove: 'request' },
  manager: {
    fetchVersion: 'request',
    fetchMappings: 'request',
    fetchModels: 'request',
    enqueueInstall: 'request',
    startQueue: 'request',
    reboot: 'request',
  },
};

type AnyFunction = (...args: unknown[]) => unknown;

function refuse(use: Exclude<Use, 'local'>, error: Error): unknown {
  if (use === 'url' || use === 'key') return null;
  if (use === 'socket') throw error;
  return Promise.reject(error);
}

type Refusal = (use: Use, args: readonly unknown[]) => Error | null;

type FailureWatch = (use: Use, error: unknown, args: readonly unknown[]) => void;

function guard<P extends object>(
  port: P,
  plan: Plan<P>,
  refusalOf: Refusal,
  onFailure?: FailureWatch,
): P {
  const guarded: Record<string, Record<string, unknown>> = {};
  const groups = plan as Readonly<Record<string, Readonly<Record<string, Use>>>>;
  for (const [group, uses] of Object.entries(groups)) {
    const source = (port as Record<string, Record<string, unknown> | undefined>)[group] ?? {};
    const wrapped: Record<string, unknown> = {};
    for (const [name, use] of Object.entries(uses)) {
      const fn = source[name];
      if (typeof fn !== 'function') continue;
      const call = fn as AnyFunction;
      wrapped[name] =
        use === 'local'
          ? call
          : (...args: unknown[]) => {
              const refusal = refusalOf(use, args);
              if (refusal !== null) return refuse(use, refusal);
              return watched(Reflect.apply(call, source, args), use, (failedUse, error) =>
                onFailure?.(failedUse, error, args),
              );
            };
    }
    guarded[group] = wrapped;
  }
  return guarded as P;
}

function watched(
  result: unknown,
  use: Use,
  onFailure: ((use: Use, error: unknown) => void) | undefined,
): unknown {
  if (onFailure === undefined || !(result instanceof Promise)) return result;
  return result.catch((error: unknown) => {
    onFailure(use, error);
    throw error;
  });
}

function comfyAllowed(baseUrl: string): boolean {
  if (!termsAccepted()) return false;
  return !isRemoteHost(baseUrl) || comfyRemoteAgreed();
}

function baseUrlOfArgs(args: readonly unknown[]): string {
  const [first] = args;
  if (typeof first === 'object' && first !== null && 'baseUrl' in first) {
    const { baseUrl } = first;
    if (typeof baseUrl === 'string') return baseUrl;
  }
  const url = args.find((arg) => typeof arg === 'string');
  return typeof url === 'string' ? url : '';
}

function comfyRefusal(use: Use, args: readonly unknown[]): Error | null {
  const baseUrl = baseUrlOfArgs(args);
  if (!comfyAllowed(baseUrl)) return new ConsentRequiredError(t('api.consentRequired'));
  if (!WITHOUT_REACH.has(use) && !reach.reachable(baseUrl)) {
    return new UnreachableError(t('api.comfyUnreachable'));
  }
  return null;
}

export function guardComfyPort(port: ComfyPort): ComfyPort {
  const onFailure: FailureWatch = (use, error, args) => {
    if (use !== 'request') return;
    const failure = port.connection.failureOf(error);
    if (failure === null) return;
    const category = failureCategoryOf(failure);
    if (category === 'unreachable' || category === 'timeout') {
      reach.onUnreachable(baseUrlOfArgs(args));
    }
  };
  return guard(port, COMFY_PLAN, comfyRefusal, onFailure);
}

function llmAllowed(endpoint: LlmEndpoint): boolean {
  return !isRemoteHost(endpoint.baseUrl) || cloudAgreed();
}

function refusedLlm<T>(): Promise<LlmResult<T>> {
  return Promise.resolve({ ok: false, failure: { kind: 'consent' } });
}

export function guardLlmPort(port: LlmPort): LlmPort {
  return {
    listModels: (endpoint, signal) =>
      llmAllowed(endpoint) ? port.listModels(endpoint, signal) : refusedLlm(),
    checkKey: (endpoint, signal) =>
      llmAllowed(endpoint) ? port.checkKey(endpoint, signal) : refusedLlm(),
    streamChat: (endpoint, request, { onEvent, signal }) =>
      llmAllowed(endpoint) ? port.streamChat(endpoint, request, { onEvent, signal }) : refusedLlm(),
  };
}

export function guardEmbeddingPort(port: EmbeddingPort): EmbeddingPort {
  return {
    load: (model, onProgress) =>
      useSettingsStore.getState().loreSemantic
        ? port.load(model, onProgress)
        : Promise.resolve({ ok: false, message: t('api.consentRequired') }),
    embed: (texts, kind) => port.embed(texts, kind),
    unload: () => port.unload(),
    stored: () => port.stored(),
    remove: (id) => port.remove(id),
  };
}

export function guardAnnouncementPort(port: AnnouncementPort): AnnouncementPort {
  return { list: () => (termsAccepted() ? port.list() : Promise.resolve(null)) };
}
