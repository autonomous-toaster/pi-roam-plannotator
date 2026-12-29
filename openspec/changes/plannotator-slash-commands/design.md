# Design

## Context

See `proposal.md` — Why, and the spec for behaviour. What exists:

- Pi Roam's composer `/` list comes from two places: **prompt templates** (markdown files in `~/.config/pi/prompts` and
  the working folder's `.pi/prompts`; a message that starts `/name args` reaches the agent already filled in, `$1`,
  `$ARGUMENTS` substituted) and **plugin-contributed `suggestions`** (`composerPart` with `trigger: {character: "/",
  position: "start"}`, `completes: {kind: "text", source}` — `/compact` does this). There is no generic plugin
  "slash command" that runs client-side at send: `/compact` is hardwired in the composer.
- The plugin (`toaster.plannotator`): a page facet (`web.tsx`, `annotate.tsx`…) and a server facet (`server.ts`,
  `AnnotateSend` remote, `SessionControl.send` to place the `toaster.plannotator.comments` entry). No worker facet yet.
- The vanilla Plannotator CLI (`plannotator review`, `plannotator annotate <path>`, both `--json`) opens the browser on
  the machine it runs on and prints one JSON result on submit. Pi Roam's agents have a terminal (coding tools) on the
  conversation's machine.
- `pi.files`'s `Files.search` (via `useHeld(Files, {workspace, machine})`) is how the composer's `@` file source finds
  files where the conversation works.

## Goals / Non-Goals

**Goals**

- `/plannotator-review` and `/plannotator-annotate <path>` in the composer's `/` list, the path completed from the
  conversation's files; sending one runs the vanilla CLI on the conversation's machine (browser opens there) and the
  result comes back as the person's `toaster.plannotator.comments` message.
- Keep the in-place flow untouched.
- No new npm dependency; reuse Pi Roam's prompt templates and `composerPart`.

**Non-Goals**

- A client-side command hook (Pi Roam has none): the command is a prompt template the agent acts on.
- Replacing the in-place Annotations panel; the slash commands are an extra, vanilla-Plannotator route.
- Running the CLI on a machine other than the conversation's.

## Decisions

- **Slash commands = prompt templates the plugin installs.** The plugin's server facet writes two markdown templates
  into the Pi's user prompts folder (`~/.config/pi/prompts/plannotator-review.md`,
  `plannotator-annotate.md`) when its `slashCommands` preference/switch is on (default on; written at start/apply, removed
  when turned off; the templates carry a sentinel comment line so the plugin only rewrites/removes its own files), and
  the plugin's page facet contributes the matching `/` entries in the composer (`composerPart` `suggestions`, a text
  source listing `/plannotator-review` and `/plannotator-annotate ` while the query matches them) — so the entries show
  the moment the person types `/plannotator`, with a `hint` and `argument-hint`, independent of whether the templates
  landed. The template body is the instructions for the agent: run the CLI, read its JSON, call the plugin's inject tool.
- **Path completion** (`/plannotator-annotate <path>`): the text source receives the whole query after `/` (e.g.
  `plannotator-annotate do`); when it starts `plannotator-annotate `, the source holds `Files {workspace, machine}` for
  the conversation's place and calls `search({folder, query: rest})`, answering file items whose `insert` is
  `/plannotator-annotate <path> ` (the `@` source's shape, `TextItem`). Outside a conversation (a start screen) the
  start's place is used (as `pi.files`'s `useFilesStart` does). No match: nothing listed.
- **The agent runs the CLI.** The template instructs: in the conversation's folder, run
  `plannotator review --json` (or `plannotator annotate "<path>" --json`) with the terminal tool; it opens the
  browser and blocks until the person submits; then take the JSON and call the plugin's tool
  `toaster.plannotator.inject` with it. Missing CLI: the terminal says `command not found`, the agent says so in the
  chat and stops. (The review's `--json` result is a decision record; the annotate's is the annotation feedback in
  Plannotator's export shape.)
- **Injection = a worker-facet agent tool `toaster.plannotator.inject`.** A new worker facet provides the tool (behind
  code mode, as `pi.vcs.tools` does): it takes the CLI's JSON result (validated), maps it to the plugin's
  `AnswerCommentsData` (a file → `{targetKind: "file", file: {path}}`; a change/diff → `{targetKind: "change",
  change: {…}}`; a review decision → the final `note`), and places the `toaster.plannotator.comments` entry through the
  server's own path (the same `commentsText` + `SessionControl.send` as `AnnotateSend.send`) so the transcript draws
  it and the agent reads it like the in-place send.
- **Who the message is from.** The entry is authored by the person whose slash command it was: the template message
  that started the turn (the worker reads its author from the open harness's input). The server checks that person's
  `send` right on the session's agent exactly as `AnnotateSend.send` does, and refuses the injection when it is not
  there (the tool answers the refusal's words, the agent says them). An injection that cannot name the person (the
  command came from someone not present, a system message) is refused rather than placed as the agent.
- **The setting**: a preference `slashCommands` (bool, default true) — turning it off removes the templates and the
  composer entries stop being offered.
- **Templates and applies.** The server writes the templates at its start and on each apply (they are files on the Pi's
  machine, not in the repo); the plugin's own copy is the source of truth (`messages.ts`/`templates.ts`).

## Risks / Trade-offs

- [The person's browser is opened by the CLI on the machine the conversation works on] → the Pi runs on the person's
  own machine in the common case; on a remote machine the CLI prints a URL (and `--tailscale`/`--cloudflare-access` are
  the CLI's own options) — the template can say the URL is printed if no browser opens there.
- [The agent's turn blocks while the person annotates] → the same as the Pi coding agent's Plannotator flow; the CLI
  `--gate`/`--json` wait for the submit.
- [Prompt templates are user-global (`~/.config/pi/prompts`)] → they apply to every session of that Pi (intended);
  turned off by the setting. A project-local copy is not needed.

## Migration Plan

None: new optional commands; turning the setting off removes the two template files. Existing in-place flow unchanged.
