// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { whenShown } from '@/lib/host';

function prerenderingDocument(): Document {
  const doc = document.implementation.createHTMLDocument();
  Object.defineProperty(doc, 'prerendering', { value: true, configurable: true });
  return doc;
}

describe('whenShown', () => {
  it('先読みでなければすぐ進む', async () => {
    await expect(whenShown(document)).resolves.toBeUndefined();
  });

  it('先読みの間は待ち、表に出た知らせで進む', async () => {
    const doc = prerenderingDocument();
    let shown = false;
    const waiting = whenShown(doc).then(() => {
      shown = true;
    });

    await Promise.resolve();
    expect(shown).toBe(false);

    doc.dispatchEvent(new Event('prerenderingchange'));
    await waiting;
    expect(shown).toBe(true);
  });
});
