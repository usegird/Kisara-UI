export type LocalizedText = Readonly<Record<string, string>> & { readonly en: string };

export interface Announcement {
  readonly id: number;
  readonly date: string;
  readonly title: LocalizedText;
  readonly body: LocalizedText;
}

export interface AnnouncementPort {
  readonly list: () => Promise<readonly Announcement[] | null>;
}
