# Spec Delta

## Purpose

Two slash commands in Pi Roam's composer that start the vanilla Plannotator in the person's browser — `/plannotator-review`
on the session's current changes, `/plannotator-annotate <path>` on a file (the path completed as typed) — and bring
what the person writes there back into the conversation as their message.

## ADDED Requirements

### Requirement: `/plannotator-review` reviews the session's current changes in the browser

Typing `/plannotator-review` in the composer, at the start of a message, SHALL start the vanilla Plannotator review UI
for the conversation's current changes on the session's machine, in the person's browser, and bring the person's
result back into the conversation.

#### Scenario: The command is offered in the composer

- **WHEN** a person types `/plannotator` at the start of a message
- **THEN** the composer offers `/plannotator-review` and `/plannotator-annotate` in its `/` list

#### Scenario: Reviewing the current changes

- **GIVEN** a session whose conversation works in a git repository with changes
- **WHEN** the person sends `/plannotator-review`
- **THEN** the vanilla Plannotator review UI opens in a browser on that machine and, when the person submits there, the
  result arrives in the conversation as that person's message

### Requirement: `/plannotator-annotate <path>` annotates a file in the browser

Typing `/plannotator-annotate <path>` SHALL annotate the file (or folder, or URL) at `path` — relative to where the
conversation works, or absolute — in the vanilla Plannotator annotate UI in the person's browser, and bring the
person's annotations back into the conversation.

#### Scenario: Annotating a file

- **WHEN** the person sends `/plannotator-annotate docs/plan.md`
- **THEN** the vanilla Plannotator annotate UI opens on that file in a browser and, when the person submits there,
  their annotations arrive in the conversation as their message

#### Scenario: A path that is not there

- **WHEN** the person sends `/plannotator-annotate` with a path that names no file where the conversation works
- **THEN** the conversation says the file was not found and no browser opens

### Requirement: The path after `/plannotator-annotate` is completed

The composer SHALL complete the path after `/plannotator-annotate ` from the files where the conversation works (the
same search the composer's `@` file completion uses); a pick SHALL fill the path into the message.

#### Scenario: Completing a file name

- **WHEN** the person types `/plannotator-annotate pl` in a folder holding `plan.md`
- **THEN** the completion offers `plan.md` and picking it fills `/plannotator-annotate plan.md`

### Requirement: The result arrives as the person's annotation message

The result of a slash command SHALL reach the session's main agent as that person's message in the plugin's own
annotate-last shape — the `toaster.plannotator.comments` entry, `# Message Annotations`, each remark's target and
quote and note, the final note last — the same message the in-place annotations send; a review's decision (approve, or
request changes with its notes) SHALL be delivered the same way.

#### Scenario: The annotations show as the person's message

- **WHEN** the person submits annotations in the browser
- **THEN** the transcript shows them as that person's message and the session's agent reads them as annotation feedback

#### Scenario: The agent is told to act on them

- **WHEN** the message arrives
- **THEN** it ends with the plugin's usual request to address the annotation feedback

### Requirement: The commands run the vanilla Plannotator on the conversation's machine

The slash commands SHALL run the Plannotator CLI (`plannotator review`, `plannotator annotate <path>`) on the machine
the conversation works on, in the folder it works in, which opens the browser there; when the CLI is not installed
there, the conversation SHALL say so and no browser SHALL open.

#### Scenario: The CLI is installed

- **WHEN** the person sends `/plannotator-review` in a session working on the machine that has the Plannotator CLI
- **THEN** the CLI runs there and its browser opens

#### Scenario: The CLI is missing

- **WHEN** the person sends either command on a machine without the Plannotator CLI
- **THEN** the conversation says the CLI is not installed there and nothing opens

### Requirement: The slash commands can be turned off

The plugin SHALL offer a setting (on by default) that puts the two commands in the composer; turned off, they are no
longer offered and sending them runs nothing.

#### Scenario: Turning the commands off

- **WHEN** the person turns the slash commands setting off
- **THEN** `/plannotator-review` and `/plannotator-annotate` are no longer in the composer's `/` list
