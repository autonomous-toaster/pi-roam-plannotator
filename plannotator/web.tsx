// The Plannotator plugin's page side: an `AnswerFoot` replacement that keeps the built-in foot (Copy, Quote, time) and
// adds the annotations of that answer under it (a stacked panel, in flow), the page's one annotation layer (Plannotator's
// toolbar / comment card on a selection anywhere a transcript row shows), the Annotations side panel (a side entry of
// `SessionParts`, opened by a button in the session header), and the entry renderer for the `AnswerComments` entry the
// transcript shows after a Send.
//
// The layer is one per page: the first mounted answer foot draws it (every transcript with an answer has a foot; the
// layer itself finds the row the selection is in). The foot of the answer the selection is in passes its answer's key
// (`props.answer.key`), so an answer's annotations keep the key the first version stored them under; any other row's
// annotations key on `kind:hash` of the row's text (`annotate.tsx` `targetOf`). The annotations go to the session the
// page's route names (`useRoute`: the target's workspace is the session's workspace).
//
// Drafts live in one stored page slot (`drafts.ts`: a record by key), so the foot's panel (its answer's key), the
// layer (the row being annotated) and the side panel (every key) read and write the same store. Highlights of the
// unsent annotations are painted over the page (`highlight.ts`: CSS Custom Highlights, one per colour, plus the
// reserved one of the annotation being looked at); the Annotations panel's click asks the page to reveal an
// annotation's words (`reveal.ts`), which the layer answers for a transcript row and the other views for their own.

import { defineFacet, sessionOf, Translations } from "@earendil-works/pi-roam/v1";
import {
	Components,
	componentOf,
	useAction,
	useComponent,
	useHeld,
	useMessages,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { preferenceSection, preferenceView, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { BrowserButtonShown } from "./preferences.ts";
import { colourOf, QuickResponses, RemarkTheme } from "./preferences.ts";
import { BrowserButtonToggle, QuickResponsesSection, ThemePicker } from "./preferences.web.tsx";
import {
	AnswerFoot,
	type AnswerFootProps,
	composerPart,
	entryRenderer,
	SessionParts,
	sidePart,
	type SidePartProps,
	TranscriptEntryLink,
	useSessionSide,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { BrowserButton } from "./browser-button.tsx";
import { FilePane, fileViewer } from "@earendil-works/pi-roam/v1/web/files";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { ChangesPaneToken } from "@earendil-works/pi-roam/v1/web/vcs";
import { Button, Text } from "@earendil-works/elanor-react";
import { DraftIcon } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
	AnnotationsSide,
	CommentCard,
	CommentPanel,
	kindLabel,
	kindOfKey,
	quickLabelId,
	quickResponseText,
	SelectionToolbar,
	type RowTarget,
	type SelectedWords,
	useTranscriptSelection,
	withComment,
} from "./annotate.tsx";
import { AnnotateSend, AnswerComments, type AnswerCommentsData, type SendArgs } from "./contract.ts";
import { AnnotationsPane } from "./contract.web.ts";
import { plannotatorWeb } from "./web-plugin.ts";
import {
	CommentDrafts,
	draftsOf,
	type DraftRecord,
	type DraftComments,
	type RemarkLabelInput,
	quoteOf,
	remarkOf,
	withDrafts,
} from "./drafts.ts";
import { findRange, useRemarkHighlights } from "./highlight.ts";
import { messages } from "./messages.ts";
import {
	consumeReveal,
	markRevealed,
	requestReveal,
	scrollRangeIntoView,
	useRevealed,
	useRevealRequest,
} from "./reveal.ts";
import { PlannotateFile } from "./viewer.tsx";
import { marksOf, parseChangeKey, parseFileKey, targetKindOfKey } from "./targets.ts";
import { changeMarks, changeRange, diffForPath, keyOfSelection, readDiffSelection } from "./diff.ts";

/** The quick responses' settings section name (in the person's settings, `?modal=pi.chrome.me/<name>`). */
const QUICK_SECTION = "annotate-quick-responses";

/** A hold reading no member. */
const NO_READ = [] as const;

/** The plugin's page facet: the `AnswerFoot` replacement, the entry renderer, the Annotations side panel, the file
 *  viewer, the plugin's texts. */
export default defineFacet((_host, self) => {
	self.contribute(Components, [componentOf(AnswerFoot, AnnotatedFoot, { replaces: true })]);
	entryRenderer(self, AnswerComments, AnswerCommentsBody);
	self.contribute(SessionParts, [
		sidePart({
			token: AnnotationsPane,
			title: messages.message("annotations"),
			icon: DraftIcon,
			component: AnnotationsView,
			opens: "menu",
		}),
		{ slot: "header", part: plannotatorWeb.id("annotations"), component: AnnotationsButton },
	]);
	self.contribute(Translations, messages.translations);
	// The file viewer: a Markdown file shown the plugin's way, annotatable like a transcript row.
	fileViewer(self, {
		viewer: plannotatorWeb.id("markdown"),
		title: messages.message("viewerMarkdown"),
		extensions: ["md", "markdown", "mdown", "mkd"],
		holds: "text",
		component: PlannotateFile,
	});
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
	// The composer's Plannotator button (the vanilla CLI in the browser) and its setting.
	composerPart(self, { slot: "controls", part: plannotatorWeb.id("browser"), component: BrowserButton });
	preferenceView(self, {
		preference: BrowserButtonShown,
		title: messages.message("browserButtonTitle"),
		group: messages.message("themeGroup"),
		description: messages.message("browserButtonHint"),
		component: BrowserButtonToggle,
	});
});

/**
 * Which host draws the page's one annotation layer: the first mounted (an answer's foot, or the file viewer). A tiny
 * store (`useSyncExternalStore`) so that when the first host unmounts another takes the layer over.
 */
const hosts = { ids: [] as symbol[], listeners: new Set<() => void>() };
function notifyHosts(): void {
	for (const listener of hosts.listeners) listener();
}
function subscribeHosts(listener: () => void): () => void {
	hosts.listeners.add(listener);
	return () => hosts.listeners.delete(listener);
}
function useFirstHost(): boolean {
	const id = useRef<symbol>(undefined);
	if (id.current === undefined) id.current = Symbol("host");
	useEffect(() => {
		const mine = id.current!;
		hosts.ids.push(mine);
		notifyHosts();
		return () => {
			hosts.ids = hosts.ids.filter((each) => each !== mine);
			notifyHosts();
		};
	}, []);
	return useSyncExternalStore(subscribeHosts, () => hosts.ids[0] === id.current, () => false);
}

/** The annotated foot: the built-in foot, the annotations of this answer stacked under it (in flow), and (from the first
 *  host on the page) the annotation layer. */
function AnnotatedFoot(props: AnswerFootProps) {
	const first = useFirstHost();
	// This foot's answer element: the foot draws inside the answer's own `<article data-transcript-answer>`, so the
	// element around this foot names the answer exactly.
	const anchor = useRef<HTMLDivElement>(null);
	const mine = (anchor.current?.closest("[data-transcript-answer]") ?? null) as HTMLElement | null;
	return (
		<>
			<div ref={anchor} style={{ display: "contents" }} data-toaster-plannotator-anchor="" />
			<props.BuiltIn {...props} />
			<AnswerPanel answerKey={props.answer.key} answerAt={props.time?.label ?? ""} />
			{first ? <Layer mine={mine} answerKey={props.answer.key} answerAt={props.time?.label ?? ""} /> : null}
		</>
	);
}

/** The annotations of this answer not sent yet, stacked in flow under its foot (`CommentPanel`). */
function AnswerPanel({ answerKey, answerAt }: { readonly answerKey: string; readonly answerAt: string }) {
	const [record, setRecord] = useDrafts();
	const [editing, setEditing] = useState<number>();
	const [lost, setLost] = useState<ReadonlySet<string>>(NO_IDS);
	const drafts = record[answerKey];
	const session = useSessionOfRoute();
	const sender = useSend(session ?? "");
	const activeId = useRevealed();
	const reveal = useRevealRequest();
	// The reveal asked for one of this answer's annotations: mark it and paint the reserved highlight on its words in
	// the answer's element (the `Layer` paints the colours; this only marks the one being looked at).
	const anchor = useRef<HTMLDivElement>(null);
	const element = (anchor.current?.closest("[data-transcript-answer]") ?? null) as HTMLElement | null;
	useEffect(() => {
		if (reveal === undefined || reveal.key !== answerKey) return;
		if (drafts?.comments.some((comment) => comment.id === reveal.id) !== true) return;
		const comment = drafts.comments.find((each) => each.id === reveal.id);
		consumeReveal(reveal);
		markRevealed(reveal.id);
		const range = element === null || comment === undefined ? undefined : findRange(element, quoteOf(comment), comment.anchor?.at);
		if (range === undefined) {
			setLost((now) => new Set(now).add(reveal.id));
			return;
		}
		setLost((now) => {
			if (!now.has(reveal.id)) return now;
			const next = new Set(now);
			next.delete(reveal.id);
			return next;
		});
		scrollRangeIntoView(range);
	}, [reveal, answerKey, drafts, element]);
	if (drafts === undefined) return null;
	const change = (next: (now: DraftComments | null) => DraftComments | null) => {
		setRecord((now) => withDrafts(now, answerKey, next(now[answerKey] ?? null)));
	};
	const lostIndices = new Set<number>();
	drafts.comments.forEach((comment, index) => {
		if (lost.has(comment.id)) lostIndices.add(index);
	});
	return (
		<div ref={anchor} style={{ display: "contents" }} data-toaster-plannotator-panel-anchor="">
			<CommentPanel
				activeId={activeId}
				drafts={drafts}
				editing={editing}
				lost={lostIndices.size === 0 ? undefined : lostIndices}
				onEdit={setEditing}
				onReveal={(index) => {
					const comment = drafts.comments[index];
					if (comment !== undefined) requestReveal(answerKey, comment.id);
				}}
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
				onSend={(note) => void sender.send([rowOf(answerKey, drafts, answerAt)], note, drafts.requestId, () => change(() => null))}
				sending={sender.pending}
				error={sender.error}
			/>
		</div>
	);
}

/** No annotation ids (one set). */
const NO_IDS: ReadonlySet<string> = new Set();

/** The selection in a changed file's diff (the Changes pane, a file's "Show changes"): the lines it covers; `undefined`
 *  while nothing is selected in one. A `selectionchange` listener on the page, like the transcript's own: the diff is
 *  `pi.vcs`'s DOM and the plugin reads it as it draws. */
function useDiffSelection(enabled: boolean): (SelectedWords & { readonly change: NonNullable<ReturnType<typeof readDiffSelection>> }) | undefined {
	const [selection, setSelection] = useState<
		(SelectedWords & { readonly change: NonNullable<ReturnType<typeof readDiffSelection>> }) | undefined
	>();
	useEffect(() => {
		if (!enabled) return;
		const changed = () => {
			const sel = document.getSelection();
			if (sel === null || sel.isCollapsed || sel.rangeCount === 0) {
				setSelection(undefined);
				return;
			}
			const range = sel.getRangeAt(0);
			const change = readDiffSelection(range);
			if (change === undefined) {
				setSelection(undefined);
				return;
			}
			const words = change.text.replace(/\s+/g, " ").trim();
			const quote = words.length <= 2000 ? words : `${words.slice(0, 2000)}…`;
			const next = { quote, rect: range.getBoundingClientRect(), at: 0, change };
			setSelection((now) =>
				now?.quote === next.quote &&
				now?.change.path === next.change.path &&
				now?.change.side === next.change.side &&
				now?.change.from === next.change.from &&
				now?.change.to === next.change.to &&
				now?.rect.y === next.rect.y
					? now
					: next,
			);
		};
		document.addEventListener("selectionchange", changed);
		changed();
		return () => document.removeEventListener("selectionchange", changed);
	}, [enabled]);
	return selection;
}

/** The page's one annotation layer: follows the selection in any transcript row and draws the Comment pill (or the
 *  comment card) near the selected words; an annotation written there goes into the drafts store under the row's
 *  key, where the foot's panel (an answer) or the Annotations side panel shows it. It also paints the unsent
 *  annotations' highlights over the transcript rows the page shows, and answers the panel's reveal for a row. */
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
	const [writingChange, setWritingChange] = useState<
		(SelectedWords & { readonly change: NonNullable<ReturnType<typeof readDiffSelection>> }) | undefined
	>();
	const selection = useTranscriptSelection(writing === undefined && writingChange === undefined);
	const diffSelection = useDiffSelection(writing === undefined && writingChange === undefined);
	const [record, setRecord] = useDrafts();
	const keyOf = (target: RowTarget): string =>
		target.kind === "answer" && mine !== null && target.element === mine ? answerKey : target.key;
	const [quicks] = usePreference(QuickResponses);
	/** Adds an annotation on the selected words of `target` (its row's key): from `label` when a quick response wrote it,
	 *  else what the person wrote (`text`). The selection is then let go. */
	const addTo = (
		picked: SelectedWords & { readonly target: RowTarget },
		text: string,
		label: RemarkLabelInput | undefined,
	) => {
		const key = keyOf(picked.target);
		const entry = entryOf(picked.target.element);
		setRecord((now) => {
			const have = now[key];
			const comment = remarkOf(picked.quote, text, label, picked.at, entry);
			const comments = [...(have?.comments ?? []), comment];
			const next = have === undefined ? draftsOf(comments) : { ...have, requestId: newRequestId(), comments };
			return withDrafts(now, key, next);
		});
		setWriting(undefined);
		window.getSelection()?.removeAllRanges();
	};
	/** Adds a change annotation on the selected lines of `picked.change` with `text` (from `label` when a quick
	 *  response wrote it); the selection is then let go. */
	const addChangeTo = (
		picked: SelectedWords & { readonly change: NonNullable<ReturnType<typeof readDiffSelection>> },
		text: string,
		label: RemarkLabelInput | undefined,
	) => {
		const key = keyOfSelection(picked.change);
		setRecord((now) => {
			const have = now[key];
			const comment = remarkOf(picked.quote, text, label, undefined);
			const comments = [...(have?.comments ?? []), comment];
			const next = have === undefined ? draftsOf(comments) : { ...have, requestId: newRequestId(), comments };
			return withDrafts(now, key, next);
		});
		setWritingChange(undefined);
		window.getSelection()?.removeAllRanges();
	};
	// Highlights: every unsent annotation of the transcript rows the page shows. The rows are found in the transcript's
	// DOM (the markers `rowElementOf` knows); the answer the foot belongs to is matched by its own key (`answerKey`).
	const marks = useTranscriptMarks(record, mine, answerKey);
	const changes = changeMarks(record, useRevealed());
	const allMarks = useMemo(() => [...marks.marks, ...changes.marks], [marks.key, changes.marks.length]);
	useRemarkHighlights(allMarks, marks.current ?? changes.current, `${marks.key}|${changes.marks.length}|${changes.current?.startOffset ?? ""}`);
	// The panel's reveal of a transcript row's annotation: the layer answers it for every row (the answer's own panel
	// answers its answer; this answers it too, whichever foot draws the layer).
	const reveal = useRevealRequest();
	useEffect(() => {
		if (reveal === undefined || targetKindOfKey(reveal.key) !== "row") return;
		// The answer this layer's foot belongs to is answered by its own panel (which marks it and can say its words are
		// gone in that panel); every other row, and an answer whose foot is not drawn, by the layer.
		if (reveal.key === answerKey && mine !== null) return;
		const element = rowElementForKey(reveal.key, mine, answerKey);
		const drafts = record[reveal.key];
		const comment = drafts?.comments.find((each) => each.id === reveal.id);
		consumeReveal(reveal);
		markRevealed(reveal.id);
		if (element === null || comment === undefined) {
			reportLost(reveal.key, reveal.id);
			return;
		}
		const range = findRange(element, quoteOf(comment), comment.anchor?.at);
		if (range === undefined) {
			reportLost(reveal.key, reveal.id);
			return;
		}
		scrollRangeIntoView(range);
	}, [reveal, record, mine, answerKey]);
	// The panel's reveal of a change's annotation: its lines found again in the diff showing its file (the Changes pane
	// or a file's "Show changes"); when they no longer match, the panel says so. The pane may be opening (the panel asked
	// for it in the same click): the diff is waited for a few frames before the annotation is called lost.
	useEffect(() => {
		if (reveal === undefined || targetKindOfKey(reveal.key) !== "change") return;
		const parsed = parseChangeKey(reveal.key);
		const drafts = record[reveal.key];
		const comment = drafts?.comments.find((each) => each.id === reveal.id);
		if (parsed === undefined || comment === undefined) {
			consumeReveal(reveal);
			markRevealed(reveal.id);
			reportLost(reveal.key, reveal.id);
			return;
		}
		let frame = 0;
		let tries = 0;
		const attempt = () => {
			const diff = diffForPath(parsed.path);
			const range = diff === undefined ? undefined : changeRange(diff, parsed, quoteOf(comment));
			if (range === undefined && tries < 90) {
				tries += 1;
				frame = requestAnimationFrame(attempt);
				return;
			}
			consumeReveal(reveal);
			markRevealed(reveal.id);
			if (range === undefined) reportLost(reveal.key, reveal.id);
			else scrollRangeIntoView(range);
		};
		attempt();
		return () => {
			if (frame !== 0) cancelAnimationFrame(frame);
		};
	}, [reveal, record]);
	return (
		<>
			{writing !== undefined ? (
				<CommentCard
					selection={writing}
					onAdd={(text) => addTo(writing, text, undefined)}
					onCancel={() => setWriting(undefined)}
				/>
			) : null}
			{writingChange !== undefined ? (
				<CommentCard
					selection={writingChange}
					onAdd={(text) => addChangeTo(writingChange, text, undefined)}
					onCancel={() => setWritingChange(undefined)}
				/>
			) : null}
			{writing === undefined && writingChange === undefined && selection !== undefined && session !== undefined ? (
				<SelectionToolbar
					selection={selection}
					onCancel={() => window.getSelection()?.removeAllRanges()}
					onComment={() => setWriting(selection)}
					onQuick={(response, color) => {
						const label = { response, id: quickLabelId(response, 0), color };
						addTo(selection, quickResponseText(response), label);
					}}
				/>
			) : null}
			{writing === undefined && writingChange === undefined && diffSelection !== undefined && session !== undefined ? (
				<SelectionToolbar
					selection={diffSelection}
					onCancel={() => window.getSelection()?.removeAllRanges()}
					onComment={() => setWritingChange(diffSelection)}
					onQuick={(response, color) => {
						const label = { response, id: quickLabelId(response, 0), color };
						addChangeTo(diffSelection, quickResponseText(response), label);
					}}
				/>
			) : null}
		</>
	);
}

/**
 * Every unsent annotation's highlight in the transcript rows the page shows: for each draft key of a transcript row
 * (`targetKindOfKey` "row"), its row's element (the answer whose element is `mine` for `answerKey`, else the row
 * element carrying the marker `rowElementOf` reads, found by its drawn text's digest as the key stores), and the range
 * of each annotation's words there. Plus the reserved `current` range of the annotation being looked at, when it is on
 * this page. Answers the marks, the current range and a repaint key (the marks' identity for the highlights' effect).
 */
function useTranscriptMarks(
	record: DraftRecord,
	mine: Element | null,
	answerKey: string,
): { readonly marks: ReturnType<typeof marksOf>; readonly current: Range | undefined; readonly key: string } {
	const activeId = useRevealed();
	const [tick, setTick] = useState(0);
	// The transcript's rows are drawn and re-drawn by React; a small observer re-reads the marks when rows come or go.
	useEffect(() => {
		let frame = 0;
		const schedule = () => {
			if (frame !== 0) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				setTick((n) => n + 1);
			});
		};
		const observer = new MutationObserver(schedule);
		observer.observe(document.body, { childList: true, subtree: true });
		return () => {
			observer.disconnect();
			if (frame !== 0) cancelAnimationFrame(frame);
		};
	}, []);
	const marks: ReturnType<typeof marksOf>[number][] = [];
	let current: Range | undefined;
	let repaint = `${tick}|${activeId ?? ""}`;
	for (const [key, drafts] of Object.entries(record)) {
		if (targetKindOfKey(key) !== "row") continue;
		const element = rowElementForKey(key, mine, answerKey);
		if (element === null) continue;
		for (const comment of drafts.comments) {
			const range = findRange(element, quoteOf(comment), comment.anchor?.at);
			if (range === undefined) continue;
			marks.push({ range, color: comment.color });
			if (comment.id === activeId) current = range;
			repaint += `${key}:${comment.id}:${range.startOffset}:${range.endOffset}`;
		}
	}
	return { marks, current, key: repaint };
}

/** The transcript row's element for a drafts key: the answer's own element (`mine`) when the key is the foot's answer
 *  key, else the row element in the transcript whose drawn text has the key's digest (`kind:hash`). */
function rowElementForKey(key: string, mine: Element | null, answerKey: string): HTMLElement | null {
	if (key === answerKey && mine !== null) return mine as HTMLElement;
	// An answer's own key (`a:<time>`): the transcript's row wrapper carries it as `data-row-key` (its `id` in some
	// versions); the answer's own element is the one the row draws.
	if (key.startsWith("a:")) {
		const row = document.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"]`);
		const answer = row?.querySelector<HTMLElement>("[data-transcript-answer]") ?? document.getElementById(key);
		return answer !== null && answer !== undefined && answer.hasAttribute("data-transcript-answer") ? answer : null;
	}
	const colon = key.indexOf(":");
	if (colon < 0) return null;
	const kind = key.slice(0, colon);
	const rest = key.slice(colon + 1);
	// A row's own key (`<kind>:<row key>`, `<row key>` being the wrapper's `data-row-key`: `e:8`, `act:a:…`): the wrapper
	// holds it, and the row's marked element is the one of that kind inside it (else the wrapper itself).
	const row = document.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(rest)}"]`);
	if (row !== null) {
		const markers = ROW_MARKER_SELECTORS[kind] ?? "";
		return row.querySelector<HTMLElement>(markers) ?? row;
	}
	// A row stored under the older `<kind>:<digest of its drawn words>` key (an annotation made before rows carried
	// their own key): found by the digest, while its words are the same.
	for (const element of document.querySelectorAll<HTMLElement>(`[data-transcript] ${ALL_ROW_MARKERS}`)) {
		if (element.closest("[data-transcript]") === null) continue;
		const words = (element.innerText ?? element.textContent ?? "").replace(/\s+/g, " ").trim();
		if (digestOf(words) === rest) return element;
	}
	return null;
}

/** The transcript row's marker elements, by the kind `kindOf` gives them (to find a row's element inside its wrapper). */
const ROW_MARKER_SELECTORS: { readonly [kind: string]: string } = {
	answer: '[data-transcript-answer]',
	user: '[data-transcript-user]',
	thinking: "[data-transcript-thought-row], [data-transcript-thought]",
	call: "[data-transcript-call]",
	step: "[data-transcript-step-row], [data-transcript-step]",
	results: "[data-transcript-results]",
	entry: "[data-transcript-entry]",
	activity: "[data-transcript-activity]",
	marker: "[data-transcript-marker]",
	nested: "[data-transcript-nested]",
	failed: "[data-transcript-failed]",
	handed: "[data-transcript-handed-row]",
	note: "[data-transcript-note]",
};

/** Every row marker element (one selector for the digest search of a stored legacy key). */
const ALL_ROW_MARKERS =
	'[data-transcript-answer], [data-transcript-user], [data-transcript-thought-row], [data-transcript-call], [data-transcript-step-row], [data-transcript-results], [data-transcript-entry], [data-transcript-activity], [data-transcript-marker], [data-transcript-nested], [data-transcript-failed], [data-transcript-handed-row], [data-transcript-note]';

/** FNV-1a, 32 bits, as 8 hex digits: the same digest `annotate.tsx`'s `digest` makes (a row's text to its key). */
function digestOf(text: string): string {
	let hash = 0x811c9dc5;
	for (let at = 0; at < text.length; at++) {
		hash ^= text.charCodeAt(at);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, "0");
}

/** The transcript entry id a row's element belongs to, read from the row wrapper's scroll anchor (`data-scroll-anchor`
 *  `entry:<id>`, the transcript's own anchor for a committed message); `undefined` for a row without one. */
function entryOf(element: Element | null): string | undefined {
	const anchor = element?.closest("[data-scroll-anchor]")?.getAttribute("data-scroll-anchor") ?? "";
	return anchor.startsWith("entry:") ? anchor.slice("entry:".length) : undefined;
}

/** A fresh request id for a changed set of comments (its send is a send of its own; see `drafts.ts`). */
function newRequestId(): string {
	return crypto.randomUUID();
}

/** The Annotations side panel (`AnnotationsPane`): every target's annotations not sent yet, one group per target, each
 *  editable, deletable and revealable, with one global send (and optional final note) at the foot. */
function AnnotationsView({ session }: SidePartProps<undefined>) {
	const [record, setRecord] = useDrafts();
	const sender = useSend(session);
	const [error, setError] = useState<string | undefined>();
	const [lost, setLost] = useState<ReadonlyMap<string, ReadonlySet<string>>>(NO_LOST);
	const [entryReveal, setEntryReveal] = useState<{ readonly conversation: ConversationKey; readonly entry: string } | undefined>();
	const activeId = useRevealed();
	const side = useSessionSide();
	const location = useConversationLocation(session as never, undefined);
	const machine = location.kind === "ready" && location.chosen !== null ? location.chosen.machine : undefined;
	const change = useCallback(
		(key: string, next: (now: DraftComments | null) => DraftComments | null) => {
			setRecord((now) => withDrafts(now, key, next(now[key] ?? null)));
		},
		[setRecord],
	);
	// Every target's annotations, one message, with the final note when one was written.
	const sendAll = async (note?: string) => {
		const rows = rowsOf(record);
		if (rows.length === 0) return;
		const first = record[Object.keys(record)[0]!]!;
		const result = await sender.send(rows, note, first.requestId, () => setRecord(() => ({})));
		if (result.kind === "done") setError(undefined);
		else setError(result.error);
	};
	// One context's annotations (the conversation's rows, a file's, a change's), one message, with its own optional
	// final note; only that context's drafts are cleared when it lands.
	const sendContext = async (keys: readonly string[], note?: string) => {
		const rows = rowsOf(record, keys);
		if (rows.length === 0) return;
		const first = record[keys[0]!] ?? record[Object.keys(record)[0]!];
		const result = await sender.send(rows, note, first?.requestId ?? newRequestId(), () =>
			setRecord((now) => {
				let next = now;
				for (const key of keys) next = withDrafts(next, key, null);
				return next;
			}),
		);
		if (result.kind === "done") setError(undefined);
		else setError(result.error);
	};
	// Drops one context's annotations only (after the control's own confirm).
	const clearContext = (keys: readonly string[]) => {
		setError(undefined);
		setRecord((now) => {
			let next = now;
			for (const key of keys) next = withDrafts(next, key, null);
			return next;
		});
	};
	// Revealing a file's or a change's annotation opens its place in the session's area (a transcript row is answered
	// by the layer itself, the row already shown).
	const EntryLink = useComponent(TranscriptEntryLink);
	const conversation = location.kind === "ready" ? location.key : undefined;
	const onReveal = useCallback(
		(key: string, id: string) => {
			const kind = targetKindOfKey(key);
			if (kind === "row") {
				// A row on the page: the layer marks it and scrolls to its words. A row not drawn (a committed message the
				// page has not loaded yet): navigate to that entry through the transcript's own route (`TranscriptEntryLink`),
				// which loads earlier messages and brings the entry into view.
				const drafts = record[key];
				const comment = drafts?.comments.find((each) => each.id === id);
				const entry = comment?.anchor?.entry;
				const drawn = rowElementForKey(key, null, key) !== null;
				if (!drawn && entry !== undefined && EntryLink !== undefined && conversation !== undefined) {
					// The row is not drawn yet: ask for the reveal too, so the layer scrolls to the words once the row is on
					// the page (after the navigation below loads them).
					requestReveal(key, id);
					markRevealed(id);
					setEntryReveal({ conversation, entry });
					return;
				}
			}
			requestReveal(key, id);
			if (kind === "file") {
				const path = parseFileKey(key);
				if (path !== undefined && machine !== undefined) side?.open(FilePane, { machine, path });
				else setLost((now) => withLost(now, key, id));
			} else if (kind === "change") {
				if (side !== undefined) side.open(ChangesPaneToken, undefined);
			}
		},
		[machine, side, record, session, EntryLink, conversation],
	);
	// When a file's or a change's place is open but its words are not found, the card says so (the surface that shows it
	// marks the annotation lost through `reportLost`, which the reveal's surface calls).
	useEffect(() => {
		const stop = subscribeLost((key, id) => setLost((now) => withLost(now, key, id)));
		return stop;
	}, []);
	useEffect(() => {
		// Opening another place drops the stale lost marks of that place when its words are found again.
		if (activeId === undefined) return;
		setLost((now) => withoutId(now, activeId));
	}, [activeId]);
	return (
		<>
			{entryReveal === undefined || EntryLink === undefined ? null : (
				<EntryLink session={session as never} conversation={entryReveal.conversation} entry={entryReveal.entry as never}>
					{(href: string) => {
						// Rendered only to read the transcript's own entry link: navigating to it loads earlier messages and brings
						// the entry (and the annotation's words, found again by the layer) into view.
						queueMicrotask(() => window.location.assign(href));
						return null;
					}}
				</EntryLink>
			)}
			<AnnotationsSide
				activeId={activeId}
			error={error ?? sender.error}
			lost={lost}
			onChange={change}
			onClearAll={() => {
				setError(undefined);
				setRecord(() => ({}));
			}}
			onClearContext={(keys) => clearContext(keys)}
			onReveal={onReveal}
			onSendAll={(note) => void sendAll(note)}
			onSendContext={(keys, note) => void sendContext(keys, note)}
			record={record}
			sending={sender.pending}
			/>
		</>
	);
}

/** No lost annotations (one map). */
const NO_LOST: ReadonlyMap<string, ReadonlySet<string>> = new Map();

/** `lost` with `id` added to `key`'s set. */
function withLost(now: ReadonlyMap<string, ReadonlySet<string>>, key: string, id: string): ReadonlyMap<string, ReadonlySet<string>> {
	const next = new Map(now);
	next.set(key, new Set([...(now.get(key) ?? []), id]));
	return next;
}

/** `lost` with `id` gone from every target's set. */
function withoutId(now: ReadonlyMap<string, ReadonlySet<string>>, id: string): ReadonlyMap<string, ReadonlySet<string>> {
	let changed = false;
	const next = new Map<string, ReadonlySet<string>>();
	for (const [key, ids] of now) {
		if (!ids.has(id)) {
			next.set(key, ids);
			continue;
		}
		changed = true;
		const kept = new Set([...ids].filter((each) => each !== id));
		if (kept.size > 0) next.set(key, kept);
	}
	return changed ? next : now;
}

/** The lost-listener: a surface that cannot find a revealed annotation's words says so (the panel shows it). */
type LostListener = (key: string, id: string) => void;
const lostListeners = new Set<LostListener>();
function subscribeLost(listener: LostListener): () => void {
	lostListeners.add(listener);
	return () => lostListeners.delete(listener);
}
/** Tells the panel that target `key`'s annotation `id` could not be shown where it was asked. */
export function reportLost(key: string, id: string): void {
	for (const listener of lostListeners) listener(key, id);
}

/** The session header's Annotations button: opens (or focuses) the Annotations side panel, with the count of
 *  annotations not sent yet. */
function AnnotationsButton(_props: { readonly session: string; readonly conversation: string }) {
	const { t } = useMessages(messages);
	const side = useSessionSide();
	const [record] = useDrafts();
	const count = Object.values(record).reduce((sum, drafts) => sum + drafts.comments.length, 0);
	if (side === undefined) return null;
	return (
		<Button
			data-toaster-plannotator-annotations=""
			density="compact"
			hierarchy="tertiary"
			iconStart={<DraftIcon />}
			onClick={() => side.open(AnnotationsPane)}
		>
			{t("annotations")}
			{count === 0 ? null : ` · ${count}`}
		</Button>
	);
}

/** The drafts store (`CommentDrafts`: one stored page slot, a record by key) and its setter. */
function useDrafts(): readonly [DraftRecord, (next: (now: DraftRecord) => DraftRecord) => void] {
	const [value, set] = usePageSlot(CommentDrafts, "");
	return [value, set] as const;
}

/** One target's send row from its drafts: a transcript row (its kind and key), a file (its path), a change (its path,
 *  side and lines). Each annotation carries its quote, its text and, when a quick label wrote it, the label's word. */
function rowOf(key: string, drafts: DraftComments, answerAt: string): SendArgs["rows"][number] {
	const kind = targetKindOfKey(key);
	const comments = drafts.comments.map((comment) => ({
		quote: quoteOf(comment),
		text: comment.text,
		...(comment.label === undefined ? {} : { label: comment.label.text }),
	}));
	if (kind === "file") {
		const path = parseFileKey(key) ?? key;
		// The path lives in the target (`file.path`); `answerAt` is capped at 120 characters for a row's name, too short
		// for a full path, and the file's message reads the target's path, not this.
		return { targetKind: "file", answerKey: key, answerAt: "", file: { path }, comments };
	}
	if (kind === "change") {
		const parsed = parseChangeKey(key);
		if (parsed !== undefined) {
			return {
				targetKind: "change",
				answerKey: key,
				answerAt: "",
				change: { path: parsed.path, side: parsed.side as "old" | "new", from: parsed.from, to: parsed.to },
				comments,
			};
		}
	}
	return { targetKind: kindOfKey(key), answerKey: key, answerAt: answerAt.slice(0, 120), comments };
}

/** A send's rows from the drafts record: every target with drafts, or only `keys` (one context's targets, in the
 *  panel's order). A key with no drafts is skipped. */
function rowsOf(record: DraftRecord, keys?: readonly string[]): SendArgs["rows"] {
	const rows: SendArgs["rows"] = [];
	const each = keys === undefined ? Object.keys(record) : keys;
	for (const key of each) {
		const drafts = record[key];
		if (drafts !== undefined) rows.push(rowOf(key, drafts, ""));
	}
	return rows;
}

/** The `AnnotateSend` remote (held) and its action: `send(rows, note, requestId, done)` sends the rows with the
 *  optional final note, calling `done` when placed; `{ kind: "done" }` or `{ kind: "failed", error }` answers. */
function useSend(session: string) {
	const hold = useHeld(AnnotateSend, {}, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const send = useCallback(
		async (
			rows: SendArgs["rows"],
			note: string | undefined,
			requestId: string,
			done?: () => void,
		): Promise<{ readonly kind: "done" } | { readonly kind: "failed"; readonly error: string }> => {
			if (held === undefined) return { kind: "failed" as const, error: "loading" };
			const args: SendArgs = {
				session,
				rows,
				...(note === undefined || note.trim() === "" ? {} : { note: note.trim() }),
				requestId,
			};
			const sent = await action.run((ctx) => held.plain.send(args, ctx));
			if (sent.kind === "done") {
				done?.();
				return { kind: "done" as const };
			}
			return { kind: "failed" as const, error: sent.kind === "failed" ? sent.error : "busy" };
		},
		[session, held, action],
	);
	return { send, pending: action.pending, error: action.error as string | undefined };
}

/** A person's annotations, as the transcript draws them (`AnswerComments`): each target (its kind and time, a file's
 *  path, a change's path and lines) and its annotations, the quick label a remark came from beside its note; the final
 *  note last. An entry stored before rows existed draws its one row. */
function AnswerCommentsBody({ entry }: { readonly entry: { readonly data: AnswerCommentsData } }) {
	const { t } = useMessages(messages);
	const { note } = entry.data;
	// An entry stored before rows existed carries one row's fields at the top; an entry with only a note (the vanilla
	// CLI's result, placed by the composer button) has no row at all.
	const legacy =
		entry.data.answerKey !== undefined || entry.data.targetKind !== undefined || entry.data.comments !== undefined;
	const rows =
		entry.data.rows ??
		(legacy
			? [
					{
						targetKind: entry.data.targetKind,
						answerKey: entry.data.answerKey ?? "",
						answerAt: entry.data.answerAt ?? "",
						comments: entry.data.comments ?? [],
					},
				]
			: []);
	return (
		<div data-toaster-plannotator-sent="" data-toaster-plannotator-sent-rows={rows.length}>
			{rows.map((row, at) => (
				<div data-toaster-plannotator-sent-row={at} key={`${at}:${row.answerKey}`}>
					<Text style={{ display: "block", color: "var(--semantic-color-text-secondary)", font: "var(--semantic-typography-ui-secondary)" }}>
						{sentTargetLabel(t, row)}
					</Text>
					<ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
						{row.comments.map(({ quote, text, label }, index) => (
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
								<Text style={{ display: "block" }} data-toaster-plannotator-sent-label={label ?? ""}>
									{label === undefined ? null : `${label} · `}
									{text}
								</Text>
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

/** What a sent entry names a target as: a transcript row (its kind and time), a file's path, a change's path and
 *  lines. */
function sentTargetLabel(t: (key: "sentFrom" | "targetAnswer" | "targetUser" | "targetThinking" | "targetCall" | "targetResult" | "targetEntry" | "targetActivity") => string, row: { readonly targetKind?: string; readonly answerAt: string; readonly file?: { readonly path: string }; readonly change?: { readonly path: string; readonly side: string; readonly from: number; readonly to: number } }): string {
	if (row.file !== undefined) return row.file.path;
	if (row.change !== undefined) {
		const { path, side, from, to } = row.change;
		return `${path} · ${side} lines ${from === to ? from : `${from}–${to}`}`;
	}
	const kind = row.targetKind ?? "answer";
	return `${t("sentFrom")} ${kindLabel(t, kind)}${row.answerAt === "" ? "" : ` · ${row.answerAt}`}`;
}

/** The session the page's route names (the target's workspace is the session's workspace), or `undefined` where the
 *  route names none (home, an unknown address). */
function useSessionOfRoute(): string | undefined {
	const route = useRoute();
	const target = route.kind === "target" || route.kind === "at" ? route.target : undefined;
	if (target === undefined) return undefined;
	return String(sessionOf(target.workspace as never));
}
