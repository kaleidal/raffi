import type {
  Addon,
  JsonValue,
  LibraryItem,
  List,
  ListItem,
  RemoteState,
  UserMeta,
} from "../types";

export type AddonRow = {
  user_id: string;
  added_at: string;
  transport_url: string;
  manifest: string;
  flags: string | null;
  addon_id: string;
  position: number | null;
  updated_at: string;
};

export type LibraryRow = {
  user_id: string;
  imdb_id: string;
  progress: string;
  last_watched: string;
  completed_at: string | null;
  type: string;
  shown: number;
  poster: string | null;
  updated_at: string;
};

export type ListRow = {
  user_id: string;
  list_id: string;
  created_at: string;
  name: string;
  position: number;
  updated_at: string;
};

export type ListItemRow = {
  list_id: string;
  imdb_id: string;
  position: number;
  type: string;
  poster: string | null;
  updated_at: string;
};

export type UserMetaRow = {
  user_id: string;
  settings: string;
  updated_at: string;
};

export type TombstoneRow = {
  section: RemoteState["tombstones"][number]["section"];
  item_key: string;
  updated_at: string;
};

export const nowIso = () => new Date().toISOString();

const parseStoredJson = (value: string | null | undefined, fallback: JsonValue): JsonValue => {
  if (typeof value !== "string" || value.length === 0) return fallback;
  try {
    return JSON.parse(value) as JsonValue;
  } catch {
    return fallback;
  }
};

export const toInteger = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
};

export const toAddon = (row: AddonRow): Addon => ({
  user_id: row.user_id,
  added_at: row.added_at,
  transport_url: row.transport_url,
  manifest: parseStoredJson(row.manifest, {}),
  flags: parseStoredJson(row.flags, null),
  addon_id: row.addon_id,
  position: row.position ?? undefined,
  updated_at: row.updated_at,
});

export const toLibraryItem = (row: LibraryRow): LibraryItem => ({
  user_id: row.user_id,
  imdb_id: row.imdb_id,
  progress: parseStoredJson(row.progress, null),
  last_watched: row.last_watched,
  completed_at: row.completed_at,
  type: row.type,
  shown: row.shown !== 0,
  poster: row.poster ?? undefined,
  updated_at: row.updated_at,
});

export const toList = (row: ListRow): List => ({
  user_id: row.user_id,
  list_id: row.list_id,
  created_at: row.created_at,
  name: row.name,
  position: row.position,
  updated_at: row.updated_at,
});

export const toListItem = (row: ListItemRow): ListItem => ({
  list_id: row.list_id,
  imdb_id: row.imdb_id,
  position: row.position,
  type: row.type,
  poster: row.poster ?? undefined,
  updated_at: row.updated_at,
});

export const toUserMeta = (row: UserMetaRow | null): UserMeta | null => {
  if (!row) return null;
  return {
    user_id: row.user_id,
    settings: parseStoredJson(row.settings, {}),
    updated_at: row.updated_at,
  };
};
