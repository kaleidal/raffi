import { openSyncSocket } from "../db/raffiSync";
import { currentUser } from "../stores/authStore";

const TV_PROTOCOL = "raffi-tv";
const PING_EVERY_MS = 30_000;
const FIRST_RETRY_MS = 1_000;
const SLOWEST_RETRY_MS = 30_000;

type RelayOptions<Message> = {
	/** Says who is connecting: `role`, and for a TV its `id` and `name`. */
	device: Record<string, string>;
	onMessage: (message: Message) => void;
	onDown: () => void;
};

/** A connection to the account's relay that comes back by itself when it drops. */
function connectRelay<Message>({ device, onMessage, onDown }: RelayOptions<Message>) {
	let socket: WebSocket | null = null;
	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	let retryDelay = FIRST_RETRY_MS;
	let stopped = false;

	function retry() {
		if (stopped) return;
		retryTimer = setTimeout(connect, retryDelay);
		retryDelay = Math.min(retryDelay * 2, SLOWEST_RETRY_MS);
	}

	async function connect() {
		let opening: WebSocket;
		try {
			opening = await openSyncSocket(`/tv/socket?${new URLSearchParams(device)}`, TV_PROTOCOL);
		} catch {
			return retry();
		}
		if (stopped) return opening.close();
		socket = opening;

		let pinger: ReturnType<typeof setInterval> | undefined;
		let answered = true;
		opening.onopen = () => {
			retryDelay = FIRST_RETRY_MS;
			pinger = setInterval(() => {
				if (!answered) return opening.close();
				answered = false;
				opening.send("ping");
			}, PING_EVERY_MS);
		};
		opening.onmessage = ({ data }) => {
			answered = true;
			if (data !== "pong") onMessage(JSON.parse(data));
		};
		opening.onclose = () => {
			clearInterval(pinger);
			if (stopped) return;
			socket = null;
			onDown();
			retry();
		};
	}

	void connect();

	return {
		send(message: unknown) {
			if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
		},
		stop() {
			stopped = true;
			clearTimeout(retryTimer);
			socket?.close();
			socket = null;
			onDown();
		},
	};
}

/** Keeps a relay connection for whoever is signed in, and none while nobody is. */
export function followAccountRelay<Message>(options: RelayOptions<Message>) {
	let relay: ReturnType<typeof connectRelay> | null = null;
	let userId: string | undefined;

	const unsubscribe = currentUser.subscribe((user) => {
		if (user?.id === userId) return;
		userId = user?.id;
		relay?.stop();
		relay = userId ? connectRelay(options) : null;
	});

	return {
		send: (message: unknown) => relay?.send(message),
		stop() {
			unsubscribe();
			relay?.stop();
		},
	};
}
