import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { getDb } from './client';
import migrations from './migrations/migrations';
import { seedCategories } from './seed';

/**
 * Brings the database up to date and adds the starting categories. Nothing may read the
 * database until this returns true. Throws if it fails, for the error boundary.
 */
export function useDatabaseSetup(): boolean {
  const { success, error } = useMigrations(getDb(), migrations);
  const [seeded, setSeeded] = useState(false);
  const [seedError, setSeedError] = useState<Error>();

  useEffect(() => {
    if (!success) return;
    seedCategories(getDb()).then(() => setSeeded(true), setSeedError);
  }, [success]);

  const failure = error ?? seedError;
  if (failure) throw failure;
  return seeded;
}
