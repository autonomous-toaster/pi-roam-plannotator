// What a selection in any page's content is a block of, and finding that block again: the rules over the DOM the page
// layer uses (a transcript row, the Plannotate viewer, a diff and a markdown document's view are already handled by
// their own layers; fields, buttons, links, menus, popups, sheets and the plugin's chrome are never annotated).
//
// A block is the nearest block-level ancestor of the selection's start (climbing over inline elements), inside the
// page's main area (`main`) — or an element carrying `data-plannotator-anchor`, its owner's name for it. A block's id
// is its anchor when it has one, else the path of same-tag sibling indexes from the main area plus its text digest
// (see `pageBlockId`). Finding a block again follows the words: the stored locator when the text still matches its
// digest, else a block in the main area with that digest (the block moved), else any block holding the annotation's
// words (the block was edited around them). The rules read only what `El` exposes so they can be tested without a DOM.

import { normalize } from "./highlight.ts";
import { anchorOf, pageBlockDigest } from "./targets.ts";

/** The part of an `Element` these rules read (a real `Element` is one). */
export type El = {
	readonly tagName: string;
	readonly parentElement: El | null;
	readonly children: ArrayLike<El>;
	readonly textContent: string | null;
	getAttribute(name: string): string | null;
};

/** Tags that never hold a block on their own: a selection inside one belongs to the block-level ancestor. */
const INLINE = new Set([
	"A", "ABBR", "BDI", "BDO", "BIG", "BR", "CITE", "CODE", "DATA", "DEL", "DFN", "EM", "FONT", "I", "IMG", "INS", "KBD",
	"MARK", "Q", "S", "SAMP", "SMALL", "SPAN", "STRIKE", "STRONG", "SUB", "SUP", "TIME", "TT", "U", "VAR", "WBR", "SVG",
	"PATH", "G", "RECT", "CIRCLE", "LINE", "POLYGON", "POLYLINE", "ELLIPSE", "TEXT", "TSPAN",
]);

/** Tags never offered the toolbar: a field, a control, a link's label. */
const CONTROL_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT", "OPTION", "BUTTON", "A", "LABEL", "SUMMARY", "DETAILS"]);

/** Attributes on an ancestor (or the element) that take a selection out of the page layer's hands: a field, a control,
 *  a menu, a popup, a sheet, the plugin's own chrome or a surface with its own layer (the transcript, a diff, a file's
 *  text, a markdown document's view, the plugin's file viewer). */
const EXCLUDED_ATTRS: readonly string[] = [
	"data-composer",
	"data-popover",
	"data-sheet",
	"data-toaster-plannotator-side",
	"data-toaster-plannotator-file",
	"data-toaster-plannotator-toolbar-scope",
	"contenteditable",
	"data-transcript",
	"data-vcs-diff",
	"data-files-text",
	"data-markdown-documents-view",
];

/** Roles that are not page content: a menu item, a dialog, a tooltip, a tab. */
const EXCLUDED_ROLES = new Set(["menu", "menuitem", "menuitemcheckbox", "menuitemradio", "dialog", "alertdialog", "tooltip", "tablist", "tab"]);

/** Whether `el` or an ancestor carries `name` (stopping at `stop`, not counting it), with `contenteditable="false"`
 *  not counting. */
function hasUp(el: El | null, name: string, stop: El | null): boolean {
	for (let at = el; at !== null && at !== stop; at = at.parentElement) {
		const value = at.getAttribute(name);
		if (value !== null && (name !== "contenteditable" || value !== "false")) return true;
	}
	return false;
}

/** The page's main area: the nearest ancestor `MAIN` of `el`, or `null`. */
export function mainOf(el: El): El | null {
	for (let at: El | null = el; at !== null; at = at.parentElement) {
		if (at.tagName.toUpperCase() === "MAIN") return at;
	}
	return null;
}

/**
 * Whether a selection starting in `el` (the element nearest the selection's start) is out of the page layer's hands:
 * in a control, a field, a menu, a popup, a sheet, the plugin's chrome or a surface that has its own layer.
 */
export function excludedFromPageLayer(el: El): boolean {
	const main = mainOf(el);
	const stop = main ?? null;
	let at: El | null = el;
	while (at !== null && at !== stop) {
		if (CONTROL_TAGS.has(at.tagName.toUpperCase())) return true;
		const role = at.getAttribute("role");
		if (role !== null && EXCLUDED_ROLES.has(role)) return true;
		for (const name of EXCLUDED_ATTRS) {
			if (hasUp(at, name, stop)) return true;
		}
		at = at.parentElement;
	}
	return false;
}

/** The page text of `block`: its text content, white space collapsed, trimmed. */
export function blockText(block: El): string {
	return normalize(block.textContent ?? "");
}

/**
 * The block a selection starting in `node` (the element nearest the selection's start) is in: the nearest ancestor
 * named by `data-plannotator-anchor`, else the nearest block-level ancestor of the element (climbing over inline
 * elements) inside `main`. `null` when the selection is not page content (outside `main`, in a control, in an
 * excluded container or in a surface with its own layer).
 */
export function blockOf(node: El | null): { readonly block: El; readonly main: El } | null {
	if (node === null) return null;
	const main = mainOf(node);
	if (main === null) return null;
	if (excludedFromPageLayer(node)) return null;
	for (let at: El | null = node; at !== null && at !== main; at = at.parentElement) {
		if (anchorOf(at as never) !== undefined) return { block: at, main };
	}
	let at: El = node;
	while (INLINE.has(at.tagName.toUpperCase()) && at.parentElement !== null && at.parentElement !== main) {
		at = at.parentElement;
	}
	if (at === main || at.tagName.toUpperCase() === "BODY") return null;
	return { block: at, main };
}

/** The path of same-tag sibling indexes of `block` in `main`: `P0>DIV1>P2` (the block's own segment last). */
export function locatorOf(block: El, main: El): string {
	const segments: string[] = [];
	let at: El | null = block;
	while (at !== null && at !== main) {
		const parent: El | null = at.parentElement;
		if (parent === null) break;
		const tag: string = at.tagName.toUpperCase();
		let index = 0;
		for (let i = 0; i < parent.children.length; i += 1) {
			const child: El = parent.children[i]!;
			if (child === at) break;
			if (child.tagName.toUpperCase() === tag) index += 1;
		}
		segments.unshift(`${tag}${index}`);
		at = at.parentElement;
	}
	return segments.join(">");
}

/** The element at `locator` in `main`, or `null` when the path does not resolve there. */
export function elementAt(main: El, locator: string): El | null {
	let at: El = main;
	for (const segment of locator.split(">")) {
		const match = /^([A-Z0-9]+)(\d+)$/.exec(segment);
		if (match === null) return null;
		const tag = match[1]!;
		const index = Number(match[2]);
		let seen = 0;
		let found: El | null = null;
		for (let i = 0; i < at.children.length; i += 1) {
			const child = at.children[i]!;
			if (child.tagName.toUpperCase() !== tag) continue;
			if (seen === index) {
				found = child;
				break;
			}
			seen += 1;
		}
		if (found === null) return null;
		at = found;
	}
	return at;
}

/** Every block-level element in `main` that holds text: the pool the lookup scans when the stored locator does not
 *  resolve (a script's or style's content is not a block, nor a control or inline tag). */
export function blocksIn(main: El): El[] {
	const out: El[] = [];
	const walk = (el: El): void => {
		for (let i = 0; i < el.children.length; i += 1) {
			const child = el.children[i]!;
			const tag = child.tagName.toUpperCase();
			if (tag === "SCRIPT" || tag === "STYLE") continue;
			if (!CONTROL_TAGS.has(tag) && !INLINE.has(tag) && blockText(child) !== "") out.push(child);
			walk(child);
		}
	};
	walk(main);
	return out;
}

/** A block id parsed: the anchor's value, or the locator and digest of a derived id. */
export function parseBlockId(blockId: string): { readonly anchor?: string; readonly locator?: string; readonly digest?: string } | undefined {
	if (blockId.startsWith("anchor:")) return { anchor: blockId.slice("anchor:".length) };
	if (blockId.startsWith("loc:")) {
		const rest = blockId.slice("loc:".length);
		const tilde = rest.lastIndexOf("~");
		if (tilde < 0) return undefined;
		return { locator: rest.slice(0, tilde), digest: rest.slice(tilde + 1) };
	}
	return undefined;
}

/** Whether `el` is the block an id names: its anchor the anchor's, or its text the id's digest. */
function matchesId(el: El, id: NonNullable<ReturnType<typeof parseBlockId>>): boolean {
	if (id.anchor !== undefined) return anchorOf(el as never) === id.anchor;
	return id.digest !== undefined && pageBlockDigest(el.textContent ?? "") === id.digest;
}

/** Whether `block` holds the words of any of `quotes` (the surface's own finder; defaults to `findRange`). */
export type HasWords = (block: El, quote: string, at: number | undefined) => boolean;

/**
 * The block element for a page place in `main`, chasing the words: (1) an anchored block of that name, or the element
 * at the stored locator when its text still has the id's digest; (2) any block in `main` with the id's digest that
 * holds the words (the block moved); (3) any block in `main` that holds the words (the block was edited around them).
 * `null` when none holds the words — the annotation is then reported lost. `hasWords` is the finder that reads the
 * words in a block (the page layer passes `findRange`; a test passes its own).
 */
export function blockFor(
	main: El,
	blockId: string,
	quotes: readonly { readonly quote: string; readonly at?: number }[],
	hasWords: HasWords,
): El | null {
	const id = parseBlockId(blockId);
	if (id === undefined) return null;
	const blocks = blocksIn(main);
	if (id.anchor !== undefined) {
		for (const candidate of blocks) {
			if (matchesId(candidate, id)) return candidate;
		}
		return null;
	}
	if (id.locator !== undefined) {
		const at = elementAt(main, id.locator);
		if (at !== null && matchesId(at, id)) return at;
	}
	const holds = (candidate: El): boolean => quotes.some(({ quote, at }) => hasWords(candidate, quote, at));
	for (const candidate of blocks) {
		if (matchesId(candidate, id) && holds(candidate)) return candidate;
	}
	for (const candidate of blocks) {
		if (holds(candidate)) return candidate;
	}
	return null;
}
