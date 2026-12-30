# Design

## Context

The plugin's annotations live in one stored page slot (`drafts.ts`: a record by key) and are painted through CSS custom
highlights (`highlight.ts`); the Annotations panel (`annotate.tsx` `AnnotationsSide`) groups the record by context
(`targets.ts` `contextsOf`: `row`, `file`, `change`) and sends a context's annotations through `web.tsx`
(`toaster.plannotator.comments` entry, `SessionControl.send`). The surfaces that make annotations are specific: the
`Layer` drawn by an `AnswerFoot` (transcript rows, and diff lines by `useDiffSelection`), the Plannotate file viewer,
and the diff pane.

The page side has two extension points to use here: `pageHold` (a component the page frame mounts for the page's life
— independent of any answer foot) and the base's `data-selectable` convention (the transcript's rows, a file's text,
a diff, a document's text mark their selectable region). The OpenSpec plugin, and most other plugins, mark no such
region: their content is ordinary DOM (e.g. `data-openspec-artifact="proposal"` wrapping rendered Markdown).

## Goals / Non-Goals

**Goals:**
- Any selection in a page's content block can be annotated with the same toolbar, highlights, panel and send.
- Zero change to the plugins whose content is annotated: an anchor attribute is an optional, opt-in refinement.
- The same drafts store, send path and message shape; no server change.

**Non-Goals:**
- Annotation inside text fields (composer), menus, popups, sheets, buttons or links.
- Replacing the markdown-documents plugin's own comment flow on its document view.
- Sending page annotations to an agent when no session is open (the panel is a session's; its send goes to that
  session's agent, as for file and change contexts).
- Stability across a change of the page's content (a page place is a place on a page, like a file's path is a file).

## Decisions

### A page-wide layer (`pageHold`), not per-answer-foot

The `AnswerFoot` only exists in a conversation, so a project view (OpenSpec's all-workspace view) or any other view has
none. `pageHold(self, PageLayer)` in `web.tsx` mounts one component for the page's life; it listens to
`selectionchange` once and draws the `SelectionToolbar` / `CommentCard` as the existing `Layer` does. The existing
`Layer` (per answer foot) keeps handling transcript rows and diffs; the page layer handles only what neither it, the
viewer's layer, nor the diff selection claims.

### What a selection is in: the "block" and its exclusion

From the selection's anchor node walk up to the nearest element matching a block rule:
- excluded containers: `[data-composer]`, `input`, `textarea`, `select`, `[contenteditable]`, `button`, `a`, `[role=menu]`,
  `[role=dialog]`, `[data-popover]`, `[data-sheet]`, `[data-markdown-documents-view]` (its own comments), and any
  `[data-toaster-plannotator-…]` element (our own chrome);
- specific surfaces: the transcript markers (`annotate.tsx` `rowElementOf`), `[data-files-text]`,
  `[data-vcs-diff]` — already claimed by their own layers, the page layer yields;
- a block: the nearest element with `[data-plannotator-anchor]` if any, else the nearest block-level element within
  `[data-selectable]` (the base's convention), else the nearest ancestor whose own text is all inline text (a
  `p`/`li`/`div`-leaf) — a generic, plugin-agnostic rule that picks one paragraph/heading/list item, not the whole
  view.

### The page place key and the block's identity

Key: `page:<routeId>:<blockId>`.
- `routeId`: the page's address from `useRoute` (`Route.kind`, the workspace path's last id, the face's view/app id and
  the `piece` segments joined) — the string form of the page the annotation is on, so an annotation is listed again
  when that page is shown again and not painted on another page.
- `blockId`: the anchor attribute's value when the block carries `[data-plannotator-anchor]`; else a derived locator —
  the block's index among its siblings of the same tag along the path from the page root (`main`/`[data-selectable]`) —
  plus the block's text digest (a short hash).
- The annotation keeps `anchor.at` (offset in the block's normalized text) and its quote, as for a row, so
  `findRange` finds the right occurrence.

**Finding the block again (decided): layered, the words chased before giving up.** The key is the record's key and
does not change; the *lookup* of the block element on a page is: (1) the stored locator, when the block there still
has the key's digest; (2) else a block on the page with the same digest (the block moved: a list reordered, one item
added above it) — the first such block that also holds the annotation's words; (3) else the annotation's words found
by `findRange` in a block on the page (the block's text was edited around the words — the base's own `findQuote`
behaviour, "else the first occurrence anywhere", one level up); only when none holds the words is the annotation
reported lost (the words are gone, or the page no longer shows them). An edit to a block therefore keeps the highlight
and the reveal working rather than calling the annotation lost on any change; the digest guards against painting the
words on another block's identical text (case 2 needs the words, and identical words in a moved block are the same
annotation).

Alternatives considered: (a) keying only by the quote's text (collides with identical text elsewhere and loses its
place when the page shows it twice); (b) keying by the block's text digest alone (a block's text edits move the
annotation to nothing); (c) asking plugins to add anchors (rejected as the base — the surface must work with none; the
attribute stays as an opt-in name that stabilises the key across a pane and a view); (d) the stored locator alone,
declaring the annotation lost at the first digest mismatch (rejected: an edit to the paragraph, or a list item added
above, would lose an annotation whose words are right there).

### Contexts and titles

`targets.ts` gains `TargetKind` `"page"` (`key.startsWith("page:")`), `contextOf`: `{ id: key, kind: "page" }` (one
context per page place, like a file/change, not one per page). The Annotations panel's title for a page context comes
from the key: the anchor's name when the block had one (the anchor attribute's readable part), else the page's title
(the route's view/app id and piece); a message key `contextPage` with its parts.

### Highlight and reveal

`highlight.ts` already paints arbitrary `Range`s through two functions the page layer can use for its block element:
`marksOf(element, comments)` + `useRemarkHighlights`. The page layer, on every render and every content change
(`MutationObserver` on the main area, debounced through `requestAnimationFrame`), finds each page key's block element
in the page (`locator` forward lookup with the digest check) and paints its marks. The reveal path: `reveal.ts`'s
request for a `page` key is answered by the page layer (find the block, `findRange`, `scrollRangeIntoView`,
`markRevealed`), else `reportLost` — the same treatment as the layer's row reveal.

### Send

No change: the existing context Send Feedback goes through `sendContext(contextId, comments, note)`; a page context's
id is its key and its comments are its record's. The message says what they are on: the page context's title (as a
change context's key names its file and lines).

**Decided: a page annotation is sent from a session's Annotations panel, to that session's agent.** The panel lives
in a session's side area (`SessionParts`), so a send always has a session to send to — the one whose panel the person
is in. A project view alone (the OpenSpec all-workspace view) has no agent to send to and is not a reason to add one:
the annotations keep in the drafts slot and are sent when the person opens a session's panel. A session's pane (the
OpenSpec side pane in a session) and its view are the same page place (the same key when the block is anchored), so
an annotation made in the project view is the same annotation seen in the session's pane.

### Yielding to markdown documents (decided: yield)

The markdown-documents plugin's document view has its own comments (its `CommentsPanel`, own anchors and send), so
the page layer yields to `[data-markdown-documents-view]` — no second toolbar there. An annotation on its rendered
text is its own comments', not ours. If it ever wants ours, it can mark its blocks `data-plannotator-anchor` and stop
being excluded; nothing changes for it now.

## Risks / Trade-offs

- **Derived locators depend on the page's DOM shape.** A plugin re-rendering a differently ordered list moves the
  block's index. Mitigated by the layered lookup (digest, then the words in a block; decided above) and by the opt-in
  anchor for plugins that want a stable key.
- **Two layers seeing one selection.** The page layer must yield to the transcript, viewer, diff and
  markdown-documents surfaces; the exclusion list in `block` of a selection is the contract; a regression test
  (a selection in each surface makes exactly one toolbar).
- **Page content that repaints often** (a streaming answer, a diff) could make the `MutationObserver` repaint often;
  the repaint is coalesced per animation frame and only for keys of `page` kind.
- **An annotation on a page shown nowhere** (the view is not this page) cannot be revealed from another page: the
  panel says the place is not on this page (existing "lost" line) rather than lying.
