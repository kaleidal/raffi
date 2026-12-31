import { thisDeviceId } from "../deviceKeys";
import type { RemoteGreeting, StateMessage, TvCommand, TvGreeting, TvState } from "../protocol";
import { prove, startKeyExchange } from "../secrets";

type FromTv = TvGreeting | StateMessage;

/** How long a TV on the same network gets to answer; addresses that lead nowhere would otherwise hang for minutes. */
const ANSWER_WITHIN_MS = 4_000;

function openSocket(address: string, onMessage: (message: FromTv) => void, onClose: () => void) {
	const socket = new WebSocket(`ws://${address}`);
	const giveUp = setTimeout(() => socket.close(), ANSWER_WITHIN_MS);
	socket.onmessage = ({ data }) => {
		clearTimeout(giveUp);
		onMessage(JSON.parse(data));
	};
	socket.onclose = () => {
		clearTimeout(giveUp);
		onClose();
	};
	return {
		send: (message: RemoteGreeting | TvCommand) => socket.send(JSON.stringify(message)),
		close() {
			socket.onmessage = null;
			socket.onclose = null;
			clearTimeout(giveUp);
			socket.close();
		},
	};
}

export type DirectLink = { send: (command: TvCommand) => void; close: () => void };

/** `paired` keys come from a code; the others are offered by a TV on the same account and last until it closes. */
export type DirectKey = { key: string; paired: boolean };

export function openDirectLink(
	address: string,
	{ key, paired }: DirectKey,
	handlers: { onReady: () => void; onState: (state: Partial<TvState>) => void; onRefused: () => void; onClose: () => void },
): DirectLink {
	const link = openSocket(
		address,
		(message) => {
			if (message.type === "challenge") {
				void prove(key, message.nonce).then((proof) =>
					link.send({ type: "hello", remote: paired ? thisDeviceId() : null, proof }),
				);
			} else if (message.type === "welcome") handlers.onReady();
			else if (message.type === "refused") handlers.onRefused();
			else if (message.type === "state") handlers.onState(message.state);
		},
		handlers.onClose,
	);
	return link;
}

export type PairingEvents = {
	onCodeShown: () => void;
	onWrongCode: () => void;
	onPaired: (key: string) => void;
	/** The TV couldn't be reached, turned the request down or took its code away. */
	onEnded: () => void;
};

/** Asks a TV to show a code, and settles on a shared key once the code is entered here. */
export function pairDirectly(address: string, events: PairingEvents) {
	const exchange = startKeyExchange();
	let key: string | null = null;

	const link = openSocket(
		address,
		async (message) => {
			if (message.type === "challenge") {
				link.send({ type: "pair", remote: thisDeviceId(), publicKey: (await exchange).publicKey });
			} else if (message.type === "code-shown") {
				key = await (await exchange).agree(message.publicKey);
				events.onCodeShown();
			} else if (message.type === "wrong-code") {
				events.onWrongCode();
			} else if (message.type === "welcome" && key) {
				link.close();
				events.onPaired(key);
			}
		},
		events.onEnded,
	);

	return {
		async enter(code: string) {
			if (key) link.send({ type: "code", proof: await prove(key, code) });
		},
		cancel: link.close,
	};
}
