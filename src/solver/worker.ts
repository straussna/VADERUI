import { SimulationRequest } from '../types';
import { simulate } from './simulate';

/** Replies to each request with `{ result }` or `{ error }`. */
self.onmessage = (event: MessageEvent<SimulationRequest>) => {
  try {
    self.postMessage({ result: simulate(event.data) });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) });
  }
};
