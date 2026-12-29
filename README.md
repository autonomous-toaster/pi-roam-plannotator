# pi-roam-plannotator

Plannotator for Pi Roam: select text in a session's transcript, in a file shown by the plugin's viewer, or on the
lines of a change's diff, annotate it with Plannotator's own UI (`@plannotator/ui`, `@plannotator/core`), and send
the annotations to the session's agent — in place, no browser tab.

![An annotated answer: coloured highlights on the selected words and the Annotations panel below it](plannotator/docs/annotated-answer.png)

- `plannotator/` — the plugin (`toaster.plannotator`, title "Plannotator"). See its `README.md` (screenshots, what
  it does, the files).
- Transcript rows, a **Plannotate** file viewer (Markdown, in the File pane) and changes' diffs (`pi.vcs`); unsent
  annotations highlighted in their quick label's colour; an **Annotations** side panel that reveals the words on a
  click; Send Feedback with an optional final note. Plannotator's Inbox is out of scope.
- The specs live in `openspec/specs/` (`remark-display`, `remark-send`, `annotations-panel`, `file-annotate`,
  `change-review`); archived changes in `openspec/changes/archive/`.

```sh
cd plannotator
tsc -p .                                              # typecheck
npm test                                              # the pure helpers (quote finding, colours, target keys)
pi-roam plugin check .                                # Pi Roam checks
pi-roam plugin install "$(pwd)" --yes && pi-roam apply   # load into the running Pi, then reload the page
```

After a `package.json` change: `pi-roam restart`.
