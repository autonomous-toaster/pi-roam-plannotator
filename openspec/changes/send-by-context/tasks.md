# Tasks

## 1. Contexts of the record

- [ ] 1.1 Add `contextOf(key)` / `contextsOf(record)` (`targets.ts`): a row key → the one conversation context, a
  `file:<path>` → that file's context, a `change:<path>:<side>:<from>-<to>` → that change's context; each context
  carries its keys in the record's order and its title. `npm test`: contexts merge several rows into one, and two
  files stay two.
- [ ] 1.2 Make `rowsOf(record, keys?)` (`web.tsx`) accept an optional list of keys; verify `tsc -p .` and that the
  global call is unchanged.
- [ ] 1.3 In `AnnotationsView` add `sendContext(context, note)` / `clearContext(context)`: send `rowsOf(record,
  context.keys)` with the note and a request id of the context's first key, clearing only the context's keys on
  success; clear drops only those keys; the global `sendAll` still sends and clears all.

## 2. The panel's contexts and their pill

- [ ] 2.1 Group the panel by context in `AnnotationsSide`: the conversation context lists its rows inside (each under
  its kind heading) with one pill summing their count, a file and a change each one group with its pill; the foot's
  global pill stays. Wire `AnnotationsSide`'s `onSendContext` / `onClearContext` from `AnnotationsView`.
- [ ] 2.2 Verify in the running Pi: annotate an answer and another answer (one conversation context, one pill), a
  file and a change (their own); send the conversation with a note (the file's and change's stay); then send globally
  (the rest goes).

## 3. Checks

- [ ] 3.1 `tsc -p .`, `npm test` and `pi-roam plugin check .` pass.
- [ ] 3.2 Update `plannotator/README.md` (the panel sends per context — conversation, file, change — or globally).
