// The request id of the input a send places: `annotate:<digest of the rows' ids>:<the page's requestId>` — short
// (well within the session's 200 characters) and always ending in the page's request id, never sliced. The same rows
// with the same page request id (a retry) compose to the same id; the same rows with a new page request id (the
// comments changed) to another. A module of its own (the digest only) so the server composes it without the page's
// modules.

import { digest } from "./digest.ts";

/** The request id of a send's placed input (see the file's head). */
export function sendRequestId(rows: readonly { readonly answerKey: string }[], requestId: string): string {
	return `annotate:${digest(rows.map((row) => row.answerKey).join("\n"))}:${requestId}`;
}
