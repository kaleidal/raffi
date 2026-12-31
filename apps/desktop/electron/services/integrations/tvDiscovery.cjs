const multicastDns = require("multicast-dns");

const SERVICE = "_raffi._tcp.local";
const ASK_EVERY_MS = 20_000;
/** Three unanswered questions: a TV that was switched off at the wall never says it's leaving. */
const GONE_AFTER_MS = 65_000;

/** Follows the TVs announcing Raffi on the local network, calling `onChange` with everyone who's there. */
function watchTvs({ mdns, onChange, now = Date.now }) {
  const found = new Map();
  let reported = "[]";

  function report() {
    const tvs = [...found.values()]
      .filter((tv) => tv.id && tv.port)
      .map(({ id, name, address, port }) => ({ id, name, address: `${address}:${port}` }));
    const summary = JSON.stringify(tvs);
    if (summary === reported) return;
    reported = summary;
    onChange(tvs);
  }

  function ask() {
    for (const [instance, tv] of found) {
      if (now() - tv.seenAt > GONE_AFTER_MS) found.delete(instance);
    }
    mdns.query(SERVICE, "PTR");
    report();
  }

  mdns.on("response", ({ answers, additionals }, sender) => {
    const records = [...answers, ...additionals];
    const announced = [];
    for (const { type, name, data, ttl } of records) {
      if (type !== "PTR" || name !== SERVICE) continue;
      if (ttl === 0) {
        found.delete(data);
        continue;
      }
      found.set(data, { ...found.get(data), name: data.slice(0, -SERVICE.length - 1), seenAt: now() });
      announced.push(data);
    }
    for (const { type, name, data } of records) {
      const tv = found.get(name);
      if (!tv) continue;
      if (type === "SRV") Object.assign(tv, { port: data.port, address: sender.address });
      if (type === "TXT") tv.id = data.map(String).find((entry) => entry.startsWith("id="))?.slice(3);
    }
    // Most TVs answer with everything at once; the rest get asked for their details.
    for (const name of announced) {
      if (!found.get(name).port) mdns.query([{ name, type: "SRV" }, { name, type: "TXT" }]);
    }
    report();
  });

  const timer = setInterval(ask, ASK_EVERY_MS);
  ask();
  return () => clearInterval(timer);
}

function registerTvDiscovery({ ipcMain, getMainWindow, logToFile }) {
  let stop = () => {};

  ipcMain.on("TV_DISCOVERY_START", () => {
    stop();
    const mdns = multicastDns();
    mdns.on("error", (error) => logToFile("TV discovery failed", error));
    const stopWatching = watchTvs({
      mdns,
      onChange(tvs) {
        const window = getMainWindow();
        if (window && !window.isDestroyed()) window.webContents.send("TV_DISCOVERY_CHANGED", tvs);
      },
    });
    stop = () => {
      stopWatching();
      mdns.destroy();
      stop = () => {};
    };
  });
  ipcMain.on("TV_DISCOVERY_STOP", () => stop());

  return { stop: () => stop() };
}

module.exports = { registerTvDiscovery, watchTvs };
