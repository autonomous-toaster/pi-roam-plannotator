# Spec Delta

## Purpose

A Plannotator button in the session's composer that starts the vanilla Plannotator CLI in the person's browser —
reviewing the conversation's current changes or annotating a picked file — and places what the person wrote there in
the conversation as their annotation message, without a turn to the agent and without any upstream change to Pi Roam.

## ADDED Requirements

### Requirement: A Plannotator button sits in the session's composer

The plugin SHALL add a button beside Send in a session's composer (`composerPart`, slot `controls`), shown while the
session's conversation is known and its setting is on. Pressing it SHALL offer **Review current changes** and
**Annotate a file…**.

#### Scenario: The button is in the composer

- **WHEN** a session's composer is drawn
- **THEN** a Plannotator button sits beside Send and opens a menu with "Review current changes" and "Annotate a file…"

#### Scenario: The setting hides it

- **WHEN** the person turns the button's setting off
- **THEN** the button is not shown

### Requirement: Review current changes runs the vanilla review in the browser

Choosing **Review current changes** SHALL run `plannotator review` on the conversation's machine, in the folder the
conversation works in, which opens the vanilla Plannotator review UI in that machine's browser; when the person
submits there, the review's result SHALL be placed in the conversation as that person's message. Nothing SHALL be sent to
the session's agent to do this.

#### Scenario: Reviewing the conversation's changes

- **GIVEN** a session whose conversation works in a git repository with changes
- **WHEN** the person presses the button and picks "Review current changes"
- **THEN** the Plannotator review UI opens in a browser on that machine and, when the person submits, their decision
  and notes arrive in the conversation as their message, with no agent turn

### Requirement: Annotate a file picks a file and opens it in the browser

Choosing **Annotate a file…** SHALL open a file picker on the conversation's machine and folder; the file picked SHALL
be annotated with `plannotator annotate <path>` in the browser, and when the person submits there, their annotations
SHALL be placed in the conversation as their message.

#### Scenario: Annotating a picked file

- **WHEN** the person picks "Annotate a file…", chooses `docs/plan.md` in the picker and submits annotations in the
  browser
- **THEN** the annotations arrive in the conversation as the person's message

### Requirement: The result is the person's annotation message

What the person submits SHALL arrive as the `toaster.plannotator.comments` entry, authored by that person, in the
plugin's annotate-last shape — the same message the in-place Annotations panel sends. A person who may not send to the
session's agent SHALL be refused and nothing placed.

#### Scenario: The annotations show as the person's message

- **WHEN** the person submits annotations in the browser
- **THEN** the transcript shows them as that person's message and the session's agent reads them as annotation feedback

#### Scenario: A person who may not send

- **WHEN** a person without Send on the session's agent presses the button
- **THEN** the command is refused with the reason and nothing is placed

### Requirement: What cannot run is said

When the Plannotator CLI is not installed on the conversation's machine, or the picked path names no file there, or the
person closes Plannotator without submitting, nothing SHALL be placed in the conversation and the page SHALL say why.

#### Scenario: The CLI is missing

- **WHEN** the person presses "Review current changes" on a machine without the Plannotator CLI
- **THEN** the page says Plannotator is not installed there and no browser opens

#### Scenario: Closed without submitting

- **WHEN** the person closes the Plannotator window without submitting
- **THEN** nothing is placed in the conversation and the page says the review was cancelled
