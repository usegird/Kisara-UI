// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TaskDetailOverlay } from '@/components/comfy/queue/TaskDetailOverlay';
import type { QueueTask } from '@/queue/queue-tasks';
import { useTaskDetailStore } from '@/store/use-task-detail-store';

import { queueTask } from '../helpers/queue';

const queue = vi.hoisted(() => ({ tasks: [] as QueueTask[] }));
vi.mock('@/hooks/run/use-queue-tasks', () => ({ useQueueTasks: () => queue.tasks }));

afterEach(() => {
  cleanup();
  useTaskDetailStore.setState(useTaskDetailStore.getInitialState());
});

describe('詳細の追従', () => {
  it('既定では、開いている間にタスクが終わっても移らない', () => {
    queue.tasks = [queueTask('older', [])];
    useTaskDetailStore.getState().open('older');
    const { rerender } = render(<TaskDetailOverlay />);

    queue.tasks = [queueTask('newest', []), queueTask('older', [])];
    act(() => rerender(<TaskDetailOverlay />));

    expect(useTaskDetailStore.getState().promptId).toBe('older');
  });

  it('入れていても、別のカードから開くと押したタスクを出す（最後に終わったタスクへ戻さない）', () => {
    useTaskDetailStore.getState().setFollow(true);
    queue.tasks = [queueTask('newest', []), queueTask('older', [])];
    useTaskDetailStore.getState().open('older');
    render(<TaskDetailOverlay />);

    expect(useTaskDetailStore.getState().promptId).toBe('older');
  });

  it('入れていると、開いている間に終わったタスクへ移る', () => {
    useTaskDetailStore.getState().setFollow(true);
    queue.tasks = [queueTask('older', [])];
    useTaskDetailStore.getState().open('older');
    const { rerender } = render(<TaskDetailOverlay />);

    queue.tasks = [queueTask('newest', []), queueTask('older', [])];
    act(() => rerender(<TaskDetailOverlay />));

    expect(useTaskDetailStore.getState().promptId).toBe('newest');
  });
});
