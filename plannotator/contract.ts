// The Plannotator plugin's contract, data only: the transcript entry a person's comments on something in a transcript are
// placed as (`AnswerComments`), what the page sends (`SendArgs`), and the remote the page calls (`AnnotateSend`: served
// by the server on the server's host). Every facet imports it.
//
// The model: a person selects words in anything a transcript shows — an answer, a person's message, the agent's
// thinking, a tool call, a tool's result, another plugin's entry — writes what they think of them, and Send delivers
// them to the session's main agent as that person's message, quoting the words they chose and naming what they are on
// (`target`: its kind, e.g. "answer", "thinking", "tool call", "user message", and its key). The transcript's rows do
// not change once committed, so the quote is the words the page read; the key names the row (the answer's key for an
// answer, `kind:hash` of the row's text otherwise).

import { arr, int, lit, method, obj, oneOf, opt, type Static, str, Server, SessionId, union } from "@earendil-works/pi-roam/v1";
import { plannotatorPlugin } from "./plugin.ts";

/** The longest comment, in Unicode code points (as the schema counts them). */
export const COMMENT_MAX = 4_000;

/** How many comments one send carries. */
export const COMMENTS_MAX = 50;

/** The longest stretch of an answer a comment quotes, in UTF-16 code units: past it the quote is cut. */
export const QUOTE_MAX = 2_000;

/**
 * A person's comment on a piece of the transcript: the words it is about (cut to `QUOTE_MAX`) and what they say. No
 * ids, no anchors: a transcript row's text is what it was when it was committed.
 */
export const AnswerComment = obj({
	quote: str({ min: 1, max: QUOTE_MAX }),
	text: str({ min: 1, max: COMMENT_MAX }),
	/** The quick label that wrote it (its word), when one did: the agent reads which label it was. */
	label: opt(str({ min: 1, max: 120 })),
});

/** A person's comment on an answer (see `AnswerComment`). */
export type AnswerComment = Static<typeof AnswerComment>;

/** A file a remark is on: its full path. */
export const FileTarget = obj({ path: str({ min: 1, max: 4096 }) });

/** A file a remark is on (see `FileTarget`). */
export type FileTarget = Static<typeof FileTarget>;

/** A changed file's lines a remark is on: the file (relative to the repository), the side of the diff and the lines. */
export const ChangeTarget = obj({
	path: str({ min: 1, max: 4096 }),
	side: oneOf("old", "new"),
	from: int({ min: 1 }),
	to: int({ min: 1 }),
});

/** A changed file's lines a remark is on (see `ChangeTarget`). */
export type ChangeTarget = Static<typeof ChangeTarget>;

/** One row of the transcript a send carries comments on: its kind, its key and what names it, and the comments. */
export const SendRow = obj({
	/** The row's kind: "answer", "user message", "thinking", "tool call", "tool result", "entry", … (the page's words). */
	targetKind: str({ min: 1, max: 60 }),
	/**
	 * The target's id: a transcript row's own key (`answerKey(message)` for an answer, `kind:<row key>` otherwise),
	 * or — for a file, a change, a page place — `<kind>:<digest of its drafts key>` (short: never the path or the page's
	 * address).
	 */
	answerKey: str({ min: 1, max: 200 }),
	/** What names the row in the session's words (an answer's time, a tool's name), shown to the model. */
	answerAt: str({ max: 120 }),
	/** A file the remarks are on (when `targetKind` is "file"): its full path. */
	file: opt(FileTarget),
	/** A change's lines the remarks are on (when `targetKind` is "change"): its file, side and line range. */
	change: opt(ChangeTarget),
	comments: arr(AnswerComment, { min: 1, max: COMMENTS_MAX }),
});

/** One row of a send (see `SendRow`). */
export type SendRow = Static<typeof SendRow>;

/** How many rows one send may carry (the transcript's remarks, sent together). */
export const ROWS_MAX = 60;

/**
 * What a person sends to the session's agent: their comments, on one row of the transcript (the row panel's Send
 * Feedback) or on every row they remarked (the Remarks panel's Send Feedback, one message), and — with "Send with a
 * note" — one final note on top of all of them. An id the page chose places a retried send once.
 */
export const SendArgs = obj({
	/** The session whose main conversation the comments go to. */
	session: str({ min: 1, max: 200 }),
	/** The rows the comments are on, in the order they were remarked. */
	rows: arr(SendRow, { min: 1, max: ROWS_MAX }),
	/** The final note on top of all the rows' comments (Plannotator's "Send with a note"). */
	note: opt(str({ min: 1, max: COMMENT_MAX })),
	// The server places it as `annotate:<first key>:<id>`, within the 200 characters an input's request id may have.
	requestId: str({ min: 1, max: 120 }),
});

/** What a person sends (see `SendArgs`). */
export type SendArgs = Static<typeof SendArgs>;

/**
 * A person's comments (`toaster.plannotator.comments`), as the transcript draws them: the rows they are on (each its kind,
 * key and what names it, and its comments) and the final note when one was written ("Send with a note"). Placed as an
 * input by the person who sent them (the harness keeps the author beside it); the main agent reads it as their
 * message. Entries stored before a send could carry several rows hold one row's fields at the top (`targetKind`,
 * `answerKey`, `answerAt`, `comments`), no `rows`; entries stored before targets were kinds carry no `targetKind`.
 */
export type AnswerCommentsData = {
	/** The rows of this send (one for a row's Send Feedback, all remarked for the Remarks panel's). */
	readonly rows?: CommentRow[];
	/** An overall/final note on top of the comments, when one was written ("Send with a note"). */
	readonly note?: string;
	// One row's fields, for an entry stored before `rows` (see the head; never written now).
	readonly targetKind?: string;
	readonly answerKey?: string;
	readonly answerAt?: string;
	// Mutable: an entry's data is a `JsonValue`, whose arrays are.
	readonly comments?: AnswerComment[];
};

/** One row of a stored send: its kind, key, words and comments. */
export type CommentRow = {
	readonly targetKind?: string;
	readonly answerKey: string;
	readonly answerAt: string;
	readonly file?: FileTarget;
	readonly change?: ChangeTarget;
	readonly comments: AnswerComment[];
};

/** A person's comments on a transcript row (see `AnswerCommentsData`). */
export const AnswerComments = plannotatorPlugin.entry<AnswerCommentsData>("comments");

/**
 * The remote the page calls (`SendArgs`): its one method `send` delivers the caller's comments on an answer to the
 * session's main agent, and answers `{ sent }` when placed. Served on the server's host (a remote of the server, not
 * of a kind); admitted for a person whose access to the session lets them send to its agent (`server.ts`).
 */
export const AnnotateSend = plannotatorPlugin.remote("send", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: {
		send: method(SendArgs, obj({ sent: str() })),
	},
});

/** What a run of the vanilla Plannotator CLI (the composer button) came to. */
export const RunOutcome = union([
	obj({ placed: lit(true) }),
	obj({
		placed: lit(false),
		/** The person closed Plannotator without submitting: nothing placed. */
		cancelled: opt(lit(true)),
		/** Why nothing was placed: the CLI is not installed, the path names nothing, nothing was written, or a refusal. */
		error: opt(oneOf("notInstalled", "noPath", "nothingToSend")),
	}),
]);

/** What a run of the CLI came to (see `RunOutcome`). */
export type RunOutcome = Static<typeof RunOutcome>;

/** Where the conversation works: the machine and the folder, as the page read them (`useConversationLocation`). */
export const RunLocation = obj({ machine: str({ min: 1, max: 200 }), folder: str({ min: 1, max: 4_096 }) });

/** Where the conversation works (see `RunLocation`). */
export type RunLocation = Static<typeof RunLocation>;

/**
 * The remote the page calls to run the vanilla Plannotator CLI on the conversation's machine (the composer button):
 * `review` runs `plannotator review --json` in the conversation's folder, `annotate` runs `plannotator annotate <path>
 * --json` on a file or a folder; the CLI opens the browser there and prints its JSON when the person submits, and the
 * result is placed in the conversation as the calling person's `AnswerComments` message. Served on the server's host;
 * admitted for a person who may use the machine at the session and may send to the session's agent.
 */
export const AnnotateRun = plannotatorPlugin.remote("run", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: {
		/** Review the conversation's current changes: `plannotator review --json` in `at`'s folder. */
		review: method(obj({ conversation: str({ min: 1, max: 200 }), at: RunLocation }), RunOutcome),
		/** Annotate a file or a folder: `plannotator annotate <path> --json` (`path` as given, or a full path). */
		annotate: method(
			obj({ conversation: str({ min: 1, max: 200 }), at: RunLocation, path: str({ min: 1, max: 4_096 }) }),
			RunOutcome,
		),
	},
});
