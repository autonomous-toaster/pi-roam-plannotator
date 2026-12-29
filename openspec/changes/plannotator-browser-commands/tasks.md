# Tasks

## 1. The server run

- [ ] 1.1 `contract.ts`: the `AnnotateRun` remote (`review({session, conversation})`, `annotate({session, conversation,
  path})`) answering `{ placed: true } | { placed: false; cancelled?: true; error?: "notInstalled" | "noFile" }`;
  admission: a person with `send` on the session's agent (as `AnnotateSend.send`).
- [ ] 1.2 `server.ts`: read the conversation's location (`pi.sessions`), `reachMachine` the machine's `ExecutionEnv`
  at the folder (`pi.environments`), check `plannotator` on PATH there, check the path exists for `annotate`, run
  `plannotator review --json` / `annotate <path> --json` with the folder as cwd (abort stops the process), and place the
  entry via `commentsText` + `SessionControl.send` as the calling person (request id `annotate-run:<conversation>:<uuid>`).
- [ ] 1.3 `cli-result.ts`: map the CLI's JSON to `AnswerCommentsData` (annotate: the annotations → a `file` row + note;
  review: the decision → a `change` row or the `note`; unknown shapes kept in the note) with unit tests over sample
  outputs.

## 2. The composer button

- [ ] 2.1 `web.tsx`: `composerPart` slot `controls` (part `toaster.plannotator.browser`): a button beside Send that
  opens a menu — "Review current changes" and "Annotate a file…" (the `FilePicker` sheet at the conversation's
  location); each runs `AnnotateRun` through `useAction(...).overlap`; the outcome shown next to the button.
- [ ] 2.2 Hide the button without a known conversation or when the setting is off; `preferences.ts` +
  `preferences.web.tsx`: the setting (default on) and its row.

## 3. Checks

- [ ] 3.1 `tsc -p .`, `npm test`, `pi-roam plugin check .` pass.
- [ ] 3.2 `pi-roam apply`; in the running Pi: the button sits beside Send; "Review current changes" opens the vanilla
  review UI in the browser and the result lands in the chat as the person's message; "Annotate a file…" picks a file,
  opens annotate and lands the result.
- [ ] 3.3 Update `plannotator/README.md` (the composer button, the setting, the CLI on the session's machine).
