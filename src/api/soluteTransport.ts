import axios from 'axios';
import { FitRequest, FitStatistics, SimulationRequest, SimulationResponse } from '../types';

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';

/** True in the standalone page, which runs the solver itself instead of calling the API. */
export const STANDALONE = import.meta.env.MODE === 'standalone';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/** A SoluteTransport operation: an endpoint of the API, and an export of the standalone page's WebAssembly host. */
export type Operation = 'simulate' | 'fit';

export function runSimulation(request: SimulationRequest): Promise<SimulationResponse> {
  return call('simulate', request);
}

/** Compares observed series with model curves; one result per series, null where no point lies in the simulated time span. */
export function runFit(request: FitRequest): Promise<(FitStatistics | null)[]> {
  return call('fit', request);
}

async function call<T>(operation: Operation, request: object): Promise<T> {
  if (STANDALONE) {
    const { runStandalone } = await import('../solver/standalone');
    return JSON.parse(await runStandalone(operation, JSON.stringify(request))) as T;
  }
  const response = await apiClient.post<T>(`/${operation}`, request);
  return response.data;
}

/** The solver's or API's own message for a rejected request, or a description of the failure. */
export function describeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (typeof error.response?.data === 'string' && error.response.data !== '')
      return error.response.data;
    if (!error.response) return `Cannot reach the API at ${API_BASE_URL}.`;
    return error.message;
  }
  return error instanceof Error ? error.message : String(error);
}
