## MODIFIED Requirements

### Requirement: A remark's quick label travels with the send

A remark sent with its quick label SHALL reach the agent as a remark of the message that names the label (a remark
whose quick label wrote it), beside the words quoted, and with a note line — `> …` — only when the remark has a note of
its own: the quick response's tip, or the person's words (a remark written by hand is sent as its own words alone). A
quick label with no tip SHALL read as the label alone: the message names it once, and the transcript's sent entry
shows it once (`👍 Looks good`, not `👍 Looks good · Looks good`).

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
