# Design

## Context

See `proposal.md` — Why. What the code is now, as far as this design needs it:

- `plannotator/annotate.tsx` holds the whole layer: `useTranscriptSelection` (a document `selectionchange` listener
  reading a selection inside a row marker `[data-transcript-…]`), `SelectionToolbar` (Plannotator's
  `AnnotationToolbar`), `CommentCard` (Plannotator's `CommentPopover`), `CommentPanel` (Plannotator's
  `AnnotationCard`s + `SendDecision`), `AnnotationsSide`. A selection's target is `{kind, element, key}` where an answer's
  key is its own and any other row's is `kind:hash` of its drawn text.
- `plannotator/drafts.ts` is one stored page slot (`CommentDrafts`, a record `key → {requestId, sending, comments}`),
  so the panes under an answer, the one layer and the side panel read one store.
- `plannotator/web.tsx` contributes the `AnswerFoot` replacement (the foot, the stacked panel and — from the first
  foot on the page — the one `Layer`), the `AnnotationsPane` side part and the header `AnnotationsButton`.
- `plannotator/server.ts` + `contract.ts`: `AnnotateSend.send(SendArgs)` places one `AnswerComments` entry as the
  caller's message through `SessionControl`; `SendArgs.rows` are `{targetKind, answerKey, answerAt, comments}`.
- Plannotator's `Annotation` type has `isQuickLabel?: boolean` and `quickLabelTip?: string` but no colour or emoji;
  `AnnotationCard` draws a `QUICK RESPONSES` label and a colour by annotation *type* (`ANNOTATION_TYPE_COLOR`), not by
  label. `AnnotationToolbar`'s `onQuickLabel(label)` hands back the `QuickLabel` (with `color`); its thumbs-up is
  `THUMBS_UP_LABEL` (`color: "green"`).
- `plannotatorQuickLabels` gives each response a colour **by position** (`LABEL_COLORS[at % len]`) at the moment the
  toolbar is drawn, and `SelectionToolbar` finds the pressed response again by matching `{text, emoji}`.
- The base's `pi.markdown-documents` paints comment highlights through CSS Custom Highlights (`CSS.highlights`, one
  `Highlight` per name, its `::highlight(…)` rule in a CSS module) and finds words again in rendered Markdown from
  offsets in the Markdown source, with Elanor's `useMarkdownBlocks` block markers.
- `pi.files` offers `fileViewer(self, viewer)`: a `FileViewer` is `{viewer, title, extensions, holds, component}`, the
  component receiving `{file: ViewedFile, onStatus, line}` and drawn inside the File pane (`FileView`); the text loads
  through `file.text(ctx)` in a `useAction` (see `plugins/files/viewer-load.ts`), the read abandoned when the viewer
  leaves or the file changes, its status reported through `onStatus`.
- `pi.vcs` contributes the `ChangesPane` side part; its diffs are `FileSection`s drawing `DiffLines`, whose rows are
  `[data-vcs-diff]` with line numbers as buttons and the lines' text in a code element. `useSessionSide().open(…,
  ChangesPaneToken)` opens the pane; `FilePane`'s spot and `pi.files`'s `FileLinks` open a file.

## Goals / Non-Goals

**Goals**

- One remark model for all three places (transcript row, file, change): the same Plannotator `Annotation` carrying its
  colour, the same toolbar/card/panel/send, the same message shape.
- One highlight mechanism (CSS Custom Highlights) across the three, one hook with three range finders.
- No change to the transcript's DOM or to other plugins' DOM: highlights are painted over, ranges derived from what
  the page already has. No fork of `@plannotator/ui`.
- The page idioms of both projects: page slots for browser state, `useAction` on a held remote for every call, Elanor
  controls, CSS modules with tokens, messages for every text, `requires` only for what running code draws inside.
- The annotate idiom of Plannotator: a *Viewer* that owns the text it annotates (a file viewer, a diff adapter) rather
  than a global selection listener guessing at its surroundings.

**Non-Goals**

- Annotating images, PDFs, pages (HTML files), sounds or videos.
- Using `Vcs.comment`/`Vcs.send` (pi.vcs's own review threads, replies and resolve): the plugin's remarks are its own
  and reach the agent as its own entry.
- Annotating inside the Markdown document thing (`pi.markdown-documents.document`): it already has its own comments.
- Re-highlighting *sent* remarks; the sent entry stays as it is today (a quote and a note).

## Decisions

### 1. A remark is a Plannotator annotation, and the colour is captured on it

`DraftComment` becomes the Plannotator `Annotation` it already turns into for `AnnotationCard`
(`annotationOf` today builds one at render). Stored, it is JSON: the fields of `Annotation` we use, plus our additive
ones, all optional so old drafts (and `pi.markdown-documents`' `draftsOf`-shaped values) read unchanged:

```ts
type Remark = {
  id: string;                 // stable per remark, as Annotation.id
  type: AnnotationType;       // COMMENT
  text: string;               // what the person says
  originalText: string;       // the quote (Annotation's own name for it)
  createdA: number;           // Annotation's own (epoch ms)
  isQuickLabel?: true;        // Plannotator's own flag for "a quick label wrote this"
  quickLabelTip?: string;     // Plannotator's own field for the label's note
  // additive, ours:
  color?: ColourKey;          // LABEL_COLOR_MAP key, fixed at write time
  label?: { id: string; emoji: string; text: string };
  anchor?: { at: number };    // the quote's start in the target's text (see 2)
};
```

- `QuickResponse` gains `color: ColourKey` (`preferences.ts`); `plannotatorQuickLabels` passes the response's own
  colour instead of `LABEL_COLORS[at % len]`, and the `id` it already makes from the word. `SelectionToolbar`'s
  `onQuickLabel` looks the response up by `label.id` (today by `{text, emoji}`, which breaks when two responses share
  words). `quickLabelTip` is the note (`tip` when given, else the word — `quickResponseText`'s rule).
- Stored quick responses have no colour: raise the preference's version and give an absent colour the old positional
  colour for its index, else the palette colour for its word. The `QuickResponse` schema stays a closed object (its
  fields as they are, `color` added) rather than an open one, so a value the schema doesn't know is still refused.
- `CommentDrafts` version rises (2 → 3); `draftsOf` keeps its job. A remark's colour is not a lookup at render time:
  recolouring a response would repaint history and removing one would lose its colour.
- **Card.** `AnnotationCard` is fed the `Annotation` as-is; its own `isQuickLabel` handling draws the quick label, and
  its colour comes from `ANNOTATION_TYPE_COLOR` today, which is by type. `AnnotationCard` takes no colour prop, so our
  wrapper (`CommentCard`, `AnnotationsSide`) paints the remark's colour where the card allows: a coloured marker row
  above the card (the label's emoji and word, or a neutral dot) and a CSS module rule keyed by a `data-color`
  attribute on the wrapper that colours the card's quote border (its `ANNOTATION_QUOTE_CLASS` block) and the label row
  through the `pn-ui` tokens. No fork, no new dependency: a class we add, not a copy of the card.

**Colour of the default responses.** Plannotator's own `DEFAULT_QUICK_LABELS` give 👍 "Looks good" `green`, and the
toolbar's thumbs-up is `THUMBS_UP_LABEL.color = "green"`. The person's example asks for Looks good to be yellow. This
design keeps Plannotator's own colours as the defaults and makes the colour a per-response setting, so a person can set
Looks good to yellow in two clicks; overriding the default would make our defaults disagree with Plannotator's for no
gain. (If you want yellow out of the box, change one entry in `DEFAULT_QUICK_RESPONSES`; the specs and code do not
depend on which colour it is.)

### 2. The anchor: a stable place in the target's text

A remark's anchor must survive re-renders and find the *right* occurrence of words repeated in one target. The target
is normalized text (white space collapsed, trimmed): a transcript row's drawn words (`normalized(innerText)`), a
file's text (the raw text, normalized), a diff's lines (their text joined with `\n`). The anchor for all three is:

```ts
type Anchor = { readonly at: number };  // index of the quote in the target's normalized text
```

The selection reader computes `at` when the remark is added: the offset of the selection's start in the normalized
text of the container it lies in (a `Range` walk from the container's start to the selection's start, through the same
text nodes the renderer made — for a transcript row, `rowElementOf`'s element; for a file, the viewer's content
element; for a diff, the lines' text). Finding it again: `findQuote(text, quote, at)` — the normalised text,
`text.indexOf(quote, at)`; if that fails, the first occurrence at or after `at` (the words moved), else the first
occurrence anywhere (the text was edited around them), else no match (no highlight). This is the same rule
`pi.markdown-documents` uses (`matchAt`), reduced to what a plain-text target needs: no source ranges, one anchor.

Rows the agent streams into are not annotatable (their text is not committed; `useTranscriptSelection` already ignores
`data-transcript-answer="note"`, the "note" answer, for the same reason — keep that). Committed rows are stable.

### 3. Highlights through CSS Custom Highlights, one hook, three finders

`useRemarkHighlights` paints, for the marks it is given (`{container, range, color}`), a `Range` per mark in the
`Highlight` named for its colour (`toaster-plannotator-<colour>`, `-neutral` for one with no colour) and adds the
range. A page-wide registry ref-counts ranges per name: a second view's marks join the same `Highlight`, a view leaving
removes only its own, the last range removes the name (as `pi.markdown-documents` does with one name; we need one per
colour). The `::highlight(…)` rules live in the plugin's CSS module:

```css
:global(::highlight(toaster-plannotator-yellow)) { background-color: rgba(234, 179, 8, 0.35); color: inherit; }
… one per ColourKey …
```

`background-color` from the palette's `bg` alpha, raised where a light theme makes it too faint (checked on the 20
`RemarkTheme` themes and both colour schemes); `color` stays the theme's (`inherit`) so a highlight never makes words
unreadable. The marks are recomputed in a layout effect whenever the containers' text, the target, or the record
changes; the finder per place:

- **Transcript row**: `rowElementOf(node)` gives the element and marker; the range is built from the element's text
  nodes by `pointAt(nodes, index)` over that element's `TreeWalker` (the `pi.markdown-documents` `highlights.ts`
  helper shape: walk text nodes, track offsets, set start/end).
- **File viewer**: the viewer's content element is the container; its text is the file's text as the viewer shows it
  (Markdown rendered by Elanor's `Markdown` — text nodes in DOM order; plain text — the `<pre>`'s lines). The viewer
  re-runs the finder when its text changes (its own state, not a DOM observer).
- **Diff**: the finder walks the rows of one side of one file's diff (`[data-vcs-file]` → its `[data-vcs-diff]`
  rows with `data-change`, the line number in the row's button): the lines from `line` to `endLine`, their text
  joined, compared to the quote; if they match, the range runs from the first row's text start to the last row's text
  end. If they don't match (the diff refreshed onto other content), the remark is **outdated**: listed, not
  highlighted.

One page-wide highlight registry, three finders, one helper (`rangeOfText(nodes, from, to)`); the pure parts
(`normalize`, `findQuote`, `linesText`) carry unit tests.

### 4. What a target is, on the wire and in the slot

The three places a remark can be on, the key a draft is stored under, and the row a send carries:

| target | key | anchor | send row |
| --- | --- | --- | --- |
| transcript row | the row's own key, read from its wrapper's `data-row-key`: an answer's is its own `a:<time>` (the foot's `answer.key`); any other row's is `<kind>:<row key>` (`user:e:8`, `thinking:…`); a stored `<kind>:<digest>` key still reads (the older format) | `at` in the row's text | `{targetKind, answerKey, answerAt}` (today) |
| file | `file:<path>` | `at` in the file's text | `{file: {path}}` |
| change | `change:<path>:<side>:<from>-<to>` | lines' text | `{change: {path, side, from, to, previous?}}` |

`SendRow` stays the object it is, with `targetKind` naming `"file"` or `"change"` for those and optional `file`/
`change` fields added. A union would be cleaner in code but is a second wire shape to keep compatible: the open
object with optional fields keeps every stored `AnswerCommentsData` readable and every old `SendRow` valid, and the
server's formatter (`commentsText`) branches on `targetKind` as it already does (it takes the target's name from
`answerAt` today). `AnswerComment` is unchanged (`quote`, `text`), so the review's quote (the lines joined with `\n`,
cut to `QUOTE_MAX`) fits it. `commentsText`:

- a row → `## Message N — answer (time)` (as today),
- a file → `## File — <path>`,
- a change → `## Message N — <path> (<side> lines <from>–<to>)`.

The `quickLabel` travels: `AnswerComment` gains `label?: string` (the label's word when a quick label wrote it), set
from the draft, so the agent reads which label it was. `AnswerCommentsBody` draws it beside the note.

### 5. File annotation: the plugin contributes a `FileViewer` that owns its text

`fileViewer(self, {viewer: toaster.plannotator.markdown, title, extensions: ["md","markdown","mdown","mkd"],
holds: "text", component: PlannotateFile})`. Following the base's viewer idiom (`plugins/files/viewer-load.ts`):

- the viewer reads `file.text(ctx)` through `useAction()` with `overlap`, aborted when the viewer leaves or the file
  changes, and reports `onStatus({kind: "shown"})` / `{kind: "failed", text}` — the same four functions the base's
  `useViewerText` uses, written once here because `viewer-load.ts` is not exported (the `ViewedFile.text(ctx)` call is
  the contract; the loading boilerplate is ours, ~40 lines);
- for Markdown it renders Elanor's `useMarkdownBlocks` + `MarkdownRoot`/`MarkdownBlock` into a
  `[data-toaster-plannotator-file]` element with hidden block markers of our own (two data attributes carrying each
  block's source range, reimplemented locally — `pi.markdown-documents`' `source-range.ts` is not exported);
- for plain text it renders the text in a `<pre>` with a line per line (spans carrying `data-line`), so a line range
  can be a target later without a new finder;
- **selection**: the viewer owns a `useRemarkSelection(container)` — a `selectionchange` listener scoped to *its*
  element (both ends in `container`), producing `{quote, rect, at}`. It does not go through the transcript's
  `rowElementOf` at all. This is the Viewer idiom: the surface that can be annotated knows it is annotatable.

The one `Layer` (toolbar + comment card) must be mounted wherever a selection can be made:
- from the first `AnswerFoot` (as today: a transcript is on the page), and
- from the viewer: so a File pane open with no transcript in the view still annotates.

Rename the `useFirstFoot` singleton `useLayerHost` and let it keep a set of mounted hosts of either kind; the first
draws the one `Layer`. `Layer` no longer hardcodes the transcript: it asks each mounted host for the current selection
(the host that owns the selection's anchor node answers; the `useSelection` hook of a host registers one reader), so
the selection logic lives in the surface. Concretely: a tiny page-slot-free store (`useSyncExternalStore`) of readers,
each a function `() => Selection | undefined`; `Layer` calls the readers of hosts whose container holds the current
selection's anchor node — which the host knows because it registered its container.

- **drafts**: key `file:<path>`; the Annotations panel's grouping (`kindOfKey`) learns `file` and titles the group with the
  file's name (`lastName(path)`), its path as the tooltip. `path` is `ViewedFile.path`, a full path — unique per
  machine; `ViewedFile` carries no machine, so a same path on two machines would share drafts (rare; see Risks).
- **send**: the same `AnnotateSend`, a row with `targetKind: "file"` and `file: {path}`.

### 6. Change review: annotate the diff, send through `AnnotateSend`

The Changes pane is `pi.vcs`'s own component; no token of it is replaceable row-by-row, and its own review comments
(`Vcs.comment`/`Vcs.send`) are a second remark model. Options:

- (a) *Read change targets from the diff's DOM*: a selection inside `[data-vcs-diff]` inside `[data-vcs-file]` gives
  the file's path, the row's `data-change` (`add`/`remove`/`context`) → side (remove → `old`, else `new`), the line
  numbers from the row's buttons, and the lines' text from the rows. No cooperation from `pi.vcs`, works in the
  Changes pane and a File pane's "Show changes"; depends on `data-vcs-file`, `data-vcs-diff`, `data-change` staying
  (internal today), guarded by a feature check (no `[data-vcs-diff]` ancestor → not a change target, no error).
- (b) *`Vcs.comment`/`send`*: its anchors already re-find lines across ranges and its pane already draws threads and
  drafts — at the cost of a second remark model (its drafts in `Vcs`'s store, not our slot; no colours; its own
  message shape) and two places for a person to look. Rejected for this change.
- (c) *Fork the diff renderer*: `pi.vcs` exposes no component token for a diff row. Rejected.

Choose (a), as a **`DiffReader`**, the same shape as the transcript reader and the file reader: a function over one
`[data-vcs-diff]` element. Its selection yields `{quote, rect, at, file, side, from, to, text}`; it runs inside the
one `Layer`'s host set through a `useDiffSelection` that attaches to the pane when a `[data-vcs-diff]` is on the page
(an observer over `[data-vcs-diff]`, as the transcript's listener watches the whole document — same idiom). The draft
key is `change:<path>:<side>:<from>-<to>`; the send row is `{targetKind: "change", change: {path, side, from, to}}`.
The message's quote is the lines' text.

### 7. The Annotations panel, and revealing the words an annotation is on

**The name.** The side entry's `sidePart` title, the header button's text and the "+" menu entry all read
`messages.message("annotations")` = "Annotations"; the token `AnnotationsPane` (part `annotations`) and the component
names (`AnnotationsView`, `AnnotationsButton`, `AnnotationsSide`) follow, so code and UI say the same word. "Remark"
stays the domain word for a single item in prose (an annotation a person wrote), matching Plannotator's type.

**Reveal.** Clicking an annotation's card in the panel (the card's own edit and delete controls stop propagation; a
click on the card's body activates it) asks the page to reveal that annotation's place. The request is a tiny in-page
store (`reveal.ts`: `requestReveal(targetKey, remarkId)` / `useRevealRequest()`), not a page slot — it lives for the
click and is consumed once, like the transcript's own "reveal this entry". Per target:

- *a transcript row*: find the row's element (`rowElementOf`'s marker set, the row whose drawn text matches the
  annotation's quote at its `at`, preferring the element the annotation was made on if still drawn) and the words'
  range (the highlight finder of decision 3, so reveal and highlight are one computation). If the row is drawn, the
  range's start is brought into view: `scrollIntoView({block: "center"})` when the words are not already in the
  scroller's view (a `getBoundingClientRect()` check against the nearest scrolling ancestor and the window), else
  nothing scrolls. If the row is not drawn, the conversation is asked for its earlier messages — the transcript's own
  `revealEntry` path brings a linked entry into view and loads earlier pages for it (`Transcript`'s `revealEntry` prop,
  `plain-list`'s `data-scroll-wanted`); the reveal uses that path: the panel's target carries the answer's `entry` id
  when it is known (the answer's key is its entry's), so the reveal asks the session's area to open the conversation
  at that entry (`useSessionSide().open` on the transcript, or the conversation's view with its `revealEntry`), and the
  range is computed again once the row is drawn (an effect keyed on the row's presence). Where the entry is not known
  (a non-answer row not drawn: thinking, a call, a result), the panel says the place cannot be shown; the row was never
  loadable by id.
- *a file*: the File pane's own open (`useSessionSide().open(FilePane, {machine, path})`) opens the file in the plugin's
  viewer; once its content is drawn the range is scrolled into view the same way. `machine` is not in `ViewedFile`;
  the panel reads it from the File pane's spot (`FilesSpot`) or the session's conversation location — the same
  `useConversationLocation` the File pane uses.
- *a change*: open the Changes pane (`useSessionSide().open(ChangesPaneToken, conversation)`) and scroll to the diff's
  section (`[data-vcs-file="<path>"]`) and its lines; when the pane is already open on that range, only scroll.

**The mark.** The revealed annotation's id is kept beside the highlight marks: its range is painted in the *same*
`Highlight` name but the element is marked through a second, reserved name (`toaster-plannotator-current`) with a
stronger rule (its background plus an outline-like `text-decoration`), so the mark reads apart from its colour's
highlight and needs no new attribute on the page. On reveal the id is set; the next reveal replaces it; sending or
removing the annotation, or closing the panel, clears it. Where the place is not found (words gone, row gone, file
edited), the panel shows the per-annotation line "Can't show these words" (a message) beside the card, and nothing is
marked.

**No side effects.** Reveal never edits, sends or removes an annotation; it only reads the DOM and scrolls. It runs
on the click and once more after the destination draws (for a file or a change opened by the same click); a
`requestAnimationFrame` loop, not a timer, bounded to a few frames, as the list's own reveal steer does.

### 8. Idioms of both projects, as this change applies them

**Pi Roam — page**

- *Browser state is page slots*: `CommentDrafts` (already), `RemarkTheme`, `QuickResponses`, `QuickResponsesShown`;
  nothing in `localStorage`. New: the viewer's "show as" choice stays the File pane's own.
- *Reads through holds and actions*: `useHeld(AnnotateSend, {}, NO_READ)` and `useAction(held)`, as today; the viewer's
  file read goes through `useAction()`/`overlap` like the base's viewers (`useViewerLoad`'s shape).
- *Messages*: every new word (group titles, the viewer's title, "outdated", the label row) is a key in `messages.ts`;
  `kindLabel`'s vocabulary grows a file and a change.
- *Elanor controls*: `Button`, `IconButton`, `Menu`, `TextArea`, `Text`; no hand-rolled button. The colour marker in a
  card is a `Text` with a CSS module class, not inline styles (the current code's inline style objects become a
  CSS module).
- *CSS modules and tokens*: `remark.module.css` beside the components with `:global(::highlight(…))` rules and
  `.remark[data-color="yellow"] …` rules, colours from the palette and sizes from `--semantic-*` tokens; selection
  opted in on the viewer's text (`-webkit-user-select: text; user-select: text`) and nowhere it doesn't belong.
- *`data-selectable`*: the viewer's text element carries it so Cmd/Ctrl+A takes the file's text alone in that pane
  (`plugins/layout/pane-commands.tsx`'s `SelectAllCommand`).
- *`requires`*: `pi.files` (our viewer is drawn inside its File pane); `pi.transcript`, `pi.sessions`,
  `pi.markdown-documents` as today. `pi.vcs` is a type-only import (a contract read, no registry contributed to),
  so not a requirement — per `docs/plugins.md` §1's rule.
- *A `pageHold`?* No: a page hold holds data from its start (the first wave). The layer host is page UI, not data.

**Plannotator — annotate**

- The `Annotation` shape, `isQuickLabel`, `quickLabelTip`, `AnnotationCard`'s own drawing, `buildDecisionSpec`'s
  items and words, `LABEL_COLOR_MAP`'s colours, `AnnotationToolbar` and `CommentPopover` unchanged.
- A Viewer that owns the surface it annotates (a text container), rather than one global listener guessing from markers:
  here, per-surface readers (transcript row, file viewer, diff) behind one `Layer`.
- `DecisionControl` still not used (its `@base-ui/react/dialog` import); the pill is the same two segments drawn from
  the spec.

### 9. `plugin.json` and dependencies

`requires` gains `pi.files`. No `package.json` change (no new dependency). The `::highlight` rules live in our CSS
module — `@plannotator/ui`'s `styles.scoped.css` stays the cards' stylesheet.

## Risks / Trade-offs

- [Highlight finder depends on text matching] → an edited row/file loses its highlight and keeps its remark (spec'd);
  the `at` anchor keeps the right occurrence of repeated words; pure functions with unit tests.
- [`pi.vcs` DOM attributes are internal] → feature-checked ancestor; if `pi.vcs` drops them, change targets simply do
  not appear (no error); pin in a test if a page test harness exists.
- [One `Highlight` per colour name is page-global] → ref-counted ranges per name, added and removed per view; the last
  range deletes the entry (spec'd for a page with two views).
- [The `@plannotator/ui` `AnnotationCard` has no colour prop] → we colour through a wrapper class (`data-color`), not
  by forking; if the card's internals change, the accent may not apply and the marker row still shows the colour.
- [Drafts keyed by `file|<path>` collide for two machines with the same path] → a full path on one person's machines
  rarely collides; `ViewedFile` carries no machine today.
- [The viewer duplicates ~40 lines of the base's `useViewerLoad`] → it is the contract's shape (`file.text(ctx)`), not
  logic; if the base exports the hook later, the copy goes.

- [The reveal's "load earlier messages" path for a row not drawn] → the answer's entry id is known from its key, and
  the transcript's `revealEntry` path already loads earlier pages; a non-answer row's entry is not known and the panel
  says the place cannot be shown (a later change can store the entry id in the anchor).
- [A file's machine is not in `ViewedFile`] → read from the File pane's spot or the conversation's location; if
  neither is at hand, the reveal opens the Files pane at the folder instead of the file.
- [Scroll after opening another pane competes with the pane's own layout] → the reveal retries the range for a few
  frames until the row is drawn and still, as the list's reveal does; past that it stops and marks nothing.

## Migration Plan

- Preference `QuickResponse` version 2: `color` with a default derived from index/word; old values read as-is.
- Page slot `CommentDrafts` version 3: a draft is `Annotation`-shaped with `color?`, `label?`, `anchor?`; old records
  read unchanged (their `quote`/`text` become `originalText`/`text`).
- `AnswerComment` gains `label?`; `AnswerCommentsData` keeps reading old entries (`rows` or one row's fields); old
  sends render as before. No server migration.
- `plugin.json` `requires` gains `pi.files`.
- The panel's token `toaster.plannotator.remarks` → `toaster.plannotator.annotations` (a page slot or an address
  naming the old piece is not kept; the panel has no stored state of its own).
- Rollback: removing the change leaves drafts (the old fields still read) and old send entries render.

## Follow-up from the person's test (fixed)

Their annotation test found two defects, both fixed:

- **A row's key was `kind:hash` of its `innerText`** for every row except the first foot's answer. That text changes
  as the transcript renders (the foot's time label goes "now" → "1m", a written-in answer finishes), so the digest no
  longer found the row: "Needs tests" lost its highlight, and an annotation on any answer but the foot's was stored
  under a key its own `AnswerPanel` never read (its panel stayed empty: "Looks good seems bugged"). Every row is now
  keyed by its stable `data-row-key` (an answer's own `a:<time>`, any other row's `<kind>:<row key>`), with the old
  `kind:hash` keys still read for stored drafts.
- **Plannotator's 👍 button hands `THUMBS_UP_LABEL`** (id `thumbs-up`) rather than one of the person's quick-label
  ids: the handler now resolves by id, then by word and emoji, and if the person removed "Looks good" from their list
  annotates with the pressed label itself in Plannotator's colour for its word — the button never does nothing.
