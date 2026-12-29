// A person's comments on an answer, delivered to the session's main agent: the server side of the plugin. The page
// calls `AnnotateSend.send` as the person's signed-in link: who sent them is the call's principal, never anything the
// request says. The server places them as an input of the plugin's own entry kind (`AnswerComments`) through the
// sessions plugin's `SessionControl`, authored by that person, exactly as a document's comments
// (`pi.markdown-documents`) or a widget's send (`pi.html-widgets`) are. The model reads the person's sender block, then
// the comments in the annotate-last text `commentsText` builds (`annotateMessageFeedback` + `# Message Annotations`).
//
// Not a thing: an answer has no object of its own in the things layer (it is an entry of the session's transcript). So
// `AnnotateSend` is a remote served on the server's host, holding only the host (`ServerRuntime.host`), and the session
// is the one the caller names, checked as every send is: the caller must be a person, must be let in on the session
// and its agent must not have "send" ticked away; the input is placed by the server (which alone `SessionControl`
// admits).

import {
	allow,
	constant,
	type Ctx,
	defineFacet,
	forbidden,
	type Host,
	invalid,
	type PiRoamPrincipal,
	sessionOf,
	until,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { callerKey, ServerRuntime, SessionAccess } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { type AnswerCommentsData, AnswerComments, AnnotateSend, type CommentRow, type SendArgs } from "./contract.ts";
import { annotateMessageFeedback } from "@plannotator/core/feedback-templates";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { messages } from "./messages.ts";
import { QuickResponses, QuickResponsesShown, RemarkTheme } from "./preferences.ts";

/** The most characters an input's text may have (`ServerInput.text`'s bound), as the harness counts them. */
const SAID_MAX = 100_000;

export default defineFacet((host, self) => {
	// The person's own preferences: the remark cards' theme and the quick responses (`preferences.ts`).
	self.contribute(Preferences, [RemarkTheme, QuickResponses, QuickResponsesShown]);
	// Admits every caller here; each send checks its caller is a person and may send to the session's agent.
	host.serve(
		AnnotateSend,
		(_params, _principal, _admitted, self) => {
			const runtime = self.registry(ServerRuntime);
			return {
				send: (args: SendArgs, ctx: Ctx<PiRoamPrincipal>) => sent(runtime.value.host, args, ctx),
			};
		},
		{ admit: () => constant(allow({})) },
	);
});

/** Delivers `args`' comments (one row's, or every remarked row's, with the final note when one was written) to the
 *  session's main agent, as the calling person: one message. */
async function sent(
	host: Pick<Host<PiRoamPrincipal>, "root">,
	{ session: sessionId, rows, note, requestId }: SendArgs,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<{ sent: string }> {
	const principal = ctx.principal;
	if (principal?.kind !== "person") throw forbidden("annotate: only a person sends comments on an answer");
	const session = sessionOf(sessionId as never);
	const access = await ctx.get(SessionAccess, { session, callerKey: callerKey(principal) });
	// Held until the input is placed: the person's right to send withdrawn meanwhile stops it.
	const lost = new AbortController();
	const watching = new AbortController();
	try {
		const sends = (now: { readonly ticks: readonly string[] } | null) => now?.ticks.includes("send") === true;
		// Its first answer once loaded (`undefined` until then).
		if (!sends(await until(access.answer, (now) => now !== undefined, ctx))) throw mayNotSend();
		void until(access.answer, (now) => !sends(now), withAbortSignal(watching.signal, ctx)).then(
			() => lost.abort("send"),
			() => lost.abort("send"),
		);
		const data: AnswerCommentsData = {
			rows: rows.map((row): CommentRow => ({
				targetKind: row.targetKind,
				answerKey: row.answerKey,
				answerAt: row.answerAt,
				...(row.file === undefined ? {} : { file: { path: row.file.path } }),
				...(row.change === undefined ? {} : { change: { ...row.change } }),
				comments: row.comments.map(({ quote, text, label }) => ({ quote, text, ...(label === undefined ? {} : { label }) })),
			})),
			...(note === undefined || note.trim() === "" ? {} : { note: note.trim() }),
		};
		const text = commentsText(data);
		const length = codePoints(text);
		if (length > SAID_MAX) {
			throw invalid("args", `annotate: the comments read as ${length} characters; at most ${SAID_MAX}`, {
				message: messages.message("tooLong"),
			});
		}
		await host.root(
			async (root) =>
				(await root.get(SessionControl, { session })).send(
					{
						text,
						author: { kind: "person", person: principal.person, name: principal.name },
						entry: { kind: AnswerComments.kind, data },
						// Per row(s): a send of the same rows never passes for another's with the same id.
						requestId: `annotate:${rows.map((row) => row.answerKey).join(",")}:${requestId}`.slice(0, 200),
						whenBusy: "followUp",
					},
					root,
				),
			withAbortSignal(lost.signal, ctx),
		);
	} catch (error) {
		if (lost.signal.reason === "send") throw mayNotSend();
		throw error;
	} finally {
		watching.abort();
		access.release();
	}
	return { sent: rows.map((row) => row.answerKey).join(",") };
}

/** The refusal of a person who may not send to the session's agent. */
function mayNotSend() {
	return forbidden("annotate: you may not send to this session's agent", {
		message: messages.message("failed"),
	});
}

/** How many characters `text` has as the harness's schema counts them (Unicode code points). */
function codePoints(text: string): number {
	let pairs = 0;
	for (let at = 0; at < text.length; at++) if (splits(text, at)) pairs++;
	return text.length - pairs;
}

const isHighSurrogate = (code: number) => code >= 0xd800 && code <= 0xdbff;
const isLowSurrogate = (code: number) => code >= 0xdc00 && code <= 0xdfff;

/** Whether offset `at` of `text` falls between a surrogate pair's halves. */
function splits(text: string, at: number): boolean {
	return isLowSurrogate(text.charCodeAt(at)) && isHighSurrogate(text.charCodeAt(at - 1));
}

/**
 * What the model reads of a send, in Plannotator's annotate-last shape (`exportMessageAnnotations` +
 * `annotateMessageFeedback`, `@plannotator/core/feedback-templates`): a title (`# Message Annotations`), then one
 * section per remarked row (`## Message N` — its kind and what names it), each comment numbered with the words quoted
 * and the person's note under it; the final note last (`### Final note`, and the closing line, `Please address the
 * annotation feedback above.`). All text the person wrote is escaped (it is inside a message, never HTML).
 */
function commentsText(data: AnswerCommentsData): string {
	const rows = data.rows ?? (data.answerKey === undefined ? [] : [data as CommentRow]);
	let n = 0;
	const sections = rows.map((row, at) => {
		const kind = row.targetKind ?? "answer";
		const comments = (row.comments ?? []).map(({ quote, text, label }) => {
			n += 1;
			const named = label === undefined ? "" : ` (${label})`;
			return `### ${n}. Feedback on: "${quote}"${named}\n> ${text.replace(/\r?\n/g, "\n> ")}\n`;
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
	return annotateMessageFeedback(`${sections.join("\n")}${note}`);
}

/** `text` escaped for an XML-like element. */
function escaped(text: string): string {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
