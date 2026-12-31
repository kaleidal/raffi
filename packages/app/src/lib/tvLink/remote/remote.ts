import { isWeb } from "../../shell/platform";
import type { DirectOffer, StateMessage } from "../protocol";
import { followAccountRelay } from "../relay";
import { whileVisible } from "../whileVisible";
import { acceptDirectOffer, closeDirectLinks, receiveFromRelay, setNearbyTvs, setRelay, setRelayedTvs } from "./tvs";

type FromRelay =
	| { type: "tvs"; tvs: { id: string; name: string }[] }
	| { type: "from-tv"; tv: string; message: StateMessage | DirectOffer };

/** Long enough to look at something else without losing the TV. */
const HIDDEN_GRACE_MS = 20_000;

function findTvs() {
	const relay = followAccountRelay<FromRelay>({
		device: { role: "remote" },
		onMessage(message) {
			if (message.type === "tvs") setRelayedTvs(message.tvs);
			else if (message.message.type === "state") receiveFromRelay(message.tv, message.message.state);
			// Browsers don't let secure pages open unencrypted connections, so the web app stays on the relay.
			else if (!isWeb) acceptDirectOffer(message.tv, message.message.address, message.message.key);
		},
		onDown: () => setRelayedTvs([]),
	});
	setRelay(relay.send);
	const stopLooking = window.electronAPI?.findNearbyTvs?.(setNearbyTvs);

	return () => {
		relay.stop();
		stopLooking?.();
		closeDirectLinks();
		setNearbyTvs([]);
	};
}

/** Keeps track of the TVs that can be controlled from this device while Raffi is on screen. */
export const startTvRemote = () => whileVisible(findTvs, HIDDEN_GRACE_MS);
