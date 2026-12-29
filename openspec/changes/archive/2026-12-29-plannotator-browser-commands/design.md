# Design

## Context

See `proposal.md` — Why, and the spec for behaviour. What exists:

- Pi Roam's composer accepts a plugin button: `composerPart(self, { slot: "controls", part, component })`
  (`ComposerButtonProps` gives `where: MentionWhere` — `workspace`, and in a session `session`/`conversation`). There is
  no plugin-facing `/` command (prompt templates reach the agent; `/compact` is hardwired).
- `pi.files`' `FilePicker` and `FolderPicker` (`PickerProps { workspace, machine, start?, onPick, onClose }`) draw a
  machine's files/folders in a sheet, rendered by the caller while its `useSheet` is open.
- `pi.sessions`: a conversation's location (machine + folder) — what `pi.files` and `pi.vcs` read on the server.
- `pi.environments`' server contract: `MachineConnections` (registry) + `reachMachine(things, keep.value, workspace,
  machine, ctx)` → a `MachineHost` whose `env: ExecutionEnv` has `exec(command, { cwd, onOutput }, ctx)` (abort kills
  the process), and the file-system calls (`stat`, `exists`) for a path.
- `ExecutionEnv.exec` runs with `cwd`, streams output through `onOutput`, and resolves `{ exitCode }`.
- The plugin's server: `AnnotateSend.send` places the `toaster.plannotator.comments` entry as the calling person
  (their `send` right checked; `SessionAccess` held until placement) via `commentsText` + `SessionControl.send`.
- `awaitWithContext(promise, ctx)`: waits until the promise settles or the context aborts (the abort rejects the wait
  only — the work goes on).
- The vanilla CLI `--json` shapes (Plannotator's own, from its pi-extension's outcome types): `annotate` →
  `{ feedback: string, exit?: boolean, approved?: boolean, nothingToSend?: boolean }`; `review` →
  `{ approved: boolean, feedback?: string, exit?: boolean }`. `feedback` is Plannotator's exported text for the
  annotations (or the review note); `exit: true` means the person closed the window without submitting.

## Goals / Non-Goals

**Goals**

- A composer button beside Send offering **Review current changes**, **Annotate a file…**, **Annotate a folder…**;
  each runs the vanilla CLI from the plugin's server on the conversation's machine in its folder and places the result
  as the person's annotation message; no agent turn; no upstream change; the run survives the page leaving.

**Non-Goals**

- Slash commands (need an upstream composer-command registry; not touching Pi Roam).
- Running the CLI anywhere but the conversation's machine.

## Decisions

- **The button** (`composerPart` slot `controls`, part `toaster.plannotator.browser`): an Elanor `IconButton` beside
  Send; nothing when `where.session`/`where.conversation` is unknown or the setting is off. A press opens a `Menu`
  with three items: "Review current changes" → `run.review({session, conversation})`; "Annotate a file…" → the
  `FilePicker` sheet (`machine`/`start` from `useConversationLocation(session, conversation)`) → `run.annotate({…,
  path})`; "Annotate a folder…" → the `FolderPicker` sheet → the same `annotate({…, path})` (the CLI takes a file or a
  folder). Each call is `useAction(held).overlap` on `AnnotateRun`; the button shows the call in flight and its outcome
  (not installed, path gone, cancelled, refused) as a line beside it (`data-toaster-plannotator-run-state`).
- **`AnnotateRun`** (`contract.ts`, remote `plannotatorPlugin.remote("run", { params: { session } })`):
  - `review({ session, conversation })`, `annotate({ session, conversation, path })` →
    `{ placed: true } | { placed: false, cancelled?: true, error?: "notInstalled" | "noPath" | "nothingToSend" }`.
  - Admission: a person present in the session with `send` on the session's agent — the checks `AnnotateSend.send`
    makes (the `SessionAccess` held until placement; the right withdrawn meanwhile → refused).
- **The server run** (`server.ts`), in the remote method:
  1. Read the conversation's location (`pi.sessions`); none → refuse (`invalid`: the conversation works nowhere).
  2. `reachMachine(things, keep.value, session, machine, ctx)` → `host.env` at `folder`.
  3. `env.exec("command -v plannotator", { cwd: folder }, ctx)`: non-zero → `{ placed: false, error: "notInstalled" }`.
  4. For `annotate`: check `path` (absolute as given; relative joined to `folder`) with the env's file system
     — for a file a regular file, for a folder a directory; none → `{ placed: false, error: "noPath" }`.
  5. Start the CLI **detached from the call**: `const done = env.exec(["plannotator", kind, …], { cwd: folder,
     onOutput: … }, background)` where `background` is a context that aborts only when the Pi stops (not the call's
     context); collect stdout. Then `await awaitWithContext(done, ctx)`: the call answers when the CLI finishes; if the
     page leaves meanwhile the wait rejects (the response is dropped) and **the run goes on**.
  6. Parse stdout as JSON (`cli-result.ts`): `exit: true` → `{ placed: false, cancelled: true }`;
     `nothingToSend: true` or empty feedback → `{ placed: false, error: "nothingToSend" }`;
     otherwise the message text (below).
  7. Place: `commentsText({ note: text })` as the message text? — see the next decision.
- **The message text.** The CLI's `feedback` is Plannotator's own exported feedback text — the vanilla result the
  person asked to inject; the plugin does not reformat it into per-remark sections. It is placed as the entry's
  `note`: `data = { note: text }` (the transcript's `AnswerCommentsBody` draws the note block) and the input's `text`
  is `commentsText({ note: text })` — the annotate-last envelope (`# Message Annotations`, `### Final note` with the
  feedback quoted, the closing request) — cut to `SAID_MAX`, refused past it. A review `approved: true` with no
  `feedback` → text "Approved"; a review with `feedback` → the feedback. Placement as `AnnotateSend.send` does:
  author the calling person, `whenBusy: "followUp"`, request id `annotate-run:<conversation>:<uuid>`.
- **The setting**: `browserButton` preference (bool, default true).

## Risks / Trade-offs

- [The CLI blocks until the person submits] → the call waits (button in flight); if the page leaves, the run goes on
  and the entry lands when the person submits. No cancel button in v1: closing the Plannotator tab ends the CLI with
  `exit: true`, nothing placed.
- [A remote machine's CLI cannot open the person's browser] → the CLI prints the URL on its stdout/stderr; the page
  shows what the server answered. `--tailscale`/`--cloudflare-access` remain the CLI's own options. Not solved here.
- [The CLI's `--json` shape is Plannotator's own] → one mapping module + tests; an unrecognised shape is still placed as
  the raw text rather than dropped.
- [A detached run outlives its call] → the run holds the person's `SessionAccess` until placement (the same as
  `AnnotateSend.send`), so a withdrawn right stops it.

## Migration Plan

None: a new button and a new remote; the setting off removes the button. No stored data changes.
