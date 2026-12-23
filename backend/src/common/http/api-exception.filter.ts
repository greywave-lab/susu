import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { type ApiErrorBody, apiErrorBody } from './api-error.js';

/**
 * Gives every API error the same body:
 * `{ statusCode, error, message, errors? }`.
 *
 * Bodies already in that shape (validation errors) pass through. Bodies that
 * aren't errors at all, such as the health check's 503 report, are left
 * alone. Unexpected errors become a 500 without internals, and are logged.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (!(exception instanceof HttpException)) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
      const status = HttpStatus.INTERNAL_SERVER_ERROR;
      response.status(status).json(apiErrorBody(status, 'Internal server error'));
      return;
    }

    const status = exception.getStatus();
    const body = exception.getResponse();
    if (typeof body === 'object' && body !== null && !('message' in body)) {
      response.status(status).json(body);
      return;
    }
    response.status(status).json(normalize(status, body));
  }
}

function normalize(status: number, body: string | object): ApiErrorBody {
  if (typeof body === 'string') return apiErrorBody(status, body);
  const { message, errors } = body as { message?: unknown; errors?: ApiErrorBody['errors'] };
  const text = Array.isArray(message) ? message.join('; ') : String(message);
  return apiErrorBody(status, text, errors);
}
