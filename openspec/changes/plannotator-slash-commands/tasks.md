# Tasks

## 1. The slash commands as templates

- [ ] 1.1 Add the two prompt templates' text (`plannotator-review.md`, `plannotator-annotate.md`) to the plugin: name,
  `description`, `argument-hint` (the path for annotate), body instructing the agent to run the vanilla Plannotator CLI
  on the conversation's machine (`plannotator review --json` / `plannotator annotate "$1" --json`), read its JSON, and
  call the plugin's inject tool; say what to do when the CLI is missing.
- [ ] 1.2 Server facet: write the templates into the Pi's user prompts folder (`~/.config/pi/prompts`) at start and on
  apply when the `slashCommands` preference is on (a sentinel line marks the plugin's files, so only they are written
  or removed); remove them when off.
- [ ] 1.3 Add the `slashCommands` preference (bool, default true) and its settings row (`preferences.ts`,
  `preferences.web.tsx`); turning it off removes the templates.

## 2. The composer's `/` entries and the path completion

- [ ] 2.1 Page facet: `composerPart` with `slot: "suggestions"`, `trigger: {character: "/", position: "start"}`, a text
  source offering `/plannotator-review` and `/plannotator-annotate ` while the query matches `/plannotator…` (with a
  hint); nothing when `slashCommands` is off or outside a session that can run the CLI.
- [ ] 2.2 Path completion: when the query starts `plannotator-annotate `, list files where the conversation works
  (`Files {workspace, machine}` → `search({folder, query})`, the `@` source's shape), each item inserting
  `/plannotator-annotate <path> `; the conversation's place (or the start's place on a start screen).
- [ ] 2.3 Verify in the running Pi: typing `/plannotator` lists both, typing `/plannotator-annotate pl` offers the
  files, a pick fills the message.

## 3. Running the CLI and injecting the result

- [ ] 3.1 Worker facet with the agent tool `toaster.plannotator.inject`: takes the CLI's JSON (annotate feedback or a
  review decision), validates it, maps it to `AnswerCommentsData` (`file`/`change` targets, the final `note`) and
  places the `toaster.plannotator.comments` entry as the person who sent the template (their `send` right checked on the
  server, refused otherwise).
- [ ] 3.2 The template says how to call the tool; when the CLI is not installed the agent says so and stops (no tool
  call).
- [ ] 3.3 Verify the inject path: the entry draws in the transcript as the person's message and the agent reads the
  annotate-last text.

## 4. Checks

- [ ] 4.1 `tsc -p .`, `npm test`, `pi-roam plugin check .` pass.
- [ ] 4.2 `pi-roam apply`; in the running Pi, `/plannotator-review` opens the vanilla review UI and its result lands in
  the chat; `/plannotator-annotate <path>` opens the annotate UI on the file and the result lands in the chat.
- [ ] 4.3 Update `plannotator/README.md` (the two slash commands, the setting, the CLI requirement).
