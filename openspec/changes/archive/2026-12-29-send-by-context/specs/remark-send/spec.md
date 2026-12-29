# Spec Delta

## MODIFIED Requirements

### Requirement: Send with a note is offered wherever a send is

Every place that offers Send Feedback — the Annotations side panel's global send, each of the panel's contexts' own
sends, and the send under an answer, under a file's remarks, and under a change's remarks — SHALL offer the same split
pill: a primary Send Feedback and a caret whose items include "Send with a note…". A person SHALL NOT have to open the
Annotations side panel to add a final note to the remarks they are looking at.

#### Scenario: An answer's panel sends with a note

- **GIVEN** an answer with two unsent remarks
- **WHEN** the person opens the caret on that answer's split pill, picks "Send with a note…", writes a note and sends
- **THEN** the two remarks and the note are delivered to the session's agent as one message that names the answer

#### Scenario: The Annotations panel sends with a note

- **GIVEN** remarks on two different rows
- **WHEN** the person sends from the Annotations side panel with a note
- **THEN** one message carries both rows' remarks and the final note

#### Scenario: A context's send takes a note

- **GIVEN** unsent annotations on a file and on a change
- **WHEN** the person opens the caret on the file context's split pill, picks "Send with a note…", writes a note and sends
- **THEN** the file's annotations and the note are delivered in one message that names the file, and the change's
  annotations stay unsent

#### Scenario: A row's send carries only its own remarks

- **GIVEN** remarks on two different rows
- **WHEN** the person sends from one row's own panel
- **THEN** only that row's remarks (and its note, when one was written) are delivered

### Requirement: The split pill is one pill everywhere

The split pill's caret SHALL offer the same items in every place it is drawn — the global send, a context's send,
and a row's, file's or change's send: "Send with a note…" (a composer: a textarea and a confirm that sends the remarks
with the note) and "Done, discard N notes…" (a confirmation that drops the remarks). The items and their words SHALL
come from Plannotator's own decision spec for the annotate app, and a send's primary button SHALL read Send Feedback.

#### Scenario: Discard asks first

- **WHEN** a person picks "Done, discard N notes…" and confirms
- **THEN** the remarks are dropped without being sent

#### Scenario: Discard a context drops only that context

- **GIVEN** unsent annotations on an answer and on a file
- **WHEN** the person picks the conversation's "Done, discard N notes…" and confirms
- **THEN** the conversation's annotations are dropped without being sent and the file's stay

#### Scenario: A send is not offered with no remarks

- **WHEN** a place holds no unsent remarks
- **THEN** the split pill is not drawn there
