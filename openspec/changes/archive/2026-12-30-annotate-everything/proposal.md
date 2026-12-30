# Proposal

## Why

A person can annotate a session's transcript, a file in the plugin's viewer and a file's diff, but not the rest of
what Pi Roam shows them — an OpenSpec change's proposal, design, specs or tasks, another plugin's view, a document,
a widget, a page. The words they want to remark on are often exactly there ("this requirement is vague", "this task is
wrong"), and quoting them by hand into the composer is a poor substitute. The plugin should offer its annotation
(select, remark, highlight, send to the agent) on **any** page content, without the other plugin changing anything.

## What Changes

- **A generic annotation surface on the page**: wherever the person selects text in the main area of any view — a
  view of another plugin (e.g. the OpenSpec change tabs, its rendered Markdown), a side pane, a document, an HTML
  widget — and no specific surface (transcript row, the plugin's file viewer, a diff) already handles it, the
  Plannotator toolbar appears: Comment, quick labels, as on a transcript row.
- **What the annotation is on** is a *page place*: derived from the page's route (workspace, view/app, the view's
  piece of the address — e.g. the OpenSpec change/tab) and the text block the selection is in (a stable locator of
  that block in the page plus the block's text digest). Keyed `page:<route>:<block>`; the annotation keeps its quote
  and an anchor offset, so the highlight is painted again where the place is shown again and the Annotations panel's
  reveal finds it.
- **The Annotations panel** gains a *page* context kind: unsent annotations made on a page grouped under a title
  naming where they were made (e.g. the view and its piece), and sent with the same Send Feedback, per context and
  global, as the other contexts — to the session whose panel it is.
- **The page layer is mounted page-wide** (a `pageHold`), not per answer foot: an answer foot is not always on the page
  (a project view has none). It reads the existing drafts slot and paints highlights with the same CSS Custom
  Highlights layer.
- **Yielding and opt-in**: the page layer never claims a selection inside a text field, a button or a menu, nor one a
  specific surface handles (a transcript row, the Plannotate viewer, a diff, the markdown-documents view's own
  comments). A plugin that wants to give its blocks a name (a stable anchor and readable title) can mark them with a
  `data-plannotator-anchor="…"` attribute; the page layer then keys on that anchor instead of the derived locator.
  No other plugin needs to add anything for the surface to work.
- **Not in this change**: no change to any other plugin (OpenSpec, markdown documents, widgets); no new server
  protocol for sending (the existing send and `toaster.plannotator.comments` entry carry a page context's message as
  any other context's); the browser button and the vanilla CLI stay as they are.

## Capabilities

### New Capabilities
- `page-annotate`: annotating text in any page's content — the page-wide selection surface, what a page place is and
  how it is keyed, its highlights and reveal, the page context in the Annotations panel and its send.

### Modified Capabilities
- `annotations-panel`: the panel lists page contexts too (a page's annotations grouped under where they were made),
  with the same per-context and global Send Feedback.
- `remark-display`: unsent remarks are highlighted and revealed on a page place as they are on a row, a file or a
  change.

## Impact

- `plannotator/`: a new `page-layer.tsx` (the page-wide layer and the page-place keying), `targets.ts` (a `page`
  target kind and context), `annotate.tsx` / `web.tsx` (a page context in the panel and its reveal), `messages.ts` and
  README.
- No change to the server, the send, the contract, the preferences, or any other plugin; no new dependency.
