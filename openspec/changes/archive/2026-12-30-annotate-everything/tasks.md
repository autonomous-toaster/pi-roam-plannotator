# Tasks

## 1. The page layer

- [x] 1.1 `plannotator/page-layer.tsx`: mount a page-wide layer with `pageHold(self, PageLayer)` in `web.tsx` (one per
  page, listening to `selectionchange`); read the drafts slot, draw `SelectionToolbar` / `CommentCard` as `Layer` does,
  and add the annotation with `remarkOf` / `draftsOf` (keyed by the page place) and the same quick-label handling.
- [x] 1.2 The selection's block: walk up from the anchor node; yield to the surfaces already handled (transcript
  markers, `[data-files-text]`, `[data-vcs-diff]`, `[data-markdown-documents-view]`) and exclude fields, buttons,
  links, menus, popups, sheets and the plugin's own chrome; a block is `[data-plannotator-anchor]`, else the nearest
  block-level element within `[data-selectable]`, else the nearest inline-only ancestor.

## 2. Page places: key, context, title

- [x] 2.1 `plannotator/targets.ts`: `TargetKind` `"page"` (`key.startsWith("page:")`), `pageKey(routeId, blockId)`, the
  route id from `useRoute` (kind, workspace, face view/app, piece), the block locator (sibling path from the page
  root + text digest) and its layered lookup (stored block when the digest matches → a block with the same digest →
  the quoted words in any block; missing only when none holds the words); `contextOf` → `{ id: key, kind: "page" }`;
  a page context's title (anchor's readable part, else the route's view/app and piece).
- [x] 2.2 `plannotator/messages.ts`: the page context's title words; no new send words.

## 3. Highlights, reveal, Annotations panel

- [x] 3.1 The page layer paints each `page` key's marks on its block element (`marksOf` + `useRemarkHighlights`) and
  repaints on page content changes (a coalesced `MutationObserver` on the main area).
- [x] 3.2 Reveal for a `page` key: the page layer answers the request (block by the layered lookup, `findRange`,
  `scrollRangeIntoView`, `markRevealed`), else `reportLost`; `AnnotationsSide` lists page contexts with their title,
  their per-context Send Feedback and the global send (existing paths, no send change; a page annotation is sent
  from a session's panel to that session's agent).
- [x] 3.3 Tests: key parse/context, the locator and its forward lookup, the block choice's exclusion (a pure helper
  over a jsdom subtree), and a `cli`-less helper test where possible in `test/helpers.test.ts`.

## 4. Verify and document

- [x] 4.1 Live in the running Pi: select in the OpenSpec view's proposal/design tabs (a project's view) → toolbar,
  quick label, highlight, Annotations panel page context, reveal after a reload, send from a session's panel.
- [x] 4.2 `plannotator/README.md`: the generic page surface, the page place and the opt-in `data-plannotator-anchor`.
