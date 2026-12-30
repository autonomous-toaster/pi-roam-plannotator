## MODIFIED Requirements

### Requirement: Every unsent annotation is listed in the Annotations panel

The Annotations panel SHALL list every unsent annotation, grouped by **context** — the conversation (every transcript
row, listed inside the group), a file, a change, and a page (text annotated in any page's content, a `page-annotate`
place). A page context SHALL carry a title naming where its words are (the view or app and its piece of the address,
else the block's own anchor's name). Each context SHALL carry its own Send Feedback split pill (with its own optional
final note), and the panel's foot SHALL keep one global Send Feedback that sends every context in one message.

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

#### Scenario: An empty panel says what to do

- **WHEN** a person opens the panel with no unsent annotations
- **THEN** it says no annotations yet and that selecting text is how to make one

### Requirement: Clicking an annotation reveals the words it is on

Activating an annotation in the Annotations panel (a click on its card, not on its edit or delete controls) SHALL
bring the words it quotes into view where they are shown — the transcript row, the file in the viewer, the lines of
the diff, or the block of a page — and mark them as the one being looked at, in its colour. Where they are already in
view, nothing scrolls. Where the place is in another view of the session, activating the annotation SHALL open that
view first. Where the place is in another page than the one shown, the panel SHALL say the annotation's place is not
on this page.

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
