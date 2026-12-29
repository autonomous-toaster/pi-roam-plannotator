# Design

## Context

See `proposal.md` — Why, and the spec for behaviour. What exists:

- Pi Roam's composer offers plugins one way to add a button: `composerPart(self, { slot: "controls", part, component })`
  (`ComposerButtonProps` gives `where: MentionWhere` — `workspace`, and inside a session `session` and `conversation` —
  and `insert`/`focus`). There is no plugin-facing `/` command (see the proposal: `/compact` is hardwired; prompt
  templates reach the agent).
- `pi.files`' `FilePicker` (a `filesWeb.component` token, `PickerProps { workspace, machine, start?, onPick, onClose }`)
  draws a machine's files in a sheet; the caller renders it while its `useSheet` is open.
- `pi.sessions`: a conversation's location (`machine` + `folder`) is what `pi.files` and `pi.vcs` read on the server.
- `pi.environments`' server contract: `MachineConnections` (a registry) + `reachMachine(things, keep.value, workspace,
  machine, ctx)` → a `MachineHost` whose `env` is an `ExecutionEnv` for a folder (`pi.files` uses exactly this).
- The plugin's server already places the `toaster.plannotator.comments` entry as the calling person, with their `send`
  right checked (`AnnotateSend.send` → `commentsText` + `SessionControl.send`).
- The vanilla Plannotator CLI: `plannotator review --json` and `plannotator annotate <path> --json` open the browser on
  the machine they run on and print one JSON result on submit; closed without submitting, they exit without it.

## Goals / Non-Goals

**Goals**

- A composer button (beside Send) offering **Review current changes** and **Annotate a file…**; each runs the vanilla
  CLI from the plugin's server on the conversation's machine, in the conversation's folder, and places the result as
  the person's annotation message. No agent turn; no upstream change.

**Non-Goals**

- Slash commands (`/plannotator-review`, `/plannotator-annotate`) — they need a composer command registry in Pi Roam,
  which we are not touching; the button is the alternative that exists today.
- Running the CLI anywhere but the conversation's machine.

## Decisions

- **The composer button** (`composerPart` slot `controls`, part `toaster.plannotator.browser`): an Elanor `IconButton`
  (or a small `Button`) beside Send; when the conversation is unknown (no `where.session`/`where.conversation`) or the
  setting is off it draws nothing. A press opens a `Menu` (`Popup` from `/v1/web`) with two items:
  - **Review current changes** → `run.review({session, conversation})`;
  - **Annotate a file…** → opens the plugin's `useSheet` sheet rendering `FilePicker {workspace, machine, start: folder,
    onPick: (path) => run.annotate({session, conversation, path}), onClose: close}`. `machine`/`start` come from the
    conversation's location (`useConversationLocation(session, conversation)`).
  Both run through `useAction(held).overlap` on the `AnnotateRun` remote, so a second press does not get "busy" but
  starts its own UI; the button shows the call in flight (a spinner/title) and the outcome (not installed, no file,
  cancelled, refused) as a line next to it (a `Text` in `data-toaster-plannotator-run-error`, cleared on the next press).
- **`AnnotateRun`** (contract.ts) — a `plannotatorPlugin.remote("run", {…})` on the server host, params `{ session }`:
  - `review(args: { session, conversation })`, `annotate(args: { session, conversation, path })` →
    `{ placed: true } | { placed: false, cancelled?: true, error?: "notInstalled" | "noFile" }`.
  - Admission: a person, present in the session (`SessionAccess`), with `send` on the session's agent — the checks
    `AnnotateSend.send` makes (held until placement; sent right withdrawn → refused).
- **The server run** (server.ts):
  1. Read the conversation's location: `pi.sessions`' location for `{session, conversation}` (the same the composer shows;
     `machine` + `folder`; none → `{ placed: false, error: "notInstalled"? }` — a conversation working nowhere answers a
     refusal's words: "this conversation works nowhere").
  2. `reachMachine(things, keep.value, session, machine, ctx)` → `host.env` (`ExecutionEnv`) at `folder`.
  3. Check the CLI: `env.exec("command -v plannotator")` (or `exec` a `sh -c "command -v plannotator"`):
     not found → `{ placed: false, error: "notInstalled" }`.
  4. `annotate`: check `path` in the env — absolute as given, relative joined to `folder`, `stat` (`env.stat`) — none →
     `{ placed: false, error: "noFile" }`.
  5. Run the CLI with cwd `folder`, through `env.exec` with `withAbortSignal(ctx)`: `plannotator review --json` or
     `plannotator annotate <path> --json`. It opens the browser there and blocks. Its abort kills the process (the
     page leaving / the person cancelling).
  6. Parse stdout as JSON (`cli-result.ts`); empty / non-zero exit without JSON → `{ placed: false, cancelled: true }`.
  7. Map to `AnswerCommentsData` and place the entry through `commentsText` + `SessionControl.send` as the calling
     person (request id `annotate-run:<conversation>:<uuid>`, `whenBusy: "followUp"`), answer `{ placed: true }`.
- **Mapping the CLI's JSON** (`cli-result.ts`, pure, unit-tested over sample outputs):
  - `annotate`: Plannotator's export: `{ annotations: [{ quote/originalText, text, … }] }` grouped by file — the file the
    command annotated → one row `{ targetKind: "file", file: { path }, comments: [{ quote, text }] }`; a free-form
    note (if the result has one) → `note`.
  - `review --json`: a decision record (`{ decision: "approve" | "changes", feedback/notes }`) → a row
    `{ targetKind: "change", change: { path?, side, from, to } }` per commented file if the record carries them, else
    a single `note` carrying the decision's words (the annotate-last text's `### Final note`), so the agent reads the
    reviewer's decision; "approve" with no words → `note: "Approved"`.
  Unknown shapes are kept verbatim in `note` (cut to the comment bound) rather than dropped.
- **The setting**: `browserButton` preference (bool, default true); off → the button draws nothing.

## Risks / Trade-offs

- [The CLI blocks until the person submits] → the remote call stays open (the page shows the press in flight); leaving
  the page aborts the call and stops the CLI process.
- [A remote machine's CLI cannot open the person's browser] → the CLI prints the URL; the page shows what the server
  answered. Not solved here (the CLI's `--tailscale`/`--cloudflare-access` are the CLI's own options).
- [The CLI's `--json` shape is Plannotator's own] → one mapping module + tests; unknown shapes kept in the note, never
  dropped.

## Migration Plan

None: a new button and a new remote; the setting off removes the button. No stored data changes.
