// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AccessibilityStatementRow } from '@/components/ui/accessibility-statement';
import { TermsFields } from '@/components/ui/terms-dialog';

vi.mock('@/lib/deployment', () => ({ DEPLOYMENT: null, HAS_TERMS: false, CONTACT_URL: null }));

const AT = '2026-01-01T20:59:59.000Z';

afterEach(cleanup);

describe('配信の設定が無いとき', () => {
  it('利用上の注意事項の確認だけで使い始められる', async () => {
    vi.resetModules();
    const { hasConsented, NOTICE_REVISION } = await import('@/store/persist/agreements');
    expect(hasConsented({ accepted: null, notice: null })).toBe(false);
    const notice = { revision: NOTICE_REVISION, acceptedAt: AT };
    expect(hasConsented({ accepted: null, notice })).toBe(true);
  });

  it('設定の行に利用規約とプライバシーポリシーを並べない', () => {
    render(<TermsFields />);
    expect(screen.queryByRole('button', { name: '利用規約' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'プライバシーポリシー' })).toBeNull();
    expect(screen.getByRole('button', { name: '利用上の注意事項' })).toBeTruthy();
  });

  it('アクセシビリティ方針に、問い合わせ先の項を出さない', async () => {
    render(
      <ul>
        <AccessibilityStatementRow />
      </ul>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'アクセシビリティ方針' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).not.toContain('{url}');
    expect(dialog.querySelector('a')).toBeNull();
  });
});
