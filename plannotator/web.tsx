// The Plannotator plugin's page side: an `AnswerFoot` replacement that keeps the built-in foot (Copy, Quote, time) and
// adds the comments of that answer under it (a stacked panel, in flow), the page's one annotation layer (Plannotator's
// toolbar / comment card on a selection anywhere a transcript row shows), the Remarks side panel (a side entry of
// `SessionParts`, opened by a button in the session header), and the entry renderer for the `AnswerComments` entry the
// transcript shows after a Send.
//
// The layer is one per page: the first mounted answer foot draws it (every transcript with an answer has a foot; the
// layer itself finds the row the selection is in). The foot of the answer the selection is in passes its answer's key
// (`props.answer.key`), so an answer's comments keep the key the first version stored them under; any other row's
// comments key on `kind:hash` of the row's text (`annotate.tsx` `targetOf`). The comments go to the session the page's
// route names (`useRoute`: the target's workspace is the session's workspace).
//
// Drafts live in one stored page slot (`drafts.ts`: a record by key), so the foot's panel (its answer's key), the
// layer (the row being annotated) and the side panel (every key) read and write the same store.

import { defineFacet, sessionOf, Translations } from "@earendil-works/pi-roam/v1";
import {
	Components,
	componentOf,
	useAction,
	useHeld,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { preferenceSection, preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { RemarkTheme } from "./preferences.ts";
import { QuickResponsesSection, ThemePicker } from "./preferences.web.tsx";
import {
	AnswerFoot,
	type AnswerFootProps,
	entryRenderer,
	SessionParts,
	sidePart,
	type SidePartProps,
	useSessionSide,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { Button, Text } from "@earendil-works/elanor-react";
import { DraftIcon } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
	CommentCard,
	CommentPanel,
	kindLabel,
	kindOfKey,
	quickResponseText,
	SelectionToolbar,
	RemarksSide,
	type RowTarget,
	type SelectedWords,
	useTranscriptSelection,
	withComment,
} from "./annotate.tsx";
import { AnnotateSend, AnswerComments, type AnswerCommentsData, type SendArgs } from "./contract.ts";
import { RemarksPane } from "./contract.web.ts";
import { plannotatorWeb } from "./web-plugin.ts";
import { CommentDrafts, draftsOf, type DraftRecord, type DraftComments, withDrafts } from "./drafts.ts";
import { messages } from "./messages.ts";

/** The quick responses' settings section name (in the person's settings, `?modal=pi.chrome.me/<name>`). */
const QUICK_SECTION = "annotate-quick-responses";

/** A hold reading no member. */
const NO_READ = [] as const;

/** The plugin's page facet: the `AnswerFoot` replacement, the entry renderer, the Remarks side panel, the plugin's
 *  texts. */
export default defineFacet((_host, self) => {
	self.contribute(Components, [componentOf(AnswerFoot, AnnotatedFoot, { replaces: true })]);
	entryRenderer(self, AnswerComments, AnswerCommentsBody);
	self.contribute(SessionParts, [
		sidePart({
			token: RemarksPane,
			title: messages.message("remarks"),
			icon: DraftIcon,
			component: RemarksView,
			opens: "menu",
		}),
		{ slot: "header", part: plannotatorWeb.id("remarks"), component: RemarksButton },
	]);
	self.contribute(Translations, messages.translations);
	// The person's settings: the remark cards' theme (a choice row in Preferences) and the quick responses (a section).
	preferenceView(self, {
		preference: RemarkTheme,
		title: messages.message("themeTitle"),
		group: messages.message("themeGroup"),
		description: messages.message("themeHint"),
		component: ThemePicker,
	});
	preferenceSection(self, {
		name: QUICK_SECTION,
		title: messages.message("quickResponsesTitle"),
		icon: DraftIcon,
		component: QuickResponsesSection,
	});
});

/**
 * Which answer foot draws the page's one annotation layer: the first mounted. A tiny store (`useSyncExternalStore`)
 * so that when the first foot unmounts another takes the layer over.
 */
const feet = { ids: [] as symbol[], listeners: new Set<() => void>() };
function notifyFeet(): void {
	for (const listener of feet.listeners) listener();
}
function subscribeFeet(listener: () => void): () => void {
	feet.listeners.add(listener);
	return () => feet.listeners.delete(listener);
}
function useFirstFoot(): boolean {
	const id = useRef<symbol>(undefined);
	if (id.current === undefined) id.current = Symbol("foot");
	useEffect(() => {
		const mine = id.current!;
		feet.ids.push(mine);
		notifyFeet();
		return () => {
			feet.ids = feet.ids.filter((each) => each !== mine);
			notifyFeet();
		};
	}, []);
	return useSyncExternalStore(subscribeFeet, () => feet.ids[0] === id.current, () => false);
}

/** The annotated foot: the built-in foot, the comments of this answer stacked under it (in flow), and (from the first
 *  foot on the page) the annotation layer. */
function AnnotatedFoot(props: AnswerFootProps) {
	const first = useFirstFoot();
	// This foot's answer element: the foot draws inside the answer's own `<article data-transcript-answer>`, so the
	// element around this foot names the answer exactly.
	const anchor = useRef<HTMLDivElement>(null);
	const mine = anchor.current?.closest('[data-transcript-answer]') ?? null;
	return (
		<>
			<div ref={anchor} style={{ display: "contents" }} data-toaster-plannotator-anchor="" />
			<props.BuiltIn {...props} />
			<AnswerPanel answerKey={props.answer.key} answerAt={props.time?.label ?? ""} />
			{first ? <Layer mine={mine} answerKey={props.answer.key} answerAt={props.time?.label ?? ""} /> : null}
		</>
	);
}

/** The comments of this answer not sent yet, stacked in flow under its foot (`CommentPanel`). */
function AnswerPanel({ answerKey, answerAt }: { readonly answerKey: string; readonly answerAt: string }) {
	const [record, setRecord] = useDrafts();
	const [editing, setEditing] = useState<number>();
	const drafts = record[answerKey];
	const session = useSessionOfRoute();
	const sender = useRowSend(session ?? "", answerKey);
	if (drafts === undefined) return null;
	const change = (next: (now: DraftComments | null) => DraftComments | null) => {
		setRecord((now) => withDrafts(now, answerKey, next(now[answerKey] ?? null)));
	};
	return (
		<CommentPanel
			drafts={drafts}
			editing={editing}
			onEdit={setEditing}
			onSaveEdit={(index, text) => {
				change((now) => withComment(now, index, text));
				setEditing(undefined);
			}}
			onRemove={(index) => {
				change((now) => withComment(now, index, undefined));
				if (editing !== undefined && editing > index) setEditing(editing - 1);
				else if (editing === index) setEditing(undefined);
			}}
			onClear={() => {
				setEditing(undefined);
				setRecord((now) => withDrafts(now, answerKey, null));
			}}
			onSend={() => void sender.send(drafts, (next) => change(() => next))}
			sending={sender.pending}
			error={sender.error}
		/>
	);
}

/** The page's one annotation layer: follows the selection in any transcript row and draws the Comment pill (or the
 *  comment card) near the selected words; a comment written there goes into the drafts store under the row's key,
 *  where the foot's panel (an answer) or the Remarks side panel shows it. */
function Layer({
	mine,
	answerKey,
	answerAt,
}: {
	readonly mine: Element | null;
	/** The first foot's (this one's) answer key and time, used when the selection is in this answer: the foot's own
	 *  identity, since the answer element in the DOM carries no key. */
	readonly answerKey: string;
	readonly answerAt: string;
}) {
	const session = useSessionOfRoute();
	const [writing, setWriting] = useState<(SelectedWords & { readonly target: RowTarget }) | undefined>();
	const selection = useTranscriptSelection(writing === undefined);
	const [record, setRecord] = useDrafts();
	const keyOf = (target: RowTarget): string =>
		target.kind === "answer" && mine !== null && target.element === mine ? answerKey : target.key;
	/** Adds a comment on the selected words of `target` (its row's key) with `text`; the selection is then let go. */
	const addTo = (picked: SelectedWords & { readonly target: RowTarget }, text: string) => {
		const key = keyOf(picked.target);
		setRecord((now) => {
			const have = now[key];
			const comments = [...(have?.comments ?? []), { quote: picked.quote, text }];
			const next = have === undefined ? draftsOf(comments) : { ...have, requestId: newRequestId(), comments };
			return withDrafts(now, key, next);
		});
		setWriting(undefined);
		window.getSelection()?.removeAllRanges();
	};
	return (
		<>
			{writing !== undefined ? (
				<CommentCard selection={writing} onAdd={(text) => addTo(writing, text)} onCancel={() => setWriting(undefined)} />
			) : null}
			{writing === undefined && selection !== undefined && session !== undefined ? (
				<SelectionToolbar
					selection={selection}
					onCancel={() => window.getSelection()?.removeAllRanges()}
					onComment={() => setWriting(selection)}
					onQuick={(response) => addTo(selection, quickResponseText(response))}
				/>
			) : null}
		</>
	);
}

/** A fresh request id for a changed set of comments (its send is a send of its own; see `drafts.ts`). */
function newRequestId(): string {
	return crypto.randomUUID();
}

/** The Remarks side panel (`RemarksPane`): every row's comments not sent yet, one group per row, each editable and
 *  deletable, with one global send (and optional final note) at the foot. */
function RemarksView({ session }: SidePartProps<undefined>) {
	const [record, setRecord] = useDrafts();
	const sender = useSender(session);
	const [error, setError] = useState<string | undefined>();
	const change = useCallback(
		(key: string, next: (now: DraftComments | null) => DraftComments | null) => {
			setRecord((now) => withDrafts(now, key, next(now[key] ?? null)));
		},
		[setRecord],
	);
	// Every remarked row's comments, one message, with the final note when one was written.
	const sendAll = async (note?: string) => {
		const rows = rowsOf(record, undefined);
		if (rows.length === 0) return;
		const first = record[rows[0]!.answerKey]!;
		const result = await sender.send(rows, note, first.requestId);
		if (result.kind === "done") {
			setError(undefined);
			setRecord(() => ({}));
		} else setError(result.error);
	};
	return (
		<RemarksSide
			error={error ?? sender.error}
			onChange={change}
			onClearAll={() => {
				setError(undefined);
				setRecord(() => ({}));
			}}
			onSendAll={(note) => void sendAll(note)}
			record={record}
			sending={sender.pending}
		/>
	);
}

/** The session header's Remarks button: opens (or focuses) the Remarks side panel, with the count of comments not
 *  sent yet. */
function RemarksButton(_props: { readonly session: string; readonly conversation: string }) {
	const { t } = useMessages(messages);
	const side = useSessionSide();
	const [record] = useDrafts();
	const count = Object.values(record).reduce((sum, drafts) => sum + drafts.comments.length, 0);
	if (side === undefined) return null;
	return (
		<Button
			data-toaster-plannotator-remarks=""
			density="compact"
			hierarchy="tertiary"
			iconStart={<DraftIcon />}
			onClick={() => side.open(RemarksPane)}
		>
			{t("remarks")}
			{count === 0 ? null : ` · ${count}`}
		</Button>
	);
}

/** The drafts store (`CommentDrafts`: one stored page slot, a record by key) and its setter. */
function useDrafts(): readonly [DraftRecord, (next: (now: DraftRecord) => DraftRecord) => void] {
	const [value, set] = usePageSlot(CommentDrafts, "");
	return [value, set] as const;
}

/** A send's rows from the drafts record: one row (`key`), or every row with drafts (none: `key` undefined). The
 *  row's kind is its key's prefix (`answer:…`, `thinking:…`); an answer's time is not kept in the record (`""`). */
function rowsOf(record: DraftRecord, key: string | undefined): SendArgs["rows"] {
	const keys = key === undefined ? Object.keys(record) : [key];
	const rows: SendArgs["rows"] = [];
	for (const each of keys) {
		const drafts = record[each];
		if (drafts === undefined) continue;
		rows.push({
			targetKind: kindOfKey(each),
			answerKey: each,
			answerAt: "",
			comments: drafts.comments.map(({ quote, text }) => ({ quote, text })),
		});
	}
	return rows;
}

/** The `AnnotateSend` remote (held) and its action, as one function sending `rows` with the optional final `note`:
 *  `{ kind: "done" }` placed, or `{ kind: "failed", error }`. */
function useSender(session: string) {
	const hold = useHeld(AnnotateSend, {}, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const send = useCallback(
		async (rows: SendArgs["rows"], note: string | undefined, requestId: string) => {
			if (held === undefined) return { kind: "failed" as const, error: "loading" };
			const args: SendArgs = {
				session,
				rows,
				...(note === undefined || note.trim() === "" ? {} : { note: note.trim() }),
				requestId,
			};
			const sent = await action.run((ctx) => held.plain.send(args, ctx));
			return sent.kind === "done"
				? { kind: "done" as const }
				: { kind: "failed" as const, error: sent.kind === "failed" ? sent.error : "busy" };
		},
		[session, held, action],
	);
	return { send, pending: action.pending, error: action.error as string | undefined };
}

/** One row's send (the panel under an answer): sends the answer's comments alone, no note. `send(drafts, change)`
 *  clears them when placed; `pending` and `error` for the control. */
function useRowSend(session: string, answerKey: string) {
	const hold = useHeld(AnnotateSend, {}, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const [error, setError] = useState<string | undefined>();
	const send = async (drafts: DraftComments, change: (next: DraftComments | null) => void) => {
		if (held === undefined) return;
		const args: SendArgs = {
			session,
			rows: [
				{
					targetKind: kindOfKey(answerKey),
					answerKey,
					answerAt: "",
					comments: drafts.comments.map(({ quote, text }) => ({ quote, text })),
				},
			],
			requestId: drafts.requestId,
		};
		const sent = await action.run((ctx) => held.plain.send(args, ctx));
		if (sent.kind === "done") {
			setError(undefined);
			change(null);
		} else setError(sent.kind === "failed" ? sent.error : "busy");
	};
	return { pending: action.pending, error: error ?? action.error, send };
}

/** A person's comments, as the transcript draws them (`AnswerComments`): the final note first (when one was written),
 *  then each row (its kind and time) and its comments; an entry stored before rows existed draws its one row. */
function AnswerCommentsBody({ entry }: { readonly entry: { readonly data: AnswerCommentsData } }) {
	const { t } = useMessages(messages);
	const { note } = entry.data;
	const rows = entry.data.rows ?? [
		{
			targetKind: entry.data.targetKind,
			answerKey: entry.data.answerKey ?? "",
			answerAt: entry.data.answerAt ?? "",
			comments: entry.data.comments ?? [],
		},
	];
	return (
		<div data-toaster-plannotator-sent="" data-toaster-plannotator-sent-rows={rows.length}>
			{rows.map((row, at) => (
				<div data-toaster-plannotator-sent-row={at} key={`${at}:${row.answerKey}`}>
					<Text style={{ display: "block", color: "var(--semantic-color-text-secondary)", font: "var(--semantic-typography-ui-secondary)" }}>
						{t("sentFrom")} {kindLabel(t, row.targetKind ?? "answer")}
						{row.answerAt === "" ? null : ` · ${row.answerAt}`}
					</Text>
					<ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
						{row.comments.map(({ quote, text }, index) => (
							<li key={`${index}:${quote}`} data-toaster-plannotator-sent-comment={index}>
								<Text
									style={{
										display: "block",
										paddingInlineStart: "8px",
										borderInlineStart: "2px solid var(--semantic-color-border-primary)",
										color: "var(--semantic-color-text-secondary)",
										font: "var(--semantic-typography-ui-secondary)",
									}}
								>
									{quote}
								</Text>
								<Text style={{ display: "block" }}>{text}</Text>
							</li>
						))}
					</ul>
				</div>
			))}
			{note === undefined ? null : (
				<Text data-toaster-plannotator-sent-note="" style={{ display: "block", marginTop: "6px" }}>
					{note}
				</Text>
			)}
		</div>
	);
}

/** The session the page's route names (the target's workspace is the session's workspace), or `undefined` where the
 *  route names none (home, an unknown address). */
function useSessionOfRoute(): string | undefined {
	const route = useRoute();
	const target = route.kind === "target" || route.kind === "at" ? route.target : undefined;
	if (target === undefined) return undefined;
	return String(sessionOf(target.workspace as never));
}
