// A person's comments not sent yet, kept in one stored page slot by target: each row's set is `DraftComments` (its
// send's request id and whether it is out, its comments: the words quoted and what they say). One slot (not one per
// row) so the side Remarks panel can list them all. `evict: "last"`: the person's own words go last when storage is
// full. A value is a JSON object (`StoredSlotValue`): the record by key, `{}` when none.

import { arr, bool, obj, type Static, str, uuidv7 } from "@earendil-works/pi-roam/v1";
import { COMMENT_MAX, COMMENTS_MAX, QUOTE_MAX } from "./contract.ts";
import { plannotatorWeb } from "./web-plugin.ts";

/** A comment not sent yet (see the file's head). */
const DraftComment = obj({
	quote: str({ min: 1, max: QUOTE_MAX }),
	text: str({ min: 1, max: COMMENT_MAX }),
});

/** A comment not sent yet (see `DraftComment`). */
export type DraftComment = Static<typeof DraftComment>;

/** A row's comments not sent yet: their send's request id and whether it is out. */
const DraftComments = obj({
	requestId: str({ min: 1, max: 120 }),
	sending: bool(),
	comments: arr(DraftComment, { min: 1, max: COMMENTS_MAX }),
});

/** A row's comments not sent yet (see `DraftComments`). */
export type DraftComments = Static<typeof DraftComments>;

/** Every row's comments not sent yet, by the row's key (the answer's key, or `kind:hash` of its text). */
export type DraftRecord = { readonly [key: string]: DraftComments };

/** The page slot the drafts live in, stored per person and device (`evict: "last"`). */
export const CommentDrafts = plannotatorWeb.pageSlot<DraftRecord>("drafts", {
	initial: {},
	stored: { version: 2, schema: obj({}), evict: "last" },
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
