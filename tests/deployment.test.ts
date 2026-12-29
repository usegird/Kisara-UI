import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { legal, t } from '@/i18n';

import { fillHeaders, readDeployment } from '../scripts/deployment';

const ROOT = process.cwd();
const SAMPLE = join(ROOT, 'tests/fixtures/deployment');

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'kisara-deployment-'));
  cpSync(SAMPLE, folder, { recursive: true });
});

afterEach(() => rmSync(folder, { recursive: true, force: true }));

function writeMessages(messages: Record<string, string>): void {
  writeFileSync(join(folder, 'messages/ja.json'), JSON.stringify(messages));
}

describe('配信の設定を読む', () => {
  it('場所を渡さなければ、設定の無いビルドにする', () => {
    expect(readDeployment(ROOT, undefined)).toBeNull();
    expect(readDeployment(ROOT, ' ')).toBeNull();
  });

  it('規約の本文を言語ごとに読み、CRLF でも空行で段落に分けられる形にする', () => {
    writeFileSync(join(folder, 'legal/ja/terms.txt'), '第1条\r\n\r\n第2条\r\n');
    const texts = readDeployment(ROOT, folder)?.texts;
    expect(texts?.get('ja')?.legal.terms).toBe('第1条\n\n第2条');
    expect([...(texts?.keys() ?? [])]).toEqual(['en', 'ja', 'zh-Hans']);
  });

  it('規約の本文が欠けていれば止める', () => {
    rmSync(join(folder, 'legal/en/privacy.txt'));
    expect(() => readDeployment(ROOT, folder)).toThrow(/privacy\.txt/);
  });

  it('表に無いキーと、差し込みの名前が違う文言は止める', () => {
    writeMessages({ 'terms.unknown': 'x' });
    expect(() => readDeployment(ROOT, folder)).toThrow('terms.unknown');
    writeMessages({ 'terms.landingSummary': '{terms}だけ' });
    expect(() => readDeployment(ROOT, folder)).toThrow('差し込み');
  });

  it('オリジンの末尾の / は、比べたときに一致しないので止める', () => {
    const settings = { ...readDeployment(ROOT, folder)?.settings, appOrigin: 'https://a.test/' };
    writeFileSync(join(folder, 'deployment.json'), JSON.stringify(settings));
    expect(() => readDeployment(ROOT, folder)).toThrow('appOrigin');
  });
});

describe('配信のヘッダー', () => {
  it('ゲートウェイを分けるときはそのオリジンだけ、分けないときは自分のサイトだけを許す', () => {
    const text = 'frame-src __GATEWAY_ORIGIN__; frame-ancestors __APP_EMBEDDERS__ __APP_ORIGIN__';
    const settings = readDeployment(ROOT, SAMPLE)?.settings ?? null;
    expect(fillHeaders(text, settings)).toBe(
      "frame-src https://gw.example.test; frame-ancestors 'none' https://app.example.test",
    );
    expect(fillHeaders(text, null)).toBe("frame-src 'self'; frame-ancestors 'self' 'self'");
  });
});

describe('画面から引く', () => {
  it('規約の本文と差し替えた文言を引き、差し替えていない文言は表から引く', () => {
    expect(legal('terms')).toMatch(/^第1条/);
    expect(t('terms.conditionsHeading')).toBe('使用上の注意（見本の差し替え）');
    expect(t('terms.title')).toBe('利用規約');
  });
});
