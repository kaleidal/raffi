import { derived, writable } from "svelte/store";
import { deviceKey, forgetDevice, rememberDevice } from "../deviceKeys";
import { EMPTY_TV_STATE, type TvCommand, type TvState } from "../protocol";
import { openDirectLink, pairDirectly, type DirectKey, type DirectLink, type PairingEvents } from "./directLink";

const RECONNECT_AFTER_MS = 5_000;

export type RemoteTv = {
	id: string;
	name: string;
	/** False until its code has been entered here. */
	paired: boolean;
	state: TvState;
	/** When `state.playback` arrived, for moving its position along between updates. */
	playbackAt: number;
};

type KnownTv = {
	name: string;
	relayed: boolean;
	/** Where it was found on the local network. */
	address: string | null;
	link: DirectLink | null;
	linked: boolean;
	state: TvState;
	playbackAt: number;
};

const known = new Map<string, KnownTv>();
const available = writable<RemoteTv[]>([]);
let sendThroughRelay: (message: { tv: string; message: TvCommand }) => void = () => {};

/** Every TV with Raffi open that can be reached from here. */
export const tvs = { subscribe: available.subscribe };

const chosenId = writable<string | null>(null);

/** The TV being controlled: the one last picked, or else one that's playing something. */
export const currentTv = derived([available, chosenId], ([$tvs, $chosenId]) => {
	const paired = $tvs.filter((tv) => tv.paired);
	return paired.find((tv) => tv.id === $chosenId) ?? paired.find((tv) => tv.state.playback) ?? paired[0] ?? null;
});

export const controlTv = (id: string) => chosenId.set(id);

function publish() {
	const list: RemoteTv[] = [];
	for (const [id, { name, relayed, address, linked, state, playbackAt }] of known) {
		const paired = relayed || linked;
		if (paired || (address && !deviceKey(id))) list.push({ id, name, paired, state, playbackAt });
	}
	available.set(list);
}

function knownTv(id: string, name: string) {
	let tv = known.get(id);
	if (!tv) {
		tv = { name, relayed: false, address: null, link: null, linked: false, state: EMPTY_TV_STATE, playbackAt: 0 };
		known.set(id, tv);
	}
	tv.name = name;
	return tv;
}

function forgetUnreachable() {
	for (const [id, tv] of known) {
		if (!tv.relayed && !tv.address && !tv.link) known.delete(id);
	}
	publish();
}

function takeState(tv: KnownTv, changes: Partial<TvState>) {
	tv.state = { ...tv.state, ...changes };
	if (changes.playback) tv.playbackAt = performance.now();
	publish();
}

function connect(id: string, tv: KnownTv, address: string, key: DirectKey) {
	if (tv.link) return;
	tv.link = openDirectLink(address, key, {
		onReady() {
			tv.linked = true;
			publish();
		},
		onState: (changes) => takeState(tv, changes),
		onRefused() {
			if (key.paired) forgetDevice(id);
		},
		onClose() {
			tv.link = null;
			tv.linked = false;
			forgetUnreachable();
			setTimeout(() => connectIfPaired(id), RECONNECT_AFTER_MS);
		},
	});
}

function connectIfPaired(id: string) {
	const tv = known.get(id);
	const key = deviceKey(id);
	if (tv?.address && key) connect(id, tv, tv.address, { key, paired: true });
}

/** The TVs signed in to the same account. */
export function setRelayedTvs(list: { id: string; name: string }[]) {
	const ids = new Set(list.map(({ id }) => id));
	for (const [id, tv] of known) tv.relayed = ids.has(id);
	for (const { id, name } of list) knownTv(id, name).relayed = true;
	forgetUnreachable();
}

/** The TVs announcing themselves on the local network. */
export function setNearbyTvs(list: { id: string; name: string; address: string }[]) {
	const addresses = new Map(list.map(({ id, address }) => [id, address]));
	for (const [id, tv] of known) tv.address = addresses.get(id) ?? null;
	for (const { id, name, address } of list) {
		knownTv(id, name).address = address;
		connectIfPaired(id);
	}
	forgetUnreachable();
}

export function receiveFromRelay(id: string, changes: Partial<TvState>) {
	const tv = known.get(id);
	if (tv) takeState(tv, changes);
}

/** Moves a TV on the same account over to the local network, where commands arrive sooner. */
export function acceptDirectOffer(id: string, address: string, key: string) {
	const tv = known.get(id);
	if (tv) connect(id, tv, address, { key, paired: false });
}

export function setRelay(send: typeof sendThroughRelay) {
	sendThroughRelay = send;
}

export function closeDirectLinks() {
	for (const tv of known.values()) {
		tv.link?.close();
		tv.link = null;
		tv.linked = false;
	}
}

export function sendToTv(id: string, command: TvCommand) {
	const tv = known.get(id);
	if (!tv) return;
	if (tv.linked && tv.link) tv.link.send(command);
	else sendThroughRelay({ tv: id, message: command });
	anticipate(tv, command);
}

/** Shows what a press is about to do without waiting for the TV to confirm it. */
function anticipate(tv: KnownTv, command: TvCommand) {
	const { playback } = tv.state;
	if (!playback) return;
	const elapsed = playback.advancing ? (performance.now() - tv.playbackAt) / 1000 : 0;
	if (command.type === "pause") {
		takeState(tv, { playback: { ...playback, position: playback.position + elapsed, paused: true, advancing: false } });
	} else if (command.type === "resume") {
		takeState(tv, { playback: { ...playback, paused: false } });
	} else if (command.type === "seek") {
		takeState(tv, { playback: { ...playback, position: command.time, advancing: false } });
	}
}

/** Pairs with a TV by code, then connects to it. Returns null when it has left the network. */
export function pairTv(id: string, events: PairingEvents) {
	const address = known.get(id)?.address;
	if (!address) return null;
	return pairDirectly(address, {
		...events,
		onPaired(key) {
			rememberDevice(id, key);
			connectIfPaired(id);
			events.onPaired(key);
		},
	});
}

/** Resolves once a TV can be controlled from here. */
export const whenPaired = (id: string) =>
	new Promise<void>((resolve) => {
		const stop = available.subscribe((list) => {
			if (!list.some((tv) => tv.id === id && tv.paired)) return;
			resolve();
			queueMicrotask(() => stop());
		});
	});
