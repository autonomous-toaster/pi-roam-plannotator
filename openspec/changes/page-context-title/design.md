# Design

## Context

A page annotation's heading for the model is `## Message N — page (<title>)` (`commentsText` in `server.ts`, built
from the row's `targetKind` and `answerAt`; `rowOf` sets `answerAt` to `pageTitle(key).title.slice(0, 120)`).
`pageTitle(key)` (`targets.ts`) reads the page key's route (`pageRouteId(useRoute())` — `kind|path ids|face|piece`):

- the **project view**: face `view:toaster.openspec.openspec`, piece `annotate-everything/proposal` → `openspec ·
  annotate-everything · proposal` (the view id with its maker prefix and a doubled segment dropped; the piece joined
  with ` · `);
- a **session's OpenSpec pane**: the coding app is the face (`app:pi.coding.app`), the piece is
  `~side/toaster.openspec.pane/annotate-everything/proposal` (the coding app's address: `~side/<part>/<inner…>`,
  `plugins/coding/app-route.ts`) → `coding.app · ~side · toaster.openspec.pane · annotate-everything · proposal`;
- an **anchored block** (`data-plannotator-anchor="openspec:annotate-everything:proposal"`, from the OpenSpec plugin's
  change `openspec-annotate-anchors` on the artifact container) → the title is the anchor verbatim.

Every part of `pageTitle` is a pure string read of the key, in `targets.ts` (tested in `test/helpers.test.ts`).

## Goals / Non-Goals

**Goals:**
- The title names where the words are for a side-pane route: the pane's view and the pane's own piece, never the
  hosting app or the address's `~` markers.
- An anchor's title reads as its parts (`openspec · annotate-everything · proposal`).
- Nothing changes in what is stored or sent beyond the title string (`answerAt`, ≤ 120 as now).

**Non-Goals:**
- Changing the key (the route and the block stay as they are; the anchor still keys the place).
- Reading another plugin's title text (the pane's title message) — the title is read from the route's ids.
- The `detail` (tooltip) beyond keeping its current meaning.

## Decisions

### The side-pane piece reads as the view's plugin and the view's piece

In `pageTitle`, when the route's piece begins with `~side`:
- the part is the next segment (`toaster.openspec.pane`); its name is the plugin segment — the id split by `.` with the
  maker (first segment, `toaster`) and the trailing part name (last segment, `pane`) dropped: `openspec` (a part id
  with only two segments keeps the second; `pi.transcript.steps` → `transcript`);
- the rest of the piece is the view's own piece (`annotate-everything/proposal`) joined with ` · ` as any piece is;
- the face (the coding app) is not named — the pane's view is what the words are in.
Other app markers: `~thing/<id>` → `thing` (the id is opaque); `~settings`, `~inbox` → `settings`/`inbox`; `~c`,
  `~entry` → `conversation`/`entry`; an unknown `~…` segment is dropped. A view or app face without `~side` keeps the
  current reading.

### An anchor's title is its parts

`pageTitle` returns the anchor (when the block's id is `anchor:<value>`) with its `:` separators shown as ` · `
(`openspec:annotate-everything:proposal` → `openspec · annotate-everything · proposal`). The anchor value itself, and
so the key, is unchanged; only the heading reads it spaced. The `detail` stays the route's reading.

## Risks / Trade-offs

- **A part id's name by convention**: `toaster.openspec.pane` → `openspec` assumes `<maker>.<plugin>.<part>`. A part
  named without a plugin segment reads by its middle segment or its whole id — still readable, never the app's name.
- **An anchor with colons of its own** (an id that is not a part list): it is shown with ` · ` where `:` was; the
  title is a heading for a person and the model, the key is the anchor string itself.
- **Archive order**: this change modifies a requirement whose text the active change `annotate-everything` wrote (the
  page contexts); `annotate-everything` is synced and archived first, then this one.
