// What an annotation is on, and how a target's key reads: a transcript row (an answer's own key, else `kind:hash` of
// its drawn text), a file (`file:<path>` — the full path as the File pane knows it), a change's lines
// (`change:<path>:<side>:<from>-<to>`). The key is the drafts record's key and the reveal's target. `marksOf` finds a
// drafts set's words again in one container element (a transcript row, the file viewer's text, a diff's rows), so the
// layer can paint them and the panel can reveal them.

import { findRange, normalize, type RemarkMark } from "./highlight.ts";
import type { DraftComment } from "./drafts.ts";
import { quoteOf } from "./drafts.ts";

/** What a drafts key names: a transcript row, a file, or a change's lines. */
export type TargetKind = "row" | "file" | "change";

/** What a drafts key names (see `targetKindOfKey`). */
export function targetKindOfKey(key: string): TargetKind {
	if (key.startsWith("file:")) return "file";
	if (key.startsWith("change:")) return "change";
	return "row";
}

/** A file target's key: the file's full path. */
export function fileKey(path: string): string {
	return `file:${path}`;
}

/** A change target's key: its file's path, the side of the diff and the line range. */
export function changeKey(path: string, side: string, from: number, to: number): string {
	return `change:${path}:${side}:${from}-${to}`;
}

/** A change key parsed back: `{path, side, from, to}` (the path may hold colons: split from the right). */
export function parseChangeKey(
	key: string,
): { readonly path: string; readonly side: "old" | "new"; readonly from: number; readonly to: number } | undefined {
	if (!key.startsWith("change:")) return undefined;
	const rest = key.slice("change:".length);
	const lastDash = rest.lastIndexOf("-");
	if (lastDash < 0) return undefined;
	const lastColon = rest.lastIndexOf(":", lastDash);
	if (lastColon < 0) return undefined;
	const beforeSide = rest.lastIndexOf(":", lastColon - 1);
	if (beforeSide < 0) return undefined;
	const path = rest.slice(0, beforeSide);
	const side = rest.slice(beforeSide + 1, lastColon);
	if (side !== "old" && side !== "new") return undefined;
	const from = Number(rest.slice(lastColon + 1, lastDash));
	const to = Number(rest.slice(lastDash + 1));
	if (!Number.isInteger(from) || !Number.isInteger(to)) return undefined;
	return { path, side: side as "old" | "new", from, to };
}

/** A file key's path. */
export function parseFileKey(key: string): string | undefined {
	return key.startsWith("file:") ? key.slice("file:".length) : undefined;
}

/** The normalized text of a row's element: its drawn words (`innerText`), white space collapsed, trimmed. */
export function rowText(element: HTMLElement): string {
	return normalize(element.innerText ?? element.textContent ?? "");
}

/** The marks for a drafts set in one container element: each annotation's range (its words found again) and colour
 *  (`undefined` for an annotation with no colour). */
export function marksOf(element: HTMLElement, comments: readonly DraftComment[]): readonly RemarkMark[] {
	const marks: RemarkMark[] = [];
	for (const comment of comments) {
		const range = findRange(element, quoteOf(comment), comment.anchor?.at);
		if (range !== undefined) marks.push({ range, color: comment.color });
	}
	return marks;
}

/** A small stable identity of a marks list for the highlights' repaint key (the ranges themselves are new each time). */
export function marksKey(element: HTMLElement | null, comments: readonly DraftComment[]): string {
	if (element === null) return "";
	const text = rowText(element);
	return `${text.length}:${comments
		.map((comment) => `${comment.id}:${comment.color ?? ""}:${comment.anchor?.at ?? ""}:${quoteOf(comment).length}`)
		.join("|")}`;
}
