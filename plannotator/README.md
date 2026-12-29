# Plannotator

The `toaster.plannotator` plugin: lets a person **select text anywhere a session's transcript shows — an answer, a person's
message, the agent's thinking, a tool call, a tool's result, another plugin's entry — and send comments on it to the
session's agent, in place** — the `plannotator annotate-last` experience, without a second browser tab or a Plannotator
process.

## What it does

- **Select text in any transcript row** → **Plannotator's own `AnnotationToolbar`** (`@plannotator/ui/components/AnnotationToolbar`,
  its `pn-ui` styles): Copy (the selected words), Comment (opens Plannotator's `CommentPopover`), ⚡ Quick label (its
  picker of the person's quick responses) and the one-click 👍 Looks good — no Delete (a chat has no redline), no Side.
  The toolbar places itself against a hidden anchor span at the selection's rect. The quick labels come from the
  person's `QuickResponses` preference, synced into Plannotator's `quickLabels` config (`saveQuickLabels`) when the
  toolbar mounts and when the preference changes.
- **Comment card** → **Plannotator's own `CommentPopover`** (`@plannotator/ui/components/CommentPopover`, anchored at the
  selection's rect): the quote in its header, its field, Cancel / Add (Save when editing). `@` mentions, `/` skills and
  pictures are off.
- Both parts portal to `<body>` (`[data-pn-portal]`); their theme class (`theme-<id>`, `light`) is put on `<html>`
  while a part is mounted (as Plannotator's `ThemeProvider` does), so the scoped stylesheet's tokens reach the portal.
- The remark panels (the one under an answer, the Remarks side panel) are **Plannotator surfaces**: `.pn-ui` with the
  theme's own background and words (`background: var(--background); color: var(--foreground)`). Many themes (dracula,
  nord, one-dark-pro, monokai-pro, kanagawa-wave…) have no light variant — `.light` repeats their dark values — so
  painting them on Pi's white light canvas read as dark text-and-buttons on white; the surface carries the theme's
  canvas instead. Themes with a real light variant (plannotator, github, catppuccin, gruvbox, everforest, solarized,
  soft-pop, material, vitesse, tokyo-night, rose-pine, claude-plus…) follow Pi's colour scheme.
- The row is found from the transcript's own markers (`data-transcript-answer`, `data-transcript-user`,
  `data-transcript-thought`, `data-transcript-call`, `data-transcript-step-row`, `data-transcript-results`,
  `data-transcript-entry`, `data-transcript-activity`, …) inside `[data-transcript]`.
- **Comments under an answer** (in flow, stacked beneath its foot): each pending comment drawn by Plannotator's own
  **`AnnotationCard`** (`@plannotator/ui`: its type label, quote, text, its pencil to edit in place and its trash to
  delete), then **one decision control** for the answer's comments: Plannotator's own spec (`buildDecisionSpec`, the
  annotate arm — `@plannotator/ui/utils/decisionSpec`) drawn as its joined split pill with **Plannotator's own `Button`**
  (`@plannotator/ui/components/ui/button`, its `pn-ui` variants and sizes) and its menu: **Send Feedback** (sends the
  row's comments) and a caret holding only **Done, discard N notes…** (asks to confirm: "Discard & finish"; a row's send
  under an answer has **no note**: each remark already is a note — **Send with a note…** is the Remarks panel's, on top
  of *all* the remarks, below).
- **Remarks side panel** (a side entry of the session's area, like Steps or Files): **Remarks** button in the session
  header (with the count), opening a panel that lists every row's pending comments, grouped by what they are on (an
  answer, thinking, a tool call, a message…), each editable and deletable. At its foot, **one global** decision
  control: **Send Feedback** sends **all** the remarks in **one message**, and its caret holds **Send with a note…**
  (the composer: one final note on top of all of them, "Send feedback with note") and **Done, discard N notes…**.
- **Send** → the comments are delivered to the session's main agent as that person's message (a transcript entry
  `toaster.plannotator.comments` drawn by the plugin), in Plannotator's annotate-last shape: `annotateMessageFeedback`
  (`@plannotator/core/feedback-templates`) wrapping sections like `exportMessageAnnotations`'s — `## Message N — <kind> (<time>)`,
  each remark numbered (`### 1. Feedback on: "<quote>"` with the person's note `> …` under it), the **final note last**
  (`### Final note`), then `Please address the annotation feedback above.` The transcript draws the entry the same way:
  each row with its quoted notes, the final note last.
- Everything else of the transcript is untouched: the built-in `AnswerFoot` (Copy, Quote, time) stays.

Not built here: annotate a file (phase 2), full review/approve (phase 3), the Plannotator Inbox (out of scope).

## What is reused, and from where

**From Pi Roam (no wheel reinvented):**

| Need | Reused |
| --- | --- |
| Selection → comment → agent | The *model* of `pi.markdown-documents` comments: a person's comments delivered through the sessions plugin's `SessionControl.send` as an input of the plugin's own `entry` kind, authored by the calling person (`server.ts`, `sends.ts` pattern), rendered by `entryRenderer` in the transcript. |
| Drawing a comment form / list / drafts | Same UX and patterns as `markdown-documents/comments.tsx` + `comment-drafts.ts` (page slot, request id, `sending` flag, `evict: "last"`). |
| Adding an action to every answer | The transcript's **`AnswerFoot` component token** replaced with `componentOf(AnswerFoot, …, { replaces: true })` (`/v1/web/transcript`): it receives `{ answer: { key, markdown }, copy, quoteButton, timeNode, BuiltIn }`. |
| Finding the answer under a selection | The transcript's DOM: `[data-transcript-answer="final"]` (from `AnswerRow`), plus `document`'s `selectionchange`. |
| Session to send to | `useRoute()` (`/v1/web/kit`) + `sessionOf(workspace)`: the session workspace of the page's address. |
| Calling the server as the person | A **remote** (`AnnotateSend`, `plugin.remote` + `host.serve`) held with `useHeld`, called with `useAction`; the server checks `SessionAccess` (`callerKey`, ticks `send`) exactly as documents do. |

**From Plannotator — a real dependency now: `@plannotator/ui`** (npm 0.71.4, Apache-2.0; the repo
github.com/backnotprop/plannotator). The plugin's `dependencies` lists `@plannotator/ui`; each pending comment is drawn
by its **`AnnotationCard`** (`@plannotator/ui/components/AnnotationCard`, with `AnnotationType.Comment` and the
`Annotation` type from `@plannotator/ui/types`), and its prebuilt **`@plannotator/ui/styles.scoped.css`** (every rule
under `.pn-ui`, made for embedding in a host page) is imported by `annotate.tsx`; the card's container is
`<div className={plannotatorScope()}>`, i.e. `pn-ui theme-plannotator` plus `light` for Pi's light scheme — the scoped stylesheet's root class and a theme class, since its colour tokens (`--background`, `--muted-foreground`, …) exist only under `theme-*` (without it the card renders unstyled). `AnnotationCard` is host-fed (annotation, onEdit, onDelete as props, no module state of its
own), and it built inside the Pi Roam plugin bundle: the served annotate bundle carries it, with the 682 KB scoped
stylesheet as the plugin's own CSS file. Not configured: `@plannotator/ui/configure` (`configurePlannotatorUI`, to give
it a localStorage backend instead of cookies) — importing it pulls modules with dynamic `import()` (katex, pierre
diffs), which the Pi Roam plugin build refuses; so the card's config store may write a few Plannotator settings
cookies on `localhost:8799` when the edit box opens. The quick-response chips and the selection pill are still this
plugin's own (Plannotator's `AnnotationToolbar` is tied to its document viewer; a later swap could use its
`quickLabels` list). The plumbing (selection → row target → drafts → `AnnotateSend` → `SessionControl`) is this
plugin's. Plannotator's CLI is not launched: the annotation UI *is* Pi's page, so no browser tab opens and no
`plannotator` binary is needed. Plannotator stays the right tool for its own strengths later (`review` diffs and PRs
with hunk comments and approve/dismiss; `--json` or `POST /api/external-annotations` could bridge into this same store
in phase 3).

## Files

- `plugin.json` — the plugin (name `toaster.plannotator`, requires `pi.transcript`, `pi.sessions`).
- `plugin.ts`, `web-plugin.ts` — name makers.
- `contract.ts` — `AnswerComment`, `SendArgs`, `AnswerComments` entry, `AnnotateSend` remote.
- `server.ts` — serves `AnnotateSend.send`: checks the caller is a person who may send to the session's agent, places
  the comments as an `AnswerComments` entry via `SessionControl.send` (request id per answer).
- `messages.ts` — the plugin's texts.
- `annotate.tsx` — the selection layer: `useTranscriptSelection` (document `selectionchange` → the words + rect + row
  `target`), `rowElementOf`/`targetOf`, `CommentPill`, `CommentCard` (quick responses + field), `CommentPanel` (the
  Plannotator `AnnotationCard` per comment, Clear all, Send), `RemarksSide` (the side panel's list).
- `drafts.ts` — `CommentDrafts` page slot per answer key, `draftsOf`.
- `web.tsx` — the page facet: `AnswerFoot` replacement (the answer's in-flow panel, and the page's one annotation
  layer `Layer` from the first foot), `RemarksPane` side entry + the header's Remarks button, entry renderer, the wire
  between the drafts record and `AnnotateSend`.
- `contract.web.ts` — the page-only `RemarksPane` side-part token.
- `drafts.ts` — `CommentDrafts`: one stored page slot, a record by row key (`version: 2`).

Typecheck: `tsc -p .` in this folder. `node_modules` is a real install (npm, ~700 MB with `@plannotator/ui` and its
transitive dependencies; `@earendil-works/pi-roam@1.11.0` is a devDependency for types). `tsconfig.json` extends
`@earendil-works/pi-roam/tsconfig.plugin.json` with `module`/`moduleResolution` bundler and `erasableSyntaxOnly: false`
because `@plannotator/*` ships TSX sources with bundler-style imports and an enum.

## How it was checked

`tsc -p .` and `pi-roam plugin check .` pass (no findings). It is loaded into the running Pi (`toaster.plannotator`, on) and
an end-to-end test passed: select → pill → card → comments → Send → the agent read them (`toaster.plannotator.comments`).

## How to try it

1. **Add this folder as a plugin source of the running Pi** (the same way `pi-roam-msgq` is set up), with the Pi's own
   node when the system node is older than 26.15.1:

   ```bash
   RT="$HOME/Library/Application Support/Pi/runtime/410596a0ea9e89c8034eba25e23471fa093b3c32d0902e969c7d1fda50d30cf6"
   "$RT/node/bin/node" "$RT/pi-roam/node_modules/@earendil-works/pi-roam/dist/pi-roam.js" \
     plugin install /Users/jean-christophe.saad-dupuy2/src/github.com/autonomous-toaster/roam/pi-roam-plannotator/plannotator
   ```

   or on the Plugins page (the Plugins app) → add a source → that folder. It shows what it found and asks first
   (`--yes` skips). `pi-roam plugin list` then shows `toaster.plannotator`; it requires `pi.transcript`, `pi.sessions` and
   `pi.markdown-documents` (all built-in).

2. **Open a session with at least one finished answer** (Coding app, any session), and in the transcript:
   - **select a few words in any row** (an answer, a message, the thinking, a tool call…) → a floating **Comment** pill
     appears under the selection;
   - press it → the comment form (quoted words, a field) → **Add** → the pending list shows the comment;
   - **Send to Pi** → the comments go to this session's main agent as your message (the transcript shows a new message
     from you, drawn by the plugin: the quoted words + what you wrote); the agent answers them;
   - reload the page: pending (unsent) comments are still there (stored per answer, per device).

3. **If nothing shows**: `pi-roam plugin list` (is `toaster.plannotator` loaded and on?), the Plugins page (state, build
   errors), the server log `~/Library/Logs/Pi/pis/default/logs/server.log`, and the browser console for a failed
   `AnnotateSend` call (e.g. "you may not send to this session's agent" when the session's agent forbids sending).

4. **Remove it**: `pi-roam plugin remove <source>` or the Plugins page. Sent `AnswerComments` entries stay in their
   sessions' transcripts; drafts are browser storage.

## Known limits / next

- A row's key is `kind:hash` of its drawn text (the answer's own key for the first foot's answer, from its foot); two rows
  with identical text and kind share drafts. A cleaner hook would be the base marking each row element with its key
  (`data-transcript-row-key`), a small Pi Roam change.
- The floating UI is fixed-positioned near the selection: a long answer scrolled inside its own scroll container is fine
  (rects are viewport), but a selection that leaves the viewport leaves the button where it was; closing on scroll would
  be a follow-up.
- Touch devices: `selectionchange` fires but a fixed button below the selection is awkward; a mobile variant would use
  the native selection menu or a bottom bar.
- **Phase 2 (a file)**: a read-only file view (markdown/text, via `pi.files`) reusing the same `annotate.tsx` layer; for
  code/diffs, `pi.vcs` already has comments — aim there rather than re-annotating sources.
- **Phase 3 (full review)**: a review session thing over `pi.vcs`'s diff stack (hunk comments, Approve / Annotate /
  Dismiss, a verdict sent to the agent), optionally bridging `plannotator review --json` decisions into the same store.
