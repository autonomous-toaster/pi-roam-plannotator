# Proposal

## Why

Pressing a quick response that has no note — 👍 Looks good, 🧪 Needs tests, ❓ Clarify this — sends the word twice: the
agent reads `### 1. Feedback on: "the words" (Looks good)` followed by `> Looks good`, the transcript's sent entry
reads `👍 Looks good · Looks good`, and the remark card in a panel shows the label `👍 Looks good` above a comment that
says `Looks good` again. The remark's text is the label's own word when the quick response has no tip (the fallback
`quickLabelTip = tip || word`), and every place that draws the label beside the text then repeats it.

## What Changes

- **A quick label's note is its tip, and nothing when it has none**: a remark written by a quick response stores
  `quickLabelTip` only when the response has a tip (no fallback to the word); its `text` stays the word when it has no
  tip (as Plannotator's own quick-label annotations have it).
- **The note is drawn only when it says more than the label**: the panel's remark card shows the label chip and the
  comment's words only when they differ from the label's word; the transcript's sent entry reads the label once
  (`👍 Looks good`, not `👍 Looks good · Looks good`); the agent's message names the label once
  (`### 1. Feedback on: "…" (Looks good)`) and quotes a note line only when there is one (a tip, or the person's own
  words for a hand-written remark).
- Hand-written remarks are unchanged: quote + `> their words`. Quick responses with a tip are unchanged: label + the
  tip as the note.

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `remark-display`: a remark card shows the quick label that wrote it, and its words only when they are a note of its
  own (a tip, or the person's words) — never the label's word a second time.
- `remark-send`: a remark's quick label travels with the send once: the message names the label and carries a note line
  only when the remark has a note (a tip, or the person's words); the sent entry in the transcript reads the label
  once.

## Impact

- `plannotator/drafts.ts` (`remarkOf`: `quickLabelTip` only when a tip), `plannotator/annotate.tsx` (`noteOf`, the
  remark card's `parts.text`), `plannotator/server.ts` (`commentsText`), `plannotator/web.tsx` (the sent entry),
  `plannotator/send-rows.ts` if the row's text needs the same reading; tests. No schema or contract change.
