let sessions: readonly string[] = [];
let loadedComfyUrl = '';
let loadedId = '';

export function setFromTabs(next: {
  readonly sessions: readonly string[];
  readonly loadedComfyUrl: string;
  readonly loadedTabId: string;
}): void {
  sessions = next.sessions;
  loadedComfyUrl = next.loadedComfyUrl;
  loadedId = next.loadedTabId;
}

export function pageSessions(): readonly string[] {
  return sessions;
}

export function loadedTabId(): string {
  return loadedId;
}

export function loadedTabComfyUrl(): string {
  return loadedComfyUrl;
}
