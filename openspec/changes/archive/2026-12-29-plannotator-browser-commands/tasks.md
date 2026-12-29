# Tasks

## 1. The server run

- [x] 1.1 `contract.ts`: the `AnnotateRun` remote (`review({session, conversation})`, `annotate({session, conversation,
  path})`) answering `{ placed: true } | { placed: false; cancelled?: true; error?: "notInstalled" | "noPath" |
  "nothingToSend" }`; admission: a person with `send` on the session's agent (as `AnnotateSend.send`), held until
  placement.
- [x] 1.2 `server.ts`: read the conversation's location (`pi.sessions`), `reachMachine` the machine's `ExecutionEnv` at
  the folder (`pi.environments`), check `plannotator` on PATH there, check the path exists (a file or a folder) for
  `annotate`, run `plannotator review --json` / `annotate <path> --json` with the folder as cwd **detached from the
  call** (`awaitWithContext(done, ctx)` so leaving the page does not kill it), and place the entry via
  `SessionControl.send` as the calling person (request id `annotate-run:<conversation>:<uuid>`).
- [x] 1.3 `cli-result.ts`: the CLI's JSON → the message text (`annotate`: `feedback`, `exit` → cancelled,
  `nothingToSend`/empty → nothing to send; `review`: `approved` with no `feedback` → "Approved", `feedback` otherwise,
  `exit` → cancelled) with unit tests over sample outputs; an unknown shape kept as the raw text.

## 2. The composer button

- [x] 2.1 `web.tsx`: `composerPart` slot `controls` (part `toaster.plannotator.browser`): a button beside Send that
  opens a menu — "Review current changes", "Annotate a file…" (`FilePicker` sheet), "Annotate a folder…"
  (`FolderPicker` sheet) — at the conversation's location; each runs `AnnotateRun` through `useAction(...).overlap`;
  the outcome shown next to the button (not installed, path gone, cancelled, refused).
- [x] 2.2 Hide the button without a known conversation or when the setting is off; `preferences.ts` +
  `preferences.web.tsx`: the setting (default on) and its row.

## 3. Checks

- [x] 3.1 `tsc -p .`, `npm test`, `pi-roam plugin check .` pass.
- [x] 3.2 `pi-roam apply`; in the running Pi: the button sits beside Send; "Review current changes" opens the vanilla
  review UI in the browser and the result lands in the chat as the person's message (and survives leaving the view);
  "Annotate a file…" and "Annotate a folder…" pick and land the result.
- [x] 3.3 Update `plannotator/README.md` (the composer button, its three items, the setting, the CLI on the session's
  machine).

## 4. Non-blocking, several runs at once

- [x] 4.1 The button is never disabled by a run in flight; each press runs `useAction(...).overlap` independently
  and several may be in flight at once (a count of runs, not one state); the "Plannotator is open in your browser…" line
  is removed; the outcome (placed / cancelled / not installed / no path / nothing to send / failed) is said after the
  run, never blocking the next press.
- [x] 4.2 Verify in the running Pi: two runs started back to back (review, then annotate a file) are both open and
  each result lands in the chat.
