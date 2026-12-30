# Tasks

## 1. The note once

- [x] 1.1 `plannotator/drafts.ts`: `remarkOf` writes `quickLabelTip` only when the response has a tip (no fallback to
  its word); `noteOf(comment)`: the remark's own note — its words unless they are the label's word (an older
  `quickLabelTip` equal to the word reads so too).
- [x] 1.2 `plannotator/annotate.tsx` (`RemarkCard`): the `AnnotationCard` draws its words only when `noteOf` is there
  (`parts={{ text: noteOf(comment) !== undefined }}`); the label chip stays.
- [x] 1.3 `plannotator/web.tsx` (`AnswerCommentsBody`): the sent comment reads the label once — `👍 Looks good`, or
  `👍 Looks good · <the note>` when there is one; a hand-written remark its words.
- [x] 1.4 `plannotator/server.ts` (`commentsText`): the note line `> …` only when the text says more than the label
  (a quick label with no tip sends `### N. Feedback on: "…" (Looks good)` alone).

## 2. Tests

- [x] 2.1 `plannotator/test/helpers.test.ts`: `remarkOf` for a tip-less label has no `quickLabelTip` and `text` = its
  word; `noteOf` is undefined for it, the tip for a label with a tip, the words for a hand-written remark; the
  message text for a tip-less quick label has the label once and no `>` line, a tip label its tip, a hand-written one
  its `>` words.

## 3. Verify

- [x] 3.1 Live in the running Pi: press 👍 Looks good on a phrase in a page, in a file and in an answer — the panel
  card shows the label once; send, and the sent entry reads `👍 Looks good` once and the agent's message names the
  label once with no `>` line; a quick response with a tip still sends the tip.
- [x] 3.2 `plannotator/README.md`: what a quick label's note is (its tip; a label without one reads as the label).
