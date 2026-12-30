## MODIFIED Requirements

### Requirement: Every unsent annotation is listed in the Annotations panel

The Annotations panel SHALL list every unsent annotation, grouped by **context** — the conversation (every transcript
row, listed inside the group), a file, a change, and a page (text annotated in any page's content, a `page-annotate`
place). A page context SHALL carry a title naming where its words are: the view or app and its piece of the address;
for a side pane of a session, the pane's view and the pane's own piece (the app that hosts it is not named); else the
block's own anchor, shown as its parts (`a:b:c` reads `a · b · c`). Each context SHALL carry its own Send Feedback split
pill (with its own optional final note), and the panel's foot SHALL keep one global Send Feedback that sends every
context in one message.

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
