import { paginationSchema } from './pagination.schema.js';

describe('paginationSchema', () => {
  it('defaults to the first 20 entries', () => {
    expect(paginationSchema.parse({})).toEqual({ limit: 20, offset: 0 });
  });

  it('coerces query-string numbers', () => {
    expect(paginationSchema.parse({ limit: '5', offset: '10' })).toEqual({ limit: 5, offset: 10 });
  });

  it.each([{ limit: '0' }, { limit: '101' }, { offset: '-1' }, { limit: 'x' }])(
    'rejects out-of-range values: %o',
    (query) => {
      expect(paginationSchema.safeParse(query).success).toBe(false);
    },
  );
});
