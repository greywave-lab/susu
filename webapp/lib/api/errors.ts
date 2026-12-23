/** One field that failed the backend's validation: `path` is e.g. "address" or "limit". */
export interface FieldError {
  path: string;
  message: string;
}

export interface ApiErrorDetails {
  /** Short error name from the backend, e.g. "Bad Request". */
  code?: string;
  /** Field-level validation failures (400). */
  fieldErrors?: FieldError[];
  /** Seconds to wait before retrying, from `Retry-After` (429). */
  retryAfterSeconds?: number;
}

/** An error response from the backend API, or a network failure (status 0). */
export class ApiError extends Error {
  readonly code?: string;
  readonly fieldErrors: FieldError[];
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    readonly status: number,
    details: ApiErrorDetails = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = details.code;
    this.fieldErrors = details.fieldErrors ?? [];
    this.retryAfterSeconds = details.retryAfterSeconds;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isValidation(): boolean {
    return this.status === 400;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  /** The message for one field, e.g. to show under a form input. */
  fieldError(path: string): string | undefined {
    return this.fieldErrors.find((error) => error.path === path)?.message;
  }
}
