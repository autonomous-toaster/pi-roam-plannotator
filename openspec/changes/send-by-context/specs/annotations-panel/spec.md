# Spec Delta

## MODIFIED Requirements

### Requirement: Every unsent annotation is listed in the Annotations panel

The Annotations panel SHALL list every unsent annotation, grouped by **context** — the conversation (every annotation on
a transcript row, its rows listed inside the group each under its own heading), a file (by its name), a change (by its
file's path and lines). Each context SHALL carry its own Send Feedback split pill that sends that context's annotations
alone, with its own optional final note; and the panel's foot SHALL keep one global Send Feedback that sends every
context's annotations in one message.

#### Scenario: Annotations on a row and a file are listed together

- **WHEN** a person has unsent annotations on an answer and on a Markdown file
- **THEN** the panel lists two contexts — the conversation (the answer's annotations inside it) and the file — each with
  its own Send Feedback, and one Send Feedback at the foot

#### Scenario: Several transcript rows are one conversation context

- **WHEN** a person has unsent annotations on two different answers of the conversation
- **THEN** the panel lists both under the one conversation context, with one Send Feedback for them both

#### Scenario: An empty panel says what to do

- **WHEN** a person opens the panel with no unsent annotations
- **THEN** it says no annotations yet and that selecting text is how to make one

## ADDED Requirements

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
