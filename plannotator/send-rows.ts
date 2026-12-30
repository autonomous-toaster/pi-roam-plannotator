// The send's rows and its request id: what the page builds of the drafts record for `AnnotateSend` and what the server
// composes of them for the placed input. A module of its own (no React) so the server and the tests use it as the page
// does.
//
// A row's `answerKey` is a short id of its target, never the drafts key: a transcript row's own key (`a:<time>`,
// `<kind>:<key>`), any other target by its kind and the digest of its drafts key (`file:1a2b3c4d`, `change:…`,
// `page:…`) — the drafts key of a page place carries the page's address and runs to a few hundred characters, and a
// file's key its whole path; neither belongs in the transcript entry. The message names the target from the other
// fields (a file's path, a change's lines, a page context's title).
//
// The placed input's request id composes the rows' ids as one digest beside the page's own request id (`annotate:<digest
// of the ids>:<requestId>`), always short and never sliced: the same rows with the same request id (a retry) are the
// same input, the same rows with a new request id (the comments changed) another.

import type { SendArgs } from "./contract.ts";
import { digest } from "./digest.ts";
import { type DraftComments, type DraftRecord, quoteOf } from "./drafts.ts";
import { kindOfKey, pageTitle, parseChangeKey, parseFileKey, targetKindOfKey } from "./targets.ts";

/** A target's id in a send (see the file's head): a transcript row's key as it is, any other target's kind and the
 *  digest of its drafts key. */
export function targetId(key: string): string {
	if (targetKindOfKey(key) === "row") return key;
	return `${kindOfKey(key)}:${digest(key)}`;
}

/** One target's send row from its drafts: a transcript row (its kind and id), a file (its path), a change (its path,
 *  side and lines), a page place (its title). Each annotation carries its quote, its text and, when a quick label
 *  wrote it, the label's word. */
export function rowOf(key: string, drafts: DraftComments, answerAt: string): SendArgs["rows"][number] {
	const kind = targetKindOfKey(key);
	const answerKey = targetId(key);
	const comments = drafts.comments.map((comment) => ({
		quote: quoteOf(comment),
		text: comment.text,
		...(comment.label === undefined ? {} : { label: comment.label.text }),
	}));
	if (kind === "file") {
		const path = parseFileKey(key) ?? key;
		// The path lives in the target (`file.path`); `answerAt` is capped at 120 characters for a row's name, too short
		// for a full path, and the file's message reads the target's path, not this.
		return { targetKind: "file", answerKey, answerAt: "", file: { path }, comments };
	}
	if (kind === "page") {
		// A page place: its heading names it to the agent (the block's anchor, else the page's view and piece).
		return { targetKind: "page", answerKey, answerAt: pageTitle(key).title.slice(0, 120), comments };
	}
	if (kind === "change") {
		const parsed = parseChangeKey(key);
		if (parsed !== undefined) {
			return {
				targetKind: "change",
				answerKey,
				answerAt: "",
				change: { path: parsed.path, side: parsed.side as "old" | "new", from: parsed.from, to: parsed.to },
				comments,
			};
		}
	}
	return { targetKind: kindOfKey(key), answerKey, answerAt: answerAt.slice(0, 120), comments };
}

/** A send's rows from the drafts record: every target with drafts, or only `keys` (one context's targets, in the
 *  panel's order). A key with no drafts is skipped. */
export function rowsOf(record: DraftRecord, keys?: readonly string[]): SendArgs["rows"] {
	const rows: SendArgs["rows"] = [];
	const each = keys === undefined ? Object.keys(record) : keys;
	for (const key of each) {
		const drafts = record[key];
		if (drafts !== undefined) rows.push(rowOf(key, drafts, ""));
	}
	return rows;
}

export { sendRequestId } from "./send-id.ts";
