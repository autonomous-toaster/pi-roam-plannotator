# Design

## Context

See `proposal.md` — Why, and the spec for behaviour. What exists today:

- Pi Roam's composer `/` list comes from prompt templates (markdown files on the machine, filled in at send by the
  worker, reaching the agent as a message) and plugin `composerPart` `suggestions` (completion items that insert
  text). `/compact` is the only client-side slash command and it is **hardwired** in the transcript plugin's composer:
  `compact-command.ts` (`compactAsked(parts)`) is checked in `session-composer.tsx`'s `send` before the message is
  submitted. There is no registry by which a plugin adds such a command; prompt templates and the `SlashRewrites`
  (mentions worker, rewrites text at send, cannot swallow the message) are the only `/` hooks, and neither runs
  client-side.
- The plugin (`toaster.plannotator`): page facet (`web.tsx`, `annotate.tsx`…) and server facet (`server.ts`: the
  `AnnotateSend` remote, `SessionControl.send` to place the `toaster.plannotator.comments` entry as the calling person
  with their `send` right checked; `commentsText`).
- The vanilla Plannotator CLI (`plannotator review --json`, `plannotator annotate <path> --json`) opens the browser on
  the machine it runs on and prints one JSON result on submit (it exits without one when closed).
- `pi.environments`' server contract: `reachMachine` (a machine's connection → an `ExecutionEnv` for a folder) — a server
  facet runs a command on a machine in a folder through it.
- `pi.files`' `Files.search` and `useFilesStart` are what the composer's `@` file completion uses.

## Goals / Non-Goals

**Goals**

- `/plannotator-review` and `/plannotator-annotate <path>` in the composer's `/` list, the path completed; sending one
  runs the CLI itself from the plugin's server on the conversation's machine (browser opens there) and places the
  result as the person's `toaster.plannotator.comments` message. No agent turn.
- The in-place flow untouched; no new npm dependency.

**Non-Goals**

- Prompt templates (they reach the agent, and would mean writing files into the person's prompts folder).
- Running the CLI on a machine other than the conversation's (the CLI opens that machine's browser; on a remote
  machine it prints a URL — the message can show it).
- Changing Pi Roam's hardwired `/compact`.

## Decisions

- **A composer command registry in Pi Roam's transcript plugin (upstream).** `composerCommand(self, command)` on the
  `ComposerCommands` registry (mirroring `ComposerParts`):
  ```ts
  type ComposerCommand = {
    readonly name: string;            // the `/name`
    readonly title: MessageData;      // shown in the `/` list
    readonly hint?: MessageData;
    readonly completes?: ComponentType<TextSourceProps>; // the `/` source for its arguments (path completion)
    readonly run: (args: string, where: MentionWhere, ctx: Context) => void | Promise<void>;
  };
  ```
  The composer's `/` list merges the registry's commands (each its own group, like `/compact`'s); at send, `said` as
  `/name args` (the same regex shape as `/compact`'s, the first whitespace-delimited word) is matched against the
  registry before `compactAsked`; the handler runs with the rest of the text as `args` and the send is not submitted.
  A handler that fails puts its refusal above the field (the composer's refused-send path). A registry entry whose name
  collides with a template: the command wins (the template is not offered for that name); with `/compact`: reported.
- **The plugin's commands** (`web.tsx`, `web-plugin`-made names `toaster.plannotator.review`, `…annotate`):
  - `/plannotator-review`: `run` calls the new remote `review({ session, conversation })` through `useAction`;
  - `/plannotator-annotate`: `run` calls `annotate({ session, conversation, path: args.trim() })`; its `completes` is a
    `TextSourceProps` source: while the query (the text after `/`) starts `plannotator-annotate `, it holds
    `Files {workspace, machine}` for the conversation's place (`useFilesStart`/`useConversationLocation`, as the `@`
    source does) and answers `Files.search({folder, query: rest})` items, each `insert: '/plannotator-annotate <path> '`
    (the `@` source's `TextItem` shape).
  - The commands are offered only when the setting `slashCommands` is on and inside a session whose conversation is known.
- **The server's run** (`contract.ts` remote `AnnotateRun`, `server.ts`):
  - `review({session, conversation})` and `annotate({session, conversation, path})` — admission: a person present in the
    session; the person must have `send` on the session's agent (checked as `AnnotateSend.send` does, held until the
    entry is placed).
  - It reads the conversation's location (machine + folder, `pi.sessions`' location the server already resolves), gets
    the machine's `ExecutionEnv` at the folder (`pi.environments`' `reachMachine`), checks the CLI is on PATH in that env
    (`command -v plannotator`), and runs `plannotator review --json` (or `annotate <path> --json`) with the folder as
    cwd. The CLI opens the browser there and blocks; the call waits (no timeout of its own; the call's abort cancels
    the CLI's process).
  - On stdout JSON: map it to `AnswerCommentsData` — `annotate`'s result is Plannotator's annotation feedback (the
    exported Markdown/JSON: each annotation's quote and text, grouped by block/file) → `rows` with a `file` target (or
    `change` for a diff), `note` for a free-form note; `review --json`'s result is a decision record (approve / request
    changes) with an optional note → `note` — and place the `toaster.plannotator.comments` entry through the same
    `commentsText` + `SessionControl.send` as `AnnotateSend.send` (author = the calling person, request id
    `annotate-cli:<conversation>:<uuid>`), answering `{ placed: true }`.
  - Non-zero exit / empty stdout: the CLI was closed without submitting → `{ placed: false, cancelled: true }`; the
    page says so above the field. Missing CLI → `{ placed: false, error: "notInstalled" }` → "Plannotator is not
    installed on this machine."; a path that names no file → the server checks the path in the env (`stat`) before
    running and answers `{ placed: false, error: "noFile" }`.
- **Why the server and not the page:** the CLI must run where the conversation works (the machine's env, its folder);
  the page cannot execute a command there and cannot place an entry as the person. The server already does both for the
  in-place send.
- **The setting**: `slashCommands` preference (bool, default true); off, the commands are not registered.

## Risks / Trade-offs

- [The CLI blocks until the person submits] → the remote call is long-lived (the page shows the command running in the
  composer, like a send); navigating away aborts the call and stops the CLI process. In the page, the command's run is
  an `overlap` call so a second send is not refused but overlaps (the second opens its own UI).
- [A remote machine's CLI cannot open the person's browser] → the CLI prints the URL; the page shows what the remote
  answered (the JSON's `url` when the CLI gives one) so the person can open it. Not solved here.
- [Upstream change needed] → the proposal depends on a small addition to `@earendil-works/pi-roam`'s transcript plugin
  (`ComposerCommands` + the composer's check, ~55 lines; see the proposal's "Clarification"). The plugin half (the
  `AnnotateRun` remote, the CLI run, the result mapping, the path completion) is the same either way: if the registry
  cannot land first, the fallback is a composer `controls` button (beside Send) that runs the same remote — a
  `composerPart` slot that exists today — and the two switches to `/` commands when the registry is in.
- [Parsing Plannotator's JSON] → the CLI's `--json` output is its own contract; the mapping lives in one module
  (`cli-result.ts`) with unit tests over sample outputs.

## Migration Plan

None: new optional commands and a new remote; the setting off removes the commands. No stored data changes.
