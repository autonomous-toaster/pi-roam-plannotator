# Proposal

## Why

Sending annotations made on a page place — a selection in a view or a pane of another plugin (the OpenSpec side pane,
for one) — fails: the send is refused with **`args/rows/0/answerKey: expected at most 200 characters`**. The send
carries the target's drafts key in its row's `answerKey`: for a page place that is `page:<encoded route>:<encoded
block>` — about 250 characters in a coding session (the page's address names the workspace path's ids, the app and its
piece) — and for a file it is `file:<path>`, as long as the path. A 250-character id is context bloat even where it is
accepted: `answerKey` is stored in the sent entry and read by nothing but a React key, while the agent reads the row's
name (`targetKind`/`answerAt`, the page context's title). Raising the bound (to 4,096) would carry that bloated id
into transcripts — rejected. The same long keys also cut the placed input's request id
(`annotate:<keys>:<requestId>` `.slice(0, 200)`), losing the trailing page request id: a second send of the same
long-keyed rows can be deduplicated away and never arrive.

## What Changes

- **A send row's `answerKey` becomes a short target id**, not the drafts key: a transcript row keeps its own key
  (`a:<time>`, `kind:<row key>` — already short); any other target is `<kind>:<8-hex digest of its drafts key>`
  (`file:1a2b3c4d`, `change:…`, `page:…`) — at most 15 characters, whatever the path, route or block. The drafts key
  stays where it belongs: the drafts record. The message to the agent is unchanged (the row's `file.path` /
  `change` / `answerAt` title name it); the `answerKey` bound stays 200.
- **The placed input's request id is a digest of the rows' ids beside the page's request id**,
  `annotate:<8-hex digest of the ids>:<requestId>`, never sliced: fits the session's bound, always ends with the page's
  uuid — changed comments are a new send, a retry is the same one.
- **The id and request id builders are pure, tested helpers** (`send-rows.ts`): a page place's 250-character key sends
  as a 15-character id that passes the contract's `SendRow` schema; the request id stays within 200 and differs per
  rows/request id.

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `remark-send`: a send's row names its target by a short id (not the drafts key), `answerKey`'s bound unchanged; a
  send's request id is composed from a digest of those ids and the page's request id, never truncated.

## Impact

- `plannotator/contract.ts` (comment only: what `answerKey` carries; the bound stays 200), `plannotator/send-rows.ts`
  (new: `rowOf`, `rowsOf`, `targetId`, `sendRequestId`), `plannotator/digest.ts` (new: the FNV-1a digest, moved out of
  `highlight.ts` so the server can use it without React), `plannotator/server.ts` (request id), `plannotator/web.tsx`
  (uses the helpers), tests. No other plugin; no wider field.
