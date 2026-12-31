import { deviceKey, rememberDevice } from "../deviceKeys";
import type { RemoteGreeting, StateMessage, TvCommand, TvGreeting } from "../protocol";
import { isProof, randomKey, startKeyExchange } from "../secrets";
import { onStateChange, wholeState } from "./broadcast";
import { runCommand } from "./commands";
import { showPairingCode } from "./pairing";

type Connection = {
	send: (message: TvGreeting | StateMessage) => void;
	close: () => void;
};

/** Talks to one device on the local network, which has to prove it's allowed in before it can do anything. */
export function greetDirectClient({ send, close }: Connection, accountKey: string) {
	const nonce = randomKey();
	let stopSharing: (() => void) | null = null;
	let pairing: { remote: string; key: string; screen: NonNullable<ReturnType<typeof showPairingCode>> } | null = null;

	function refuse() {
		send({ type: "refused" });
		close();
	}

	function admit() {
		send({ type: "welcome" });
		send(wholeState());
		stopSharing = onStateChange(send);
	}

	async function startPairing(remote: string, publicKey: string) {
		const exchange = await startKeyExchange();
		const key = await exchange.agree(publicKey);
		const screen = showPairingCode(() => {
			pairing = null;
			if (!stopSharing) refuse();
		});
		if (!screen) return refuse();
		pairing = { remote, key, screen };
		send({ type: "code-shown", publicKey: exchange.publicKey });
	}

	async function checkCode(proof: string) {
		if (!pairing) return;
		const { remote, key, screen } = pairing;
		if (await isProof(key, screen.code, proof)) {
			rememberDevice(remote, key);
			admit();
			screen.end();
		} else {
			send({ type: "wrong-code" });
			screen.miss();
		}
	}

	async function checkKey(remote: string | null, proof: string) {
		const key = remote ? deviceKey(remote) : accountKey;
		if (key && (await isProof(key, nonce, proof))) admit();
		else refuse();
	}

	send({ type: "challenge", nonce });

	return {
		receive(message: RemoteGreeting | TvCommand) {
			if (stopSharing) return runCommand(message as TvCommand);
			if (message.type === "hello") void checkKey(message.remote, message.proof);
			else if (message.type === "pair" && !pairing) void startPairing(message.remote, message.publicKey);
			else if (message.type === "code") void checkCode(message.proof);
		},
		gone() {
			stopSharing?.();
			stopSharing = null;
			pairing?.screen.end();
		},
	};
}
