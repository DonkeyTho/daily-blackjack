import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { RoundState, Wallet } from '../_shared/engine/index.ts';
import { StoreError, storeErrorFromPostgres, type GameStore, type PlayerRecord, type SavedRound } from './store.ts';

/** GameStore backed by the Postgres functions in supabase/migrations, called with the service role. */
export class SupabaseStore implements GameStore {
  private readonly db: SupabaseClient;

  constructor(db: SupabaseClient) {
    this.db = db;
  }

  async getPlayer(userId: string): Promise<PlayerRecord | null> {
    const { data, error } = await this.db.rpc('get_player', { p_user: userId });
    if (error) throw storeErrorFromPostgres(error.code, error.message);
    return (data as PlayerRecord | null) ?? null;
  }

  async startRound(userId: string, expected: Wallet, expectedShoePosition: number | null, state: RoundState): Promise<SavedRound> {
    const { data, error } = await this.db.rpc('start_round', {
      p_user: userId,
      p_expected_bank: expected.bank,
      p_expected_daily: expected.daily,
      p_expected_shoe_position: expectedShoePosition,
      p_state: state,
    });
    if (error) throw storeErrorFromPostgres(error.code, error.message);
    return data as SavedRound;
  }

  async advanceRound(userId: string, roundId: string, expectedVersion: number, state: RoundState): Promise<SavedRound> {
    const { data, error } = await this.db.rpc('advance_round', {
      p_user: userId,
      p_round_id: roundId,
      p_expected_version: expectedVersion,
      p_state: state,
    });
    if (error) throw storeErrorFromPostgres(error.code, error.message);
    return data as SavedRound;
  }

  async setUsername(userId: string, username: string): Promise<void> {
    const { error } = await this.db.from('profiles').update({ username }).eq('id', userId);
    if (error?.code === '23505') throw new StoreError('taken', 'Username is taken');
    if (error) throw new Error(error.message);
  }

  async deleteAccount(userId: string): Promise<void> {
    // A hard delete: Supabase Auth removes the user and its linked identities (GitHub, Google).
    const { error } = await this.db.auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);
  }
}
