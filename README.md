# pi-roam-plannotator

Plannotator for Pi Roam: comment on anything in a session's transcript — an answer, a person's message, the agent's
thinking, a tool call, a tool's result, another plugin's entry — and send the remarks to the session's agent, in place,
with Plannotator's own UI (`@plannotator/ui`, `@plannotator/core`).

The plugin is `plannotator/` (name `toaster.plannotator`, title "Plannotator"; see its `README.md`).

- Typecheck: `cd plannotator && tsc -p .`
- Check: `pi-roam plugin check plannotator`
- Install into a running Pi: `pi-roam plugin install "$(pwd)/plannotator" --yes`, then `pi-roam apply` (or the Plugins
  page → Apply).

Roadmap: phase 1 annotate the chat (done), phase 2 annotate a file, phase 3 review over `pi.vcs` diffs.
