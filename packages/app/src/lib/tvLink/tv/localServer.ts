import { onNative, requestNative, sendNative } from "../../android/bridge";
import { thisDeviceId } from "../deviceKeys";
import type { TvCommand } from "../protocol";
import { greetDirectClient } from "./directClient";

type ClientMessage = { client: number; event: "open" | "close" } | { client: number; event: "message"; data: string };

/**
 * Lets devices on the same network connect to the TV. The Android host runs the server and announces it;
 * everything that's said over it is handled here.
 */
export function openLocalServer(
	name: string,
	accountKey: string,
	onAddress: (address: string) => void,
	onCommand: (command: TvCommand) => void,
) {
	const clients = new Map<number, ReturnType<typeof greetDirectClient>>();

	const stopListening = onNative<ClientMessage>("tv.client", (message) => {
		const { client } = message;
		if (message.event === "open") {
			const connection = {
				send: (reply: unknown) => sendNative({ type: "tv.send", client, data: JSON.stringify(reply) }),
				close: () => sendNative({ type: "tv.close", client }),
			};
			clients.set(client, greetDirectClient(connection, accountKey, onCommand));
		} else if (message.event === "message") {
			clients.get(client)?.receive(JSON.parse(message.data));
		} else {
			clients.get(client)?.gone();
			clients.delete(client);
		}
	});

	void requestNative<{ address?: string }>({ type: "tv.host", deviceId: thisDeviceId(), name }).then(({ address }) => {
		if (address) onAddress(address);
	});

	return () => {
		stopListening();
		for (const client of clients.values()) client.gone();
		sendNative({ type: "tv.unhost" });
	};
}
