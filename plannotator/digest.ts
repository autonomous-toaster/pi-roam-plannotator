// The plugin's short digest: FNV-1a, 32 bits, as 8 hex digits — a stable, short identity of a text (a row's key, a
// target's id, the request id's digest of the rows). A module of its own, with no React and no other import, so both
// the page and the server use it.

/** FNV-1a, 32 bits, as 8 hex digits: a short stable digest of a text for its key. */
export function digest(text: string): string {
	let hash = 0x811c9dc5;
	for (let at = 0; at < text.length; at++) {
		hash ^= text.charCodeAt(at);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, "0");
}
