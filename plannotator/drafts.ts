// A person's annotations not sent yet, kept in one stored page slot by target: each target's set is `DraftComments`
// (its send's request id and whether it is out, its annotations). One slot (not one per target) so the side Annotations
// panel can list them all. `evict: "last"`: the person's own words go last when storage is full. A value is a JSON
// object (`StoredSlotValue`): the record by key, `{}` when none.
//
// One annotation is a Plannotator `Annotation` (`@plannotator/ui`'s `types`): the comment, the words it quotes and the
// `isQuickLabel`/`quickLabelTip` fields a quick label writes; this plugin adds the label's colour, emoji and id, and its
// anchor (`at`: where the quote starts in the target's text, so the right occurrence of repeated words is found again).
// Stored as plain JSON: every field a stored value may lack is optional (an annotation stored before colours existed).

import { arr, bool, int, map, obj, oneOf, opt, str, uuidv7 } from "@earendil-works/pi-roam/v1";
import { COMMENT_MAX, COMMENTS_MAX, QUOTE_MAX } from "./contract.ts";
import { COLOUR_KEYS, type ColourKey } from "./preferences.ts";
import { plannotatorWeb } from "./web-plugin.ts";

/** A quick label that wrote an annotation: its id in Plannotator's quick-label list, its emoji and its word. */
const RemarkLabel = obj({
	id: str({ min: 1, max: 120 }),
	emoji: str({ max: 16 }),
	text: str({ min: 1, max: 120 }),
});

/** A quick label that wrote an annotation (see `RemarkLabel`). */
export type RemarkLabel = { readonly id: string; readonly emoji: string; readonly text: string };

/** Where an annotation is: where its quote starts in its target's text (normalized: white space collapsed, trimmed),
 *  and for a transcript row that shows an entry (an answer, a message), that entry's id — so a reveal can ask the
 *  transcript to load earlier messages and bring the row into view (`TranscriptEntryLink`'s route). */
const RemarkAnchor = obj({ at: int({ min: 0 }), entry: opt(str({ max: 200 })) });

/** Where an annotation is (see `RemarkAnchor`). */
export type RemarkAnchor = { readonly at: number; readonly entry?: string };

/** One annotation not sent yet (see the file's head). */
const DraftComment = obj({
	// Annotation's own fields (@plannotator/ui types): a stable id, the quote as `originalText`, the comment as `text`,
	// when it was written (epoch ms), a quick label's flag and its note for the agent.
	id: str({ min: 1, max: 120 }),
	type: opt(str({ max: 40 })),
	originalText: str({ min: 1, max: QUOTE_MAX }),
	text: str({ min: 1, max: COMMENT_MAX }),
	createdA: opt(int({ min: 0 })),
	isQuickLabel: opt(bool()),
	quickLabelTip: opt(str({ max: 2_000 })),
	// The plugin's own additions.
	color: opt(oneOf(...COLOUR_KEYS)),
	label: opt(RemarkLabel),
	anchor: opt(RemarkAnchor),
	// A comment stored before annotations were Plannotator's: its quote under `quote` (read as `originalText`).
	quote: opt(str({ max: QUOTE_MAX })),
});

/** One annotation not sent yet (see `DraftComment`). */
export type DraftComment = {
	readonly id: string;
	readonly type?: string;
	/** The words the annotation quotes (a stored annotation may hold them as `quote`; read through `quoteOf`). */
	readonly originalText?: string;
	readonly quote?: string;
	readonly text: string;
	readonly createdA?: number;
	readonly isQuickLabel?: boolean;
	readonly quickLabelTip?: string;
	readonly color?: ColourKey;
	readonly label?: RemarkLabel;
	readonly anchor?: RemarkAnchor;
};

/** The words an annotation quotes, whichever field its stored value holds them under. */
export function quoteOf(comment: DraftComment): string {
	return comment.originalText ?? comment.quote ?? "";
}

/**
 * A remark's own note — what it says beyond its label: the person's words, or the quick response's tip. `undefined`
 * when it has none of its own: a quick label with no tip writes its word as the text (and older remarks wrote the word
 * as `quickLabelTip` too), and the label already says it. Every place that draws a label beside the remark's words
 * reads this, so the word is never repeated.
 */
export function noteOf(comment: DraftComment): string | undefined {
	const text = comment.text.trim();
	if (text === "") return undefined;
	const label = comment.label?.text.trim();
	if (label !== undefined && text === label) return undefined;
	return comment.text;
}

/** A target's annotations not sent yet: their send's request id and whether it is out. */
const DraftComments = obj({
	requestId: str({ min: 1, max: 120 }),
	sending: bool(),
	comments: arr(DraftComment, { min: 1, max: COMMENTS_MAX }),
});

/** A target's annotations not sent yet (see `DraftComments`). */
export type DraftComments = {
	readonly requestId: string;
	readonly sending: boolean;
	readonly comments: readonly DraftComment[];
};

/**
 * Every target's annotations not sent yet, by the target's key (an answer's key, `kind:hash` of a row's text,
 * `file:<path>`, `change:<path>:<side>:<from>-<to>`).
 */
export type DraftRecord = { readonly [key: string]: DraftComments };

/** The page slot the drafts live in, stored per person and device (`evict: "last"`). */
export const CommentDrafts = plannotatorWeb.pageSlot<DraftRecord>("drafts", {
	initial: {},
	stored: { version: 3, schema: map(DraftComments), evict: "last" },
});

/** `comments` as drafts, with a request id of their own, not being sent; `null` for none. */
export function draftsOf(comments: readonly DraftComment[]): DraftComments | null {
	return comments.length === 0 ? null : { requestId: uuidv7(), sending: false, comments: [...comments] };
}

/** `record` with `key`'s drafts as `next` (`null`: removed); keys keep their order. */
export function withDrafts(record: DraftRecord, key: string, next: DraftComments | null): DraftRecord {
	const out: Record<string, DraftComments> = { ...record };
	if (next === null) delete out[key];
	else out[key] = next;
	return out;
}

/** What a quick response a remark came from is, to write it: its response and its quick-label id and colour. */
export type RemarkLabelInput = {
	readonly response: { readonly emoji: string; readonly text: string; readonly tip?: string };
	readonly id: string;
	readonly color: ColourKey;
};

/**
 * A remark written now: its own id and time, the words it quotes, what the person says. A quick response's remark also
 * carries the label's id, emoji, word, colour (settled on the response) and — when the response has one — its tip as
 * the note for the agent (`quickLabelTip`), and Plannotator's `isQuickLabel`; a remark written by hand carries none of
 * them. A quick label with no tip has no `quickLabelTip` (its `text` is the label's word, Plannotator's shape).
 */
export function remarkOf(
	quote: string,
	text: string,
	label: RemarkLabelInput | undefined,
	at: number | undefined,
	entry?: string,
): DraftComment {
	const anchor = at === undefined ? {} : { anchor: { at, ...(entry === undefined ? {} : { entry }) } };
	if (label === undefined) {
		return { id: uuidv7(), type: "COMMENT", originalText: quote, text, createdA: Date.now(), ...anchor };
	}
	const tip = label.response.tip?.trim() ?? "";
	return {
		id: uuidv7(),
		type: "COMMENT",
		originalText: quote,
		text,
		createdA: Date.now(),
		isQuickLabel: true,
		...(tip === "" ? {} : { quickLabelTip: tip }),
		color: label.color,
		label: { id: label.id, emoji: label.response.emoji, text: label.response.text },
		...anchor,
	};
}
