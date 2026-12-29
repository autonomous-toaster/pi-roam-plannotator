# Proposal

## Why

Annotations can now be made in three contexts — the conversation (transcript rows), files and changes — and all of
them live in one Annotations panel. But sending is all-or-nothing from the panel (every unsent annotation in one
message) unless the person goes back to each place and uses the pill under that row, file or change.

A person working across several contexts wants to send **per context**: send just the conversation's annotations, or
just a file's, or just a change's — each with its own optional extra note — as well as everything at once (global).
Today the panel's only control is one global Send Feedback, and each context group is just a heading.

## What Changes

- **The Annotations panel gains a send per context.** A context is where the annotations were made: **the conversation**
  (every annotation on any transcript row, whichever answer, message, thought or call), **a file** (a file's path),
  or **a change** (a change's lines). Each context carries its own split pill — Send Feedback, with the same caret
  (Send with a note… / Done, discard N…) — that sends *that context's* annotations only: the conversation's send
  carries every transcript row's annotations in one message; a file's send carries that file's annotations; a change's
  its lines'. The foot's global Send Feedback stays and sends **every** context's annotations in one message.
- **The panel lists annotations grouped by context:** the conversation's as one group (its rows listed inside, each
  under its heading), each file as its own group, each change as its own group; the per-context pill is the group's.
- **Every send takes an optional extra note:** the per-context send's caret offers "Send with a note…" (the final note
  of that message) and "Done, discard N…" (drops only that context's annotations), exactly like the global one. The
  note stays the message's final note (last, after the remarks), never a remark.
- **A per-context send clears only that context**, leaving every other context's annotations in the panel; a global send
  clears all. A retried per-context send is placed once (its own request id), and it is refused the same way
  (a person without Send on the session's agent).
- The message the agent reads is unchanged in shape: the same annotate-last text, naming each remark's target; a
  per-context send simply carries one group's rows.
- **One pill, one implementation:** the per-group pill and the global pill are the same `SendDecision` drawn from
  Plannotator's decision spec; the difference is which rows it sends.

## Capabilities

### New Capabilities

<!-- none: this extends an existing capability -->

### Modified Capabilities

- `annotations-panel`: the panel's requirements gain a send per context (each group's own split pill) beside the
  global one, and the global send's wording ("sends every group's annotations").
- `remark-send`: the split pill's items are the same wherever it is drawn — the global pill and a context's pill both
  offer Send with a note… and Done, discard N…; a per-context send carries that context's rows and its own note.

## Impact

- `plannotator/annotate.tsx`: `AnnotationsSide` and `CommentPanel` draw a `SendDecision` per group (the panel) as well
  as the global one; a group's `onSend`/`onClear` receive the group's key.
- `plannotator/web.tsx`: `AnnotationsView` sends a key's rows (`rowsOf(record, key)` already exists in spirit) and
  clears only that key; the global send keeps clearing all; `useSend` takes the rows and the note as now.
- `plannotator/messages.ts`: the panel's wording for a group's pill ("Send Feedback" is Plannotator's; no new words
  beyond what the decision spec gives).
- No contract or server change: `SendArgs.rows` already carries one or many rows, and `AnnotateSend.send` already
  accepts a note with them.
