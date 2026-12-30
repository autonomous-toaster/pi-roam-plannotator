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

The Annotations panel SHALL list every unsent annotation, grouped by **context**: the conversation (its transcript rows), a file, a change, a page (a `page-annotate` place). A page context's title SHALL name where its words are: the view or app and its piece; a session's side pane, its view and piece; else the block's anchor as its parts (`a:b:c` → `a · b · c`). Each context SHALL carry its own Send Feedback split pill (optional final note); the foot one global Send Feedback.
#### Scenario: Annotations on a row and a file are listed together

- **WHEN** a person has unsent annotations on an answer and on a Markdown file
- **THEN** the panel lists two contexts — the conversation (the answer's annotations inside it) and the file — each with
  its own Send Feedback, and one Send Feedback at the foot

#### Scenario: Several transcript rows are one conversation context

- **WHEN** a person has unsent annotations on two different answers of the conversation
- **THEN** the panel lists both under the one conversation context, with one Send Feedback for them both

#### Scenario: Annotations on another plugin's view are a page context

- **WHEN** a person annotates a phrase of a change's proposal in the OpenSpec view
- **THEN** the panel lists a page context naming that change's proposal, with one Send Feedback for its annotations

#### Scenario: A page context in a session's side pane is named by the pane's view

- **WHEN** a person annotates a phrase in the OpenSpec pane of a session, on a change's proposal
- **THEN** the page context's title names OpenSpec, the change and the proposal tab, not the coding app or the
  address's markers

#### Scenario: An anchored block's title reads as its parts

- **WHEN** a block carries `data-plannotator-anchor="openspec:<change>:proposal"`
- **THEN** the page context's title reads `openspec · <change> · proposal`

#### Scenario: An empty panel says what to do

- **WHEN** a person opens the panel with no unsent annotations
- **THEN** it says no annotations yet and that selecting text is how to make one

### Requirement: Clicking an annotation reveals the words it is on

Activating an annotation in the Annotations panel (a click on its card, not its edit or delete controls) SHALL bring
the words it quotes into view where they are shown — a transcript row, a file in the viewer, a diff's lines, a page
block — and mark them as the one being looked at; in view already, nothing scrolls. Another view of the session SHALL
open first; another page than the one shown SHALL be said not on this page.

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

#### Scenario: An annotation on a page block reveals its words

- **WHEN** a person clicks an annotation made on a phrase of the OpenSpec view's proposal
- **THEN** the block is scrolled into view and the phrase is marked as the one being looked at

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

### Requirement: A context's Send Feedback sends that context alone

A context's Send Feedback in the Annotations panel SHALL send only that context's annotations to the session's agent, as
one message naming each annotation's target, with its own optional final note; and SHALL clear only that context's
annotations. Its caret SHALL offer the same items as every send, and it SHALL be refused the same way as any send,
a retry placed once.

#### Scenario: Sending the conversation leaves the file's

- **GIVEN** unsent annotations on an answer and on a Markdown file
- **WHEN** the person presses the conversation's Send Feedback
- **THEN** only the conversation's annotations reach the agent and the file's annotations stay in the panel

#### Scenario: The conversation's send carries every transcript row

- **GIVEN** unsent annotations on two different answers
- **WHEN** the person presses the conversation's Send Feedback
- **THEN** one message carries both answers' annotations and the conversation's annotations are cleared

#### Scenario: A context's send carries its own note

- **GIVEN** unsent annotations on a file and on a change
- **WHEN** the person opens the file's caret, picks "Send with a note…", writes a note and sends
- **THEN** the file's annotations and that note are delivered in one message and the change's annotations stay

#### Scenario: Discarding a context drops only that context

- **GIVEN** unsent annotations on an answer and on a file
- **WHEN** the person picks the conversation's "Done, discard N notes…" and confirms
- **THEN** the conversation's annotations are dropped without being sent and the file's stay

#### Scenario: The global Send Feedback still sends everything

- **GIVEN** unsent annotations on an answer, a file and a change
- **WHEN** the person presses the Send Feedback at the panel's foot
- **THEN** one message carries every context's annotations and the panel is empty

#### Scenario: A person who may not send is refused

- **WHEN** a person without Send on the session's agent presses a context's Send Feedback
- **THEN** the send is refused and that context's annotations stay
