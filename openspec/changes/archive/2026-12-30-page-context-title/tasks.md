# Tasks

## 1. The title

- [x] 1.1 `plannotator/targets.ts` `pageTitle`: a `~side/<part>/<inner…>` piece is titled by the plugin named in the
  part (`toaster.openspec.pane` → `openspec`) and the inner piece joined with ` · `, not by the hosting app; the other
  app markers (`~thing`, `~settings`, `~inbox`, `~c`, `~entry`) read by their kind; a view or app face reads as now.
- [x] 1.2 `plannotator/targets.ts` `pageTitle`: an anchor's title shows its `:` separators as ` ·`
  (`openspec:<change>:proposal` → `openspec · <change> · proposal`).

## 2. Tests

- [x] 2.1 `plannotator/test/helpers.test.ts`: the title of a view route (`openspec · annotate-everything · proposal`),
  of a session's side-pane route (`openspec · annotate-everything · proposal`, not `coding.app`/`~side`), of an
  anchored block (`openspec · annotate-everything · proposal`), and of a `~thing` piece.

## 3. Verify

- [x] 3.1 Live in the running Pi: annotate a phrase in the OpenSpec pane of a session, send it, and read the message
  in the chat: `## Message 1 — page (openspec · annotate-everything · proposal)`.
- [x] 3.2 `plannotator/README.md`: the page context's title (where it reads from).
