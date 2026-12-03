export interface DurableObjectId {
  toString(): string;
  equals(other: DurableObjectId): boolean;
  readonly name?: string;
}

export interface DurableObjectStub {
  readonly id: DurableObjectId;
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  idFromString(id: string): DurableObjectId;
  newUniqueId(): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

export interface DurableObjectState {
  readonly id: DurableObjectId;
  waitUntil(promise: Promise<unknown>): void;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}

export interface AssetsFetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface R2HttpMetadata {
  contentType?: string;
  cacheControl?: string;
}

export interface R2ObjectBody {
  readonly key: string;
  readonly size: number;
  readonly body: ReadableStream;
  readonly httpMetadata?: R2HttpMetadata;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2PutOptions {
  httpMetadata?: R2HttpMetadata;
}

export interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob,
    options?: R2PutOptions
  ): Promise<unknown>;
}

export interface WorkerEnv {
  GAME_ROOM: DurableObjectNamespace;
  ASSETS: AssetsFetcher;
  ARENA_ASSETS?: R2Bucket;
  DEEPSEEK_API_KEY?: string;
  GEMINI_API_KEY?: string;
}

export type WorkerWebSocket = WebSocket & {
  accept(): void;
};

export interface WorkerWebSocketPair {
  0: WebSocket;
  1: WorkerWebSocket;
}

declare global {
  // Cloudflare Workers WebSocketPair global
  // eslint-disable-next-line no-var
  var WebSocketPair: {
    new (): WorkerWebSocketPair;
  };
}
