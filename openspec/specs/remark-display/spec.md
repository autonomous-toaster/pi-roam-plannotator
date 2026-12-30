# remark-display Specification

## Purpose
How a remark is shown where it was made: the colour it carries from the quick response that wrote it, the highlight
over the words it quotes, and what a person sees once the remark is sent or the place changes.

## Requirements

### Requirement: A quick response has a colour

Every quick response (a person's own list, and Plannotator's defaults) SHALL carry a colour from Plannotator's label
palette (`blue`, `red`, `orange`, `yellow`, `purple`, `teal`, `pink`, `green`, `cyan`, `amber`). The colour SHALL belong
to the response itself, not to its position in the list, and SHALL be one of the values Plannotator's own quick-label
colour map defines (`LABEL_COLOR_MAP`), so a response is drawn in Plannotator's colours wherever it is shown.

#### Scenario: Colour follows the response, not the slot

- **WHEN** a person moves "Looks good" from the last position to the first in their quick responses
- **THEN** "Looks good" keeps its colour, and every other response keeps its own

#### Scenario: A list stored before colours keeps its colours

- **WHEN** the plugin reads a quick response list stored before colours existed
- **THEN** each response is shown with the colour it had while the list was coloured by position (else the palette's
  colour for its word), and the list can still be reordered and edited

#### Scenario: The settings show each response's colour

- **WHEN** a person opens the Quick responses settings
- **THEN** each row shows its response's colour, and the person can change it

### Requirement: A remark is a Plannotator annotation

An unsent remark SHALL be represented as a Plannotator `Annotation` (the type `@plannotator/ui`'s own cards and
popovers take): its comment, the words it quotes, whether a quick label wrote it (`isQuickLabel`), the label's note
(`quickLabelTip`), and this plugin's own additive fields (the label's colour, emoji and id, the remark's anchor). A
remark written by hand SHALL carry no quick label.

#### Scenario: A quick response remark uses Plannotator's quick-label fields

- **WHEN** a person presses a quick response with a note
- **THEN** the remark carries `isQuickLabel` and the note as `quickLabelTip`, and its label's colour, emoji and id

#### Scenario: A hand-written remark has no label

- **WHEN** a person writes a remark of their own words
- **THEN** it carries no quick label and is drawn in the neutral colour

### Requirement: A remark's colour is fixed when it is written

A remark SHALL record the colour of the quick response that wrote it, or no colour when it was written by hand. A
remark's colour SHALL NOT change when the quick response it came from is later edited, recoloured or removed.

#### Scenario: Recolouring a quick response does not recolour old remarks

- **WHEN** a person changes "Needs tests" from blue to amber after having added a "Needs tests" remark
- **THEN** the older remark stays blue and a new "Needs tests" remark is amber

### Requirement: An unsent remark's words are highlighted where they were made

While a remark has not been sent, the words it quotes SHALL be highlighted in the place it was made on: the
transcript row, the file the plugin's viewer shows, the lines of a change, or the block of a page it is on
(`page-annotate`). The highlight SHALL take the remark's colour; words quoted by several remarks SHALL show one
highlight per remark. When the quoted words cannot be found again, no highlight SHALL be painted and the remark SHALL
still be listed with its words.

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

### Requirement: A highlight does not alter the page

Highlights SHALL be painted over the text through CSS Custom Highlights (`::highlight`), the mechanism the base's own
Markdown documents use, without changing the page's markup, selection or copy behaviour: a selection over highlighted
words SHALL copy the words as they are, and the page's own DOM SHALL be left as its renderer made it.

#### Scenario: Copying a highlighted sentence copies the text

- **WHEN** a person selects and copies a sentence that carries a highlight
- **THEN** the clipboard holds the sentence's text with no markup and no remark wording

### Requirement: A browser without custom highlights still lists remarks

Where the browser offers no custom highlights, the plugin SHALL still list, edit, send and remove remarks; only the
highlight over the words is absent.

#### Scenario: Remarks work without highlights

- **WHEN** the page is open in a browser without `CSS.highlights`
- **THEN** selecting text, writing a remark and sending it work, and no highlight is painted

### Requirement: A remark card shows its colour and its label

A remark in any panel SHALL be drawn with the Plannotator annotation card and SHALL show the quick label that wrote it — its emoji and word — in the remark's colour, or the remark's colour as the card's accent when it has none. The card SHALL show the remark's words only when they are a note of its own — the response's tip, or the person's words — never the label's word again.
#### Scenario: A quick response remark is marked in its panel

- **WHEN** a remark was written by pressing "🧪 Needs tests" (blue)
- **THEN** its card in the panel shows "🧪 Needs tests" in blue, once

#### Scenario: A quick label with a tip shows the tip as its note

- **WHEN** a remark was written by pressing "🗺️ Missing overview", whose tip is a sentence
- **THEN** its card shows the label "🗺️ Missing overview" in its colour and the tip as the remark's words

#### Scenario: A hand-written remark shows the person's words

- **WHEN** a person writes a remark of their own words
- **THEN** its card shows those words under the quote

### Requirement: The annotation being looked at is marked where its words are

The annotation a person has revealed (in the Annotations panel) or whose words they are writing on SHALL be marked in
the place its words are shown — the row, the file, the diff, the block of a page — in its own colour, apart from the
other highlights, until another annotation is revealed or it is sent or removed. Where the browser offers no custom
highlights, the mark SHALL be absent with them.

#### Scenario: The revealed annotation is marked

- **WHEN** a person clicks an annotation in the Annotations panel
- **THEN** the words it quotes are shown as the one being looked at, visibly apart from the other highlights

#### Scenario: The mark follows the next reveal

- **WHEN** a person reveals annotation A and then annotation B
- **THEN** A's mark is gone and B's is shown
