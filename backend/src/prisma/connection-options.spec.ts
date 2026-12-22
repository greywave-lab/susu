import { connectionOptions } from './connection-options.js';

describe('connectionOptions', () => {
  it('splits the schema out of the URL', () => {
    expect(
      connectionOptions(
        'postgresql://u:p@db.example.com:5432/postgres?schema=susu&sslmode=require',
      ),
    ).toEqual({
      connectionString: 'postgresql://u:p@db.example.com:5432/postgres?sslmode=require',
      schema: 'susu',
    });
  });

  it('leaves a URL without a schema as it is', () => {
    expect(connectionOptions('postgresql://u:p@localhost:5432/db')).toEqual({
      connectionString: 'postgresql://u:p@localhost:5432/db',
      schema: undefined,
    });
  });

  it('treats an empty schema as none', () => {
    expect(connectionOptions('postgresql://u:p@localhost:5432/db?schema=').schema).toBeUndefined();
  });

  it('keeps other parameters, such as pgbouncer', () => {
    const { connectionString } = connectionOptions(
      'postgresql://u:p@pooler.supabase.com:6543/postgres?pgbouncer=true&schema=susu',
    );
    expect(connectionString).toBe(
      'postgresql://u:p@pooler.supabase.com:6543/postgres?pgbouncer=true',
    );
  });

  it('keeps an encoded password intact', () => {
    const { connectionString } = connectionOptions(
      'postgresql://u:p%40ss%23word@localhost:5432/db?schema=susu',
    );
    expect(connectionString).toBe('postgresql://u:p%40ss%23word@localhost:5432/db');
  });
});
