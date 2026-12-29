# Design

## Context

See `proposal.md` — Why, and `openspec/specs/remark-send/spec.md` and `openspec/specs/annotations-panel/spec.md` for the
behaviour. What the code is now:

- `plannotator/annotate.tsx` holds `SendDecision` (the split pill from Plannotator's `buildDecisionSpec`, `count`,
  `onSend(note?)`, `onClear`), `CommentPanel` (a target's cards + an optional pill when `onSend`/`onClear` are given),
  and `AnnotationsSide` (the panel: one group per target key, each a `CommentPanel` with no send; one global
  `SendDecision` at the foot calling `onSendAll(note)` / `onClearAll`).
- `plannotator/web.tsx` holds `AnnotationsView`: `sendAll(note)` sends `rowsOf(record)` (every target) with the note
  and clears the whole record; `rowsOf(record)` builds one `SendRow` per target key via `rowOf`; `useSend` sends `rows`
  with an optional `note`, a `requestId` and a done callback.
- Target keys (`targets.ts`): an answer's own `a:<time>`, any other row's `<kind>:<row key>`, a file's `file:<path>`, a
  change's `change:<path>:<side>:<from>-<to>`; `targetKindOfKey(key)` says `row | file | change`.
- Server: `AnnotateSend.send({session, rows, note?, requestId})` already accepts one or several rows and a note; the
  request id is `annotate:<first key>:<id>`.

## Goals / Non-Goals

**Goals**

- The panel can send one **context** at a time — the conversation (all transcript rows together), a file, a change —
  each with its own optional note, beside the global send; both clear only what they sent.
- The panel lists annotations grouped by context: the conversation's rows inside one group, a file its own, a change
  its own.
- One pill implementation: the context pill is the same `SendDecision`; only the rows it sends (and the record slice
  it clears) differ.
- No contract or server change.

**Non-Goals**

- A new "context" concept on the wire: a context is a grouping of the panel's existing target keys (rows → the
  conversation; `file:<path>` → that file; `change:<path>:…` → that change), and a send still carries `SendRow`s.
- A conversation picker: the conversation context is the session's conversation the panel already belongs to (its
  annotations go to the session's main agent as before).
- Sending from a context's heading menu, or from the answer/file/change's own panel beyond what exists today.

## Decisions

- **Contexts: `contextOf(key)` → `{ id, kind }`.** `kind` is `conversation | file | change`; the `id` is `"conversation"`,
  the file path, or the change's path/side/from-to (`key` itself for a file's or a change's). `contextOf` maps every
  row key (`targetKindOfKey(key) === "row"`) to the one conversation context, and a file/change key to its own.
  `contextsOf(record)` groups the record's keys in order of first annotation into contexts, each with its keys.
- **The panel's grouping becomes contexts.** `AnnotationsSide` takes `contexts` (each `{ id, kind, keys, title }`)
  instead of the flat `record` keys: the conversation context shows each of its rows as a sub-group (the row's kind
  heading, as today) and one pill for the context (the sum of its rows); a file/change context is one group as today
  and one pill. The group pill uses the same `CommentPanel`'s `onSend`/`onClear`; the conversation's pill sums its
  rows' counts.
- **`sendContext(context, note)`** = `rowsOf(record, keys)` (every key of the context as its `SendRow`s, in the
  panel's order) sent with the note and a request id of the context's first key, then clears only the context's keys
  (`withDrafts(record, key, null)` for each). `clearContext(context)` drops only those keys. The global
  `sendAll(note)` keeps sending `rowsOf(record)` and clearing the whole record.
- **`rowsOf(record, keys?)`** accepts an optional list of keys (default: all). `rowsOf` for the conversation's several
  rows produces several `SendRow`s in one message (as the global send does today); the server's text names each row's
  target.
- **Busy state** stays the panel's one `sending` flag of `useSend` (all pills busy while a send is out).
- **No new texts:** Send Feedback, Send with a note…, Done, discard N notes… come from `buildDecisionSpec`.

## Risks / Trade-offs

- [The conversation context merges rows of one conversation] → matches the person's ask: one send for all transcript
  rows; a row's own pill under the answer remains for a single row.
- [One shared busy flag across the panel's sends] → while a context send is out, another pill is disabled; acceptable
  (the current global send has the same behaviour).

## Migration Plan

None: no stored data or contract change; the panel's keys and the send shape stay as they are.
