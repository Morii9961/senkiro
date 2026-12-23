import type { PassService } from './pass-engine.ts';

/** The instance of `workers/route.worker.ts` that answers about passes. */
export const PASS_WORKER_NAME = 'passes';

export interface PassWorkerRequest {
  id: number;
  method: keyof PassService;
  args: unknown[];
}

export type PassWorkerResponse =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; message: string };
