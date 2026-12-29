# Proposal

## Why

Some people want the **vanilla Plannotator** — the standalone browser UI of the `plannotator` CLI (`plannotator review`,
`plannotator annotate <path>`) — started from the chat: review the session's current changes, or annotate a file or a
folder of documents, and get what they wrote there back in the conversation.

It must not cost a turn: the plugin's own server runs the CLI — not an agent asked to do it. And it must not touch
Pi Roam: the composer offers no way for a plugin to add a `/` command that runs without the agent (`/compact` is
hardwired, everything else on `/` is prompt templates that reach the agent), and changing the composer is upstream work
we are not doing.

So the entry point is what Pi Roam already lets a plugin add to the composer in the page: a **button beside Send**
(`composerPart`, slot `controls`), the same mechanism a plugin uses for any composer button. It opens a small menu —
**Review current changes**, **Annotate a file…**, **Annotate a folder…** — and the rest happens in the plugin's server:
the CLI runs on the conversation's machine, the browser opens there, and the result lands in the chat as the person's
annotation message.

## What Changes

- **A Plannotator button in the composer beside Send** (visible in a session's composer when the conversation is
  known and the setting is on). Pressing it opens a small menu:
  - **Review current changes** → the vanilla Plannotator review UI on the conversation's folder;
  - **Annotate a file…** → the File pane's file picker (the plugin's own sheet, `pi.files`' `FilePicker`) to choose a
    file where the conversation works, then the annotate UI on it;
  - **Annotate a folder…** → the File pane's folder picker (`pi.files`' `FolderPicker`) to choose a folder, then the
    annotate UI on that folder (Plannotator annotates a folder of documents: `plannotator annotate <folder>`).
- **The plugin's server runs the CLI itself.** A new remote on the plugin's server (`AnnotateRun`): `review({
  session, conversation })` and `annotate({ session, conversation, path })` (a file or a folder; the CLI tells them apart).
  It reads where the conversation works, reaches that machine's environment at that folder (`pi.environments`), runs
  `plannotator review --json` or `plannotator annotate "<path>" --json` there (the CLI opens the browser on that machine
  and blocks until the person submits, then prints its JSON), and answers `{ placed }` or why not (not installed, no
  such path, closed without submitting, refused).
- **The run is not cut when the page goes.** The CLI runs on the server, not inside the page's call: leaving the
  session's view (or reloading the page) aborts the wait but not the run; when the person submits in the browser the
  result is still placed in the conversation.
- **The result comes into the chat as the person's message.** The CLI's `--json` result carries the person's words as
  its `feedback` text (Plannotator's own export for the annotations; a review's decision and notes) — that text, and a
  decision with no words ("Approved"), is placed as the plugin's `toaster.plannotator.comments` entry authored by the
  person (their `send` right checked), and the agent's message text is the feedback itself; the transcript draws it and
  the agent reads it like any annotation feedback. No agent turn is spent.
- **What goes wrong is said**: the CLI is not installed on the conversation's machine → the page says so, nothing
  opens; the picked path names no file or folder → said; the person closes Plannotator without submitting → nothing is
  placed and the page says it was cancelled; a person who may not send to the session's agent → refused.
- **A setting** (on by default) shows or hides the button.
- The in-place flow (toolbar, highlights, Annotations panel) is untouched.

## Capabilities

### New Capabilities

- `plannotator-browser-commands`: the composer's Plannotator button — review the conversation's current changes, or
  annotate a picked file or folder, with the vanilla Plannotator CLI run by the plugin's server on the conversation's
  machine, its result placed in the conversation as the person's annotation message.

### Modified Capabilities

<!-- none -->

## Impact

- **No upstream change**: only `composerPart` (slot `controls`), `FilePicker`/`FolderPicker`, `pi.environments`'
  `reachMachine`, `pi.sessions`' location and `SessionControl.send` — all existing contracts.
- This repo (`plannotator/`):
  - `contract.ts`: `AnnotateRun` remote — `review({session, conversation})`, `annotate({session, conversation,
    path})`, answering `{ placed: true } | { placed: false; cancelled?: true; error?: "notInstalled" | "noPath" |
    "nothingToSend" }`.
  - `server.ts`: reading the conversation's location, `reachMachine` at the folder, checking `plannotator` on PATH,
    running the CLI with the folder as cwd, reading its `--json`, and placing the entry via `commentsText` +
    `SessionControl.send` as the calling person (send right checked as `AnnotateSend.send` does).
  - `cli-result.ts`: the CLI's JSON shapes → the message text (`feedback`; a decision with no words; cancelled when
    `exit`), with unit tests over sample outputs.
  - `web.tsx`: the composer button `controls` part and its menu (Review current changes / Annotate a file… / Annotate a
    folder… → the `FilePicker` / `FolderPicker` sheet), calling `AnnotateRun` through `useAction`; the outcome said next
    to the button.
  - `preferences.ts`, `preferences.web.tsx`: the button's setting.
- The `plannotator` CLI must be installed on the session's machine; found on PATH in the machine's environment, and
  said so when it is not there.
