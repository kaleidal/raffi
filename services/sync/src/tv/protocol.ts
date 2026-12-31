export const TV_PROTOCOL = "raffi-tv";

/** Answered by the runtime without waking the object, so idle connections cost nothing. */
export const PING = "ping";
export const PONG = "pong";

const MAX_MESSAGE_LENGTH = 256 * 1024;
const MAX_NAME_LENGTH = 60;
const DEVICE_ID = /^[\w-]{8,64}$/;

export type Tv = { role: "tv"; id: string; name: string };
export type Device = Tv | { role: "remote" };

/** What a remote sends: a message for one TV. */
type ToTv = { tv: string; message: unknown };

export type RelayMessage =
  | { type: "tvs"; tvs: { id: string; name: string }[] }
  /** A TV only speaks up while somebody is listening, and repeats what it's doing when the count goes up. */
  | { type: "remotes"; count: number }
  | { type: "from-tv"; tv: string; message: unknown }
  | { type: "from-remote"; message: unknown };

export const readDevice = (params: URLSearchParams): Device | null => {
  const role = params.get("role");
  if (role === "remote") return { role };
  const id = params.get("id") ?? "";
  if (role !== "tv" || !DEVICE_ID.test(id)) return null;
  return { role, id, name: (params.get("name") ?? "").trim().slice(0, MAX_NAME_LENGTH) || "TV" };
};

export const readMessage = (raw: string | ArrayBuffer): Record<string, unknown> | null => {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH) return null;
  try {
    const message = JSON.parse(raw);
    return message && typeof message === "object" ? message : null;
  } catch {
    return null;
  }
};

export const isForTv = (message: Record<string, unknown>): message is ToTv => typeof message.tv === "string";
