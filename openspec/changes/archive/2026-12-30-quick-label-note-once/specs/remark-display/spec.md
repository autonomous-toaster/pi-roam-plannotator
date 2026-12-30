## MODIFIED Requirements

### Requirement: A remark card shows its colour and its label

A remark in any panel (an answer's stacked panel, the Annotations side panel, a file's panel, a change's panel) SHALL be
drawn with the Plannotator annotation card, and SHALL show the quick label that wrote it — its emoji and word — in the
remark's colour when it has one, and the remark's colour as the card's accent when it has none. The card SHALL show the
remark's words only when they are a note of its own — the quick response's tip, or the person's words for a remark
written by hand — never the label's own word a second time.

#### Scenario: A quick response remark is marked in its panel

- **WHEN** a remark was written by pressing "🧪 Needs tests" (blue)
- **THEN** its card in the panel shows "🧪 Needs tests" in blue, once

#### Scenario: A quick label with a tip shows the tip as its note

- **WHEN** a remark was written by pressing "🗺️ Missing overview", whose tip is a sentence
- **THEN** its card shows the label "🗺️ Missing overview" in its colour and the tip as the remark's words

#### Scenario: A hand-written remark shows the person's words

- **WHEN** a person writes a remark of their own words
- **THEN** its card shows those words under the quote
