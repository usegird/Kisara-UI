import type { ResponseRecord } from '@/chat/types';

export interface CandidateRounds {
  readonly rounds?: readonly ToolRound[] | undefined;
  readonly flow?: SentFlow | undefined;
  readonly cards?: ReadonlyMap<number, string> | undefined;
  readonly held?: true | undefined;
  readonly roundGrants?: number | undefined;
  readonly spent?: SpentRecord | undefined;
}

export interface SpentRecord extends ResponseRecord {
  readonly count: number;
  readonly lastPrompt?: number | undefined;
}

export interface SentFlow {
  readonly text: string;
  readonly scopes: readonly string[];
}

export interface ToolRound {
  readonly contentTo: number;
  readonly calls: readonly RoundCall[];
}

export interface CallSignature {
  readonly value: string;
  readonly profileId: string;
}

export interface RoundCall {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
  readonly signature?: CallSignature | undefined;
  readonly result: string | null;
  readonly brief?: { readonly arguments: string; readonly result: string } | undefined;
  readonly scopes?: readonly string[] | undefined;
  readonly startsOver?: true | undefined;
  readonly report?: RoundReport | undefined;
}

export interface RoundReport {
  readonly title: string;
  readonly lines: readonly RoundReportLine[];
  readonly tokens: number;
  readonly omitted: number;
  readonly denied: readonly string[];
}

export interface RoundReportLine {
  readonly text: string;
  readonly ok: boolean;
  readonly node?: string | undefined;
}
