import * as SQLite from 'expo-sqlite';

import { DATABASE_NAME } from './constants';
import { MIGRATIONS } from './schema';
import { seedDatabase } from './seed';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrateDatabase(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const currentRow = await db.getFirstAsync<{ version: number | null }>(
    'SELECT MAX(version) AS version FROM schema_migrations',
  );
  const currentVersion = currentRow?.version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) continue;

    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
        [migration.version, new Date().toISOString()],
      );
    });
  }
}

async function initializeDatabase() {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

  await db.execAsync('PRAGMA foreign_keys = ON;');

  try {
    await db.execAsync('PRAGMA journal_mode = WAL;');
  } catch {
    // WAL is not available on every platform; the default journal is fine.
  }

  await migrateDatabase(db);
  await seedDatabase(db);

  return db;
}

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = initializeDatabase().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }

  return databasePromise;
}

export async function resetDatabase() {
  const db = await getDatabase();

  await db.execAsync(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS in_app_notifications;
    DROP TABLE IF EXISTS activity_logs;
    DROP TABLE IF EXISTS payments;
    DROP TABLE IF EXISTS subscriptions;
    DROP TABLE IF EXISTS application_activity;
    DROP TABLE IF EXISTS application_notes;
    DROP TABLE IF EXISTS application_documents;
    DROP TABLE IF EXISTS application_answers;
    DROP TABLE IF EXISTS candidate_profile_mappings;
    DROP TABLE IF EXISTS applications;
    DROP TABLE IF EXISTS candidates;
    DROP TABLE IF EXISTS vacancy_pipeline_stages;
    DROP TABLE IF EXISTS vacancy_pipelines;
    DROP TABLE IF EXISTS vacancy_form_versions;
    DROP TABLE IF EXISTS vacancies;
    DROP TABLE IF EXISTS pipeline_template_stages;
    DROP TABLE IF EXISTS pipeline_templates;
    DROP TABLE IF EXISTS form_fields;
    DROP TABLE IF EXISTS form_sections;
    DROP TABLE IF EXISTS form_templates;
    DROP TABLE IF EXISTS job_roles;
    DROP TABLE IF EXISTS job_categories;
    DROP TABLE IF EXISTS company_members;
    DROP TABLE IF EXISTS companies;
    DROP TABLE IF EXISTS profiles;
    DROP TABLE IF EXISTS app_meta;
    DROP TABLE IF EXISTS schema_migrations;
    PRAGMA foreign_keys = ON;
  `);

  await migrateDatabase(db);
  await seedDatabase(db);
}
