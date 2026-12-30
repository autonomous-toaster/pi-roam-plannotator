# Plannotator

The `toaster.plannotator` plugin: select text in a session's transcript (an answer, a message, the thinking, a tool
call, a result, an entry), in a file shown by the plugin's viewer, or on the lines of a change's diff, annotate it
with Plannotator's own UI, and send the annotations to the session's agent — in place, the `plannotator
annotate-last` experience, no browser tab or Plannotator process.

![An annotated answer: coloured highlights on the selected words and the Annotations panel below it](docs/annotated-answer.png)

## Screenshots

Taken on a dummy conversation (one short answer about small functions) and a sample Markdown file, in Pi Roam's
default light theme.

| | |
| --- | --- |
| ![Selecting text shows the toolbar](docs/selection-toolbar.png) | Selecting a phrase opens Plannotator's toolbar: Copy, Comment, ⚡ Quick label, 👍 Looks good. |
| ![Highlights and the stacked panel under the answer](docs/annotated-answer.png) | Unsent annotations are highlighted in the quick label's colour (👍 green, 🧪 blue, a comment neutral); each is listed under the answer and in the side panel. |
| ![The Annotations side panel](docs/annotations-panel.png) | The **Annotations** panel (the session's "Add a view" → Annotations) lists every unsent annotation, grouped by context (conversation, file, change), each with its own Send Feedback and the global one at the foot. |
| ![Clicking an annotation reveals its words](docs/annotations-panel-reveal.png) | Clicking an annotation reveals its words: the conversation scrolls to them and they carry the reserved mark apart from the colour highlight. |
| ![The Plannotate file viewer](docs/plannotate-viewer.png) | The **Plannotate** viewer in the File pane: a Markdown file rendered and selectable. |
| ![Selecting in the file viewer](docs/plannotate-viewer-toolbar.png) | Selecting text in the viewer opens the same toolbar. |
| ![An annotated file](docs/plannotate-viewer-annotated.png) | A quick label on the file: the words are highlighted in its colour and listed above the text. |

Regenerate them with a headless Chrome against a running Pi (the session and the Markdown file are a scratch session's);
the screenshots live in `docs/`.

## What it does

- **Select text in any transcript row** → Plannotator's `AnnotationToolbar`: Copy, Comment (`CommentPopover`), ⚡
  quick labels (the person's `QuickResponses`), 👍 Looks good. No Delete, no Side.
- **Annotations** stack under the answer in flow (each a Plannotator `Annotation` with its colour and quick-label
  mark), and in an **Annotations** side panel (session header button with the count), grouped by what they are on (a
  transcript row's kind, a file's name, a change's path and lines); each is Plannotator's `AnnotationCard` (edit in
  place, delete). Clicking an annotation reveals its words (the conversation scrolls to them, a file opens in the
  viewer, a change shows its lines) and marks them as the one being looked at.
- **Highlights**: an unsent annotation's words are highlighted in their colour where they were made (the transcript
  row, a file in the plugin's viewer, a diff's lines) through CSS Custom Highlights (`::highlight`), painted over the
  DOM; a remark written by hand takes the neutral colour.
- **Annotate a file**: the plugin contributes a **Plannotate** viewer to the File pane for Markdown files (`.md`,
  `.markdown`, `.mdown`, `.mkd`): the text rendered, selectable, annotatable like a transcript row; annotations
  keyed by the file's path (`file:<path>`).
- **Annotate a change**: selecting lines of a changed file's diff (the Changes pane, a file's "Show changes") opens
  the same toolbar and card; annotations are keyed `change:<path>:<side>:<from>-<to>`, highlighted on the diff's
  lines, and outdated (listed, not painted) when the lines no longer match.
- **Annotate any page's content**: a page-wide layer (a `pageHold`) gives the same toolbar to a selection in any
  content block of the page's main area that no specific surface handles — a view of another plugin (the OpenSpec
  view's rendered proposal, design, specs), a widget, a document's text — and never in a field, a control, a menu, a
  popup, a sheet, the plugin's own chrome or a surface with its own layer (transcript rows, the Plannotate viewer, a
  diff, a markdown document's view with its own comments). An annotation there is a *page place*: `page:<route>:<block>`
  — the page's address (workspace, view or app, its piece) and the text block (its `data-plannotator-anchor` when its
  owner named one, else the block's locator in the page plus its text digest). No plugin changes to be annotatable; the
  attribute is the opt-in name a plugin can give its blocks. A page context is listed in the Annotations panel and
  sent like the others; finding its block again follows the words (the stored block, a block with the same text, any
  block holding them), so an edit around the words keeps the highlight. A page context's title (in the panel and in
  the message the agent reads, `## Message N — page (<title>)`) names where its words are: the view or app and its
  piece, a session's side pane by its view (the plugin in the part's id) and the pane's piece, or the block's anchor
  shown as its parts (`openspec:annotate-everything:proposal` → `openspec · annotate-everything · proposal`).
- **Send**: a row's **Send Feedback** under an answer sends that row's annotations; the Annotations panel has one
  **Send Feedback per context** — the **conversation** (every transcript row's annotations together), a **file**, a
  **change**, a **page** (a page place) — that sends only that context's annotations and clears only them, and one
  global **Send Feedback** at its foot that sends **all** annotations in one message. Every split pill's caret offers **Send with a note…** (a
  final note, sent last, full-width field) and **Done, discard N notes…** (confirm). Buttons are Plannotator's
  `Button`; the items and words come from Plannotator's `buildDecisionSpec` (annotate arm).
- **The message to the agent** is Plannotator's annotate-last shape, wrapped by `annotateMessageFeedback`:
  `# Message Annotations` → `## Message N — answer (time)` → `### K. Feedback on: "<quote>"` + the note → `### Final
  note` last → `Please address the annotation feedback above.` The transcript entry `toaster.plannotator.comments`
  draws the same order. A quick label carries a note line (`> …`) only when it has one — the response's tip — so a
  tip-less quick label (👍 Looks good) reads once: `### K. Feedback on: "<quote>" (Looks good)`, the sent entry
  `👍 Looks good`, the card the label chip without a repeated word.
- **Settings** (per person): a **Plannotator** group with the remark cards' theme (20 Plannotator themes), and a
  **Quick responses** section (emoji, word, optional note, colour; defaults = Plannotator's `DEFAULT_QUICK_LABELS`
  with their `LABEL_COLOR_MAP` colours; reset button; on/off switch).
- The panels paint the theme's own surface (`--background`/`--foreground`), since many Plannotator themes (dracula,
  nord, one-dark-pro, …) have no light variant; themes that do follow Pi's colour scheme.
- **The composer's Plannotator button** (beside Send, in a session whose conversation is known): a menu — **Review
  current changes**, **Annotate a file…**, **Annotate a folder…**. Picking one runs the *vanilla* Plannotator CLI
  (`plannotator review --json` / `plannotator annotate <path> --json`) on the conversation's machine, in its folder,
  from the plugin's server: the CLI opens the Plannotator UI in the browser there (a file or a folder of documents for
  annotate), and what the person submits comes back to the chat as their message — the CLI's feedback as the plugin's
  `toaster.plannotator.comments` entry. No agent turn is spent; the button does not block — several runs can be open
  in the browser at once, each result landing in the chat when it is submitted — the run goes on if the page is left,
  and a person who may not send to the session's agent is refused. The button's setting (`browserButton`, on by
  default) hides it; it needs the `plannotator` CLI on the session's machine (the page says so when it is missing).
- The built-in answer foot (Copy, Quote, time) is untouched.

## From Plannotator

`@plannotator/ui` 0.71.4 and `@plannotator/core` 0.25.43 (Apache-2.0): `AnnotationToolbar`, `CommentPopover`,
`AnnotationCard` + `AnnotationType`/`Annotation`, `ui/button`, `utils/decisionSpec`, `utils/quickLabels`
(`saveQuickLabels`), `styles.scoped.css` (`.pn-ui`), and `@plannotator/core/feedback-templates`
(`annotateMessageFeedback`).

Not used: `DecisionControl` (imports `@base-ui/react/dialog`, not a Pi Roam host package — `SendDecision` draws the
pill from the spec with Plannotator's `Button`), `@plannotator/ui/configure` (dynamic imports), the CLI.

## Files

- `plugin.json`, `plugin.ts`, `web-plugin.ts` — the manifest (`toaster.plannotator`, requires `pi.transcript`,
  `pi.sessions`, `pi.markdown-documents`, `pi.files`, `pi.environments`) and the name makers.
- `contract.ts` — `AnswerComment`, `SendRow`, `SendArgs`, `AnswerCommentsData`, the `AnswerComments` entry
  (`toaster.plannotator.comments`), the `AnnotateSend` remote (`toaster.plannotator.send`), and the `AnnotateRun`
  remote (`toaster.plannotator.run`: the composer button's vanilla CLI runs).
- `server.ts` — `AnnotateSend.send`: a person with `send` access to the session's agent; places the entry via
  `SessionControl.send` (request id `annotate:<digest of the rows' ids>:<requestId>`, see `send-id.ts`); builds the
  text (`commentsText`). Also `AnnotateRun`:
  reaches the conversation's machine (`pi.environments`), checks the person's reach and the CLI, runs
  `plannotator review/annotate --json` in the conversation's folder detached from the page, and places the CLI's
  feedback as the person's `toaster.plannotator.comments` entry.
- `preferences.ts`, `preferences.web.tsx` — `RemarkTheme`, `QuickResponses`, `QuickResponsesShown`,
  `BrowserButtonShown` and their settings views.
- `browser-button.tsx` — the composer's Plannotator button (a `composerPart` of the `controls` slot): its menu, the
  `FilePicker`/`FolderPicker` sheets, the run's outcome.
- `cli-result.ts` — the vanilla CLI's `--json` result read into the message (or cancelled / nothing to send).
- `send-rows.ts` — a send's rows (`rowOf`, `rowsOf`, `targetId`: a transcript row's own key, or `<kind>:<digest>` of
  its drafts key for a file, a change, a page place — a short id, never the path or the page's address).
- `send-id.ts` — `sendRequestId`: the placed input's request id, a digest of the rows' ids beside the page's request
  id, never sliced (the server imports this module alone: the digest only).
- `message.ts` — what a send reads as: `commentNote` (a comment's own note — its words unless they are its label's
  word), `sentCommentLine` (the transcript's sent line: the label once), `messageSections` (the agent's message
  sections, wrapped by `annotateMessageFeedback` on the server).
- `digest.ts` — the FNV-1a 32-bit digest (8 hex) the rows' ids, request ids and `kind:hash` keys use (no React: the
  server and the page both import it).
- `annotate.tsx` — selection (`useTranscriptSelection`, `rowElementOf`, `targetOf`; `kindOfKey` moved to `targets.ts`), `SelectionToolbar`,
  `CommentCard`, `CommentPanel` + `RemarkCard` + `RemarkMark`, `SendDecision`, `AnnotationsSide`,
  `usePlannotatorScope`.
- `highlight.ts` — CSS Custom Highlights (`useRemarkHighlights`), the pure quote finder (`normalize`, `findQuote`,
  `rangeOfText`, `findRange`).
- `reveal.ts` — the reveal request store (`requestReveal`, `useRevealRequest`, `markRevealed`, `scrollRangeIntoView`).
- `targets.ts` — target keys (`fileKey`, `changeKey`, `pageKey`, `parseFileKey`, `parseChangeKey`,
  `parsePageKey`), the page's address (`pageRouteId`), a page context's title (`pageTitle`: the view or app and its
  piece, a side pane's view and piece, an anchor's parts), `kindOfKey`, `marksOf`.
- `page-block.ts` — what a selection in page content is a block of (the block rules, the exclusions, the locator and
  the layered lookup that chases the words).
- `page-layer.tsx` — the page-wide annotation layer (`PageLayer`, a `pageHold`): selection → page place, toolbar,
  card, marks (`useRemarkHighlights`), reveal.
- `drafts-hook.ts` — `useDrafts` and the lost-annotation store that the layers and the panel share.
- `diff.ts` — the diff reader (`readDiffSelection`, `diffLines`, `changeRange`, `changeMarks`).
- `viewer.tsx` — the **Plannotate** file viewer (`PlannotateFile`, `fileViewer`).
- `remark.module.css` — the `::highlight` rules, the remark colour accent, the panel's groups.
- `drafts.ts` — `CommentDrafts`: one stored page slot (`toaster.plannotator.drafts`, record by target key:
  `a:<time>` an answer, `<kind>:<row key>` another row, `file:<path>`, `change:<path>:<side>:<from>-<to>`, `page:<route>:<block>`;
  `evict: "last"`), and `remarkOf` (a remark's id, label, colour and anchor).
- `web.tsx`, `contract.web.ts` — the page facet: `AnswerFoot` replacement (`AnnotatedFoot`, `AnswerPanel`, the one
  `Layer` drawing the toolbar/card and the highlights), the `pageHold` of `PageLayer`, `AnnotationsPane` + header
  `AnnotationsButton`, the entry
  renderer `AnswerCommentsBody`, the `AnnotateSend` calls, the `fileViewer` contribution, the settings contributions.
- `messages.ts` — the plugin's texts.

`tsc -p .`, `pi-roam plugin check .` and `npm test` (the pure helpers: quote finding, colours, target keys) pass. `node_modules` is a real install (`@earendil-works/pi-roam` 1.11.0 is a
devDependency for types).

## Known limits / next

- The model text has no "Message excerpt" of each row (only the quote).
- A row is keyed by its `data-row-key` from the transcript's row wrapper; an annotation stored before that (under
  `<kind>:<digest of the drawn text>`) is still found while the row's words are unchanged.
- A reveal of an answer whose transcript entry is not drawn loads the transcript at that entry through
  `TranscriptEntryLink` (its route); a row with no entry (a tool call's result, a thought) that is not drawn says the
  words cannot be shown.
- The change review reads the diff from `pi.vcs`'s DOM (`data-vcs-file`, `data-vcs-diff`, `data-change`,
  `data-vcs-line`), guarded by a feature check; a change whose lines no longer match is listed as outdated.
- Plannotator's Inbox is out of scope.
