'use client';

import { useEffect } from 'react';
import { rememberRecent } from '@/lib/recent';

/** Records an opened customer for the home page's "Recently opened" row. */
export function RememberRecent({ id, name }: { id: string; name: string }) {
  useEffect(() => { rememberRecent(id, name); }, [id, name]);
  return null;
}
