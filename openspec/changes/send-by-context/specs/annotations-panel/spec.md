# Spec Delta

## MODIFIED Requirements

### Requirement: Every unsent annotation is listed in the Annotations panel

The Annotations panel SHALL list every unsent annotation, grouped by what it is on — a transcript row (by its kind), a
file (by its name), a change (by its file's path and lines). Each group SHALL carry its own Send Feedback split pill
that sends that group's annotations alone, with its own optional final note; and the panel's foot SHALL keep one
global Send Feedback that sends every group's annotations in one message.

#### Scenario: Annotations on a row and a file are listed together

- **WHEN** a person has unsent annotations on an answer and on a Markdown file
- **THEN** the panel lists both groups, each under its own heading, each with its own Send Feedback, and one Send
  Feedback at the foot

#### Scenario: An empty panel says what to do

- **WHEN** a person opens the panel with no unsent annotations
- **THEN** it says no annotations yet and that selecting text is how to make one

## ADDED Requirements

### Requirement: A group's Send Feedback sends that context alone

A group's Send Feedback in the Annotations panel SHALL send only that group's annotations to the session's agent, as
one message naming the group's target, with its own optional final note; and SHALL clear only that group's
annotations. Its caret SHALL offer the same items as every send, and it SHALL be refused the same way as any send,
a retry placed once.

#### Scenario: Sending the conversation's annotations leaves the file's

- **GIVEN** unsent annotations on an answer and on a Markdown file
- **WHEN** the person presses the answer group's Send Feedback
- **THEN** only the answer's annotations reach the agent and the file's annotations stay in the panel

#### Scenario: A group's send carries its own note

- **GIVEN** unsent annotations on a file and on a change
- **WHEN** the person opens the file group's caret, picks "Send with a note…", writes a note and sends
- **THEN** the file's annotations and that note are delivered in one message and the change's annotations stay

#### Scenario: Discarding a group drops only that group

- **GIVEN** unsent annotations on an answer and on a file
- **WHEN** the person picks the answer group's "Done, discard N…" and confirms
- **THEN** the answer's annotations are dropped without being sent and the file's stay

#### Scenario: The global Send Feedback still sends everything

- **GIVEN** unsent annotations on an answer, a file and a change
- **WHEN** the person presses the Send Feedback at the panel's foot
- **THEN** one message carries every group's annotations and the panel is empty

#### Scenario: A person who may not send is refused

- **WHEN** a person without Send on the session's agent presses a group's Send Feedback
- **THEN** the send is refused and that group's annotations stay
