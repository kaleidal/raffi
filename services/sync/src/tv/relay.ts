import { DurableObject } from "cloudflare:workers";
import { PING, PONG, TV_PROTOCOL, isForTv, readDevice, readMessage, type Device, type RelayMessage, type Tv } from "./protocol";

/** TVs ping every 30 seconds, so one that has missed a few is gone, even if its connection never closed. */
const SILENT_AFTER_MS = 95_000;
const CHECK_EVERY_MS = 60_000;

type Attachment<D extends Device = Device> = D & { since: number };
type Connection<D extends Device = Device> = { socket: WebSocket; device: Attachment<D> };

const connectionOf = (socket: WebSocket): Connection => ({ socket, device: socket.deserializeAttachment() });
const isTv = (connection: Connection): connection is Connection<Tv> => connection.device.role === "tv";

/**
 * Carries messages between one account's TVs and the devices controlling them.
 * It keeps nothing: a TV says what it's doing again whenever a remote arrives.
 */
export class TvRelayObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  override async fetch(request: Request): Promise<Response> {
    const device = readDevice(new URL(request.url).searchParams);
    if (!device) return new Response("Unknown device", { status: 400 });

    const { 0: client, 1: server } = new WebSocketPair();
    server.serializeAttachment({ ...device, since: Date.now() } satisfies Attachment);

    if (device.role === "tv") {
      for (const { socket, device: tv } of this.tvs()) {
        if (tv.id === device.id) socket.close(1000, "Connected again");
      }
      this.ctx.acceptWebSocket(server);
      this.announceTvs();
      this.send(server, this.remoteCount());
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + CHECK_EVERY_MS);
    } else {
      this.ctx.acceptWebSocket(server);
      this.send(server, this.tvList());
      this.announceRemotes();
    }

    return new Response(null, { status: 101, webSocket: client, headers: { "Sec-WebSocket-Protocol": TV_PROTOCOL } });
  }

  override webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer) {
    const message = readMessage(raw);
    if (!message) return;
    const sender = connectionOf(socket);
    if (isTv(sender)) {
      for (const remote of this.remotes()) this.send(remote.socket, { type: "from-tv", tv: sender.device.id, message });
    } else if (isForTv(message)) {
      const tv = this.tvs().find(({ device }) => device.id === message.tv);
      if (tv) this.send(tv.socket, { type: "from-remote", message: message.message });
    }
  }

  override webSocketClose(socket: WebSocket) {
    this.announceDeparture(socket);
  }

  override webSocketError(socket: WebSocket) {
    this.announceDeparture(socket);
  }

  /** A TV that loses power never says goodbye, so this is what takes it off everyone's list. */
  override async alarm() {
    const tvs = this.tvs();
    const silent = tvs.filter((tv) => Date.now() - this.lastHeard(tv) > SILENT_AFTER_MS);
    for (const { socket } of silent) socket.close(1001, "No longer responding");
    if (silent.length) this.announceTvs();
    if (silent.length < tvs.length) await this.ctx.storage.setAlarm(Date.now() + CHECK_EVERY_MS);
  }

  private lastHeard({ socket, device }: Connection) {
    return this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? device.since;
  }

  private connections() {
    return this.ctx
      .getWebSockets()
      .filter((socket) => socket.readyState === WebSocket.OPEN)
      .map(connectionOf);
  }

  private tvs() {
    return this.connections().filter(isTv);
  }

  private remotes() {
    return this.connections().filter((connection) => !isTv(connection));
  }

  private tvList(): RelayMessage {
    return { type: "tvs", tvs: this.tvs().map(({ device: { id, name } }) => ({ id, name })) };
  }

  private remoteCount(): RelayMessage {
    return { type: "remotes", count: this.remotes().length };
  }

  private announceTvs() {
    const list = this.tvList();
    for (const { socket } of this.remotes()) this.send(socket, list);
  }

  private announceRemotes() {
    const count = this.remoteCount();
    for (const { socket } of this.tvs()) this.send(socket, count);
  }

  private announceDeparture(socket: WebSocket) {
    if (isTv(connectionOf(socket))) this.announceTvs();
    else this.announceRemotes();
  }

  private send(socket: WebSocket, message: RelayMessage) {
    socket.send(JSON.stringify(message));
  }
}
