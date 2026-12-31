/** The devices this one has been paired with by code, and the key it shares with each. */

const DEVICE_ID_KEY = "raffi_device_id";
const DEVICE_KEYS_KEY = "raffi_device_keys";

const readKeys = (): Record<string, string> => JSON.parse(localStorage.getItem(DEVICE_KEYS_KEY) ?? "{}");
const writeKeys = (keys: Record<string, string>) => localStorage.setItem(DEVICE_KEYS_KEY, JSON.stringify(keys));

export function thisDeviceId() {
	const stored = localStorage.getItem(DEVICE_ID_KEY);
	if (stored) return stored;
	const id = crypto.randomUUID();
	localStorage.setItem(DEVICE_ID_KEY, id);
	return id;
}

export const deviceKey = (id: string): string | undefined => readKeys()[id];

export const rememberDevice = (id: string, key: string) => writeKeys({ ...readKeys(), [id]: key });

export function forgetDevice(id: string) {
	const { [id]: _forgotten, ...rest } = readKeys();
	writeKeys(rest);
}

export const forgetAllDevices = () => localStorage.removeItem(DEVICE_KEYS_KEY);
