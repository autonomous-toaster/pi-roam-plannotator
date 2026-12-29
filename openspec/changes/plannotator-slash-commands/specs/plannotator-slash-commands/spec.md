# Spec Delta

## Purpose

Two slash commands in Pi Roam's composer that run the vanilla Plannotator CLI themselves — `/plannotator-review` on the
session's current changes, `/plannotator-annotate <path>` on a file (the path completed as typed) — open its browser UI
and place what the person wrote there in the conversation as their annotation message, without a turn to the agent.

## ADDED Requirements

### Requirement: A composer slash command runs without the agent

A slash command offered in the composer's `/` list that a plugin registered SHALL run its handler when the person sends
it, and the message SHALL NOT reach the session's agent.

#### Scenario: Sending a command runs it

- **WHEN** a person sends `/plannotator-review`
- **THEN** the command's handler runs and no message is sent to the agent

#### Scenario: It is listed while typing

- **WHEN** a person types `/plannotator` at the start of a message
- **THEN** the composer offers `/plannotator-review` and `/plannotator-annotate`

### Requirement: `/plannotator-review` reviews the current changes in the browser

Sending `/plannotator-review` SHALL run `plannotator review` on the conversation's machine, in the folder the
conversation works in, which opens the vanilla Plannotator review UI in that machine's browser; when the person submits
there, the review's result SHALL be placed in the conversation as that person's message.

#### Scenario: Reviewing the current changes

- **GIVEN** a session whose conversation works in a git repository with changes
- **WHEN** the person sends `/plannotator-review`
- **THEN** the Plannotator review UI opens in a browser on that machine and, when the person submits, their decision and
  notes arrive in the conversation as their message

### Requirement: `/plannotator-annotate <path>` annotates a file in the browser

Sending `/plannotator-annotate <path>` SHALL run `plannotator annotate <path>` on the conversation's machine, in the
folder the conversation works in (a relative path resolved there, an absolute path as given), which opens the vanilla
Plannotator annotate UI for that file in the browser; when the person submits there, their annotations SHALL be placed
in the conversation as their message.

#### Scenario: Annotating a file

- **WHEN** the person sends `/plannotator-annotate docs/plan.md`
- **THEN** Plannotator's annotate UI opens on that file and, when the person submits, their annotations arrive in the
  conversation as their message

### Requirement: The path after `/plannotator-annotate` is completed

The composer SHALL complete the path after `/plannotator-annotate ` from the files where the conversation works; a pick
SHALL fill the path into the message after the command.

#### Scenario: Completing a file name

- **WHEN** the person types `/plannotator-annotate pl` in a folder holding `plan.md`
- **THEN** the completion offers `plan.md` and picking it fills `/plannotator-annotate plan.md`

### Requirement: The result is the person's annotation message

What the person submits SHALL arrive as the `toaster.plannotator.comments` entry, authored by that person, in the
plugin's annotate-last shape — `# Message Annotations`, each annotation's target, quote and note, a final note last, the
closing request to address the feedback — the same message the in-place Annotations panel sends. A send by a person who
may not send to the session's agent SHALL be refused and nothing placed.

#### Scenario: The annotations show as the person's message

- **WHEN** the person submits annotations in the browser
- **THEN** the transcript shows them as that person's message and the session's agent reads them as annotation feedback

#### Scenario: A person who may not send

- **WHEN** a person without Send on the session's agent sends `/plannotator-review`
- **THEN** the command is refused with the reason and nothing is placed

### Requirement: A command that cannot run says so

When the Plannotator CLI is not installed on the conversation's machine, or the path names no file there, or the person
closes Plannotator without submitting, SHALL nothing be placed in the conversation and the page SHALL say why.

#### Scenario: The CLI is missing

- **WHEN** the person sends `/plannotator-review` on a machine without the Plannotator CLI
- **THEN** the page says Plannotator is not installed there and no browser opens

#### Scenario: The file is not there

- **WHEN** the person sends `/plannotator-annotate` with a path that names no file where the conversation works
- **THEN** the page says the file was not found and no browser opens

#### Scenario: Closed without submitting

- **WHEN** the person closes the Plannotator window without submitting
- **THEN** nothing is placed in the conversation and the page says the review was cancelled

### Requirement: The slash commands can be turned off

The plugin SHALL offer a setting (on by default) that offers the two commands; turned off, they are no longer listed in
the composer's `/` list and a message `/plannotator-review` reaches the agent as plain text, as any unknown slash text
does.

#### Scenario: Turning the commands off

- **WHEN** the person turns the setting off
- **THEN** `/plannotator-review` and `/plannotator-annotate` are no longer offered in the composer
