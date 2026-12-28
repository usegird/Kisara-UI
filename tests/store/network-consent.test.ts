// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { semanticModelFor } from '@/chat/semantic-models';
import { categoryOf } from '@/store/kit/failure-category';
import { comfyPort } from '@/store/ports/comfy-port';
import { embeddingPort, installEmbeddingPort } from '@/store/ports/embedding-port';
import { installLlmPort, llmPort } from '@/store/ports/llm-port';
import {
  ConsentRequiredError,
  setComfyReachability,
  UnreachableError,
} from '@/store/ports/network-consent';
import { selectReachable, useConnectionStore } from '@/store/use-connection-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { TERMS_REVISION, useTermsStore } from '@/store/use-terms-store';

import { fakeEmbeddingPort } from '../helpers/embedding';
import { fakeLlmPort } from '../helpers/llm';

const BASE = 'http://comfy';
const FILE = { filename: 'a.png', subfolder: '', type: 'output' } as const;

const fetchSpy = vi.spyOn(globalThis, 'fetch');

beforeEach(() => {
  fetchSpy.mockReset().mockResolvedValue(new Response('{}', { status: 200 }));
});

afterEach(() => {
  useSettingsStore.setState({ loreSemantic: false });
});

describe('ComfyUI の窓口（利用規約）', () => {
  beforeEach(() => useTermsStore.setState({ accepted: null }));

  it('同意していなければ、要求は送らずに同意が無いことで失敗する', async () => {
    await expect(comfyPort().definitions.fetchAll(BASE)).rejects.toBeInstanceOf(
      ConsentRequiredError,
    );
    await expect(comfyPort().run.interrupt(BASE, 'p1')).rejects.toBeInstanceOf(
      ConsentRequiredError,
    );
    await expect(comfyPort().workflows.list(BASE)).rejects.toBeInstanceOf(ConsentRequiredError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('同意していなければ、画面が読み込む URL を作らず、通知の接続も張らない', () => {
    expect(comfyPort().queue.outputSrc(BASE, FILE)).toBeNull();
    expect(comfyPort().inputImages.src(BASE, 'a.png')).toBeNull();
    expect(() =>
      comfyPort().events.connect({
        baseUrl: BASE,
        clientId: 'c',
        onEvent: () => undefined,
        onStatus: () => undefined,
        reconnect: {
          maxAttempts: 0,
          baseDelayMs: 0,
          maxDelayMs: 0,
          openTimeoutMs: 0,
          maxDrops: null,
        },
      }),
    ).toThrow(ConsentRequiredError);
  });

  it('通信しない関数は同意が無くても使える', () => {
    expect(comfyPort().connection.failureOf(new Error('x'))).toBeNull();
    const entry = { prompt: [0, 'p1', { '1': { class_type: 'A', inputs: {} } }, {}, []] };
    const nodes = comfyPort().queue.entryNodesOf(entry);
    expect(nodes).not.toBeNull();
    expect(
      comfyPort()
        .queue.promptNodesOf(nodes ?? {})
        .get('1')?.classType,
    ).toBe('A');
    expect(comfyPort().queue.entryFailureOf(entry)).toBeNull();
  });

  it('同意していなければ、テンプレートとモデルの画像の URL も作らない', () => {
    const template = {
      name: 'flux',
      title: 'Flux',
      description: '',
      tags: [],
      models: [],
      mediaType: 'image',
      mediaSubtype: 'webp',
      date: null,
      usage: null,
      size: null,
    };
    expect(comfyPort().workflows.templateThumbnailSrc(BASE, template)).toBeNull();
    const model = {
      name: 'a.safetensors',
      pathIndex: 0,
      modified: null,
      created: null,
      size: null,
    };
    expect(comfyPort().models.previewSrc(BASE, 'checkpoints', model)).toBeNull();
  });

  it('同意した後は、包み直さずにそのまま通す', async () => {
    useTermsStore.setState({
      accepted: { revision: TERMS_REVISION, acceptedAt: '2026-01-01T08:59:00.000Z' },
    });
    expect(comfyPort().queue.outputSrc(BASE, FILE)).toContain('/view');
    await comfyPort()
      .definitions.fetchAll(BASE)
      .catch(() => null);
    expect(fetchSpy).toHaveBeenCalled();
  });
});

describe('LLM の窓口（外部クラウド接続の注意）', () => {
  const CLOUD = { baseUrl: 'https://openrouter.ai/api/v1' };
  const LOCAL = { baseUrl: 'http://127.0.0.1:8080/v1' };

  beforeEach(() => {
    useTermsStore.setState({ cloud: null });
  });

  it('合意していなければ、外部のクラウドへは送らずに未合意で返す', async () => {
    const port = fakeLlmPort();
    installLlmPort(port);
    const listed = await llmPort().listModels(CLOUD);
    const streamed = await llmPort().streamChat(
      CLOUD,
      { model: 'm', messages: [], stream: true, stream_options: { include_usage: true } },
      { onEvent: () => undefined, signal: new AbortController().signal },
    );
    expect(listed).toEqual({ ok: false, failure: { kind: 'consent' } });
    expect(streamed).toEqual({ ok: false, failure: { kind: 'consent' } });
    expect(port.requests).toHaveLength(0);
  });

  it('手元のサーバーへは、合意が無くても送る', async () => {
    installLlmPort(fakeLlmPort(['m']));
    const listed = await llmPort().listModels(LOCAL);
    expect(listed.ok).toBe(true);
  });

  it('OpenRouter 以外でも、私的なアドレスの外なら合意が要る', async () => {
    const port = fakeLlmPort();
    installLlmPort(port);
    const listed = await llmPort().listModels({ baseUrl: 'https://api.together.xyz/v1' });
    expect(listed).toEqual({ ok: false, failure: { kind: 'consent' } });
    expect(port.requests).toHaveLength(0);
  });
});

describe('ComfyUI の窓口（外部の ComfyUI に接続する注意）', () => {
  const REMOTE = 'https://abc-8188.proxy.runpod.net';
  let baseUrl = '';

  beforeEach(() => {
    baseUrl = useSettingsStore.getState().baseUrl;
    useTermsStore.setState({
      accepted: { revision: TERMS_REVISION, acceptedAt: '2026-01-01T08:59:00.000Z' },
      comfyRemote: null,
    });
    useSettingsStore.setState({ baseUrl: REMOTE });
  });

  afterEach(() => {
    useSettingsStore.setState({ baseUrl });
    useTermsStore.setState({ comfyRemote: null });
  });

  it('利用規約に同意していても、私的なアドレスの外の接続先には注意に合意するまで送らない', async () => {
    await expect(comfyPort().connection.check(REMOTE)).rejects.toBeInstanceOf(ConsentRequiredError);
    expect(comfyPort().queue.outputSrc(REMOTE, FILE)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    useTermsStore.getState().acceptComfyRemote();
    await comfyPort()
      .connection.check(REMOTE)
      .catch(() => null);
    expect(fetchSpy).toHaveBeenCalled();
  });
});

describe('近似判定の窓口（機能を有効にしたときの承認）', () => {
  it('機能を有効にしていなければ、モデルを落とさない', async () => {
    const port = fakeEmbeddingPort();
    const load = vi.spyOn(port, 'load');
    installEmbeddingPort(port);
    const result = await embeddingPort().load(semanticModelFor('en', ''), () => undefined);
    expect(result.ok).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it('有効にしていれば落とす', async () => {
    useSettingsStore.setState({ loreSemantic: true });
    installEmbeddingPort(fakeEmbeddingPort());
    const result = await embeddingPort().load(semanticModelFor('en', ''), () => undefined);
    expect(result.ok).toBe(true);
  });
});

describe('ComfyUI の窓口（届かない間）', () => {
  beforeEach(() => {
    setComfyReachability({
      reachable: () => selectReachable(useConnectionStore.of('').getState()),
      onUnreachable: () => useConnectionStore.of('').getState().suspectSocket(),
    });
    useTermsStore.setState({
      accepted: { revision: TERMS_REVISION, acceptedAt: '2026-01-01T08:59:00.000Z' },
    });
    useSettingsStore.setState({ baseUrl: BASE });
    useConnectionStore.of('').setState({ status: 'connected', socketTimeout: 'retries' });
  });
  afterEach(() => useConnectionStore.of('').setState({ status: 'disconnected', socketTimeout: null }));

  it('要求は送らずに「送っていない」で失敗し、画面が読む URL も作らない', async () => {
    const refused = comfyPort().definitions.fetchAll(BASE);
    await expect(refused).rejects.toBeInstanceOf(UnreachableError);
    await refused.catch((error: unknown) => expect(categoryOf(error)).toBe('not-sent'));
    const model = {
      name: 'a.safetensors',
      pathIndex: 0,
      modified: null,
      created: null,
      size: null,
    };
    expect(comfyPort().models.previewSrc(BASE, 'loras', model)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('つなぐための通信と、手元の写しの鍵になる結果の画像の URL は通す', async () => {
    await comfyPort()
      .connection.check(BASE)
      .catch(() => undefined);
    expect(fetchSpy).toHaveBeenCalled();
    expect(comfyPort().queue.outputSrc(BASE, FILE)).not.toBeNull();
  });

  it('つないでいなくても送らない。届くようになったら送る', async () => {
    useConnectionStore.of('').setState({ status: 'disconnected', socketTimeout: null });
    await expect(comfyPort().workflows.list(BASE)).rejects.toBeInstanceOf(UnreachableError);
    expect(fetchSpy).not.toHaveBeenCalled();

    useConnectionStore.of('').setState({ status: 'connected' });
    await comfyPort()
      .workflows.list(BASE)
      .catch(() => undefined);
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('つなぎ直しを始めたら、通知を諦めた印を外す', async () => {
    const probe = useConnectionStore.of('').getState().probe(BASE);
    expect(useConnectionStore.of('').getState().socketTimeout).toBeNull();
    await probe;
  });

  it('通知の口を張り直している間も送らない', async () => {
    useConnectionStore.of('').setState({ socketTimeout: null, socketStatus: 'reconnecting' });
    await expect(comfyPort().workflows.list(BASE)).rejects.toBeInstanceOf(UnreachableError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('届く間の要求が届かなかったら、通知の口を疑う。断られただけなら疑わない', async () => {
    useConnectionStore.of('').setState({ socketTimeout: null, socketStatus: 'open', socketSuspicion: 0 });
    fetchSpy.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await comfyPort()
      .workflows.list(BASE)
      .catch(() => undefined);
    expect(useConnectionStore.of('').getState().socketSuspicion).toBe(1);

    fetchSpy.mockResolvedValueOnce(new Response('{}', { status: 403 }));
    await comfyPort()
      .workflows.list(BASE)
      .catch(() => undefined);
    expect(useConnectionStore.of('').getState().socketSuspicion).toBe(1);
  });
});
