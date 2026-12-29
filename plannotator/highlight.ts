// Finding a remark's words again in the text of the place it was made on, and painting them: the pure helpers and
// the CSS Custom Highlights hook. `normalize` is what an anchor's `at` counts in (white space collapsed, trimmed);
// `findQuote` finds the quote in normalized text from its anchor (the right occurrence of repeated words, or the
// first one when the words moved), and `rangeOfText` turns a span of a container's joined text into a DOM `Range`
// (walking its text nodes). `useRemarkHighlights` paints a `Highlight` per colour (`toaster-plannotator-<colour>`,
// `-neutral` for none) and a reserved one for the annotation being looked at (`toaster-plannotator-current`), its
// ranges ref-counted across the views of one page. The browser paints them over the DOM (CSS `::highlight`), never
// changing it; a browser without `CSS.highlights` paints nothing and the remarks still list, edit and send.

import { type RefObject, useLayoutEffect } from "react";
import type { ColourKey } from "./preferences.ts";

/** FNV-1a, 32 bits, as 8 hex digits: a short stable digest of a text for its key. */
export function digest(text: string): string {
	let hash = 0x811c9dc5;
	for (let at = 0; at < text.length; at++) {
		hash ^= text.charCodeAt(at);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, "0");
}

/** `text` with every run of white space as one space, trimmed: what an anchor's `at` counts in. */
export function normalize(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

/**
 * Where `quote` (already normalized) starts in `text` (normalized): at its anchor `at` when the words still start
 * there; else the first occurrence at or after `at` (the words moved); else the first occurrence anywhere (the text
 * was edited around them); `-1` when the quote is not in the text at all.
 */
export function findQuote(text: string, quote: string, at = 0): number {
	if (quote === "") return -1;
	const from = Math.max(0, Math.min(at, text.length));
	if (text.startsWith(quote, from)) return from;
	const after = text.indexOf(quote, from);
	if (after >= 0) return after;
	return text.indexOf(quote);
}

/** A text node with where it starts in the joined text of the nodes walked. */
type Placed = { readonly node: Text; readonly at: number };

/** The text nodes of `root`, in document order, with where each starts in their joined text. */
export function textNodes(root: Node): readonly Placed[] {
	const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const nodes: Placed[] = [];
	let at = 0;
	for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
		const text = node as Text;
		const value = text.nodeValue ?? "";
		if (value === "") continue;
		nodes.push({ node: text, at });
		at += value.length;
	}
	return nodes;
}

/** The text node and offset at `index` of the nodes' joined text; `undefined` past its end. */
function pointAt(nodes: readonly Placed[], index: number): { readonly node: Text; readonly offset: number } | undefined {
	let low = 0;
	let high = nodes.length - 1;
	let found: Placed | undefined;
	while (low <= high) {
		const middle = (low + high) >> 1;
		const each = nodes[middle]!;
		if (each.at <= index) {
			found = each;
			low = middle + 1;
		} else high = middle - 1;
	}
	if (found === undefined) return undefined;
	const length = found.node.nodeValue?.length ?? 0;
	if (index - found.at > length) return undefined;
	return { node: found.node, offset: index - found.at };
}

/**
 * The DOM range of `from` to `to` in the joined text of `nodes` (as `textNodes` gave them), or `undefined` when either
 * end falls outside them (the text shrank since the nodes were read).
 */
export function rangeOfText(nodes: readonly Placed[], from: number, to: number): Range | undefined {
	const start = pointAt(nodes, from);
	const end = pointAt(nodes, to);
	if (start === undefined || end === undefined) return undefined;
	const range = (start.node.ownerDocument ?? document).createRange();
	range.setStart(start.node, start.offset);
	range.setEnd(end.node, end.offset);
	return range;
}

/** A mark to paint: the range to paint and the highlight to paint it in. */
export type RemarkMark = { readonly range: Range; readonly color: ColourKey | undefined };

/** The highlight a colour is painted in (`neutral` for a remark with no colour). */
export function highlightName(color: ColourKey | undefined): string {
	return `toaster-plannotator-${color ?? "neutral"}`;
}

/** The reserved highlight the annotation being looked at is painted in (apart from its colour's). */
export const CURRENT_HIGHLIGHT = "toaster-plannotator-current";

/** One page-wide `Highlight` per name, ref-counted: several views of the page join the same one; the last range takes
 *  it away. A browser without `CSS.highlights` paints nothing (every call is a no-op). */
const painted = new Map<string, { readonly highlight: Highlight; readonly ranges: Set<Range> }>();

function withHighlights(): boolean {
	return typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";
}

/** Adds `range` to the `Highlight` named `name`; answers the function that takes it back. */
function addRange(name: string, range: Range): () => void {
	if (!withHighlights()) return () => {};
	let entry = painted.get(name);
	if (entry === undefined) {
		entry = { highlight: new Highlight(), ranges: new Set() };
		painted.set(name, entry);
		CSS.highlights.set(name, entry.highlight);
	}
	entry.highlight.add(range);
	entry.ranges.add(range);
	const mine = entry;
	return () => {
		mine.highlight.delete(range);
		mine.ranges.delete(range);
		if (mine.ranges.size === 0) {
			CSS.highlights.delete(name);
			if (painted.get(name) === mine) painted.delete(name);
		}
	};
}

/**
 * Paints `marks` (the unsent remarks' words where the caller found them) in their colours, and `current` (the
 * annotation being looked at) in the reserved highlight, while the component is mounted; paints them again when the
 * marks change. `paint` is a key (a new value repaints, the same value does not): the caller's own identity of the
 * marks, since `Range` objects are new at every computation.
 */
export function useRemarkHighlights(marks: readonly RemarkMark[], current: Range | undefined, paint: string): void {
	// The cleanup of the last paint is kept in a ref: the paint's ranges are removed before the next paint's are added.
	useLayoutEffect(() => {
		const undo: (() => void)[] = [];
		for (const mark of marks) undo.push(addRange(highlightName(mark.color), mark.range));
		if (current !== undefined) undo.push(addRange(CURRENT_HIGHLIGHT, current));
		return () => {
			for (const each of undo) each();
		};
		// `paint` is the caller's identity of the marks: the effect follows it, not the arrays' identity.
		// biome-ignore lint/correctness/useExhaustiveDependencies: paint stands for marks and current.
	}, [paint]);
}

/** Where a transcript row's, file's or diff's words are, to be painted: the container and the quote's range. */
export type FoundMark = { readonly range: Range; readonly color: ColourKey | undefined };

/** A container reference the hook reads the current element of (a ref, or a getter). */
export type Container = RefObject<HTMLElement | null>;

/** A found range in the container's text: the range of the quote found at/after `at` (normalized). */
export function findRange(container: HTMLElement, quote: string, at: number | undefined): Range | undefined {
	const normalizedQuote = normalize(quote);
	if (normalizedQuote === "") return undefined;
	const nodes = textNodes(container);
	const joined = nodes.map(({ node }) => node.nodeValue ?? "").join("");
	// Walk the joined text once: each character kept with its raw offset; a run of white space is one space.
	let spaced = "";
	const rawOf: number[] = [];
	let raw = 0;
	while (raw < joined.length) {
		const atRaw = joined[raw]!;
		if (/\s/.test(atRaw)) {
			let end = raw;
			while (end < joined.length && /\s/.test(joined[end]!)) end++;
			spaced += " ";
			rawOf.push(raw);
			raw = end;
		} else {
			spaced += atRaw;
			rawOf.push(raw);
			raw++;
		}
	}
	// Trim: the normalized text has no leading or trailing space.
	const lead = spaced.length - spaced.trimStart().length;
	const trimmed = spaced.trim();
	const index = findQuote(trimmed, normalizedQuote, Math.max(0, (at ?? 0) - lead));
	if (index < 0) return undefined;
	const from = rawOf[lead + index];
	const last = rawOf[lead + index + normalizedQuote.length - 1];
	if (from === undefined || last === undefined) return undefined;
	const to = last + 1 + rawWhitespace(joined, last + 1);
	return rangeOfText(nodes, from, to);
}

/** How many characters of the white-space run of `joined` start at `raw` (to take the quote's trailing space along). */
function rawWhitespace(joined: string, raw: number): number {
	let end = raw;
	while (end < joined.length && /\s/.test(joined[end]!)) end++;
	return end - raw;
}

