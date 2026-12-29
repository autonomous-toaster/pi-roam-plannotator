# annotations-panel Specification

## Purpose
The Annotations side panel: the one place every unsent annotation is listed, and what a person can do from it — edit,
delete, send, or go and look at the words an annotation is on.

## Requirements

### Requirement: The side panel is called Annotations

The session's side panel that lists every unsent annotation (a side entry of a session's area, opened from the session
header's button and the area's "+" menu) SHALL be named "Annotations" everywhere a person reads its name: the panel's
tab, the button that opens it, and the "+" menu's entry. The header button SHALL show the count of unsent annotations
beside its name, as it does today.

#### Scenario: The header button reads Annotations

- **WHEN** a session's header is drawn
- **THEN** its button reads "Annotations" (with the unsent count when there is one)

#### Scenario: The panel's tab reads Annotations

- **WHEN** a person opens the panel
- **THEN** the tab and the panel's title read "Annotations"

### Requirement: Every unsent annotation is listed in the Annotations panel

The Annotations panel SHALL list every unsent annotation, grouped by what it is on — a transcript row (by its kind), a
file (by its name), a change (by its file's path and lines) — each drawn with the Plannotator annotation card and its
colour, editable and removable, with one global Send Feedback at the panel's foot.

#### Scenario: Annotations on a row and a file are listed together

- **WHEN** a person has unsent annotations on an answer and on a Markdown file
- **THEN** the panel lists both groups, each under its own heading, with one Send Feedback at the foot

#### Scenario: An empty panel says what to do

- **WHEN** a person opens the panel with no unsent annotations
- **THEN** it says no annotations yet and that selecting text is how to make one

### Requirement: Clicking an annotation reveals the words it is on

Activating an annotation in the Annotations panel (a click on its card, not on its edit or delete controls) SHALL
bring the words it quotes into view where they are shown — the transcript row, the file in the viewer, or the lines of
the diff — and mark them as the one being looked at, in its colour. Where they are already in view, nothing scrolls.
Where the place is in another view of the session, activating the annotation SHALL open that view first.

#### Scenario: An annotation on a transcript row scrolls the conversation to its words

- **WHEN** a person clicks an annotation made on an answer that is off screen
- **THEN** the conversation scrolls so the words it quotes are in view, highlighted, and marked as the one being looked at

#### Scenario: The words are already in view

- **WHEN** a person clicks an annotation whose words are already on screen
- **THEN** the page does not scroll and the words are marked

#### Scenario: An annotation on a file opens the file at its words

- **WHEN** a person clicks an annotation made on a Markdown file that is not open beside the conversation
- **THEN** the file opens in the File pane in the plugin's viewer and its quoted words are in view and marked

#### Scenario: An annotation on a change reveals its lines

- **WHEN** a person clicks an annotation made on a diff's lines
- **THEN** the change view shows those lines in view, marked

#### Scenario: The words are gone

- **WHEN** a person clicks an annotation whose quoted words cannot be found in the place they were made on
- **THEN** nothing scrolls and the panel says the annotation's place cannot be shown

### Requirement: A place that cannot be found is said

Where the words an annotation quotes cannot be found any more (the text changed, the row is gone, the file is not the
one shown), revealing it SHALL paint no mark and SHALL show, for that annotation in the panel, that its place cannot be
shown; every other annotation stays as it is.

#### Scenario: The panel says which annotation is lost

- **WHEN** a person clicks an annotation whose words were edited away
- **THEN** its card shows the line that it cannot be shown, and no highlight or mark is painted

### Requirement: The annotation being looked at is marked, once

The annotation a person revealed (or whose words they are writing on) SHALL be marked in the panel and where its words
are shown, until they reveal another, close the panel, or send (which clears the annotations). Revealing the same
annotation again SHALL mark it again without scrolling twice.

#### Scenario: Revealing another annotation moves the mark

- **WHEN** a person clicks annotation A, then annotation B
- **THEN** A's mark is gone, B's is shown, and the page is at B's words

### Requirement: Revealing a transcript row that is not loaded yet loads earlier messages

Where the annotated row belongs to a part of the conversation not loaded on the page yet (earlier messages), revealing
it SHALL ask for the earlier messages and bring the words into view once the row is drawn, the same way the transcript
brings a linked entry into view. Where the row cannot be loaded (the session is gone, the reader may not read it), the
panel says so for that annotation.

#### Scenario: An annotation on an earlier message

- **WHEN** a person clicks an annotation made on a message that is above the loaded part of the conversation
- **THEN** earlier messages load and the conversation scrolls to the quoted words

### Requirement: Revealing is not a send

Revealing an annotation SHALL NOT change it, send it, or take it out of the panel; the annotation stays editable,
removable, and sendable as before.

#### Scenario: Revealing leaves the annotation alone

- **WHEN** a person clicks an annotation and then sends the whole panel
- **THEN** the annotation is sent as it was
