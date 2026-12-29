# Proposal

## Why

The plugin annotates in place, inside Pi Roam's own transcript, file viewer and diff. Some people want the **vanilla
Plannotator** — the standalone browser UI (`plannotator review`, `plannotator annotate <path>`) — started from the
chat, the way the Pi coding agent's `/plannotator` commands do, and the result (the annotations or the decision)
brought back into the conversation.

Typing a shell command by hand (or asking the agent to run `plannotator`) is awkward: the person wants two slash
commands in the composer — **`/plannotator-review`** (review the current changes) and **`/plannotator-annotate <path>`**
(annotate a file), the path completed as they type — that open the vanilla Plannotator UI in their browser and inject
what they wrote there into the chat.

## What Changes

- **Two slash commands in Pi Roam's composer.** `/plannotator-review` and `/plannotator-annotate <path>` appear in the
  composer's `/` list, offered like the prompt templates and `/compact`:
  - `/plannotator-review` — review the session's current changes (the conversation's folder) in the vanilla
    Plannotator review UI in a browser;
  - `/plannotator-annotate <path>` — annotate the file (or folder, or URL) at `path`, relative to where the
    conversation works (an absolute path too), in the vanilla Plannotator annotate UI;
  - the path after `/plannotator-annotate ` is **completed** from the files where the conversation works (the same
    search the composer's `@` file completion uses), so a pick fills in the path.
- **Vanilla Plannotator, in a browser.** Sending the command makes the agent run the Plannotator CLI on the session's
  machine (`plannotator review --json` / `plannotator annotate <path> --json`), which opens the browser UI (the
  person's own browser, as the CLI does) and prints one JSON result when the person submits there.
- **The result is injected into the chat.** When the CLI answers, the agent places the annotations (or the decision)
  in the conversation as the person's message: the plugin's own `toaster.plannotator.comments` entry — the same
  annotate-last text the in-place flow sends (`# Message Annotations` → remarks per target → final note →
  `Please address the annotation feedback above.`) — so what the person wrote in Plannotator reaches the agent the
  way the in-place annotations do.
- **The commands are Pi Roam prompt templates the plugin installs.** Pi Roam's `/` list reads prompt templates from
  the machine's `~/.config/pi/prompts` (user) and the working folder's `.pi/prompts` (project). The plugin puts its
  two templates there (a setting to turn that off; written once and kept across applies), so the commands are
  available in every session of that Pi.
- **The plugin's own flow is untouched**: the in-place toolbar, highlights and Annotations panel stay; the slash
  commands are another way to annotate with the vanilla UI.

## Capabilities

### New Capabilities

- `plannotator-slash-commands`: the two `/` commands — `/plannotator-review` and `/plannotator-annotate <path>` —
  their completion, what they run (the vanilla Plannotator CLI on the conversation's machine, in a browser), and how
  the result comes back into the conversation as the person's `toaster.plannotator.comments` message.

### Modified Capabilities

<!-- none: the in-place annotation capabilities are unchanged -->

## Impact

- New module(s) in `plannotator/`: the two prompt templates' text (in `messages.ts`? the templates are markdown; the
  plugin writes them on the server at start/apply when the setting is on), the path completion (`composerPart` with
  `slot: "suggestions"`, `trigger: { character: "/", position: "start" }`, reading the files where the conversation
  works, like `pi.files`'s `@` source), and a setting `slashCommands` (on by default).
- `plannotator/server.ts` + a new worker facet: writing (and removing, when off) `~/.config/pi/prompts/plannotator-review.md`
  and `plannotator-annotate.md`, and an agent tool `toaster.plannotator.inject` the agent calls with the CLI's JSON
  result to place it as the person's `toaster.plannotator.comments` entry (via `SessionControl`, as the in-place send
  does).
- The agent's side: the template body tells the agent to run the CLI with its terminal tool and then call the plugin's
  inject tool.
- No change to the in-place flow, its contract's existing shapes, or the stored drafts.
- Requires the `plannotator` CLI on the session's machine (the vanilla Plannotator, the person's install); when it is
  not there, the command says so and nothing opens.
