import { describe, expect, test } from "bun:test";
import { EventEmitter } from "node:events";

const { watchTvs } = require("../electron/services/integrations/tvDiscovery.cjs");

const SERVICE = "_raffi._tcp.local";
const INSTANCE = `Living Room.${SERVICE}`;
const pointer = (ttl = 4500) => ({ name: SERVICE, type: "PTR", ttl, data: INSTANCE });
const details = [
	{ name: INSTANCE, type: "SRV", ttl: 120, data: { port: 4100, target: "tv.local" } },
	{ name: INSTANCE, type: "TXT", ttl: 4500, data: [Buffer.from("id=tv-1")] },
];
const LIVING_ROOM = { id: "tv-1", name: "Living Room", address: "192.168.1.9:4100" };

function watch() {
	let time = 0;
	const queries: unknown[] = [];
	const reports: unknown[][] = [];
	const mdns = Object.assign(new EventEmitter(), { query: (...query: unknown[]) => queries.push(query) });
	const ticks: (() => void)[] = [];
	const realSetInterval = globalThis.setInterval;
	globalThis.setInterval = ((tick: () => void) => ticks.push(tick)) as never;
	watchTvs({ mdns, onChange: (tvs: unknown[]) => reports.push(tvs), now: () => time });
	globalThis.setInterval = realSetInterval;
	return {
		queries,
		reports,
		answer: (answers: unknown[], additionals: unknown[] = []) =>
			mdns.emit("response", { answers, additionals }, { address: "192.168.1.9" }),
		wait(ms: number) {
			time += ms;
			ticks.forEach((tick) => tick());
		},
	};
}

describe("TV discovery", () => {
	test("reports a TV once and drops it when it says goodbye", () => {
		const network = watch();
		network.answer([pointer()], details);
		network.answer([pointer()], details);
		network.answer([pointer(0)]);
		expect(network.reports).toEqual([[LIVING_ROOM], []]);
	});

	test("asks for the details a TV left out of its announcement", () => {
		const network = watch();
		network.answer([pointer()]);
		expect(network.reports).toEqual([]);
		expect(network.queries.at(-1)).toEqual([[{ name: INSTANCE, type: "SRV" }, { name: INSTANCE, type: "TXT" }]]);
		network.answer(details);
		expect(network.reports).toEqual([[LIVING_ROOM]]);
	});

	test("drops a TV that lost power, but not one that missed a question", () => {
		const network = watch();
		network.answer([pointer()], details);
		network.wait(40_000);
		network.answer([pointer()], details);
		network.wait(40_000);
		expect(network.reports).toEqual([[LIVING_ROOM]]);
		network.wait(40_000);
		expect(network.reports.at(-1)).toEqual([]);
	});
});
