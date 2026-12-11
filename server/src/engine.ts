// The slot where an AI engine plugs in. In this build none is connected: the real engine adapters are a later step.
export interface EngineRequest {
  featureNo: number;
  spaceId: string;
  files: { id: string; name: string; kind: string; path: string; pages: number }[];
  options: Record<string, unknown>;
}
export interface EngineItem {
  fileId: string | null;
  page: number;
  body: Record<string, unknown>;
}
/** Numbered passages from the person's own files. A written answer may use only these and cites them as [n]. */
export interface AnswerSource {
  n: number;
  title: string;
  text: string;
}
export interface Engine {
  readonly name: string;
  readonly connected: boolean;
  run(req: EngineRequest): Promise<EngineItem[]>;
  /** Writes an answer from the given passages only, piece by piece. Left out by an engine that cannot write answers. */
  answer?(question: string, sources: readonly AnswerSource[], signal: AbortSignal): AsyncIterable<string>;
}
export const notConnected: Engine = {
  name: 'none',
  connected: false,
  run: () => Promise.reject(new Error('No engine is connected')),
};
