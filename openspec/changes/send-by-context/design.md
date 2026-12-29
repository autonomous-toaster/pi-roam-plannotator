# Design

## Context

See `proposal.md` — Why, and `openspec/specs/remark-send/spec.md` and `openspec/specs/annotations-panel/spec.md` for the
behaviour. What the code is now:

- `plannotator/annotate.tsx` holds `SendDecision` (the split pill from Plannotator's `buildDecisionSpec`, `count`,
  `onSend(note?)`, `onClear`), `CommentPanel` (a target's cards + an optional pill when `onSend`/`onClear` are given),
  and `AnnotationsSide` (the panel: groups by target key, each a `CommentPanel` with no send; one global
  `SendDecision` at the foot calling `onSendAll(note)` / `onClearAll`).
- `plannotator/web.tsx` holds `AnnotationsView`: `sendAll(note)` sends `rowsOf(record)` (every target) with the note
  and clears the whole record; `rowsOf(record)` already builds one `SendRow` per target key via `rowOf`; `useSend`
  sends `rows` with an optional `note`, a `requestId`, and a done callback.
- The answer's own panel (`AnswerPanel`) sends its one answer's row with the note; the file viewer's panel and the
  change panel likewise (the viewer's `CommentPanel` has no send; the panel is the one place to send).
- Server: `AnnotateSend.send({session, rows, note?, requestId})` already accepts one or several rows and a note; the
  request id is `annotate:<first key>:<id>`.

## Goals / Non-Goals

**Goals**

- The panel can send one group (context) at a time, with its own optional note, beside the global send; both clear
  only what they sent.
- One pill implementation: the group pill is the same `SendDecision`; only the rows it sends (and the record slice it
  clears) differ.
- No contract or server change.

**Non-Goals**

- A new "context" concept on the server or in the contract: a context is a group key the panel already has
  (`a:<time>`/`<kind>:<row key>` a transcript row, `file:<path>` a file, `change:<path>:<side>:<from>-<to>` a change).
  A conversation with annotations on several rows shows several groups (one per row) — each is its own send target; the
  requirement does not merge rows into one "conversation" group.
- Sending from a group's heading menu, or from the answer/file/change's own panel beyond what exists today.

## Decisions

- **Per-group pill in `AnnotationsSide`.** Each group's `CommentPanel` gets `onSend`/`onClear` (it already draws the
  pill when they are given). The panel calls `onSendGroup(key, note)` / `onClearGroup(key)`; the foot's global pill keeps
  `onSendAll`/`onClearAll`. `sendGroup(key, note)` = `rowsOf(record, key)` (one target) sent with the note and that
  target's own `requestId` (a send per group — a retry of the group's send is placed once), then clears only
  `record[key]` (`withDrafts(record, key, null)`). `clearGroup(key)` drops only that key.
- **`rowsOf(record, key?)`** gains an optional key (it had one before the panel's global send took only `record`); it
  already exists as `rowOf(key, drafts, answerAt)`.
- **Busy state** is the single `sending` flag of `useSend` for the panel: while a group's send is out every pill is
  busy (the panel's calls share one action — as today), the group's cards frozen. A later change could give each
  group its own action; the spec does not require it.
- **The note** is per send, as today: a group's note is the message's final note for that message only.
- **The group pill's placement:** at the foot of the group, aligned end, the same as the global pill at the panel's
  foot; the panel's foot pill stays sticky. The group's pill is the same size and items (the decision spec's).
- **Accessibility/keys:** the group pill's buttons are the same `SendDecision` buttons; no new text keys are needed
  (Send Feedback, Send with a note…, Done, discard N notes… come from `buildDecisionSpec`).

## Risks / Trade-offs

- [Several groups of the same kind (e.g. two answers) are separate send targets] → matches the panel's grouping and
  the spec; a person wanting the whole conversation uses the global send or the per-row panels. A later change could
  group rows into a "conversation" context if asked.
- [One shared busy flag across the panel's sends] → while a group send is out, another pill is disabled; acceptable
  (the current global send has the same behaviour).

## Migration Plan

None: no stored data or contract change; the panel's grouping and keys stay as they are.
