## ADDED Requirements

### Requirement: A send's row names its target by a short id

A send's row SHALL name its target in `answerKey` by a short id, never by the target's drafts key: a transcript row by
its own key (already short), a file, a change or a page place by its kind and a short digest of its key — at most 15
characters, whatever the path, the page's address or the block. `answerKey`'s bound SHALL stay 200 characters. The name
the agent reads SHALL come from the row's other fields as before (a file's path, a change's lines, the page context's
title).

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
