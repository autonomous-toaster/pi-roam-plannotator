# Proposal

## Why

Some people want the **vanilla Plannotator** — the standalone browser UI of the `plannotator` CLI (`plannotator review`,
`plannotator annotate <path>`) — started from the chat: type `/plannotator-review` for the session's changes, or
`/plannotator-annotate <path>` for a file, and get what they wrote there back in the conversation.

It must not cost a turn: the slash command runs Plannotator **itself** (the plugin's own server code runs the CLI on the
session's machine), not an agent asked to run it. Prompt templates are the wrong shape here — a template reaches the
agent as a message, so the agent would run the CLI, and the plugin would have to install template files into the
person's prompts folder; neither is what a slash command should be.

Pi Roam has no way for a plugin to add a composer `/` command today: `/compact` is hardwired in the transcript plugin's
composer, and everything else on `/` is prompt templates. This proposal adds the missing piece (a small registry in the
transcript plugin, mirroring `composerPart`) and builds the two commands on it.

## What Changes

- **Pi Roam's transcript plugin (upstream, small): a composer command registry.** A plugin registers a `/` command with
  its name, description and completion; the composer offers it in the `/` list beside `/compact`; at send, a message
  that is the command (`/name args`) runs the command's handler instead of going to the agent — the same place the
  composer checks `/compact` today. A command's handler is page code: it does its work and returns; nothing is sent to
  the agent.
- **`/plannotator-review`** — the plugin's command: asks its server to run `plannotator review --json` in the
  conversation's folder on the conversation's machine. The CLI opens the vanilla Plannotator review UI in the browser
  and, on submit, prints the review's result (decision and notes); the server then places it in the conversation as the
  person's message.
- **`/plannotator-annotate <path>`** — the same, running `plannotator annotate "<path>" --json` on the file (or folder,
  or URL) at `path` (relative to the conversation's folder, or absolute); the path is **completed** from the files where
  the conversation works, as the `@` file completion does.
- **The result comes in as the person's message**: the plugin's `toaster.plannotator.comments` entry (the
  annotate-last text: `# Message Annotations`, each remark's target, quote and note, the final note last, the closing
  "Please address the annotation feedback above."), placed with the person's own `send` right checked, exactly as the
  in-place Annotations panel's send does — so the transcript draws it and the agent reads it like any annotation
  feedback. No agent turn is spent running Plannotator.
- **What happens when things are missing**: the CLI is not on the conversation's machine → the conversation says so
  and nothing opens; the path names no file → a message says so; the CLI exits without a result (the person closed the
  window) → nothing is placed, the page says so.
- **A setting** (on by default) turns the two commands off; off, they are not offered and sending them reaches the
  agent as plain text (as an unknown slash text does today).
- The in-place flow (toolbar, highlights, Annotations panel) is untouched.

## Capabilities

### New Capabilities

- `plannotator-slash-commands`: the two composer `/` commands that run the vanilla Plannotator CLI from the plugin's
  server on the session's machine and place the result in the conversation as the person's annotation message.

### Modified Capabilities

<!-- none: the transcript's composer commands live in Pi Roam (upstream), not in a capability of this repo -->

## Impact

- **Upstream, Pi Roam's transcript plugin** (`@earendil-works/pi-roam`, `plugins/transcript/`): a `composerCommand`
  registry (like `composerPart`: `{ name, title, hint?, keys?, source? (the `/` completion), run(said, ctx) }`), the
  composer's `/` list and its `send` checking it beside `compactAsked`; the `/` completion for a command reuses the
  existing `suggestions` `text` source shape (one source offering the command's own items — the path completion is the
  plugin's source, keyed by the command name). Documented in `docs/sessions.md` and `target-api.md`; tested there.
- **This repo** (`plannotator/`):
  - `contract.ts`: a new remote on the plugin's server, `AnnotateRun` (or methods on `AnnotateSend`): `review({ session,
    conversation })` and `annotate({ session, conversation, path })` — each runs the CLI on the conversation's machine
    (the plugin's server reaches it through `pi.environments`' `reachMachine` for the conversation's location, in the
    conversation's folder), waits for its JSON, places the `toaster.plannotator.comments` entry as the calling person
    (their `send` right checked as `AnnotateSend.send` does), and answers `{ placed, cancelled?, error? }`.
  - `server.ts`: running the CLI (`plannotator review --json`, `plannotator annotate <path> --json`) in the location's
    `ExecutionEnv` (`exec` with the folder as cwd), reading its stdout JSON, mapping it to `AnswerCommentsData`
    (targets: a file → `file: {path}`; a review's diff → `change: {path, side, from, to}`; the review decision → the
    final note), and the existing `commentsText` + `SessionControl.send` placement.
  - `web.tsx`: the two composer commands registered with the transcript plugin's new registry — `/plannotator-review`
    and `/plannotator-annotate` — with the path completion source (the `@` file source's shape: `Files.search` on the
    conversation's place) and handlers calling the new remote through `useAction`.
  - `preferences.ts`, `preferences.web.tsx`: `slashCommands` (on by default).
  - `plugin.json`: `requires` gains nothing new (the environments contract is a type import; `pi.environments` is a
    built-in).
- The `plannotator` CLI must be installed on the session's machine (`plannotator` on PATH); the plugin finds it with the
  machine's `which`/`command -v` in the same env, and says so when it is not there.
