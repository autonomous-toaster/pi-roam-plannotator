// What an annotation is on, and how a target's key reads: a transcript row (an answer's own key, else `kind:hash` of
// its drawn text), a file (`file:<path>` — the full path as the File pane knows it), a change's lines
// (`change:<path>:<side>:<from>-<to>`), or a page place (`page:<route>:<block>` — text in any page's content: the page's
// route and the text block, see `pageKey`). The key is the drafts record's key and the reveal's target. `marksOf` finds
// a drafts set's words again in one container element (a transcript row, the file viewer's text, a diff's rows, a
// page block), so the layer can paint them and the panel can reveal them.

import { digest, findRange, normalize, type RemarkMark } from "./highlight.ts";
import type { DraftComment } from "./drafts.ts";
import { quoteOf } from "./drafts.ts";

/** What a drafts key names: a transcript row, a file, a change's lines, or a page place. */
export type TargetKind = "row" | "file" | "change" | "page";

/** What a drafts key names (see `targetKindOfKey`). */
export function targetKindOfKey(key: string): TargetKind {
	if (key.startsWith("file:")) return "file";
	if (key.startsWith("change:")) return "change";
	if (key.startsWith("page:")) return "page";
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

/** What a context is: where the annotations were made — the conversation (every transcript row), a file, a change, a
 *  page place (text in any page's content). */
export type ContextKind = "conversation" | "file" | "change" | "page";

/** A context: its id (which context), its kind and the drafts keys it holds (the record's keys, in the record's order). */
export type Context = {
	readonly id: string;
	readonly kind: ContextKind;
	readonly keys: readonly string[];
};

/** The context a drafts key belongs to: every transcript row key (`targetKindOfKey` "row") is the one conversation
 *  context; a file key is that file's context (`file:<path>`), a change key that change's (`change:…`), a page key that
 *  page place (`page:…`, one context per place like a file or a change). */
export function contextOf(key: string): { readonly id: string; readonly kind: ContextKind } {
	const kind = targetKindOfKey(key);
	if (kind === "file") return { id: key, kind: "file" };
	if (kind === "change") return { id: key, kind: "change" };
	if (kind === "page") return { id: key, kind: "page" };
	return { id: "conversation", kind: "conversation" };
}

/**
 * The record's keys grouped by context, in the order each context was first annotated (the record's keys): the
 * conversation's rows together under `conversation`, each file its own, each change its own. Keys with no drafts are
 * skipped (the record holds only targets with drafts).
 */
export function contextsOf(record: { readonly [key: string]: unknown }): readonly Context[] {
	const contexts: { id: string; kind: ContextKind; keys: string[] }[] = [];
	const at = new Map<string, (typeof contexts)[number]>();
	for (const key of Object.keys(record)) {
		const { id, kind } = contextOf(key);
		let context = at.get(id);
		if (context === undefined) {
			context = { id, kind, keys: [] };
			at.set(id, context);
			contexts.push(context);
		}
		context.keys.push(key);
	}
	return contexts;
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

/**
 * A page place's key: `page:<route>:<block>`. `route` is the page's address (see `pageRouteId`) and `block` the text
 * block (its anchor when its owner named one, else the derived locator and its text digest, see `pageBlockId`);
 * both are URI-encoded so the colons that separate them are unambiguous.
 */
export function pageKey(route: string, block: string): string {
	return `page:${encodeURIComponent(route)}:${encodeURIComponent(block)}`;
}

/** A page key parsed back: its route and its block, or `undefined` when it is not a page key. */
export function parsePageKey(key: string): { readonly route: string; readonly block: string } | undefined {
	if (!key.startsWith("page:")) return undefined;
	const rest = key.slice("page:".length);
	const colon = rest.indexOf(":");
	if (colon < 0) return undefined;
	try {
		return { route: decodeURIComponent(rest.slice(0, colon)), block: decodeURIComponent(rest.slice(colon + 1)) };
	} catch {
		return undefined;
	}
}

/** What a page's address is as one string: its kind, the workspace path's ids, the face (a view or an app), the view's
 *  piece of the address. The page an annotation was made on is that page and no other. */
export function pageRouteId(route: {
	readonly kind: string;
	readonly path?: readonly string[];
	readonly face?: { readonly kind: string; readonly app?: string; readonly view?: string };
	readonly piece?: readonly string[];
}): string {
	const path = route.path ?? [];
	const face =
		route.face === undefined
			? ""
			: route.face.kind === "app"
				? `app:${route.face.app ?? ""}`
				: route.face.kind === "view"
					? `view:${route.face.view ?? ""}`
					: route.face.kind;
	const piece = route.piece ?? [];
	return [route.kind, path.join("/"), face, piece.join("/")].join("|");
}

/** A page block's own anchor when its owner named one (`data-plannotator-anchor`), else `undefined`. */
export function anchorOf(block: Element): string | undefined {
	const anchor = block.getAttribute("data-plannotator-anchor");
	return anchor === null || anchor.trim() === "" ? undefined : anchor.trim();
}

/** A page block's derived locator: the path of sibling indexes of the same tag from the page root (`0.2.1`), plus the
 *  block's text digest (`~abcd1234`). The identity of a block that names an anchor is the anchor itself. */
export function pageBlockId(block: Element, text: string, locator: string): string {
	const anchor = anchorOf(block);
	if (anchor !== undefined) return `anchor:${anchor}`;
	return `loc:${locator}~${digest(normalize(text))}`;
}

/** A page block's digest: what tells the block's text apart from another block's. */
export function pageBlockDigest(text: string): string {
	return digest(normalize(text));
}

/** A page key's heading: the block's anchor when its owner named one (else the page's name), and the page's address as
 *  the detail. The page's name reads its view or app id without the `toaster.` prefix and the view's piece. */
export function pageTitle(key: string): { readonly title: string; readonly detail: string } {
	const parsed = parsePageKey(key);
	if (parsed === undefined) return { title: key, detail: key };
	const [kind = "", path = "", face = "", piece = ""] = parsed.route.split("|");
	const parts = piece === "" ? [] : piece.split("/");
	// A session's side pane: the coding app's piece is `~side/<part>/<inner…>` — titled by the pane's view (the plugin
	// in the part's id: `toaster.openspec.pane` → `openspec`) and its own piece, not by the hosting app.
	const side = sidePaneOf(parts);
	const name = side !== undefined ? side.name : nameOf(face, kind);
	const routeTitle = [name, ...(side !== undefined ? side.inner : parts)].filter((each) => each !== "").join(" · ");
	const workspace = path === "" ? "" : ` (${path.split("/").pop() ?? path})`;
	const detail = `${routeTitle}${workspace}`;
	const anchor = parsed.block.startsWith("anchor:") ? parsed.block.slice("anchor:".length) : undefined;
	// An anchor reads as its parts: `openspec:<change>:proposal` → `openspec · <change> · proposal`.
	return { title: anchor === undefined ? routeTitle : anchor.split(":").join(" · "), detail };
}

/** A view or app face's name: its id without the maker's prefix, a doubled segment once (`toaster.openspec.openspec` →
 *  `openspec`); an empty face reads the route's kind. */
function nameOf(face: string, kind: string): string {
	if (face === "") return kind;
	return face
		.replace(/^view:/, "")
		.replace(/^app:/, "")
		.replace(/^(toaster|pi)\./, "")
		.split(".")
		.filter((segment, at, all) => at === 0 || segment !== all[at - 1])
		.join(".");
}

/** A session area's focused view in the route's piece (`~side/<part>/<inner…>`, or `~thing/<id>/…` and the app's other
 *  markers): the name the title reads and the view's own piece after it, or `undefined` for a view or app face's
 *  piece. */
function sidePaneOf(parts: readonly string[]): { readonly name: string; readonly inner: readonly string[] } | undefined {
	const [first, part, ...inner] = parts;
	if (first === undefined || !first.startsWith("~")) return undefined;
	switch (first) {
		case "~side":
			return { name: part === undefined || part === "" ? "side" : paneName(part), inner };
		case "~thing":
			return { name: "thing", inner };
		case "~settings":
			return { name: "settings", inner };
		case "~inbox":
			return { name: "inbox", inner };
		case "~c":
			return { name: "conversation", inner };
		case "~entry":
			return { name: "entry", inner };
		default:
			return { name: first.slice(1), inner: parts.slice(1) };
	}
}

/** A side part's name in a title: its plugin segment — the id split by `.` without the maker (first) and the part
 *  (last) segments (`toaster.openspec.pane` → `openspec`, `pi.transcript.steps` → `transcript`; a two-segment id keeps
 *  the second). */
function paneName(part: string): string {
	const segments = part.split(".");
	if (segments.length >= 3) return segments[1] ?? part;
	return segments[segments.length - 1] ?? part;
}

/** A row key's kind: the transcript answer key (`a:<time>`) is an answer; any other key is `<kind>:…` (its prefix). */
export function kindOfKey(key: string): string {
	const prefix = key.split(":")[0] ?? "";
	return prefix === "" || prefix === "a" || prefix === "answer" ? "answer" : prefix;
}
