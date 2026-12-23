import files from 'virtual:standalone-host';
import { Operation } from '../api/soluteTransport';
import { startEngine } from './engine';
import { WorkerReply, WorkerRequest } from './worker';
import SolverWorker from './worker?worker&inline';

type Call = (operation: Operation, request: string) => Promise<string>;

let call: Call | undefined;

/**
 * Runs an operation of the SoluteTransport library in the page. Calls go to a
 * worker, in order, so the page stays responsive; where the page cannot start
 * a worker they run on the main thread.
 */
export async function runStandalone(operation: Operation, request: string): Promise<string> {
  call ??= workerCall() ?? mainThreadCall();
  return call(operation, request);
}

function mainThreadCall(): Call {
  const engine = startEngine(files);
  return async (operation, request) => (await engine)(operation, request);
}

function workerCall(): Call | null {
  let worker: Worker;
  try {
    worker = new SolverWorker();
  } catch {
    return null;
  }
  interface Pending {
    operation: Operation;
    request: string;
    resolve: (response: string | Promise<string>) => void;
    reject: (error: Error) => void;
  }
  const pending = new Map<number, Pending>();
  const post = (message: WorkerRequest) => worker.postMessage(message);
  let lastId = 0;

  worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
    const p = pending.get(data.id);
    pending.delete(data.id);
    if ('response' in data) p?.resolve(data.response);
    else p?.reject(new Error(data.error));
  };
  worker.onerror = (event) => {
    event.preventDefault();
    worker.terminate();
    const fallback = mainThreadCall();
    call = fallback;
    pending.forEach((p) => p.resolve(fallback(p.operation, p.request)));
    pending.clear();
  };
  post({ files });

  return (operation, request) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      pending.set(id, { operation, request, resolve, reject });
      post({ id, operation, request });
    });
}
