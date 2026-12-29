# Tasks

## 1. The panel's per-context send

- [ ] 1.1 Make `rowsOf(record, key?)` (`web.tsx`) accept an optional target key and return that key's single row;
  verify `tsc -p .` and that the global call (`rowsOf(record)`) is unchanged.
- [ ] 1.2 In `AnnotationsView` add `sendGroup(key, note)` and `clearGroup(key)`: send `rowsOf(record, key)` with the
  note and the group's `requestId` (clearing only `record[key]` on success), and drop only `record[key]` on clear;
  verify a group's send leaves other groups' drafts and the global send still clears all.
- [ ] 1.3 In `AnnotationsSide`, pass each group's `CommentPanel` its `onSend`/`onClear` (the panel's `onSendGroup`/
  `onClearGroup`), keeping the foot's global pill; verify the group's pill shows with that group's count and the
  caret's "Send with a note…" and "Done, discard N…".
- [ ] 1.4 Update the panel's wiring in `web.tsx` (`AnnotationsSide` props) and its doc comments; verify `tsc -p .`.

## 2. Checks

- [ ] 2.1 `tsc -p .`, `npm test` and `pi-roam plugin check .` pass.
- [ ] 2.2 Install in the running Pi (`pi-roam apply`), annotate an answer and a file, send the answer group only with
  a note (the file's stays), then send globally (the rest goes).
- [ ] 2.3 Update `plannotator/README.md` (the panel sends per group or globally).
