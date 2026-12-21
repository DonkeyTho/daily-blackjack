// Test database: the real migrations running on PGlite (Postgres compiled to WebAssembly), with a
// minimal stand-in for the parts of Supabase they depend on: auth.users and the API roles.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { RoundState, Wallet } from '../functions/_shared/engine/index.ts';
import {
  StoreError,
  storeErrorFromPostgres,
  type GameStore,
  type PlayerRecord,
  type SavedRound,
} from '../functions/game/store.ts';

const MIGRATIONS = join(import.meta.dirname, '..', 'migrations');

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid());
  grant usage on schema public to anon, authenticated, service_role;
`;

const migrationSql = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => readFileSync(join(MIGRATIONS, f), 'utf8'));

export async function createTestDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const sql of migrationSql) await db.exec(sql);
  return db;
}

/** Signs up a user (which creates their profile) and optionally gives them a name and bank. */
export async function createUser(db: PGlite, username: string | null = 'player1', bank = 0): Promise<string> {
  const { rows } = await db.query<{ id: string }>('insert into auth.users default values returning id');
  const id = rows[0]!.id;
  // In real play the bank only moves through swap_wallet, which keeps peak_bank >= bank.
  await db.query(
    'update public.profiles set username = $2, bank = $3, peak_bank = $3, peak_reached_at = now() where id = $1',
    [id, username, bank],
  );
  return id;
}

function wrap(err: unknown): Error {
  const e = err as { code?: string; message?: string };
  return storeErrorFromPostgres(e.code, e.message ?? String(err));
}

/** The same calls SupabaseStore makes, as direct SQL. */
export class PgliteStore implements GameStore {
  private readonly db: PGlite;

  constructor(db: PGlite) {
    this.db = db;
  }

  async getPlayer(userId: string): Promise<PlayerRecord | null> {
    try {
      const { rows } = await this.db.query<{ p: PlayerRecord | null }>('select public.get_player($1) as p', [userId]);
      return rows[0]?.p ?? null;
    } catch (err) {
      throw wrap(err);
    }
  }

  async startRound(userId: string, expected: Wallet, expectedShoePosition: number | null, state: RoundState): Promise<SavedRound> {
    try {
      const { rows } = await this.db.query<{ r: SavedRound }>('select public.start_round($1, $2, $3, $4, $5) as r', [
        userId,
        expected.bank,
        expected.daily,
        expectedShoePosition,
        JSON.stringify(state),
      ]);
      return rows[0]!.r;
    } catch (err) {
      throw wrap(err);
    }
  }

  async advanceRound(userId: string, roundId: string, expectedVersion: number, state: RoundState): Promise<SavedRound> {
    try {
      const { rows } = await this.db.query<{ r: SavedRound }>('select public.advance_round($1, $2, $3, $4) as r', [
        userId,
        roundId,
        expectedVersion,
        JSON.stringify(state),
      ]);
      return rows[0]!.r;
    } catch (err) {
      throw wrap(err);
    }
  }

  async setUsername(userId: string, username: string): Promise<void> {
    try {
      await this.db.query('update public.profiles set username = $2 where id = $1', [userId, username]);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw new StoreError('taken', 'Username is taken');
      throw err;
    }
  }

  async deleteAccount(userId: string): Promise<void> {
    await this.db.query('delete from auth.users where id = $1', [userId]);
  }
}
