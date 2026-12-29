/// <reference types="vite/client" />

declare const __KISARA_BUILD__: { readonly version: string; readonly commit: string | null };

declare const __KISARA_DEPLOYMENT__: {
  readonly appOrigin: string;
  readonly gatewayOrigin: string | null;
  readonly contactUrl: string | null;
  readonly sourceUrl: string | null;
  readonly terms: {
    readonly revision: number;
    readonly effectiveDate: string;
    readonly privacyEffectiveDate: string;
  } | null;
  readonly noticeRevision: number | null;
} | null;

declare module 'virtual:kisara-deployment-texts' {
  const loaders: Readonly<
    Record<
      string,
      () => Promise<{
        readonly default: {
          readonly legal: Readonly<Record<string, string>>;
          readonly messages: Readonly<Record<string, string>>;
        };
      }>
    >
  >;
  export default loaders;
}
