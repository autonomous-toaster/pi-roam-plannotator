# Proposal

## Why

The model reads a page annotation as `## Message N — page (<title>)` plus the quoted words. The title is the page
context's: the route's view or app and piece, or the block's anchor. In a **session's side pane** — the OpenSpec pane,
for one — the route is the coding app's, its piece `~side/<part>/<inner…>`: the title reads
`coding.app · ~side · toaster.openspec.pane · annotate-everything · proposal`, which says "coding.app" and the
address's markers rather than the change and tab the words are in. An anchored block's title (`openspec:<change>:
proposal`) is a technical id, not a phrase. So the agent has to pick the place out of the quote and the route noise.

## What Changes

- **A side-pane route names the pane's view and its piece**: a piece that begins `~side/<part>/<inner…>` is titled by the
  plugin named in `<part>` (its maker prefix and the part's last segment dropped: `toaster.openspec.pane` → `openspec`)
  and the inner piece (`annotate-everything · proposal`), not by the app that hosts it; a `~thing`, `~settings`,
  `~inbox`, `~c` or `~entry` piece is titled by its kind (no opaque id); a view or app face keeps its name as now.
- **An anchor reads as its parts**: a block's `data-plannotator-anchor` is shown with its `:` separators as ` · `, so
  `openspec:annotate-everything:proposal` reads `openspec · annotate-everything · proposal`.
- **The model-facing text is unchanged otherwise** (`## Message N — page (<title>)`, the quoted words as before).

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `annotations-panel`: a page context's title names where its words are — the view or app and its piece, a side pane's
  view and its piece, or the block's anchor's parts.

## Impact

- `plannotator/targets.ts` `pageTitle` (route piece reading, anchor display), `plannotator/test/helpers.test.ts`
  (titles for a view route, a session's side-pane route, an anchor). No other plugin; nothing changes in what is stored
  or sent (the anchor and the route are in the key as they were).
