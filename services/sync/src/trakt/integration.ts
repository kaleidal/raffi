import type { SyncD1Database } from "../data/d1Session";
import { nowIso } from "../data/rows";

const toNumberOrNull = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const getTraktIntegration = async (db: SyncD1Database, userId: string) => {
  return db.prepare(`
    SELECT user_id, username, slug, access_token, refresh_token, scope, token_type, expires_at, created_at, updated_at
    FROM trakt_integrations
    WHERE user_id = ?
  `).bind(userId).first<{
    user_id: string;
    username: string | null;
    slug: string | null;
    access_token: string;
    refresh_token: string;
    scope: string | null;
    token_type: string | null;
    expires_at: number | null;
    created_at: string;
    updated_at: string;
  }>();
};

export const saveTraktIntegration = async (
  db: SyncD1Database,
  userId: string,
  values: {
    accessToken: string;
    refreshToken: string;
    scope?: string;
    tokenType?: string;
    expiresAt?: number | null;
    username?: string;
    slug?: string;
  },
) => {
  const now = nowIso();
  await db.prepare(`
    INSERT INTO trakt_integrations (
      user_id, username, slug, access_token, refresh_token, scope, token_type, expires_at, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      username = excluded.username,
      slug = excluded.slug,
      access_token = excluded.access_token,
      refresh_token = excluded.refresh_token,
      scope = excluded.scope,
      token_type = excluded.token_type,
      expires_at = excluded.expires_at,
      updated_at = excluded.updated_at
  `).bind(
    userId,
    values.username ?? null,
    values.slug ?? null,
    values.accessToken,
    values.refreshToken,
    values.scope ?? null,
    values.tokenType ?? null,
    toNumberOrNull(values.expiresAt),
    now,
    now,
  ).run();
};

export const deleteTraktIntegration = async (db: SyncD1Database, userId: string) => {
  await db.prepare("DELETE FROM trakt_integrations WHERE user_id = ?").bind(userId).run();
  return { ok: true };
};
