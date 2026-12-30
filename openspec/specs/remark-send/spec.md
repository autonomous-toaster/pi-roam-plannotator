# remark-send Specification

## Purpose
The shape of a send: what the split pill offers wherever it is drawn, what "Send with a note" means, and what the
session's agent reads when remarks arrive.

## Requirements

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

The split pill's caret SHALL offer the same items wherever it is drawn — the global send, a context's send, a row's, file's or change's: "Send with a note…" (a textarea and a confirm that sends the remarks with the note) and "Done, discard N notes…" (a confirm that drops them). The items SHALL come from Plannotator's decision spec for the annotate app; a send's primary button SHALL read Send Feedback.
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

### Requirement: A send's note is a final note

A note written with a send SHALL be delivered as the final note of the message (last, after every remark), never as a
remark of its own and never inside a remark's quote.

#### Scenario: The note reads last

- **WHEN** the agent reads a message that carried a note
- **THEN** the remarks come first and the final note last, in the annotate-last text's shape

### Requirement: A send names what each remark is on

The message the agent reads SHALL name, for each remark, what it is on and quote the words: a transcript row by its
kind and what names it, a file by its path, a change by its file's path and line range. Every quote SHALL be cut to
the plugin's quote bound, and every word a person wrote SHALL be escaped.

#### Scenario: A transcript row's message

- **WHEN** an answer's remark is sent
- **THEN** the message names the answer and quotes the selected words under the remark's number

#### Scenario: A file's message

- **WHEN** a remark made on a Markdown file is sent
- **THEN** the message names that file's path and quotes the words selected in it

#### Scenario: A change's message

- **WHEN** a remark made on a diff's lines is sent
- **THEN** the message names the changed file's path and the lines it was made on, and quotes those lines' text

### Requirement: A remark's quick label travels with the send

A remark sent with its quick label SHALL reach the agent as a remark of the message that names the label, beside the words quoted, with a note line — `> …` — only when the remark has a note of its own: the response's tip, or the person's words. A quick label with no tip SHALL read as the label alone: named once in the message, shown once in the sent entry (`👍 Looks good`).
#### Scenario: A quick response remark names its label

- **WHEN** a person sends a remark written by pressing "✅ Needs tests", which has no tip
- **THEN** the message's remark names the label once (`(Needs tests)`) and carries no note line under it, and the sent
  entry reads `✅ Needs tests` once

#### Scenario: A quick label with a tip sends its tip

- **WHEN** a person sends a remark written by pressing "🗺️ Missing overview", whose tip is a sentence
- **THEN** the message's remark names the label and quotes the tip as its note, and the sent entry reads the label and
  the tip

#### Scenario: A hand-written remark sends the person's words

- **WHEN** a person sends a remark they wrote themselves
- **THEN** the message's remark quotes the words under the heading

### Requirement: A send's row names its target by a short id

A send's row SHALL name its target in `answerKey` by a short id, never its drafts key: a transcript row by its own key; a file, a change or a page place by its kind and a short digest of its key — at most 15 characters, whatever the path, address or block. `answerKey`'s bound SHALL stay 200. The name the agent reads SHALL come from the row's other fields (a file's path, a change's lines, the page title).
#### Scenario: An annotation on a page place is sent

- **WHEN** a person sends an annotation made in a view or a pane of another plugin (a page place whose drafts key is
  about 250 characters)
- **THEN** the send is accepted, the row's id is its kind and a short digest (no more than 15 characters), and the
  message the agent reads names the page context's title and quotes the words

#### Scenario: A file with a long path is sent

- **WHEN** a person sends an annotation on a file whose path is long
- **THEN** the row's id is short, the message names the file's path, and nothing of the path is repeated in the id

### Requirement: A send's request id is never truncated

The request id of the input a send places SHALL be composed so that it always fits the session's bound and always
carries the send's own request id (the page's id for that set of comments): a digest of the rows' ids beside the page's
request id, never a prefix cut. Two sends of the same rows whose comments changed SHALL therefore be two different
inputs, and a retry of the same send SHALL carry the same request id as the first.

#### Scenario: A second send of the same page place with changed comments arrives

- **WHEN** a person sends an annotation on a page place, writes another annotation on the same place and sends again
- **THEN** both messages arrive: the second is not taken for a retry of the first

#### Scenario: A retry of one send is the same send

- **WHEN** the same set of comments on a page place is sent twice with the same request id (its answer lost, the page
  loaded again)
- **THEN** both sends carry the same request id and the session places it once
