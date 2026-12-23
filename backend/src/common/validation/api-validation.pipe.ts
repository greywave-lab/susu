import {
  type ArgumentMetadata,
  BadRequestException,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { type FieldError, apiErrorBody } from '../http/api-error.js';

/** Carries the raw issues from the parent pipe to `transform`, which knows the field. */
class SchemaIssues extends Error {
  constructor(readonly issues: readonly StandardSchemaV1.Issue[]) {
    super('validation failed');
  }
}

/**
 * Validates every @Param/@Query/@Body that declares a schema, like
 * StandardSchemaValidationPipe, but answers 400 with field-level errors:
 * `{ statusCode, error, message, errors: [{ path, message }] }`.
 * `path` names the field, e.g. `address` (a route param), `limit` (a query
 * value) or `transaction` (a body field).
 */
export class ApiValidationPipe extends StandardSchemaValidationPipe {
  constructor() {
    super({
      exceptionFactory: (issues) => new SchemaIssues(issues),
    });
  }

  override async transform<T = unknown>(value: T, metadata: ArgumentMetadata): Promise<T> {
    try {
      return await super.transform(value, metadata);
    } catch (error) {
      if (!(error instanceof SchemaIssues)) throw error;
      const errors = error.issues.map((issue) => fieldError(issue, metadata));
      throw new BadRequestException(
        apiErrorBody(
          400,
          `Invalid ${metadata.type === 'custom' ? 'input' : metadata.type}`,
          errors,
        ),
      );
    }
  }
}

function fieldError(issue: StandardSchemaV1.Issue, metadata: ArgumentMetadata): FieldError {
  const segments = (issue.path ?? []).map((segment) =>
    String(typeof segment === 'object' ? segment.key : segment),
  );
  // A param or single query value (`@Param('address', ...)`) has no inner path.
  if (metadata.data) segments.unshift(metadata.data);
  return { path: segments.join('.') || metadata.type, message: issue.message };
}
