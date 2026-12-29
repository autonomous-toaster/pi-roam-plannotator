# Plannotator

The `toaster.plannotator` plugin: lets a person **select text anywhere a session's transcript shows — an answer, a
person's message, the agent's thinking, a tool call, a tool's result, another plugin's entry — and send remarks on it
to the session's agent, in place** — the `plannotator annotate-last` experience, without a second browser tab or a
Plannotator process. The annotation UI is Plannotator's own (`@plannotator/ui`, `@plannotator/core`).

## What it does

- **Select text in any transcript row** → **Plannotator's own `AnnotationToolbar`** (`@plannotator/ui/components/AnnotationToolbar`,
  its `pn-ui` styles): Copy (the selected words), Comment (opens Plannotator's `CommentPopover`), ⚡ Quick label (its
  picker of the person's quick responses) and the one-click 👍 Looks good — no Delete (`showDelete={false}`: a chat has
  no redline), no Side (no `onSide`). The toolbar places itself against a hidden anchor `span` at the selection's rect
  (`positionMode="center-above"`, `element` = that span, `copyText` = the selection quote). The quick labels come from
  the person's `QuickResponses` preference, written into Plannotator's `quickLabels` config (`saveQuickLabels`,
  `@plannotator/ui/utils/quickLabels`) when the toolbar mounts and when the preference changes; a label pressed adds a
  comment at once — its `tip` (the note for the agent) when it has one, else its word (`quickResponseText`). The
  preference `QuickResponsesShown` turns the ⚡ picker off (`quickLabels={false}`).
- **Comment card** → **Plannotator's own `CommentPopover`** (`@plannotator/ui/components/CommentPopover`, anchored at the
  selection's rect, `placement="below"`): the quote in its header, its field, Cancel / Add (Save when editing).
  `@` mentions, `/` skills and pictures are off (`allowImages={false}`, `skillReferences={false}`).
- Both parts portal to `<body>` (`[data-pn-portal]`); their theme class (`theme-<id>`, `light`) is put on `<html>`
  while a part is mounted (as Plannotator's `ThemeProvider` does), so the scoped stylesheet's tokens reach the portal
  (`usePlannotatorScope`, `usePlannotatorHtmlTheme`).
- The remark panels (the one under an answer, the Remarks side panel) are **Plannotator surfaces**: `.pn-ui` with the
  theme's own background and words (`background: var(--background); color: var(--foreground)`). Many themes (dracula,
  nord, one-dark-pro, monokai-pro, kanagawa-wave…) have no light variant — `.light` repeats their dark values — so
  painting them on Pi's white light canvas read as dark text-and-buttons on white; the surface carries the theme's
  canvas instead. Themes with a real light variant (plannotator, github, catppuccin, gruvbox, everforest, solarized,
  soft-pop, material, vitesse, tokyo-night, rose-pine, claude-plus…) follow Pi's colour scheme.
- The row is found from the transcript's own markers (`data-transcript-answer`, `data-transcript-user`,
  `data-transcript-thought`, `data-transcript-thought-row`, `data-transcript-call`, `data-transcript-step-row`,
  `data-transcript-step`, `data-transcript-results`, `data-transcript-entry`, `data-transcript-activity`,
  `data-transcript-marker`, `data-transcript-nested`, `data-transcript-failed`, `data-transcript-handed-row`,
  `data-transcript-note`) inside `[data-transcript]` (`rowElementOf`, `ROW_MARKERS`). A row's key is
  `kind:hash` of its drawn text (`targetOf`), except the answer the foot belongs to, which takes the answer's own key
  (the element's identity: the foot's anchor `closest('[data-transcript-answer]')`).
- **Comments under an answer** (in flow, stacked beneath its foot): each pending comment drawn by Plannotator's own
  **`AnnotationCard`** (`@plannotator/ui/components/AnnotationCard`: its type label, quote, text, its pencil to edit in
  place and its trash to delete), then **one decision control** for the answer's comments: Plannotator's own spec
  (`buildDecisionSpec`, the annotate arm, `gate: false`, `count`, `hasFeedback`, `approvalNotesSupported: false` —
  `@plannotator/ui/utils/decisionSpec`) drawn as its joined
  split pill with **Plannotator's own `Button`** (`@plannotator/ui/components/ui/button`, its `pn-ui` variants and
  sizes) and its menu: **Send Feedback** (sends the row's comments) and a caret holding only **Done, discard N notes…**
  (asks to confirm: "Discard & finish"; a row's send under an answer has **no note**: each remark already is a note —
  **Send with a note…** is the Remarks panel's, on top of *all* the remarks, below).
- **Remarks side panel** (a side entry of the session's area, like Steps or Files): **Remarks** button in the session
  header (with the count), opening a panel that lists every row's pending comments, grouped by what they are on (an
  answer, thinking, a tool call, a message…), each editable and deletable. At its foot, **one global** decision
  control: **Send Feedback** sends **all** the remarks in **one message**, and its caret holds **Send with a note…**
  (the composer: one final note on top of all of them, "Send feedback with note", a full-width `TextArea`) and
  **Done, discard N notes…**.
- **Send** → the comments are delivered to the session's main agent as that person's message (a transcript entry
  `toaster.plannotator.comments` drawn by the plugin), in Plannotator's annotate-last shape: `annotateMessageFeedback`
  (`@plannotator/core/feedback-templates`) wrapping sections like `exportMessageAnnotations`'s — `## Message N — <kind> (<time>)`,
  each remark numbered (`### 1. Feedback on: "<quote>"` with the person's note `> …` under it), the **final note last**
  (`### Final note`), then `Please address the annotation feedback above.` The transcript draws the entry the same way:
  each row with its quoted notes, the final note last.
- **Settings** (the person's own settings, `pi.preferences`, per person, following them to every browser):
  - **Plannotator** group → **Remark cards theme**: one of 20 Plannotator themes (`THEMES`, `preferences.ts`),
    `plannotator` by default; a pick is saved at once.
  - **Quick responses** section: the ⚡ picker's chips, each with an emoji, its word and an optional note for the agent
    (Plannotator's `DEFAULT_QUICK_LABELS` as the defaults); add, remove, edit, Save, **Plannotator's defaults** to reset,
    and a switch turning the chips off (`QuickResponsesShown`).
- Everything else of the transcript is untouched: the built-in `AnswerFoot` (Copy, Quote, time) stays.

Not built here: annotate a file (phase 2), full review/approve (phase 3), the Plannotator Inbox (out of scope).

## What is reused, and from where

**From Pi Roam (no wheel reinvented):**

| Need | Reused |
| --- | --- |
| Selection → comment → agent | The *model* of `pi.markdown-documents` comments: a person's comments delivered through the sessions plugin's `SessionControl.send` as an input of the plugin's own `entry` kind, authored by the calling person (`server.ts`), rendered by `entryRenderer` in the transcript. |
| Drawing a comment form / list / drafts | Same UX and patterns as `markdown-documents/comments.tsx` + `comment-drafts.ts` (page slot, request id, `sending` flag, `evict: "last"`). |
| Adding an action to every answer | The transcript's **`AnswerFoot` component token** replaced with `componentOf(AnswerFoot, …, { replaces: true })` (`/v1/web/transcript`): it receives `{ answer: { key, markdown }, copy, quoteButton, timeNode, time, BuiltIn }`. |
| Finding the row under a selection | The transcript's DOM: its `data-transcript-*` markers inside `[data-transcript]`, plus `document`'s `selectionchange`. |
| Session to send to | `useRoute()` (`/v1/web/kit`) + `sessionOf(workspace)`: the session workspace of the page's address. |
| Calling the server as the person | A **remote** (`AnnotateSend`, `plugin.remote` + `host.serve`) held with `useHeld`, called with `useAction`; the server checks `SessionAccess` (`callerKey`, tick `send`) exactly as documents do. |
| The Remarks side panel | `SessionParts` (`sidePart` token `RemarksPane` + a `{ slot: "header" }` part for the header button). |
| Settings | `pi.preferences`: `preferenceView` (a choice row in Preferences) and `preferenceSection` (a section under Your preferences), `usePreference`. |

**From Plannotator — real dependencies: `@plannotator/ui` 0.71.4 and `@plannotator/core` 0.25.43** (npm,
Apache-2.0; github.com/backnotprop/plannotator). What the plugin imports:

| Import | Used for |
| --- | --- |
| `@plannotator/ui/components/AnnotationToolbar` | the selection toolbar (Copy · Comment · ⚡ quick labels · 👍 · ✕) |
| `@plannotator/ui/components/CommentPopover` | the comment card (quote, field, Cancel/Add/Save) |
| `@plannotator/ui/components/AnnotationCard` + `@plannotator/ui/types` (`AnnotationType`, `Annotation`) | each pending remark (its pencil to edit, its trash to delete) |
| `@plannotator/ui/components/ui/button` | the decision control's buttons (variants and sizes) |
| `@plannotator/ui/utils/decisionSpec` (`buildDecisionSpec`) | the decision control's words and items ("Send Feedback", "Send with a note…", "Done, discard N notes…", their titles, messages, labels) |
| `@plannotator/ui/utils/quickLabels` (`QuickLabel`, `saveQuickLabels`) | the person's quick responses as Plannotator's quick labels, written into its config store |
| `@plannotator/ui/styles.scoped.css` | Plannotator's prebuilt stylesheet (every rule under `.pn-ui`; 333 KB in the package, ~682 KB as the served plugin CSS), imported by `annotate.tsx` |
| `@plannotator/core/feedback-templates` (`annotateMessageFeedback`) | the model-facing wrapper of a send (`# Message Annotations … Please address the annotation feedback above.`), on the server |

`AnnotationToolbar`, `CommentPopover` and `AnnotationCard` are host-fed (props, no module state of their own) and
build inside the Pi Roam plugin bundle. A Plannotator part's colour tokens (`--background`, `--muted-foreground`, …)
exist only under a `theme-*` class, so every scope root is `pn-ui theme-<id>` plus `light` for Pi's light scheme
(`usePlannotatorScope`; without it the parts render unstyled).

Not used:
- **`DecisionControl`** (`@plannotator/ui/components/DecisionControl`): it imports `@base-ui/react/dialog`, which a
  Pi Roam plugin may not (not a host package), so `SendDecision` draws the same joined split pill from
  `buildDecisionSpec`'s copy with Plannotator's `Button` and a caret menu.
- **`@plannotator/ui/configure`** (`configurePlannotatorUI`, to give Plannotator a different config backend): importing
  it pulls modules with dynamic `import()` (katex, `@pierre/diffs`), which the Pi Roam plugin build refuses. So
  Plannotator's config store keeps its own defaults and may write a few `plannotator-*` cookies (quick labels,
  preferences) on `localhost:8799`.
- **Plannotator's CLI**: not launched — the annotation UI *is* Pi's page, so no browser tab opens and no `plannotator`
  binary is needed. Plannotator stays the right tool for its own strengths later (`review` diffs and PRs with hunk
  comments and approve/dismiss; `--json` or `POST /api/external-annotations` could bridge into this same store in
  phase 3).

The plumbing (selection → row target → drafts → `AnnotateSend` → `SessionControl`) is this plugin's.

## Files

- `plugin.json` — the plugin: name `toaster.plannotator`, title "Plannotator", requires `pi.transcript`, `pi.sessions`,
  `pi.markdown-documents`.
- `plugin.ts`, `web-plugin.ts` — name makers (`plannotatorPlugin`, `plannotatorWeb`: `plugin("toaster.plannotator")`),
  the source of every name the plugin declares (`<plugin>.<short>`).
- `contract.ts` — the data: `AnswerComment` (`quote`, `text`), `SendRow` (`targetKind`, `answerKey`, `answerAt`,
  `comments`), `SendArgs` (`session`, `rows`, optional `note`, `requestId`), `CommentRow`, `AnswerCommentsData`
  (`rows`, optional `note`; legacy single-row fields kept for old entries), the `AnswerComments` entry kind
  (`toaster.plannotator.comments`), the `AnnotateSend` remote (`toaster.plannotator.send`, method `send`).
- `server.ts` — serves `AnnotateSend.send`: the caller must be a person who may send to the session's agent
  (`SessionAccess`, tick `send`), the server places the comments as an `AnswerComments` entry via
  `SessionControl.send` (authored by the person, request id `annotate:<keys>:<id>`), its text built by `commentsText`
  (`annotateMessageFeedback` + the annotate-last sections, the final note last). Also contributes the preferences.
- `preferences.ts` — `THEMES`, `RemarkTheme` (`toaster.plannotator.theme`), `QuickResponse`, `DEFAULT_QUICK_RESPONSES`
  (Plannotator's `DEFAULT_QUICK_LABELS`, with their tips), `QuickResponses` (`toaster.plannotator.quick-responses`),
  `QuickResponsesShown` (`toaster.plannotator.quick-responses-shown`). Shared by the server (contributes them) and the
  page (reads and edits them).
- `preferences.web.tsx` — the settings views: `ThemePicker` (choice row), `QuickResponsesSection` (the editor),
  `themeLabel`.
- `messages.ts` — the plugin's texts (English), `toaster.plannotator`'s message catalog.
- `annotate.tsx` — the selection layer and the remark UI:
  - `useTranscriptSelection` (document `selectionchange` → `{ quote, rect, target }`), `rowElementOf`, `targetOf`,
    `kindOf`, `kindOfKey`, `digest`, `cutQuote`;
  - `SelectionToolbar` (Plannotator's `AnnotationToolbar`), `CommentCard` (Plannotator's `CommentPopover`),
    `plannotatorQuickLabels` / `syncQuickLabels` / `quickResponseText`;
  - `CommentPanel` (the `AnnotationCard` per comment + the `SendDecision`), `SendDecision` (the split pill: primary
    Send Feedback, caret `send-with-a-note` composer + `done-discard` confirm; `allowNote` gates the note composer),
    `RemarksSide` (the side panel's list: groups per row, edit/delete, one global `SendDecision` with `allowNote`),
    `kindLabel`, `annotationOf`, `withComment`;
  - `usePlannotatorScope` / `usePlannotatorHtmlTheme` (the `pn-ui theme-<id> light` scope).
- `drafts.ts` — `CommentDrafts`: one stored page slot (`toaster.plannotator.drafts`, per person and device, record by
  row key, `version: 2`, `evict: "last"`), `draftsOf`, `withDrafts`.
- `web.tsx` — the page facet: the `AnswerFoot` replacement `AnnotatedFoot` (the built-in foot, the answer's in-flow
  `AnswerPanel`, and the page's one annotation layer `Layer` from the first foot: the toolbar, the comment card);
  `RemarksPane` side entry (`RemarksView` → `RemarksSide`) + the header's `RemarksButton`; the `AnswerComments` entry
  renderer `AnswerCommentsBody` (rows, the final note last); `useSender` / `useRowSend` (the `AnnotateSend` remote
  for the global and the row send), `rowsOf`, `useSessionOfRoute`, `useDrafts`; the settings contributions.
- `contract.web.ts` — the page-only `RemarksPane` side-part token (`plannotatorWeb.sidePart("remarks")`).

Typecheck: `tsc -p .` in this folder. `node_modules` is a real install (npm, ~700 MB with `@plannotator/ui` and its
transitive dependencies; `@earendil-works/pi-roam@1.11.0` is a devDependency for types). `tsconfig.json` extends
`@earendil-works/pi-roam/tsconfig.plugin.json` with `module`/`moduleResolution` bundler and `erasableSyntaxOnly: false`
because `@plannotator/*` ships TSX sources with bundler-style imports and an enum.

## How it was checked

`tsc -p .` and `pi-roam plugin check .` pass (no findings). It is loaded into the running Pi (`toaster.plannotator`,
on) and was tested end to end: select → toolbar → quick label / comment → pending remarks → Send Feedback (a row's,
and all rows with a final note) → the agent reads them (`toaster.plannotator.comments`, the annotate-last text).

## How to try it

1. **Add this folder as a plugin source of the running Pi** (the same way `pi-roam-msgq` is set up), with the Pi's own
   node when the system node is older than 26.15.1:

   ```bash
   RT="$HOME/Library/Application Support/Pi/runtime/410596a0ea9e89c8034eba25e23471fa093b3c32d0902e969c7d1fda50d30cf6"
   "$RT/node/bin/node" "$RT/pi-roam/node_modules/@earendil-works/pi-roam/dist/pi-roam.js" \
     plugin install /Users/jean-christophe.saad-dupuy2/src/github.com/autonomous-toaster/roam/pi-roam-plannotator/plannotator
   ```

   or on the Plugins page (the Plugins app) → add a source → that folder. It shows what it found and asks first
   (`--yes` skips). `pi-roam plugin list` then shows `toaster.plannotator`; it requires `pi.transcript`, `pi.sessions`
   and `pi.markdown-documents` (all built-in).

2. **Open a session with at least one finished answer** (Coding app, any session), and in the transcript:
   - **select a few words in any row** (an answer, a message, the thinking, a tool call…) → Plannotator's toolbar
     appears above the selection: Copy · Comment · ⚡ · 👍 · ✕;
   - **⚡** → pick a quick response → a comment is added at once (the remark card shows under the answer, or in the
     Remarks side panel); **Comment** (or 👍) → Plannotator's comment card → **Add** → the pending remark shows;
   - under the answer: **Send Feedback** sends that answer's remarks to this session's main agent as your message
     (drawn by the plugin: the quoted words + what you wrote); the **Remarks** side panel (the header button, with the
     count) has one **Send Feedback** at its foot that sends *all* the remarks in one message — its caret's **Send
     with a note…** adds one final note, sent last;
   - reload the page: pending (unsent) remarks are still there (stored per person and device, by row).
   - Settings → **Plannotator** group: the remark cards' theme; **Quick responses**: the ⚡ chips.

3. **If nothing shows**: `pi-roam plugin list` (is `toaster.plannotator` loaded and on?), the Plugins page (state, build
   errors), the server log `~/Library/Logs/Pi/pis/default/logs/server.log`, and the browser console for a failed
   `AnnotateSend` call (e.g. "you may not send to this session's agent" when the session's agent forbids sending).

4. **Remove it**: `pi-roam plugin remove <source>` or the Plugins page. Sent `AnswerComments` entries stay in their
   sessions' transcripts; drafts are browser storage.

## Known limits / next

- A row's key is `kind:hash` of its drawn text (the answer the foot belongs to takes the answer's own key, from the
  foot's element); two rows with identical text and kind share drafts. A cleaner hook would be the base marking each
  row element with its key (`data-transcript-row-key`), a small Pi Roam change.
- The model-facing text has no "Message excerpt" of each row (only the quoted stretch); adding one needs the page to
  send the row's text along with each row.
- The floating toolbar is fixed-positioned against the selection's rect (re-placed on scroll and resize): a selection
  that leaves the viewport leaves it where it was; closing on scroll would be a follow-up.
- Touch devices: `selectionchange` fires but a fixed toolbar above the selection is awkward; a mobile variant would use
  the native selection menu or a bottom bar.
- `DecisionControl` and `@plannotator/ui/configure` are not usable inside a Pi Roam plugin bundle (see above); a Pi
  Roam change (adding `@base-ui/react/dialog` to the web host packages) would let the real `DecisionControl` be used.
- **Phase 2 (a file)**: a read-only file view (markdown/text, via `pi.files`) reusing the same `annotate.tsx` layer; for
  code/diffs, `pi.vcs` already has comments — aim there rather than re-annotating sources.
- **Phase 3 (full review)**: a review session thing over `pi.vcs`'s diff stack (hunk comments, Approve / Annotate /
  Dismiss, a verdict sent to the agent), optionally bridging `plannotator review --json` decisions into the same store.
