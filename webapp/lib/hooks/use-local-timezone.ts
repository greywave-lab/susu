'use client';

import { useEffect, useState } from 'react';

/**
 * The viewer's own IANA timezone (e.g. "Africa/Lagos"), once known on the
 * client. Undefined on the server and on the first client render, so the
 * initial markup matches and callers fall back to UTC until this resolves.
 */
export function useLocalTimeZone(): string | undefined {
  const [timeZone, setTimeZone] = useState<string>();
  useEffect(() => {
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  return timeZone;
}
