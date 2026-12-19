import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@matn/contracts';
import type { Response } from 'express';
import { ShamelaNotFoundError, ShamelaUnavailableError } from './shamela.errors.js';

/** Maps Shamela failures to HTTP: a missing page is a 404, an unavailable source a 502. */
@Catch(ShamelaNotFoundError, ShamelaUnavailableError)
export class ShamelaExceptionFilter implements ExceptionFilter {
  catch(error: ShamelaNotFoundError | ShamelaUnavailableError, host: ArgumentsHost): void {
    const body = toErrorBody(error);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }
}

function toErrorBody(error: ShamelaNotFoundError | ShamelaUnavailableError): ApiErrorBody {
  if (error instanceof ShamelaNotFoundError) {
    return { statusCode: HttpStatus.NOT_FOUND, error: 'Not Found', message: error.message };
  }
  return {
    statusCode: HttpStatus.BAD_GATEWAY,
    error: 'Bad Gateway',
    message: `Could not get the book from Shamela: ${error.message}. You can paste the text with a manual import instead.`,
  };
}
