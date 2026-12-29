// @vitest-environment jsdom
import { cleanup, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';

afterEach(cleanup);

async function openConfirm(children?: React.ReactNode): Promise<HTMLElement> {
  render(
    <ConfirmDialog
      open
      title="確認"
      description="本文"
      confirmLabel="実行"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    >
      {children}
    </ConfirmDialog>,
  );
  const button = screen.getByRole('button', { name: '実行' });
  await waitFor(() => expect(document.activeElement).toBe(button));
  return button;
}

describe('確認ダイアログの焦点', () => {
  it('開いたら、選択肢があっても実行のボタンに焦点を当てる', async () => {
    const button = await openConfirm(<input type="checkbox" aria-label="選択肢" />);
    expect(document.activeElement).toBe(button);
  });

  it('押し続けた Enter の繰り返しだけを止める', async () => {
    const button = await openConfirm();
    const held = createEvent.keyDown(button, { key: 'Enter', repeat: true });
    fireEvent(button, held);
    expect(held.defaultPrevented).toBe(true);

    const pressed = createEvent.keyDown(button, { key: 'Enter' });
    fireEvent(button, pressed);
    expect(pressed.defaultPrevented).toBe(false);
  });
});
