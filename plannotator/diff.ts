// Annotating a change's diff: a selection inside a changed file's diff (`pi.vcs`'s rows: `[data-vcs-file]` around
// `[data-vcs-diff]` rows, each with `data-change` (`add`/`remove`/`same`) and line-number buttons carrying
// `data-vcs-line="<side>:<number>"`) becomes a target: the file's path, the side (`old` for removed lines, `new` for
// added and unchanged ones), the first and last line of the range and the lines' text (joined with `\n`). Feature
// checked: with no `[data-vcs-diff]` around the selection there is no change target and nothing happens. The same
// module finds a change annotation's lines again on the diff and paints them: the rows of its side from `from` to `to`
// whose text still joins to the quote.

import { type RemarkMark } from "./highlight.ts";
import type { DraftComment } from "./drafts.ts";
import { quoteOf } from "./drafts.ts";
import { changeKey } from "./targets.ts";

/** A side of a diff, as `pi.vcs` names it. */
export type DiffSide = "old" | "new";

/** A selection read from a diff: its file (path), side, lines and the lines' text. */
export type DiffSelection = {
	readonly path: string;
	readonly side: DiffSide;
	readonly from: number;
	readonly to: number;
	readonly text: string;
};

/** The changed file's element (`[data-vcs-file]`) a node is in: `path` its `data-vcs-file`, else `undefined`. */
export function fileElementOf(node: Node): HTMLElement | undefined {
	const start = node instanceof Element ? node : (node.parentElement ?? null);
	const element = start?.closest<HTMLElement>("[data-vcs-file]") ?? null;
	return element !== null && element.hasAttribute("data-vcs-file") ? element : undefined;
}

/** The diff element (`[data-vcs-diff]`) a node is in, or `undefined`. */
export function diffElementOf(node: Node): HTMLElement | undefined {
	const start = node instanceof Element ? node : (node.parentElement ?? null);
	return start?.closest<HTMLElement>("[data-vcs-diff]") ?? undefined;
}

/** The line rows of a side of one diff: the elements carrying a `[data-vcs-line="<side>:<n>"]` button with their text
 *  and number, in document order. */
export function diffLines(
	diff: HTMLElement,
	side: DiffSide,
): readonly { readonly element: HTMLElement; readonly number: number; readonly text: string }[] {
	const out: { readonly element: HTMLElement; readonly number: number; readonly text: string }[] = [];
	for (const button of diff.querySelectorAll<HTMLElement>(`[data-vcs-line^="${side}:"]`)) {
		const number = Number(button.getAttribute("data-vcs-line")?.split(":")[1]);
		if (!Number.isFinite(number)) continue;
		const row = button.parentElement;
		if (row === null) continue;
		const code = row.querySelector<HTMLElement>("span.code, [data-vcs-code]");
		const text = (code?.textContent ?? row.textContent ?? "").replace(/\n$/, "");
		out.push({ element: row, number, text });
	}
	return out;
}

/** Reads the selection `range` in the diff: which file, side, line range and text. `undefined` when it is not wholly in
 *  one diff, touches no line, or spans sides or files. */
export function readDiffSelection(range: Range): DiffSelection | undefined {
	const file = fileElementOf(range.startContainer);
	const diff = diffElementOf(range.startContainer);
	if (file === undefined || diff === undefined) return undefined;
	if (!diff.contains(range.endContainer)) return undefined;
	const path = file.getAttribute("data-vcs-file");
	if (path === null || path === "") return undefined;
	// The text the reader selected, white space collapsed.
	const text = range.toString().replace(/\s+/g, " ").trim();
	if (text === "") return undefined;
	// The line rows the range covers: the row elements of either end and those between (same diff, same side).
	const rows = [...diff.querySelectorAll<HTMLElement>("[data-change]")];
	const covered = rows.filter((row) => intersects(row, range));
	const numbered = covered
		.map((element) => {
			const button = [...element.querySelectorAll<HTMLElement>("[data-vcs-line]")].find((each) => {
				const value = each.getAttribute("data-vcs-line") ?? "";
				return value.startsWith("new:") || value.startsWith("old:");
			});
			if (button === undefined) return undefined;
			const value = button.getAttribute("data-vcs-line") ?? "";
			const [side, number] = value.split(":");
			const at = Number(number);
			if ((side !== "old" && side !== "new") || !Number.isFinite(at)) return undefined;
			const code = element.querySelector<HTMLElement>("span.code, [data-vcs-code]");
			const rowText = (code?.textContent ?? element.textContent ?? "").replace(/\n$/, "");
			return { side: side as DiffSide, number: at, text: rowText, change: element.getAttribute("data-change") };
		})
		.filter((each): each is NonNullable<typeof each> => each !== undefined);
	if (numbered.length === 0) return undefined;
	// The side: a removed row is `old`, an added or unchanged row `new`; a range over only removed lines is old.
	const removed = numbered.every((each) => each.change === "remove");
	const side: DiffSide = removed ? "old" : "new";
	const sameSide = numbered.filter((each) => (side === "old" ? each.change === "remove" : each.change !== "remove"));
	if (sameSide.length === 0) return undefined;
	const numbers = sameSide.map((each) => each.number);
	const from = Math.min(...numbers);
	const to = Math.max(...numbers);
	const lines = sameSide
		.sort((a, b) => a.number - b.number)
		.map((each) => each.text)
		.join("\n");
	return { path, side, from, to, text: lines };
}

/** Whether `row` intersects `range`. */
function intersects(row: HTMLElement, range: Range): boolean {
	const rowRange = row.ownerDocument.createRange();
	rowRange.selectNodeContents(row);
	return (
		range.compareBoundaryPoints(Range.START_TO_END, rowRange) > 0 &&
		range.compareBoundaryPoints(Range.END_TO_START, rowRange) < 0
	);
}

/** The drafts key for a selection: `change:<path>:<side>:<from>-<to>`. */
export function keyOfSelection(selection: DiffSelection): string {
	return changeKey(selection.path, selection.side, selection.from, selection.to);
}

/**
 * The range of a change annotation's lines in `diff`: the rows of `side` from `from` to `to` whose texts joined with
 * `\n` equal the annotation's quote; the range from the first row's text start to the last row's text end. `undefined`
 * when the lines no longer match (the diff refreshed onto other content: the annotation is outdated).
 */
export function changeRange(
	diff: HTMLElement,
	change: { readonly side: DiffSide; readonly from: number; readonly to: number },
	quote: string,
): Range | undefined {
	const lines = diffLines(diff, change.side);
	const between = lines.filter((line) => line.number >= change.from && line.number <= change.to);
	if (between.length === 0) return undefined;
	const joined = between
		.sort((a, b) => a.number - b.number)
		.map((line) => line.text)
		.join("\n");
	if (normalizeLines(joined) !== normalizeLines(quote)) return undefined;
	const first = between[0]!.element;
	const last = between[between.length - 1]!.element;
	const range = diff.ownerDocument.createRange();
	const firstCode = first.querySelector<HTMLElement>("span.code, [data-vcs-code]") ?? first;
	const lastCode = last.querySelector<HTMLElement>("span.code, [data-vcs-code]") ?? last;
	range.setStart(firstCode, 0);
	range.setEnd(lastCode, lastCode.childNodes.length);
	return range;
}

/** `text` with each line's ends trimmed and white space inside collapsed (a diff's rows and a quote compared). */
function normalizeLines(text: string): string {
	return text
		.split("\n")
		.map((line) => line.replace(/\s+/g, " ").trim())
		.join("\n");
}

/**
 * The highlights of the change annotations of every diff on the page: for each change key's drafts, the diff of that
 * file (in any `[data-vcs-file]` showing `path`), each annotation's range found again (`changeRange`). Answers the marks
 * and the reserved `current` range of the annotation being looked at (when it is on the page).
 */
export function changeMarks(record: { readonly [key: string]: { readonly comments: readonly DraftComment[] } }, activeId: string | undefined): {
	readonly marks: readonly RemarkMark[];
	readonly current: Range | undefined;
} {
	const marks: RemarkMark[] = [];
	let current: Range | undefined;
	for (const [key, drafts] of Object.entries(record)) {
		if (!key.startsWith("change:")) continue;
		const parsed = parseChange(key);
		if (parsed === undefined) continue;
		const diff = diffForPath(parsed.path);
		if (diff === undefined) continue;
		for (const comment of drafts.comments) {
			const range = changeRange(diff, parsed, quoteOf(comment));
			if (range === undefined) continue;
			marks.push({ range, color: comment.color });
			if (comment.id === activeId) current = range;
		}
	}
	return { marks, current };
}

/** The diff element of the changed file at `path` on the page (the first showing it), or `undefined`. */
export function diffForPath(path: string): HTMLElement | undefined {
	for (const file of document.querySelectorAll<HTMLElement>("[data-vcs-file]")) {
		if (file.getAttribute("data-vcs-file") !== path) continue;
		const diff = file.querySelector<HTMLElement>("[data-vcs-diff]");
		if (diff !== null) return diff;
	}
	return undefined;
}

/** A change key parsed (the same as `targets.ts`'s `parseChangeKey`, kept local to avoid a cycle). */
function parseChange(
	key: string,
): { readonly path: string; readonly side: DiffSide; readonly from: number; readonly to: number } | undefined {
	const rest = key.slice("change:".length);
	const lastDash = rest.lastIndexOf("-");
	const lastColon = lastDash >= 0 ? rest.lastIndexOf(":", lastDash) : -1;
	const beforeSide = lastColon >= 0 ? rest.lastIndexOf(":", lastColon - 1) : -1;
	if (beforeSide < 0) return undefined;
	const side = rest.slice(beforeSide + 1, lastColon);
	if (side !== "old" && side !== "new") return undefined;
	const from = Number(rest.slice(lastColon + 1, lastDash));
	const to = Number(rest.slice(lastDash + 1));
	if (!Number.isInteger(from) || !Number.isInteger(to)) return undefined;
	return { path: rest.slice(0, beforeSide), side, from, to };
}
