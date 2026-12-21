import type { ExecutionContext } from '@nestjs/common';

/** A minimal HTTP ExecutionContext around `request`, for guard unit tests. */
export function httpContext(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}
