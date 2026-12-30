// What a send's comments read as, kept pure so the server, the page and the tests share it: the note a comment has of
// its own (never its label's word again), the line the transcript's sent entry draws, and the sections of the message
// the agent reads (wrapped by Plannotator's `annotateMessageFeedback` on the server).

import type { AnswerCommentsData, CommentRow } from "./contract.ts";

/**
 * A sent comment's own note: its words, unless they are its quick label's word (a quick label with no tip writes its
 * word as the text; an older remark wrote the word as its tip too). `""` when it has no note of its own — the label
 * already says it.
 */
export function commentNote(text: string, label: string | undefined): string {
	const said = text.trim();
	if (label !== undefined && said === label.trim()) return "";
	return said;
}

/** A sent comment's line in the transcript: a hand-written remark its words; a quick label its word alone, and
 *  `· <the note>` only when the note says more (a tip). */
export function sentCommentLine(text: string, label: string | undefined): string {
	if (label === undefined) return text;
	const note = commentNote(text, label);
	return note === "" ? label : `${label} · ${note}`;
}

/**
 * The sections of the message the agent reads, in Plannotator's annotate-last shape (with the title and the closing
 * line added by `annotateMessageFeedback`): one section per remarked row (`## Message N` — its kind and what names
 * it, a file's path, a change's lines), each comment numbered with the words quoted and, only when it has a note of its
 * own, the note under it; the final note last (`### Final note`).
 */
export function messageSections(data: AnswerCommentsData): string {
	const rows = data.rows ?? (data.answerKey === undefined ? [] : [data as CommentRow]);
	let n = 0;
	const sections = rows.map((row, at) => {
		const kind = row.targetKind ?? "answer";
		const comments = (row.comments ?? []).map(({ quote, text, label }) => {
			n += 1;
			const named = label === undefined ? "" : ` (${label})`;
			const note = commentNote(text, label);
			const said = note === "" ? "" : `> ${note.replace(/\r?\n/g, "\n> ")}\n`;
			return `### ${n}. Feedback on: "${quote}"${named}\n${said}`;
		});
		if (kind === "file" && row.file !== undefined) return `## File — ${row.file.path}\n\n${comments.join("\n")}`;
		if (kind === "change" && row.change !== undefined) {
			const { path, side, from, to } = row.change;
			const lines = from === to ? `line ${from}` : `lines ${from}–${to}`;
			return `## Message ${at + 1} — ${path} (${side} ${lines})\n\n${comments.join("\n")}`;
		}
		const name = row.answerAt === "" ? kind : `${kind} (${row.answerAt})`;
		return `## Message ${at + 1} — ${name}\n\n${comments.join("\n")}`;
	});
	const note = data.note === undefined ? "" : `\n### Final note\n> ${data.note.replace(/\r?\n/g, "\n> ")}\n`;
	return `${sections.join("\n")}${note}`;
}
