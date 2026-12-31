/** Keys and proofs for direct connections, so a key never crosses the network in the clear. */

const encoder = new TextEncoder();

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const toBytes = (text: string) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0));

const hmacKey = (key: string) =>
	crypto.subtle.importKey("raw", toBytes(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export const randomKey = () => toText(crypto.getRandomValues(new Uint8Array(32)));

export const randomCode = () =>
	String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");

/** Shows the holder knows `key` without revealing it. */
export const prove = async (key: string, message: string) =>
	toText(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(key), encoder.encode(message))));

export const isProof = async (key: string, message: string, proof: string) =>
	crypto.subtle.verify("HMAC", await hmacKey(key), toBytes(proof), encoder.encode(message));

const CURVE = { name: "ECDH", namedCurve: "P-256" };

/** One side of agreeing on a key by exchanging only public halves. */
export async function startKeyExchange() {
	const pair = await crypto.subtle.generateKey(CURVE, false, ["deriveBits"]);
	return {
		publicKey: toText(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))),
		async agree(otherPublicKey: string) {
			const other = await crypto.subtle.importKey("raw", toBytes(otherPublicKey), CURVE, false, []);
			const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: other }, pair.privateKey, 256);
			return toText(new Uint8Array(bits));
		},
	};
}
