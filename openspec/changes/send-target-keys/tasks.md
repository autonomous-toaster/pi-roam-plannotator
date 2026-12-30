# Tasks

## 1. Short target ids

- [x] 1.1 `plannotator/digest.ts` (new): the FNV-1a `digest` moved out of `highlight.ts` (which imports it and keeps
  re-exporting it for its callers), so the server can use it without React.
- [x] 1.2 `plannotator/targets.ts`: `kindOfKey` (the key's kind prefix, from `annotate.tsx`, re-exported there).
- [x] 1.3 `plannotator/send-rows.ts` (new): `targetId(key)` — a row's key as is, any other target `<kind>:<digest(key)>`;
  `rowOf`/`rowsOf` moved from `web.tsx` with `answerKey: targetId(key)`; `sendRequestId(rows, requestId)` =
  `annotate:<digest of the rows' ids>:<requestId>`, never sliced.
- [x] 1.4 `plannotator/contract.ts`: `SendRow.answerKey` keeps `max: 200`; its comment says what it carries (a row's
  key, or a target's short id). `plannotator/server.ts` uses `sendRequestId`; `plannotator/web.tsx` imports
  `rowOf`/`rowsOf` from `send-rows.ts`.

## 2. Tests

- [x] 2.1 `plannotator/test/helpers.test.ts`: `rowOf` for a page place with a ~250-character key passes `checkValue`
  against `SendRow` with an id ≤ 15 characters; the same for a 300-character `file:` key (the path stays in
  `file.path`); `targetId` is stable per key and differs by kind/key; `sendRequestId` stays within 200 characters, ends
  with the request id, and differs when a key or the request id differs (same rows and request id → the same id).

## 3. Verify

- [x] 3.1 Live in the running Pi: an annotation made in the OpenSpec side pane of a session, sent from the
  Annotations panel, arrives in the chat (no `answerKey` refusal; the sent entry's `answerKey` is short); a second
  annotation on the same page place sent afterwards arrives as its own message; the message names the page context's
  title.
- [x] 3.2 `plannotator/README.md`: the send row's key (a row's own key, else `<kind>:<digest>`) and the request id's
  shape if it names it.
