# Design

## Context

`SendArgs.rows[].answerKey` is `str({ min: 1, max: 200 })` (`contract.ts`, `SendRow`). The page builds each row in
`web.tsx`'s `rowOf(key, drafts, answerAt)` from the drafts key: a transcript row's key (`a:<time>`, `kind:<row key>`),
a file's (`file:<path>`), a change's (`change:<path>:<side>:<from>-<to>`), a page place's
(`page:<route>:<block>` — `page:` + `encodeURIComponent(pageRouteId(useRoute()))` + `:` + the block's encoded id; the
route is the workspace path's ids, the app or view and its piece — about 170 characters in a coding session, the key
about 250). The remote's argument check refuses the long key: `args/rows/0/answerKey: expected at most 200 characters`
(the same would happen to a file path longer than ~194 characters).

What reads `answerKey`: the stored entry's `CommentRow.answerKey` (drawn as a React key in `AnswerCommentsBody`), the
send's `{ sent }` answer (ignored by the page), and the server's request id composition
`` `annotate:${rows.map(r => r.answerKey).join(",")}:${requestId}`.slice(0, 200) `` — where the slice cuts the trailing
page request id (the uuid), so two sends of the same long-keyed rows compose to one id and the session's idempotent
submit (`submissionByRequest`) drops the second. The message the agent reads never uses `answerKey`: it names the row
by `targetKind` and `answerAt` (the page context's title), a file's `file.path`, a change's lines.

## Goals / Non-Goals

**Goals:**
- A send row's `answerKey` is short for every target — no drafts key, no path, no route in the transcript entry; the
  contract's bound stays 200 (no widening).
- A page place's annotation (and a long file path's) sends as any other row does.
- A send's request id is within the session's bound, ends with the page's request id, and is unique per (rows, request
  id) — never truncated.
- The builders are pure functions a Node test checks against the contract schema.

**Non-Goals:**
- Changing any drafts key (`page:<route>:<block>`, `file:<path>`, `change:…` stay the record's keys and the reveal's
  target) or what the message says.
- Widening `answerKey`'s bound (rejected: it would carry the bloated key — 250 to 4,096 characters — into the
  transcript and the context).
- Changing the base's `SessionControl` or the entry format (`CommentRow` fields stay; only the value in `answerKey`
  becomes short for non-row targets).

## Decisions

### `answerKey` = a short target id: `<kind>:<8-hex digest of the drafts key>`

`targetId(key)`:
- a transcript row (`targetKindOfKey(key) === "row"`) → the key itself (`a:<time>`, `<kind>:<rowkey>` — already ≤ ~60);
- a file, a change, a page place → `<kind>:<digest(key)>`, e.g. `page:1a2b3c4d` (kind ≤ 6 + `:` + 8 → ≤ 15 chars).

`digest` is the plugin's FNV-1a 32-bit (8 hex), now in a React-free `digest.ts` (moved from `highlight.ts`, which
keeps importing it for its own re-export). Properties: stable for the same target (same drafts key → same id); distinct
per target in practice; carries no path/route/quote into the transcript. `answerKey`'s bound stays 200. Stored entries'
old long ids stay readable (nothing parses `answerKey` back to a key).

Alternatives considered: (a) raising the bound to 4,096 and storing the key — rejected: 250-char ids in every page
remark's transcript entry, up to 4 KB for a long path, for a value nothing reads but a React key; (b) storing the
drafts key as a structured field beside `file`/`change` (e.g. `page: { route, block }`) — same bloat, more format;
(c) dropping `answerKey` for non-row targets — the stored row still needs a stable id (the React key, the request id
digest input) and the contract's field is required (`min: 1`), so a digest fits without a format change.

### Request id: `annotate:<digest of the rows' ids>:<requestId>`

`sendRequestId(rows, requestId)` = `` `annotate:${digest(rows.map(r => r.answerKey).join("\n"))}:${requestId}` `` —
≤ 9 + 8 + 1 + 36 ≈ 54 characters (the page's request id is a uuid, ≤ 36), well under 200, and always ending in the
page's request id: same rows + same request id (a retry) → same id (placed once); same rows + a new page request id
(comments changed) → another id (a new message); different rows → a different digest. Never sliced.

Alternatives: `annotate:<requestId>:<keys>.slice(0, 200)` (uuid first) — would also work (a new request id per changed
set); the digest is indifferent to the ids' spelling and length.

### The builders move to a Node-testable module

`rowOf`/`rowsOf` live in `web.tsx` (`.tsx`, not loadable by `node --experimental-strip-types --test`). They use only
the contract, `targets.ts`'s helpers and `kindOfKey` (a three-line prefix read, moving to `targets.ts` and re-exported
from `annotate.tsx` for its callers), so they move to `send-rows.ts` with `targetId` and `sendRequestId`; `server.ts`
imports `sendRequestId` from there (and so imports no React). The test checks `checkValue(SendRow, rowOf(...))` for a
page place's 250-character key (accepted, id ≤ 15), the same for a 300-character file path, the id's stability and
difference, and `sendRequestId`'s length (≤ 200), suffix (the request id) and differences.

## Risks / Trade-offs

- **A digest collision** (32-bit) for two different targets of the same kind: the ids would read the same in a
  transcript entry's React key (harmless) and in the request id's digest input — the request id also carries the page's
  fresh uuid, so two different sets of comments can only share a request id when the uuid is the same, which the page
  never makes for different comments. Collision risk for the visible id is acceptable for an opaque key.
- **Stored entries from before** keep their long `answerKey` values; nothing reads them back into a key, so no migration
  is needed; new sends store the short ids.
- **The id is not reversible** to the drafts key: the entry can no longer be matched back to its drafts record by
  `answerKey`. Nothing does that today (reveal is from the panel's drafts record, the message from the other fields); if
  it ever needs to, the drafts record keys by the same id would be the place to look, not the transcript.
