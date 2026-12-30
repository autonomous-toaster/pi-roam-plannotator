## MODIFIED Requirements

### Requirement: An unsent remark's words are highlighted where they were made

While a remark has not been sent, the words it quotes SHALL be highlighted in the place it was made on: the
transcript row, the file the plugin's viewer shows, the lines of a change, or the block of a page the remark is on
(`page-annotate`). The highlight SHALL take the remark's colour; words quoted by several remarks SHALL show one
highlight per remark. When the quoted words cannot be found again, or the page does not show the block, no highlight
SHALL be painted and the remark SHALL still be listed with its words.

#### Scenario: A quick response highlights its words in its colour

- **WHEN** a person selects a sentence in an answer and presses 👍 Looks good, whose colour is yellow
- **THEN** the sentence is highlighted yellow in the answer

#### Scenario: A quick label on another plugin's view highlights its words

- **WHEN** a person selects a phrase in the OpenSpec view's design tab and presses a quick response
- **THEN** the phrase is highlighted there in the response's colour

#### Scenario: The highlight goes when the remark is sent or removed

- **WHEN** the remark is sent (or deleted)
- **THEN** the highlight on its words is gone

#### Scenario: Words that are gone show no highlight

- **WHEN** a file is edited so that a remark's quoted words no longer appear in it
- **THEN** the remark is still listed in the Annotations panel and no highlight is painted

#### Scenario: A place the page no longer shows

- **WHEN** a remark was made on a transcript row the page no longer shows
- **THEN** the remark is still listed and no highlight is painted

### Requirement: The annotation being looked at is marked where its words are

The annotation a person has revealed (in the Annotations panel) or whose words they are writing on SHALL be marked in
the place its words are shown — the row, the file, the diff, the block of a page — in its own colour, visibly apart
from the other highlights, until another annotation is revealed or it is sent or removed. Where the browser offers no
custom highlights, the mark SHALL be absent with the highlights.

#### Scenario: The revealed annotation is marked

- **WHEN** a person clicks an annotation in the Annotations panel
- **THEN** the words it quotes are shown as the one being looked at, visibly apart from the other highlights

#### Scenario: The mark follows the next reveal

- **WHEN** a person reveals annotation A and then annotation B
- **THEN** A's mark is gone and B's is shown
