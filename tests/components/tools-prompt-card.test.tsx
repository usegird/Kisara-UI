// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ToolsPromptCard } from '@/components/llm/prompt/ToolsPromptCard';
import type { ActiveWorkflowTool } from '@/store/use-workflow-tools-store';

function active(name: string): ActiveWorkflowTool {
  return {
    tabId: `tab-${name}`,
    tool: { name, description: '', params: [], outputs: [] },
    args: [],
    definition: {
      type: 'function',
      function: { name, description: '', parameters: { type: 'object', properties: {} } },
    },
  };
}

afterEach(cleanup);

describe('Comfy Workflow の行', () => {
  it('開くと、送るワークフロー 1 件ごとに機能名とトークン数を 1 行ずつ出す', () => {
    render(
      <ToolsPromptCard
        tools={[active('make_image'), active('upscale')]}
        tokens={70}
        toolTokens={
          new Map([
            ['make_image', 40],
            ['upscale', 30],
          ])
        }
        open
        onToggle={() => undefined}
        guide=""
        onGuideChange={() => undefined}
      />,
    );
    const lines = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(lines).toEqual(['- make_image40', '- upscale30']);
    const name = screen.getByText('- make_image');
    expect(JSON.parse(name.title)).toMatchObject({ function: { name: 'make_image' } });
  });

  it('1 件ごとに右端で切れ、切ったものは取り消し線で数を出さず、見出しに有効な数を出す', () => {
    const onToggle = vi.fn();
    render(
      <ToolsPromptCard
        tools={[active('make_image'), active('upscale')]}
        tokens={40}
        toolTokens={
          new Map([
            ['make_image', 40],
            ['upscale', 30],
          ])
        }
        open
        onToggle={() => undefined}
        workflowSwitchOf={(name) => ({
          on: name === 'make_image',
          onToggle: () => void onToggle(name),
        })}
        guide=""
        onGuideChange={() => undefined}
      />,
    );
    expect(screen.getByText('1/2 有効')).toBeTruthy();
    const off = screen.getByText('- upscale');
    expect(off.className).toContain('line-through');
    expect(off.closest('li')?.textContent).toBe('- upscale');
    fireEvent.click(screen.getByRole('button', { name: /upscale/u }));
    expect(onToggle).toHaveBeenCalledWith('upscale');
  });

  it('開くと追加指示の欄を出し、打った文を渡す', () => {
    const onGuideChange = vi.fn();
    render(
      <ToolsPromptCard
        tools={[active('make_image')]}
        tokens={40}
        toolTokens={new Map([['make_image', 40]])}
        open
        onToggle={() => undefined}
        guide=""
        onGuideChange={onGuideChange}
      />,
    );
    const field = screen.getByRole('textbox', { name: '追加指示' });
    expect(field.getAttribute('placeholder')).toContain('[flow_name]');
    fireEvent.change(field, { target: { value: 'Use tags.' } });
    expect(onGuideChange).toHaveBeenCalledWith('Use tags.');
  });
});
