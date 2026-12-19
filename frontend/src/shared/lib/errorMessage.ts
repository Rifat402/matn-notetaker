import { ApiError } from '../api/http';

/** A sentence to show the student for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join('. ') || error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}
