# Tasks

## 1. Remarks are Plannotator annotations, with a colour

- [x] 1.1 Add `ColourKey` (Plannotator's `LABEL_COLOR_MAP` keys) and `color` to `QuickResponse`
  (`plannotator/preferences.ts`), raise the preference's version, derive a stored list's old positional colours;
  verify `tsc -p .` and a unit test over the colour derivation.
- [x] 1.2 Give `DEFAULT_QUICK_RESPONSES` Plannotator's colours and pass each response's own colour in
  `plannotatorQuickLabels`; make `SelectionToolbar`'s `onQuickLabel` resolve by `label.id`; verify the toolbar hands
  back the label's colour and id.
- [x] 1.3 Add a colour picker to the quick-responses settings (Elanor controls, CSS module tokens); verify its render
  and that a pick is kept in the preference.
- [x] 1.4 Reshape a draft as a Plannotator `Annotation` (`id`, `type`, `text`, `originalText`, `createdA`,
  `isQuickLabel`, `quickLabelTip`, plus our `color`, `label`, `anchor`), raise `CommentDrafts`' version, keep old
  records readable; verify an old draft reads and a new one round-trips.
- [x] 1.5 Write `color`/`label`/`isQuickLabel`/`quickLabelTip` when a quick response adds a remark (and only `text`/
  `originalText` when written by hand); verify a "Needs tests" remark carries `isQuickLabel`, the tip and blue.

## 2. Highlights where remarks were made (transcript rows)

- [x] 2.1 Extract the pure helpers `normalize`, `findQuote(text, quote, at)` with unit tests (repeated words, moved
  quote, gone quote), and `rangeOfText(nodes, from, to)` over a `TreeWalker` (as `pi.markdown-documents`' helper does).
- [x] 2.2 Add `useRemarkHighlights` painting one CSS Custom Highlight per colour (`toaster-plannotator-<colour>`,
  `-neutral`), ref-counted per name, with its `:global(::highlight(…))` rules in `remark.module.css`; verify a yellow
  highlight paints, a second view joins the same name, the last unmount removes the entry.
- [x] 2.3 Extend the transcription selection reader to return `at` (the quote's offset in the row's normalized text)
  and store it in the remark's anchor; verify the second occurrence of a repeated sentence is highlighted where selected.
- [x] 2.4 Paint the transcript rows' unsent remarks in the `Layer`'s host and clear them when a remark is sent or
  removed; verify a 👍 remark highlights its sentence in its colour and the highlight goes after Send.
- [x] 2.5 Verify highlights leave the DOM alone: selecting and copying a highlighted sentence copies only its text.

## 3. The Annotations panel, and revealing an annotation's words

- [x] 3.1 Rename the side part to `AnnotationsPane` (`annotations`), the header button to `AnnotationsButton`, the
  panel component to `AnnotationsView`/`AnnotationsSide`, and the texts (`annotations`, `sideEmpty`) to read
  "Annotations"; verify by `tsc -p .` and that the tab, the button and the "+" entry read "Annotations".
- [x] 3.2 Make an annotation's card clickable in the panel (its edit/delete controls stop propagation) and add the
  in-page reveal store (`reveal.ts`: `requestReveal` / `useRevealRequest`); verify the card receives the click and the
  store's request is consumed once.
- [x] 3.3 Reveal a transcript row's words: find the row's element and the quote's range (the same finder as the
  highlight), scroll it into view when it is not already in view (`scrollIntoView({block: "center"})`), and do
  nothing when it is; verify a click on an off-screen annotation scrolls the conversation to its words and one on a
  visible annotation does not scroll.
- [x] 3.4 Load earlier messages when the annotated answer's row is not drawn: use the transcript's `revealEntry` path
  (the answer's entry id) to bring it into view and compute the range again once the row is drawn; verify an
  annotation on an earlier message loads and scrolls to the words.
- [x] 3.5 Reveal a file's words: open the file in the File pane (`useSessionSide().open(FilePane, {machine, path})`),
  wait for the viewer's content, scroll to the range; verify clicking a file annotation opens the file at its words
  (and that machine comes from the spot or the conversation location).
- [x] 3.6 Reveal a change's lines: open the Changes pane at the conversation (when not open), scroll to the
  `[data-vcs-file]` section and its lines; verify clicking a change annotation shows those lines.
- [x] 3.7 Mark the revealed annotation: a second reserved highlight name (`toaster-plannotator-current`) with a
  stronger rule, set on reveal, replaced by the next reveal, cleared on send/remove/close; verify A's mark goes when B
  is revealed.
- [x] 3.8 Say so when the place is gone: when no range is found (words gone, row gone, diff outdated), show the
  per-annotation line (`can't show these words`) and mark nothing; verify on an edited file and an outdated change.

## 4. Send with a note everywhere, with one pill

- [x] 4.1 Make `SendDecision` always offer "Send with a note…" (delete the `allowNote` gate and the caret filter);
  verify an answer's caret lists both items.
- [x] 4.2 Merge `useRowSend` and `useSender` into one `useSend(session)` that takes a note; verify an answer's panel
  sends its remarks plus the note, the note last in the agent's message.
- [x] 4.3 Verify a send with no remarks draws no split pill and a discard confirms first.

## 5. The target model on the wire (row | file | change)

- [x] 5.1 Extend `SendRow` with optional `file` and `change` targets and `targetKind` `"file"`/`"change"`
  (`contract.ts`), and `AnswerComment` with `label?`; verify old and new shapes both validate.
- [x] 5.2 Teach `commentsText` (`server.ts`) to format a file row (`## File — <path>`), a change row
  (`## Message N — <path> (<side> lines <from>–<to>)`) and a remark's quick label; verify the agent's message for each.
- [x] 5.3 Draw the label and the new target kinds in `AnswerCommentsBody`, old entries unchanged; verify by
  `tsc -p .` and a rendered entry.
- [x] 5.4 Verify a retried send with the same request id is placed once for each target kind.

## 6. Annotate a file (phase 2)

- [x] 6.1 Contribute `fileViewer` for Markdown (`md`, `markdown`, `mdown`, `mkd`) in `web.tsx` and write the viewer:
  `file.text(ctx)` read in a `useAction` (`overlap`, aborted on leave/change), `onStatus` reported as the base's
  viewers do, Markdown rendered with our own block markers, plain text in a `<pre>`; verify the viewer opens from
  "Show as" and a non-text file says it cannot be shown.
- [x] 6.2 Write `useRemarkSelection(container)` — the viewer's own scoped selection reader (`{quote, rect, at}`) — and
  let the one `Layer` take readers from its hosts (`useLayerHost`, mounted by the first `AnswerFoot` and by the
  viewer); verify with only a File pane open that selecting opens the toolbar.
- [x] 6.3 Opt the viewer's text into selection and mark it `data-selectable`; verify Cmd/Ctrl+A in the pane takes the
  file's text alone.
- [x] 6.4 Key a file's drafts `file:<path>`, group them in the Annotations panel under the file's name, and paint their
  highlight with the file's finder; verify reopening the file and reloading keeps them, and another file shows none.
- [x] 6.5 Send a file's remarks through `AnnotateSend` (`targetKind: "file"`); verify the agent reads the path, quotes
  and labels.

## 7. Annotate a change (phase 3)

- [x] 7.1 Add the `useDiffSelection` reader over `[data-vcs-diff]` inside `[data-vcs-file]` (side from `data-change`,
  lines from the line buttons, text from the rows), feature-checked so no diff means no target; verify a line-range
  selection in the Changes pane opens the toolbar.
- [x] 7.2 Key change drafts `change:<path>:<side>:<from>-<to>`, quote the lines' text; verify the Annotations panel lists
  them under the file's path and lines and they survive a refresh of the same range.
- [x] 7.3 Highlight a change remark's lines in its colour; when the lines no longer match, list the remark as outdated
  and paint nothing; verify a "Verify this" remark highlights orange and an edited file drops it.
- [x] 7.4 Send a change's remarks through `AnnotateSend` (`targetKind: "change"`); verify the agent reads path, side,
  lines and quotes.
- [x] 7.5 Add `pi.files` to `plugin.json`'s `requires` (not `pi.vcs`); verify `pi-roam plugin check .` passes.

## 8. Elanor, tokens, CSS modules, messages

- [x] 8.1 Move the inline styles of the panel and card wrapper to `remark.module.css` with `--semantic-*` tokens and
  `:global(::highlight(…))` rules; verify `tsc -p .` and the look in light and dark.
- [x] 8.2 Add the new texts to `messages.ts` (file/change group titles, the viewer's title, "outdated", the label
  row); verify no literal person-facing string is added elsewhere.
- [x] 8.3 Verify the colour accent on the `AnnotationCard` wrapper (`data-color`) and the marker row show in the 20
  RemarkTheme themes.

## 9. Integration

- [x] 9.1 `tsc -p .` and `pi-roam plugin check .` pass.
- [x] 9.2 Install into the running Pi (`pi-roam plugin install` + `pi-roam apply`) and walk the three places end to
  end: annotate a row, a Markdown file, a diff; send with a note from each; reload with drafts pending.
- [x] 9.3 Update `plannotator/README.md` and the root `README.md` roadmap (phases 2 and 3 done).

## Workflow follow-up

- Archive the change (`/openspec-archive-change`) once the project's review passes.
