/** The error body every API failure answers with. */
export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
}
