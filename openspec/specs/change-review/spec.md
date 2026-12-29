# change-review Specification

## Purpose
Reviewing a change as a person reads a diff: commenting on the lines a conversation changed, the same way a person
comments on the transcript and on a file, with the remarks anchored to the lines and sent to the session's agent.

## Requirements

### Requirement: A changed file's diff can be annotated

The plugin SHALL let a person select a line range of a file's diff in a session's change review and write a remark on
it with the same selection toolbar, quick responses and comment card as the transcript and the file viewer. A remark
SHALL be anchored to the changed file, the side of the diff (`old` for removed lines, `new` for added and unchanged
lines), the first and last line of the range, and the lines' text.

#### Scenario: Commenting on a range of added lines

- **WHEN** a person selects lines 12 to 15 of a changed file's new side and writes a remark
- **THEN** a remark is added anchored to that file's new side, lines 12 to 15, quoting those lines' text

#### Scenario: A changed file's diff offers the same toolbar

- **WHEN** a person selects a line range of a diff
- **THEN** the selection toolbar shows Copy, Comment, the quick responses and 👍 Looks good as it does in a transcript
  row

### Requirement: A change remark is highlighted on its lines

While a change remark is unsent, the lines it is anchored to SHALL be highlighted on the diff in the remark's colour.
A remark whose lines are no longer in the diff shown (the file changed, or the range now shows another revision) SHALL
be listed as outdated, with its lines' text, and SHALL NOT be highlighted on lines it was not made on.

#### Scenario: The lines are highlighted in the remark's colour

- **WHEN** a person writes a "Verify this" remark, whose colour is orange, on lines 3 to 4 of a file's new side
- **THEN** lines 3 and 4 are highlighted orange in the diff

#### Scenario: A remark whose lines changed is outdated, not moved

- **WHEN** the lines a remark was anchored to change or leave the diff
- **THEN** the remark is listed as outdated with its quoted lines and is not highlighted

### Requirement: A change's remarks are kept per file and range

A change remark SHALL be kept against the session, the changed file, the side and the line range, alongside a
description of the range it was made on, so that a refresh of the same range keeps the remark and a different range
shows its own. The remark SHALL be listed in the Annotations side panel, grouped under the file's path and lines, editable
and removable as any other remark.

#### Scenario: Refreshing the range keeps the remarks

- **WHEN** a person makes remarks on a change, the diff refreshes with the same range, and the person returns to it
- **THEN** the remarks are still there, with their highlights

#### Scenario: The Annotations panel lists a change's remarks

- **WHEN** a person has unsent remarks on a changed file
- **THEN** the Annotations side panel lists them under that file's path and line range

### Requirement: A change's remarks are sent to the session's agent

Sending a change's remarks SHALL deliver them to the main agent of the session the change belongs to, as that person's
message, naming each remark's file path, side and lines, quoting the lines' text, and carrying the person's note.
Sending SHALL be refused when the person may not send to that session's agent, and a retried send with the same id
SHALL be delivered once.

#### Scenario: A change's remarks reach the agent

- **WHEN** a person sends remarks made on a changed file's diff
- **THEN** the session's agent reads the file's path, the side and lines, the quoted lines and each remark's note

#### Scenario: A person who may not send is refused

- **WHEN** a person without Send on the session's agent tries to send a change's remarks
- **THEN** the send is refused and the remarks stay unsent
