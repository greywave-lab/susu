/** What the pg driver adapter needs from DATABASE_URL. */
export interface ConnectionOptions {
  /** DATABASE_URL without Prisma's `schema` parameter, which pg doesn't know. */
  connectionString: string;
  /** Postgres schema the tables live in. Undefined means `public`. */
  schema?: string;
}

/**
 * Splits Prisma's `?schema=` parameter out of a connection URL.
 *
 * The Prisma CLI reads `?schema=` itself, so migrations create the tables in
 * that schema. At runtime the app connects through `@prisma/adapter-pg`,
 * which ignores the parameter and would query `public` unless it is given the
 * schema separately. Reading it from the same URL keeps the two in step.
 */
export function connectionOptions(databaseUrl: string): ConnectionOptions {
  const url = new URL(databaseUrl);
  const schema = url.searchParams.get('schema') || undefined;
  url.searchParams.delete('schema');
  return { connectionString: url.toString(), schema };
}
