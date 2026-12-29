# Proposal

## Why

The annotate-the-chat phase is done: a person selects text in a transcript row, comments on it, and sends the remarks to
the session's agent. The plugin's own roadmap names two phases still missing (`plannotator/README.md` "Known limits /
next"): annotate a file, and review a change. Neither exists yet, so the plugin today only covers what the transcript
shows — not the Markdown documents and files a session works on, and not the diffs of what it changed.

Two UX gaps also make the features it *does* have harder to use than they should be:

- **Remarks cannot be read back where they were made.** A remark is a quote and a note in a stack under an answer; the
  words it is about are not marked in the text, and there is no colour code to tell a "Looks good" from a "Verify this"
  at a glance. Plannotator marks the words it annotates and colours its quick labels; we neither.
- **Sending with a note is only reachable from the Annotations panel.** An answer's stacked panel has the split pill with
  its caret filtered down to "Done, discard", so the person has to leave the answer, open the Annotations panel, and send
  from there to add a final note. It should be reachable wherever a send is offered.
- **The panel is called "Remarks" where Plannotator calls these annotations, and a listed remark is not a way back to
  its words.** The panel lists quotes but nothing takes you to them; a person reading a remark about a sentence
  somewhere above has to hunt for the sentence. It should be called **Annotations**, and clicking an annotation should
  bring its words into view and mark them.

This second pass turns the first plan into the integration both projects would have written themselves: Pi Roam's
page idioms (page slots, holds, actions, Elanor components, CSS modules, tokens, messages) and Plannotator's own
annotate idiom (a Viewer drawing highlights natively over the text it annotates, `Annotation`'s own quick-label
fields, `buildDecisionSpec`) — rather than DOM-reading adapters that sit beside them.

## What Changes

**Remarks are Plannotator annotations, and highlights are Plannotator's own idiom**

- A draft becomes a real Plannotator `Annotation` (the shape `@plannotator/ui`'s own components take), carrying the
  quick label it came from in the fields `@plannotator/ui` already defines for it (`isQuickLabel`, `quickLabelTip`),
  plus the label's colour and emoji as our own additive fields. `AnnotationCard` then draws the quick label itself,
  and the export shape stays Plannotator's.
- A person's quick responses carry a colour (Plannotator's `LABEL_COLOR_MAP` keys); the colour belongs to the response,
  not to its place in the list, and an older stored list keeps the colours it had.
- An unsent remark's words are highlighted in the place it was made on — the transcript row, the file, the diff — in
  the remark's colour, through CSS Custom Highlights (`::highlight`), the same mechanism the base's Markdown documents
  use, painted over the DOM, never altering it.
- The remark card shows the remark's colour and its quick label.

**The Annotations panel, and going back to the words**

- The side panel is renamed **Annotations** everywhere a person reads its name (the tab, the header button, the "+"
  menu entry); its token and files follow (`AnnotationsPane`, `annotations`). "Remark" stays the word for one item in
  prose, as Plannotator's `Annotation` is the type.
- Activating an annotation in the panel reveals the words it quotes: the conversation scrolls to them (loading earlier
  messages first when the row is not loaded yet), a file opens in the plugin's viewer at them, a change shows its
  lines; the revealed annotation is marked wherever its words are shown, in its colour, until another is revealed or
  the annotations are sent. Where the words are gone, nothing scrolls and the panel says so.

**Send with a note everywhere, with one pill**

- "Send with a note…" is offered wherever a send is: the Annotations panel's global send *and* a row's (an answer's, a
  file's, a change's) own Send Feedback. One `SendDecision` component, drawn from Plannotator's own decision spec,
  everywhere.

**Annotate a file (phase 2)**

- The plugin contributes a **Plannotator viewer** for the File pane (`FileViewers`) that shows the file's text the
  plugin's way: Markdown rendered, plain text as text, with the plugin's selection layer and highlights *inside the
  viewer's own content* (a Viewer-style adapter, not a document-wide selection listener guessing at neighbours). The
  file's text loads through the File pane's `ViewedFile` (`file.text(ctx)`), in a `useAction`.
- File remarks are the plugin's drafts, keyed by the file's full path, listed in the same Annotations panel, and sent to
  the session's agent as one message naming the file and quoting the words.

**Review a change (phase 3)**

- A remark can be made on a changed file's **diff** — the Changes pane (`pi.vcs`) and the File pane's changes view:
  a line range of the file's diff, the same selection layer, the same comment card.
- Review remarks are anchored to the file, the side (`old`/`new`) and the line range, highlighted on the diff's lines
  in the remark's colour, listed in the Annotations panel under the file's path and lines, and sent through the same
  `AnnotateSend` remote — one message per send, the plugin's own entry kind.

**Integration with Pi Roam's idioms, spelled out**

- Every piece of browser state is a page slot (`CommentDrafts`, `RemarkTheme`, `QuickResponses`, …), never a store
  of our own; every call is a `useAction` on the held remote (`useHeld(AnnotateSend)`), never a fetch; every text is a
  message in `messages.ts`; every control is Elanor's (`Button`, `IconButton`, `Menu`, `TextArea`); styles are a CSS
  module using Elanor's tokens, beside each component, with selection opted in only where it belongs
  (`-webkit-user-select: text; user-select: text`).
- The plugin's requirements are what its running code is drawn inside (`pi.files` for the viewer; `pi.transcript` and
  `pi.markdown-documents` already); `pi.vcs`'s contracts are read as types and contributed to no registry, so it is not
  a requirement — and the change review needs no cooperation from `pi.vcs` beyond the attributes its diff already has.

**What does not change**

- `DecisionControl` stays unused (it imports `@base-ui/react/dialog`); the split pill stays drawn from
  `buildDecisionSpec` with Plannotator's `Button` (`@plannotator/ui/components/ui/button`).
- Plannotator's Inbox stays out of scope.
- The transcript's own DOM is still not mutated.
- No new dependency: `@plannotator/ui` and `@plannotator/core` at the versions already installed; `@plannotator/core`'s
  `matchAt`/`spaced` (or our own two functions) for finding words again.

## Capabilities

### New Capabilities

- `remark-display`: how a remark is shown where it was made — the colour of a quick response, its highlight over the
  words (transcript, file viewer, diff), the remark card's colour and quick label, the mark on the annotation being
  looked at, and what happens to a highlight once the remark is sent.
- `remark-send`: the shape of a send, the split pill wherever it appears, and "Send with a note" on a row's send as well
  as the Annotations panel's.
- `annotations-panel`: the Annotations side panel — its name, what it lists, and what activating an annotation does
  (reveal its words in the conversation, the file viewer or the diff; mark it; say when the place is gone).
- `file-annotate`: annotating a file's text in the File pane through the plugin's viewer (file identity, drafts,
  highlights, the message to the agent).
- `change-review`: annotating a change's diff (the Changes pane and the File pane's changes view): line-range anchors,
  highlights on diff lines, the message to the agent.

### Modified Capabilities

<!-- None: openspec/specs is empty — this project has no established capabilities yet; the five above are the first. -->

## Impact

- `plannotator/preferences.ts`: `QuickResponse` gains a colour (`ColourKey`, Plannotator's `LABEL_COLOR_MAP` keys);
  `DEFAULT_QUICK_RESPONSES` get Plannotator's own colours; the preference's version rises and an older stored list keeps
  its old positional colours.
- `plannotator/drafts.ts`: a draft becomes a Plannotator `Annotation` with `color?`, `label?` and an `anchor` (`at` in
  the target's text); `CommentDrafts` version rises; old records read as before.
- `plannotator/annotate.tsx`: `SelectionToolbar` resolves the pressed label by `id` (not by text and emoji),
  `CommentCard`/`CommentPanel` show the colour, `SendDecision` always offers "Send with a note…", `CommentPanel` takes
  Plannotator `Annotation`s, `AnnotationsSide` groups by target kind (row, file, change).
- `plannotator/contract.web.ts` + `messages.ts`: `RemarksPane` → `AnnotationsPane` (side part `annotations`), the
  panel's title and empty line read "Annotations"; `RemarksButton` → `AnnotationsButton`.
- `plannotator/reveal.ts` (new): the reveal request (a small in-page store, no slot), the transcript row finder, the
  File pane's opening of a file, and the mark on the revealed annotation.
- `plannotator/web.tsx`: `useRemarkHighlights` (CSS Custom Highlights) over a `Range` list; `fileViewer` contribution;
  the generic selection layer (transcript row, file container, diff row adapters); the Annotations panel's groups.
- `plannotator/contract.ts` and `plannotator/server.ts`: `SendRow` becomes a union of targets (`row | file | change`)
  while `AnswerCommentsData` keeps reading entries stored today; `AnnotateSend.send` accepts the three.
- `plannotator/plugin.json`: `requires` gains `pi.files`; `pi.vcs` stays a type-only import.
- New files: `highlight.ts` (the CSS Custom Highlights hook + the pure quote finder), `viewer.tsx` (the Plannotator
  viewer), `targets.ts` (row/file/change targets and their keys), a CSS module (or two) using Elanor tokens.
- Browser surface: `CSS.highlights` (Chrome 102+, Safari 26.2+, Firefox 147+ — the minimum Pi Roam requires); without
  it remarks are still listed, edited, sent and removed, only no highlight is painted.
