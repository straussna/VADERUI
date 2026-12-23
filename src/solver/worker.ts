import { Operation } from '../api/soluteTransport';
import { Engine, HostFiles, startEngine } from './engine';

/** The first message holds the host files; each later one is a call. */
export type WorkerRequest = { files: HostFiles } | { id: number; operation: Operation; request: string };

/** Reply to the call with the same id. */
export type WorkerReply = { id: number; response: string } | { id: number; error: string };

let engine: Promise<Engine>;

// The .NET runtime takes a worker whose global onmessage is set for one of its own threads and waits on it.
self.addEventListener('message', async ({ data }: MessageEvent<WorkerRequest>) => {
  if ('files' in data) {
    engine = startEngine(data.files);
    return;
  }
  const { id, operation, request } = data;
  let reply: WorkerReply;
  try {
    reply = { id, response: (await engine)(operation, request) };
  } catch (e) {
    reply = { id, error: e instanceof Error ? e.message : String(e) };
  }
  self.postMessage(reply);
});
