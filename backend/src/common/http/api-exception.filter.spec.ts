import {
  type ArgumentsHost,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { ApiExceptionFilter } from './api-exception.filter.js';

function run(exception: unknown) {
  const json = vi.fn((_body: unknown) => undefined);
  const status = vi.fn((_code: number) => ({ json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;
  new ApiExceptionFilter().catch(exception, host);
  return {
    status: status.mock.calls[0][0],
    body: json.mock.calls[0][0] as Record<string, unknown>,
  };
}

describe('ApiExceptionFilter', () => {
  it('gives Nest errors the standard body', () => {
    expect(run(new NotFoundException('Circle not found'))).toEqual({
      status: 404,
      body: { statusCode: 404, error: 'Not Found', message: 'Circle not found' },
    });
  });

  it('keeps field errors on validation failures', () => {
    const errors = [{ path: 'address', message: 'bad' }];
    const { body } = run(
      new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Invalid param',
        errors,
      }),
    );
    expect(body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Invalid param',
      errors,
    });
  });

  it('joins message arrays', () => {
    expect(run(new BadRequestException(['a', 'b'])).body.message).toBe('a; b');
  });

  it('gives 429s the standard body', () => {
    expect(run(new ThrottlerException()).body).toMatchObject({
      statusCode: 429,
      error: 'Too Many Requests',
    });
  });

  it('leaves non-error bodies, such as the health report, alone', () => {
    const report = { status: 'error', info: {}, error: { database: { status: 'down' } } };
    expect(run(new ServiceUnavailableException(report))).toEqual({ status: 503, body: report });
  });

  it('hides unexpected errors behind a 500', () => {
    const { status, body } = run(new Error('db password leaked in message'));
    expect(status).toBe(500);
    expect(body).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
  });
});
