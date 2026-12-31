import { userIdFromToken } from "../auth/requireUser";
import { HttpError } from "../http";
import { TV_PROTOCOL } from "./protocol";

export const isTvSocket = (request: Request, parts: string[]) =>
  parts[0] === "tv" && parts[1] === "socket" && request.headers.get("upgrade") === "websocket";

/** Browsers can't send headers with a WebSocket, so the session token rides along as the second subprotocol. */
export async function connectTvSocket(request: Request, env: Env) {
  const [protocol, token] = (request.headers.get("sec-websocket-protocol") ?? "").split(",").map((part) => part.trim());
  if (protocol !== TV_PROTOCOL) throw new HttpError(400, "Unsupported protocol", "unsupported_protocol");
  return env.TV_RELAYS.getByName(await userIdFromToken(env, token)).fetch(request);
}
