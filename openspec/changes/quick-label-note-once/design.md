# Design

## Context

- `remarkOf(quote, text, label, at, entry)` (`drafts.ts`) writes a quick-label remark with `text` = what the press
  writes (`quickResponseText(response)`: the tip when it has one, else the word) and
  `quickLabelTip: tip === "" ? response.text : tip` — the word as the note when there is no tip.
- `noteOf` doesn't exist; each place draws label + text: `RemarkCard` (`RemarkMark` chip of the label above
  `AnnotationCard`, whose `text` is `annotation.text`), `AnswerCommentsBody` (`label · text`), `commentsText`
  (`(label)` then `> text`).
- The send row's comment: `{quote, text, label}` (`send-rows.ts` `rowOf`): `text: comment.text`,
  `label: comment.label?.text`.
- Plannotator's own model: a quick-label annotation's `text` is the label's word, `quickLabelTip` the optional tip;
  its exporter writes `[text] …` + the tip line only when a tip is there.

## Goals / Non-Goals

**Goals:**
- A quick response with no tip reads once everywhere: the panel card, the sent entry, the agent's message.
- A quick response with a tip keeps label + tip; a hand-written remark keeps its words.
- No stored-shape change that breaks old remarks (a stored `quickLabelTip` equal to the label word is read as no
  note).

**Non-Goals:**
- Changing `text` (it stays the label's word for a tip-less quick label, the tip for one with a tip — Plannotator's
  shape), the contract, or the schemas.
- Editing the label's word.

## Decisions

### `noteOf(comment)` — the remark's note, if it has one of its own

`noteOf(comment: DraftComment): string | undefined`: `text.trim()`, `undefined` when it is empty or when it equals the
label's word (`comment.label?.text`) — a quick label without a tip, or an older remark whose `quickLabelTip` was the
word. One reading used by every drawing site.

### `remarkOf`: `quickLabelTip` only when there is a tip

`quickLabelTip: tip === "" ? undefined : tip` (was `tip === "" ? response.text : tip`). A quick label with no tip has
no tip field; its `text` is the word (as before). Plannotator's `AnnotationCard` draws `annotation.text`, so the
hidden part comes from the card's `parts` (below), not from emptying `text`.

### The three sites

- **Panel card** (`RemarkCard`): `AnnotationCard` with `parts={{ text: noteOf(comment) !== undefined }}` — the card's
  words are those of the remark's own note only (the chip `RemarkMark` shows the label). In edit, `parts.text: false`
  starts the box empty (Plannotator's rule the flag names), so a person who edits a tip-less quick label writes a
  note of their own.
- **Sent entry** (`AnswerCommentsBody`): `{label}` when the comment has a label; `${label} · ${note}` only when
  `noteOf` is there; for a hand-written remark its words. (An entry stored before: text and label as stored.)
- **Agent's message** (`commentsText`): `const named = label === undefined ? "" : ` (${label})`;` and the note line
  `> …` only when `text.trim() !== "" && text.trim() !== label` — a quick label with no tip is one line
  (`### 1. Feedback on: "…" (Looks good)`); a quick label with a tip or a hand-written remark keeps its `>` line.
  The check is on the sent data (a row from an older page build may still send the word as text).

## Risks / Trade-offs

- **An older remark stored with `quickLabelTip` = the word** draws as a label without a note (the note is the word
  again). Its text is kept; nothing is lost.
- **Editing a tip-less quick label starts from an empty box** (Plannotator's `parts.text: false` rule): the person
  writes a note instead of re-typing the label. The label stays as the remark's label.
- **The message's `>` line gone for tip-less quick labels**: the agent still reads the label word in parentheses
  right after the quote — nothing is lost; the duplication goes.
