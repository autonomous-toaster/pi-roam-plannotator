# pi-roam-plannotator

Plannotator for Pi Roam: select text in a session's transcript, comment on it with Plannotator's own UI
(`@plannotator/ui`, `@plannotator/core`), and send the remarks to the session's agent — in place, no browser tab.

- `plannotator/` — the plugin (`toaster.plannotator`, title "Plannotator"). See its `README.md`.
- Annotate the chat (done), annotate a file in the File pane's viewer, review over `pi.vcs` diffs (phase 3). Plannotator's
  Inbox is out of scope.

```sh
cd plannotator
tsc -p .                                              # typecheck
pi-roam plugin check .                                # Pi Roam checks
pi-roam plugin install "$(pwd)" --yes && pi-roam apply   # load into the running Pi, then reload the page
```

After a `package.json` change: `pi-roam restart`.
