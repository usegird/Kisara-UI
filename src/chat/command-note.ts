export type CommandNote =
  | { readonly kind: 'cleared'; readonly afterId: null }
  | {
      readonly kind: 'compacted';
      readonly afterId: string | null;
      readonly from: number;
      readonly to: number;
    }
  | { readonly kind: 'nothing-to-compact'; readonly afterId: string | null }
  | {
      readonly kind: 'remembered';
      readonly afterId: string | null;
      readonly id: string;
      readonly titles: readonly string[];
    }
  | { readonly kind: 'nothing-to-remember'; readonly afterId: string | null };
