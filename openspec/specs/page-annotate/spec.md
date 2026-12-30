# page-annotate Specification

## Purpose
Annotating text in any page's content — a view of another plugin, a document, a widget — with the plugin's toolbar,
highlights and Annotations panel, without the plugin that draws the content changing anything.

## Requirements

### Requirement: Selecting text in any page content offers the annotation toolbar

The plugin SHALL mount a page-wide layer (a `pageHold`) that, when the person selects text in a content block of the
main area that no specific surface handles, shows the same Plannotator toolbar as a transcript row. A selection
inside a field, a button, a link's label, a menu, a popup or a sheet SHALL NOT be offered it, nor one inside a
surface the plugin already handles (a transcript row, the Plannotate viewer, a diff, a document view with its own
comments).

#### Scenario: A selection in another plugin's view
- **WHEN** the person selects a sentence in the OpenSpec view's proposal tab (rendered Markdown of another plugin)
- **THEN** the Plannotator toolbar appears above the selection and a quick label or a comment makes an annotation on
  those words

#### Scenario: The composer is not annotated
- **WHEN** the person selects text in the composer's field or in a menu
- **THEN** no annotation toolbar appears and no annotation is made

### Requirement: A page place is what a page annotation is on

An annotation made on page content SHALL be keyed by a page place: the page's route (the workspace, the view or app
and its piece of the address) and the text block the selection is in (a locator in the page plus the block's text
digest). Where the block is marked `data-plannotator-anchor="…"`, the layer SHALL key on that anchor instead. The
annotation SHALL keep its words and the place they start in the block.

#### Scenario: The same view again
- **WHEN** the person annotates a phrase of the OpenSpec design tab, reloads the page and opens that change's design
  tab again
- **THEN** the annotation is still listed and its words are highlighted in the block

#### Scenario: An anchored block is named by its owner
- **WHEN** a block carries `data-plannotator-anchor="openspec:<change>:proposal"`
- **THEN** the annotation is keyed on that anchor, not on the derived locator, so the same block in another place
  (the pane and the view) is the same place

### Requirement: The page layer paints and reveals page annotations

An unsent annotation on a page place SHALL be highlighted where the page shows its block (the plugin's CSS Custom
Highlights), and the Annotations panel's reveal SHALL mark the words and scroll them into view. Finding the block
SHALL chase the words: the stored block, else a block on the page with the same text, else the quoted words in any
block; it is reported missing only when none holds its words.

#### Scenario: A highlight on an OpenSpec artifact
- **WHEN** the person quick-labels a phrase in a change's spec tab
- **THEN** the words are highlighted in its colour and the annotation appears in the Annotations panel

#### Scenario: The block was edited around the words
- **WHEN** the paragraph a page annotation quotes is edited elsewhere (a sentence added before the words) and the page
  shows it again
- **THEN** the annotation is still listed and its words are highlighted in the edited paragraph

#### Scenario: The block moved
- **WHEN** a list item above the annotated paragraph is added so the annotated block is no longer at its stored place
- **THEN** the annotation is found by its words in the page and highlighted there

#### Scenario: The words are gone from the page
- **WHEN** the quoted words are deleted from the page's content
- **THEN** the annotation is still listed and the panel says its place cannot be shown
