import type { TemplateSection, WorkflowTemplate } from '@/graph/template-filter';
import type { RequestOptions } from '@/port/connection';

export interface SavedWorkflow {
  readonly path: string;
  readonly name: string;
  readonly size: number | null;
  readonly modified: number | null;
}

export type WorkflowSaveFailure = 'exists' | 'exists-foreign' | 'not-owned';

export type WorkflowOwner = 'missing' | 'own' | 'foreign';

export interface TemplateIndex {
  readonly sections: TemplateSection[];
  readonly fellBack: boolean;
}

export interface WorkflowsPort {
  readonly list: (baseUrl: string, options?: RequestOptions) => Promise<SavedWorkflow[]>;
  readonly fetch: (baseUrl: string, path: string, options?: RequestOptions) => Promise<unknown>;
  readonly save: (
    baseUrl: string,
    path: string,
    content: string,
    options?: { readonly overwrite?: boolean } & RequestOptions,
  ) => Promise<void>;
  readonly saveFailure: (error: unknown) => WorkflowSaveFailure | null;
  readonly ownerOf: (
    baseUrl: string,
    path: string,
    options?: RequestOptions,
  ) => Promise<WorkflowOwner>;
  readonly remove: (baseUrl: string, path: string, options?: RequestOptions) => Promise<boolean>;
  readonly listTemplates: (
    baseUrl: string,
    locale: string,
    options?: RequestOptions,
  ) => Promise<TemplateIndex>;
  readonly fetchTemplate: (
    baseUrl: string,
    name: string,
    options?: RequestOptions,
  ) => Promise<unknown>;
  readonly templateThumbnailSrc: (baseUrl: string, template: WorkflowTemplate) => string | null;
}
