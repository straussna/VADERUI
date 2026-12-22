import axios from 'axios';
import { SimulationResponse, SimulationRequest } from '../types';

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

export async function runSimulation(
  request: SimulationRequest
): Promise<SimulationResponse> {
  if (STANDALONE) {
    const { simulateStandalone } = await import('../solver/standalone');
    return simulateStandalone(request);
  }
  const response = await apiClient.post<SimulationResponse>(
    '/simulate',
    request
  );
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
