import { create } from 'zustand';

import { parseImageFrame, sameImageFrame, type ChatImageFrame } from '@/chat/image-frame';
import type { Avatar } from '@/chat/types';
import { sha256Hex } from '@/lib/digest';
import { withoutExtension } from '@/lib/file-name';
import { isRecord } from '@/lib/guards';
import { newShortId } from '@/lib/id';
import { shrinkImage } from '@/lib/image-attach';
import { omitKey, setOwn } from '@/lib/own-key';
import { createLibraryTable } from '@/store/kit/library-table';
import { WRITE_DELAY_MS } from '@/store/persist/app-db';
import type { ChatTable } from '@/store/persist/chat-repo';
import { warnUnsaved } from '@/store/use-storage-warnings-store';

const avatarTable = createLibraryTable('avatar', () => {
  loading = null;
});

export function installAvatarTable(next: ChatTable | null): void {
  avatarTable.install(next);
}

function parseAvatar(raw: unknown): Avatar | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !(raw.image instanceof Blob)) return null;
  if (typeof raw.hash !== 'string') return null;
  return {
    id: raw.id,
    name: typeof raw.name === 'string' ? raw.name : '',
    image: raw.image,
    hash: raw.hash,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    ...frameField(raw.frame),
  };
}

export function frameField(raw: unknown): Pick<Avatar, 'frame'> {
  const frame = parseImageFrame(raw);
  return frame === null ? {} : { frame };
}

const frameWrites = new Map<string, ReturnType<typeof setTimeout>>();

let loading: Promise<void> | null = null;

interface AvatarsState {
  readonly avatars: Readonly<Record<string, Avatar>>;
  readonly loaded: boolean;
  readonly ensure: () => Promise<void>;
  readonly add: (image: Blob, name: string) => Promise<Avatar | null>;
  readonly restore: (avatar: Avatar) => Promise<boolean>;
  readonly replaceImage: (id: string, image: Blob) => Promise<void>;
  readonly rename: (id: string, name: string) => boolean;
  readonly setFrame: (id: string, frame: ChatImageFrame) => void;
  readonly remove: (id: string) => void;
}

export const useAvatarsStore = create<AvatarsState>()((set, get) => ({
  avatars: {},
  loaded: false,

  ensure: () => {
    loading ??= (async () => {
      const found = await avatarTable.loadAll(parseAvatar, (avatar) => avatar.id);
      set({ avatars: { ...found, ...get().avatars }, loaded: true });
    })();
    return loading;
  },

  add: async (original, name) => {
    const image = await shrinkImage(original);
    if (image === null) return null;
    const hash = await sha256Hex(image);
    const same = Object.values(get().avatars).find((item) => item.hash === hash);
    if (same !== undefined) return same;
    const avatar: Avatar = { id: newShortId(), name, image, hash, createdAt: Date.now() };
    set({ avatars: { ...get().avatars, [avatar.id]: avatar } });
    try {
      await avatarTable.table().put(avatar.id, avatar);
    } catch {
      warnUnsaved('library');
    }
    return avatar;
  },

  restore: async (avatar) => {
    const { avatars } = get();
    if (Object.hasOwn(avatars, avatar.id)) return false;
    if (Object.values(avatars).some((item) => item.hash === avatar.hash)) return false;
    const next = { ...avatars };
    setOwn(next, avatar.id, avatar);
    set({ avatars: next });
    try {
      await avatarTable.table().put(avatar.id, avatar);
    } catch {
      warnUnsaved('library');
    }
    return true;
  },

  replaceImage: async (id, image) => {
    const hash = await sha256Hex(image);
    const current = get().avatars[id];
    if (current === undefined) return;
    const avatar: Avatar = { ...current, image, hash };
    set({ avatars: { ...get().avatars, [id]: avatar } });
    try {
      await avatarTable.table().put(id, avatar);
    } catch {
      warnUnsaved('library');
    }
  },

  rename: (id, raw) => {
    const name = raw.trim();
    const current = get().avatars[id];
    if (current === undefined || name.length === 0) return false;
    if (current.name === name) return true;
    const avatar: Avatar = { ...current, name };
    set({ avatars: { ...get().avatars, [id]: avatar } });
    void avatarTable
      .table()
      .put(id, avatar)
      .catch(() => warnUnsaved('library'));
    return true;
  },

  setFrame: (id, raw) => {
    const current = get().avatars[id];
    const frame = parseImageFrame(raw);
    if (current === undefined || frame === null) return;
    if (current.frame !== undefined && sameImageFrame(current.frame, frame)) return;
    set({ avatars: { ...get().avatars, [id]: { ...current, frame } } });
    scheduleFrameWrite(id);
  },

  remove: (id) => {
    set({ avatars: omitKey(get().avatars, id) });
    void avatarTable
      .table()
      .delete(id)
      // eslint-disable-next-line no-restricted-syntax -- ComfyUI でない（端末の保存。消せなくても一覧からは外す）
      .catch(() => undefined);
  },
}));

function scheduleFrameWrite(id: string): void {
  clearTimeout(frameWrites.get(id));
  frameWrites.set(
    id,
    setTimeout(() => {
      frameWrites.delete(id);
      const latest = useAvatarsStore.getState().avatars[id];
      if (latest === undefined) return;
      void avatarTable
        .table()
        .put(id, latest)
        .catch(() => warnUnsaved('library'));
    }, WRITE_DELAY_MS),
  );
}

export function avatarImageOf(id: string | null | undefined): Blob | null {
  if (id === null || id === undefined) return null;
  return useAvatarsStore.getState().avatars[id]?.image ?? null;
}

export function avatarNameOf(fileName: string): string {
  return withoutExtension(fileName);
}
