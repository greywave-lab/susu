import { HttpStatus } from '@nestjs/common';

/** One invalid field in a 400 response. */
export interface FieldError {
  /** Dotted path of the field, e.g. `address`, `limit` or `config.max_members`. */
  path: string;
  message: string;
}

/** The body of every API error response. */
export interface ApiErrorBody {
  statusCode: number;
  /** The HTTP reason phrase, e.g. "Bad Request". */
  error: string;
  message: string;
  /** Field-level problems, on validation errors (400). */
  errors?: FieldError[];
}

/** The reason phrase for a status code, e.g. 404 -> "Not Found". */
export function reasonPhrase(statusCode: number): string {
  const name = HttpStatus[statusCode] as string | undefined;
  if (!name) return 'Error';
  return name
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function apiErrorBody(
  statusCode: number,
  message: string,
  errors?: FieldError[],
): ApiErrorBody {
  return { statusCode, error: reasonPhrase(statusCode), message, ...(errors ? { errors } : {}) };
}
