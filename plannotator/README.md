# Plannotator

The `toaster.plannotator` plugin: select text anywhere a session's transcript shows (an answer, a message, the
thinking, a tool call, a result, an entry), comment on it with Plannotator's own UI, and send the remarks to the
session's agent — in place, the `plannotator annotate-last` experience, no browser tab or Plannotator process.

## What it does

- **Select text in any transcript row** → Plannotator's `AnnotationToolbar`: Copy, Comment (`CommentPopover`), ⚡
  quick labels (the person's `QuickResponses`), 👍 Looks good. No Delete, no Side.
- **Remarks** stack under the answer in flow, and in a **Remarks** side panel (session header button with the count),
  grouped by row kind; each is Plannotator's `AnnotationCard` (edit in place, delete).
- **Send**: a row's **Send Feedback** under an answer sends that row's remarks; the Remarks panel's foot has one global
  **Send Feedback** that sends **all** remarks in one message, its caret offering **Send with a note…** (a final note,
  sent last, full-width field) and **Done, discard N notes…** (confirm). Buttons are Plannotator's `Button`; the items
  and words come from Plannotator's `buildDecisionSpec` (annotate arm).
- **The message to the agent** is Plannotator's annotate-last shape, wrapped by `annotateMessageFeedback`:
  `# Message Annotations` → `## Message N — answer (time)` → `### K. Feedback on: "<quote>"` + the note → `### Final
  note` last → `Please address the annotation feedback above.` The transcript entry `toaster.plannotator.comments`
  draws the same order.
- **Settings** (per person): a **Plannotator** group with the remark cards' theme (20 Plannotator themes), and a
  **Quick responses** section (emoji, word, optional note; defaults = Plannotator's `DEFAULT_QUICK_LABELS`; reset
  button; on/off switch).
- The panels paint the theme's own surface (`--background`/`--foreground`), since many Plannotator themes (dracula,
  nord, one-dark-pro, …) have no light variant; themes that do follow Pi's colour scheme.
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
  `pi.sessions`, `pi.markdown-documents`) and the name makers.
- `contract.ts` — `AnswerComment`, `SendRow`, `SendArgs`, `AnswerCommentsData`, the `AnswerComments` entry
  (`toaster.plannotator.comments`), the `AnnotateSend` remote (`toaster.plannotator.send`).
- `server.ts` — `AnnotateSend.send`: a person with `send` access to the session's agent; places the entry via
  `SessionControl.send` (request id `annotate:<keys>:<id>`); builds the text (`commentsText`).
- `preferences.ts`, `preferences.web.tsx` — `RemarkTheme`, `QuickResponses`, `QuickResponsesShown` and their settings
  views.
- `annotate.tsx` — selection (`useTranscriptSelection`, `rowElementOf`, `targetOf`, `kindOfKey`), `SelectionToolbar`,
  `CommentCard`, `CommentPanel`, `SendDecision`, `RemarksSide`, `usePlannotatorScope`.
- `drafts.ts` — `CommentDrafts`: one stored page slot (`toaster.plannotator.drafts`, record by row key, `evict: "last"`).
- `web.tsx`, `contract.web.ts` — the page facet: `AnswerFoot` replacement (`AnnotatedFoot`, `AnswerPanel`, the one
  `Layer` drawing the toolbar/card), `RemarksPane` + header `RemarksButton`, the entry renderer `AnswerCommentsBody`,
  the `AnnotateSend` calls, the settings contributions.
- `messages.ts` — the plugin's texts.

`tsc -p .` and `pi-roam plugin check .` pass. `node_modules` is a real install (`@earendil-works/pi-roam` 1.11.0 is a
devDependency for types).

## Known limits / next

- The model text has no "Message excerpt" of each row (only the quote).
- A row's key is `kind:hash` of its drawn text (the answer the foot belongs to takes the answer's own key); two rows
  with identical text share drafts.
- Phase 2 (a file): a read-only view via `pi.files` reusing the same layer. Phase 3 (review): over `pi.vcs` diffs.
