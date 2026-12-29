# file-annotate Specification

## Purpose
Annotating a file a session works on: a file shown in the File pane through the plugin's own viewer, selectable, with
the same toolbar, quick responses, comment card, highlights and send as the transcript's rows.

## Requirements

### Requirement: The plugin offers a viewer for text files

The plugin SHALL contribute a file viewer to the File pane that shows a text file in a form the plugin can annotate:
Markdown rendered as the File pane shows it, and plain text or code shown as text. The viewer SHALL offer itself for
Markdown files (`.md`, `.markdown`, `.mdown`, `.mkd`) beside the built-in viewers.

#### Scenario: A Markdown file opens in the plugin's viewer

- **WHEN** a person opens a Markdown file in the File pane and picks the plugin's viewer
- **THEN** the file is rendered and its text can be selected

#### Scenario: A file past the text limit cannot be annotated

- **WHEN** a person opens a file the File pane cannot read as text in the plugin's viewer
- **THEN** the viewer says the file cannot be shown and nothing can be selected for a remark

### Requirement: The viewer reads the file the File pane's way

The viewer SHALL read the file's text through the File pane's own file handle (the same read and the same text limit
its built-in viewers use), in the page's own way of calling (an action, aborted when the viewer leaves or the file
changes), and SHALL report how its showing stands (loading, shown, failed) to the File pane as its viewers do. The
viewer SHALL NOT read a file by any other path, and SHALL NOT draw a file the File pane refused.

#### Scenario: The text reader of the File pane is honoured

- **WHEN** a person opens a file in the plugin's viewer
- **THEN** the viewer shows the same text the File pane's own text viewer shows, and reports its status to the File pane

#### Scenario: Leaving the File pane abandons the read

- **WHEN** a person switches to another file while the first is still loading
- **THEN** the first read is abandoned and the second file is shown

### Requirement: Selecting text in the viewer annotates it

Selecting text in the plugin's viewer SHALL show the same selection toolbar as a transcript row: Copy, Comment (the
comment card with the person's quick responses), the quick-label picker and 👍 Looks good. A quick response pressed
SHALL add its remark at once; Comment SHALL open the comment card on the selection. The text SHALL be selectable as
the page's content is (selection opted in where the text is), and Cmd/Ctrl+A in the pane SHALL select the viewer's
text alone.

#### Scenario: A quick response on a file

- **WHEN** a person selects a sentence in a file and presses a quick response
- **THEN** a remark with that quick response's words and colour is added for those words

#### Scenario: The comment card on a file

- **WHEN** a person selects a sentence in a file and presses Comment, writes a note and adds it
- **THEN** a remark with that note is added for those words

### Requirement: A file's remarks are identified by the file

A remark on a file SHALL be kept against that file's identity — its full path — so that another file's remarks are
never shown on it and the same file reopened keeps its unsent remarks. Remarks on a file SHALL be listed and editable
in the Annotations side panel, grouped under the file's name, and SHALL be kept where the person's other unsent remarks
are kept (across a reload, on that device).

#### Scenario: Another file shows its own remarks

- **WHEN** a person annotates file A, then opens file B in the viewer
- **THEN** file B shows no highlights and no remarks of file A's

#### Scenario: The remarks survive a reload

- **WHEN** a person annotates a file, reloads the page and opens the file again
- **THEN** the remarks are still there, unsent, with their highlights

#### Scenario: The Annotations panel lists a file's remarks

- **WHEN** a person has unsent remarks on a file
- **THEN** the Annotations side panel lists them under that file's name, editable and removable as any other remark

### Requirement: A file's remarks are sent to the session's agent

Sending a file's remarks SHALL deliver them to the main agent of the session the file is shown in, as that person's
message, naming the file's path and quoting each remark's words. Sending SHALL be refused when the person may not send
to that session's agent, and a retried send with the same id SHALL be delivered once.

#### Scenario: A file's remarks reach the agent

- **WHEN** a person sends remarks made on a file
- **THEN** the session's agent reads the file's path and each remark's quote and note

#### Scenario: A person who may not send is refused

- **WHEN** a person without Send on the session's agent tries to send a file's remarks
- **THEN** the send is refused and the remarks stay unsent

### Requirement: A file's highlight follows its words, not a stale place

A highlight on a file SHALL be painted on the words the remark quotes as the file is shown now; when the file's text
has changed and the quoted words no longer appear as they were quoted, no highlight is painted and the remark is still
listed.

#### Scenario: An edited file drops the highlight

- **WHEN** the file's text is edited so that a remark's quoted words are gone
- **THEN** no highlight is painted and the remark is still listed with its words
