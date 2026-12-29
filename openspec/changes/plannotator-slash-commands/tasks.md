# Tasks

## 1. Pi Roam's composer command registry (upstream, `@earendil-works/pi-roam`)

- [ ] 1.1 In the transcript plugin: a `ComposerCommands` registry (`composerCommand(self, command)`), the
  `ComposerCommand` type (`name`, `title`, `hint?`, `completes?`, `run(args, where, ctx)`), and the composer's `/` list
  merging the commands beside `/compact` (each its own group, a name colliding with a template winning over it, a
  `/compact` collision reported).
- [ ] 1.2 The composer's `send`: a message whose said text is `/name args` (the `compactAsked` regex shape, the first
  word) for a registered command runs `run(args, where, ctx)` instead of submitting; a handler's failure is shown above
  the field as a refused send is. Tests in the transcript plugin (a fake command runs, the agent receives nothing; the
  `/` list shows it).
- [ ] 1.3 Document it (`docs/sessions.md` "Commands and keys"/composer, `target-api.md` §18 `ComposerParts` beside),
  release the Pi Roam build the plugin's `requires` can name.

## 2. The plugin's server run

- [ ] 2.1 `contract.ts`: the `AnnotateRun` remote (`review({session, conversation})`, `annotate({session, conversation,
  path})`) answering `{ placed: boolean; cancelled?: true; error?: "notInstalled" | "noFile" }`; admission: a person with
  `send` on the session's agent (as `AnnotateSend.send`).
- [ ] 2.2 `server.ts`: read the conversation's location (`pi.sessions`), reach the machine's `ExecutionEnv` at the
  folder (`pi.environments`' `reachMachine`), check `plannotator` on PATH there; run `plannotator review --json` /
  `annotate <path> --json` with the folder as cwd (abort stops the process); check the path exists in the env for
  `annotate` before running.
- [ ] 2.3 `cli-result.ts`: map the CLI's JSON to `AnswerCommentsData` (annotate: annotations → `file`/`change` targets +
  the note; review: the decision → the note) with unit tests over sample outputs; place the entry through
  `commentsText` + `SessionControl.send` as the calling person (request id `annotate-cli:<conversation>:<uuid>`).

## 3. The plugin's composer commands

- [ ] 3.1 `web.tsx`: register `/plannotator-review` and `/plannotator-annotate` with the registry (when the
  `slashCommands` preference is on and inside a session with a known conversation), their `run` calling `AnnotateRun`
  through `useAction` (`overlap`), and show their outcome above the field (not installed, no file, cancelled).
- [ ] 3.2 The path completion: `completes` source answering `Files.search` items for the text after
  `/plannotator-annotate ` (the conversation's place via `useFilesStart`), each inserting the path; unit-testable query
  parsing.
- [ ] 3.3 `preferences.ts`, `preferences.web.tsx`: the `slashCommands` setting (default on) and its settings row.

## 4. Checks

- [ ] 4.1 `tsc -p .`, `npm test`, `pi-roam plugin check .` pass; the upstream tests pass too.
- [ ] 4.2 `pi-roam apply`; in the running Pi: `/plannotator` lists both commands, `/plannotator-annotate <Tab>` completes
  a file, sending `/plannotator-review` opens the vanilla review UI in the browser and the result lands in the chat as
  the person's message, with no agent turn; `/plannotator-annotate <path>` does the same for a file.
- [ ] 4.3 Update `plannotator/README.md` (the two slash commands, the setting, the CLI requirement on the session's
  machine).
