import { requestNative } from "../../android/bridge";
import { tvControlAllowed } from "../../stores/playbackPreferences";
import { thisDeviceId } from "../deviceKeys";
import type { DirectOffer, TvCommand } from "../protocol";
import { followAccountRelay } from "../relay";
import { randomKey } from "../secrets";
import { whileVisible } from "../whileVisible";
import { onStateChange, wholeState } from "./broadcast";
import { runCommand } from "./commands";
import { openLocalServer } from "./localServer";
import { shareNowPlaying } from "./nowPlaying";
import { shareTextField } from "./typing";

type FromRelay = { type: "remotes"; count: number } | { type: "from-remote"; message: TvCommand };

function listen(name: string) {
	const accountKey = randomKey();
	let directOffer: DirectOffer | null = null;
	let remotes = 0;

	const relay = followAccountRelay<FromRelay>({
		device: { role: "tv", id: thisDeviceId(), name },
		onMessage(message) {
			if (message.type === "from-remote") return runCommand(message.message);
			const arrived = message.count > remotes;
			remotes = message.count;
			if (arrived) introduce();
		},
		onDown: () => (remotes = 0),
	});

	const tell = (message: unknown) => {
		if (remotes) relay.send(message);
	};

	function introduce() {
		tell(wholeState());
		if (directOffer) tell(directOffer);
	}

	const closers = [
		shareNowPlaying(),
		shareTextField(),
		onStateChange(tell),
		openLocalServer(
			name,
			accountKey,
			(address) => {
				directOffer = { type: "direct", address, key: accountKey };
				tell(directOffer);
			},
			runCommand,
		),
		relay.stop,
	];
	return () => closers.forEach((close) => close());
}

/** Lets Raffi on other devices play, control and type on this TV while it's open. */
export async function startTvReceiver() {
	const { name } = await requestNative<{ name: string }>({ type: "device.info" });
	let stop: (() => void) | null = null;
	tvControlAllowed.subscribe((allowed) => {
		stop?.();
		stop = allowed ? whileVisible(() => listen(name)) : null;
	});
}
