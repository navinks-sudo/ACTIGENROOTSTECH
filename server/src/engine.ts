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
export interface Engine {
  readonly name: string;
  readonly connected: boolean;
  run(req: EngineRequest): Promise<EngineItem[]>;
}
export const notConnected: Engine = {
  name: 'none',
  connected: false,
  run: () => Promise.reject(new Error('No engine is connected')),
};
