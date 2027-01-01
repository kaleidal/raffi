import { beforeEach, describe, expect, test } from "bun:test";
import { get } from "svelte/store";
import type { TvCommand } from "../../src/lib/tvLink/protocol";
import { deviceKey, forgetAllDevices } from "../../src/lib/tvLink/deviceKeys";
import { prove, randomKey, startKeyExchange } from "../../src/lib/tvLink/secrets";
import { greetDirectClient } from "../../src/lib/tvLink/tv/directClient";
import { dismissPairing, pairingCode } from "../../src/lib/tvLink/tv/pairing";

const stored = new Map<string, string>();
globalThis.localStorage = {
	getItem: (key: string) => stored.get(key) ?? null,
	setItem: (key: string, value: string) => stored.set(key, value),
	removeItem: (key: string) => stored.delete(key),
} as never;

const accountKey = randomKey();

/** A device on the network talking to the TV, collecting what it hears back. */
function connect() {
	const heard: any[] = [];
	const commands: TvCommand[] = [];
	let closed = false;
	let wake = () => {};
	const tv = greetDirectClient(
		{
			send(message) {
				heard.push(message);
				wake();
			},
			close: () => (closed = true),
		},
		accountKey,
		(command) => commands.push(command),
	);
	const next = async (type: string) => {
		for (;;) {
			const index = heard.findIndex((message) => message.type === type);
			if (index >= 0) return heard.splice(index, 1)[0];
			await new Promise<void>((resolve) => (wake = resolve));
		}
	};
	return { tv, commands, next, isClosed: () => closed };
}

async function pair(remote: string) {
	const device = connect();
	const exchange = await startKeyExchange();
	device.tv.receive({ type: "pair", remote, publicKey: exchange.publicKey });
	const { publicKey } = await device.next("code-shown");
	const key = await exchange.agree(publicKey);
	return { ...device, key, enter: async (code: string) => device.tv.receive({ type: "code", proof: await prove(key, code) }) };
}

const wrongCode = () => (get(pairingCode) === "000000" ? "111111" : "000000");

describe("direct connections to a TV", () => {
	beforeEach(() => {
		dismissPairing();
		forgetAllDevices();
	});

	test("lets in a device holding the key offered through the account", async () => {
		const { tv, commands, next } = connect();
		const { nonce } = await next("challenge");
		tv.receive({ type: "hello", remote: null, proof: await prove(accountKey, nonce) });
		await next("welcome");
		expect((await next("state")).state).toHaveProperty("playback");
		tv.receive({ type: "pause" });
		expect(commands).toEqual([{ type: "pause" }]);
	});

	test("turns away a key it never handed out", async () => {
		const { tv, next, isClosed } = connect();
		const { nonce } = await next("challenge");
		tv.receive({ type: "hello", remote: null, proof: await prove(randomKey(), nonce) });
		await next("refused");
		expect(isClosed()).toBe(true);
	});

	test("remembers a device once it enters the code on screen", async () => {
		const device = await pair("computer");
		await device.enter(get(pairingCode)!);
		await device.next("welcome");
		expect(deviceKey("computer")).toBe(device.key);
		expect(get(pairingCode)).toBeNull();
	});

	test("takes the code away after five wrong guesses", async () => {
		const device = await pair("stranger");
		for (let guess = 0; guess < 5; guess += 1) {
			await device.enter(wrongCode());
			await device.next("wrong-code");
		}
		await device.next("refused");
		expect(get(pairingCode)).toBeNull();
		expect(deviceKey("stranger")).toBeUndefined();
	});

	test("shows a code for one device at a time", async () => {
		await pair("first");
		const second = connect();
		second.tv.receive({ type: "pair", remote: "second", publicKey: (await startKeyExchange()).publicKey });
		await second.next("refused");
		expect(get(pairingCode)).not.toBeNull();
	});
});
