# pi-roam-plannotator

Plannotator for Pi Roam: comment on anything a session's transcript shows — an answer, a person's message, the agent's
thinking, a tool call, a tool's result, another plugin's entry — and send the remarks to the session's agent, in place,
with Plannotator's own UI (`@plannotator/ui`, `@plannotator/core`). No second browser tab, no Plannotator process.

The plugin is `plannotator/` (name `toaster.plannotator`, title "Plannotator"; its `README.md` has the full story:
what it does, what is reused from Plannotator and Pi Roam, the files, how to try it, the known limits).

## Layout

- `plannotator/` — the plugin: `plugin.json` (name `toaster.plannotator`), source (`*.ts`, `*.tsx`), `package.json`
  (deps `@plannotator/ui`, `@plannotator/core`), `README.md`.
- `README.md` — this file.
- `.kata.toml` — the repo's work tracking (kata).

## Work on it

From this folder:

```sh
cd plannotator
npx tsc -p .                                         # typecheck
pi-roam plugin check .                               # Pi Roam's checks (no findings)
pi-roam plugin install "$(pwd)" --yes && pi-roam apply  # load it into the running Pi (or the Plugins page)
```

(`pi-roam` when the system node is older than 26.15.1: the runtime's own node —
`RT="$HOME/Library/Application Support/Pi/runtime/410596a0ea9e89c8034eba25e23471fa093b3c32d0902e969c7d1fda50d30cf6"`,
`"$RT/node/bin/node" "$RT/pi-roam/node_modules/@earendil-works/pi-roam/dist/pi-roam.js"`. After a change to
`package.json`, `pi-roam restart`.)

After an `apply`, reload the page: the plugin's page bundle is served by the running Pi.

## What is here

- **Annotate the chat** (done): Plannotator's selection toolbar, comment card and remark cards; remarks stacked under
  an answer and in a Remarks side panel; one global send (with an optional final note) of every remark in one message
  to the session's agent, in Plannotator's annotate-last text; settings for the theme (20 Plannotator themes) and the
  quick responses.
- **Annotate a file** (phase 2, not started): a read-only file view (via `pi.files`) reusing the same layer.
- **Review** (phase 3, not started): a review over `pi.vcs` diffs (hunk comments, Approve / Annotate / Dismiss),
  optionally bridging `plannotator review --json` decisions into the same store.
- Out of scope: the Plannotator Inbox.
