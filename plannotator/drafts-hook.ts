// The drafts store's hook and the lost-annotation store, shared by the layers that make and show annotations (the
// transcript/file layer in `web.tsx`, the page layer in `page-layer.tsx`): the drafts (`CommentDrafts`: one stored page
// slot, a record by key) and its setter; the lost marks the Annotations panel shows when a surface cannot find a
// revealed annotation's words (`reportLost` says so, the panel listens through `subscribeLost`); and a fresh request id
// for changed comments (a send of its own).

import { usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { CommentDrafts, type DraftRecord } from "./drafts.ts";

/** The drafts store (`CommentDrafts`: one stored page slot, a record by key) and its setter. */
export function useDrafts(): readonly [DraftRecord, (next: (now: DraftRecord) => DraftRecord) => void] {
	const [value, set] = usePageSlot(CommentDrafts, "");
	return [value, set] as const;
}

/** A fresh request id for a changed set of comments (its send is a send of its own; see `drafts.ts`). */
export function newRequestId(): string {
	return crypto.randomUUID();
}

/** The lost marks: a surface that cannot find a revealed annotation's words says so (the panel shows it). */
export type LostListener = (key: string, id: string) => void;
const lostListeners = new Set<LostListener>();
export function subscribeLost(listener: LostListener): () => void {
	lostListeners.add(listener);
	return () => lostListeners.delete(listener);
}
/** Tells the panel that target `key`'s annotation `id` could not be shown where it was asked. */
export function reportLost(key: string, id: string): void {
	for (const listener of lostListeners) listener(key, id);
}

/** No lost annotations (one map). */
export const NO_LOST: ReadonlyMap<string, ReadonlySet<string>> = new Map();

/** `lost` with `id` added to `key`'s set. */
export function withLost(
	now: ReadonlyMap<string, ReadonlySet<string>>,
	key: string,
	id: string,
): ReadonlyMap<string, ReadonlySet<string>> {
	const next = new Map(now);
	next.set(key, new Set([...(now.get(key) ?? []), id]));
	return next;
}

/** `lost` with `id` gone from every target's set. */
export function withoutId(now: ReadonlyMap<string, ReadonlySet<string>>, id: string): ReadonlyMap<string, ReadonlySet<string>> {
	let changed = false;
	const next = new Map<string, ReadonlySet<string>>();
	for (const [key, ids] of now) {
		if (!ids.has(id)) {
			next.set(key, ids);
			continue;
		}
		changed = true;
		const kept = new Set([...ids].filter((each) => each !== id));
		if (kept.size > 0) next.set(key, kept);
	}
	return changed ? next : now;
}
