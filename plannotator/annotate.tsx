// The selection layer: a person selects text anywhere a session's transcript shows — an answer, a person's message,
// the agent's thinking, a tool call, a tool's result, another plugin's entry — and a small floating pill — a Comment
// icon and label, in Pi's own tokens — opens a comment card on those words: the quote, quick responses (Plannotator's
// one-tap notes), a field to edit or write your own, Cancel / Add. A comment is added to the row's drafts (`drafts.ts`),
// listed in the panel where each is editable and removable, and Send delivers them all to the session's main agent.
//
// The transcript's own DOM is not touched: a document-level `selectionchange` listener reads the selection, finds the
// row element it is in (the transcript's rows carry `data-transcript-*` markers: `data-transcript-answer`,
// `data-transcript-user`, `data-transcript-thought`, `data-transcript-call`, `data-transcript-step-row`,
// `data-transcript-results`, `data-transcript-entry`, `data-transcript-activity`, …), and takes the words as the
// reader sees them. A row's text is what it was when it was committed (an answer, a message, a call's words), so the
// comment's "anchor" is the words themselves; the row is named by its kind and a key: the answer's key
// (`answerKey(message)`) for an answer, else `kind:hash` of the row's drawn text.

import { Button, IconButton, Text, TextArea, Tooltip } from "@earendil-works/elanor-react";
import "@plannotator/ui/styles.scoped.css";
import { AnnotationCard } from "@plannotator/ui/components/AnnotationCard";
import { AnnotationType, type Annotation } from "@plannotator/ui/types";
import {
	ChatBubbleIcon,
	CloseIcon,
	KeyboardArrowDownIcon,
	Menu,
	ReplyIcon,
	useMessages,
	usePopup,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useState } from "react";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { AnnotationToolbar } from "@plannotator/ui/components/AnnotationToolbar";
import { Button as PnButton } from "@plannotator/ui/components/ui/button";
import { buildDecisionSpec, type DecisionMenuItem, type DecisionSpec } from "@plannotator/ui/utils/decisionSpec";
import { CommentPopover } from "@plannotator/ui/components/CommentPopover";
import { type QuickLabel, saveQuickLabels } from "@plannotator/ui/utils/quickLabels";
import { COMMENT_MAX, QUOTE_MAX } from "./contract.ts";
import { colourOf, type QuickResponse, QuickResponses, QuickResponsesShown, RemarkTheme } from "./preferences.ts";
import { type DraftComment, type DraftRecord, draftsOf, type DraftComments, quoteOf } from "./drafts.ts";
import { messages } from "./messages.ts";
import remarkStyles from "./remark.module.css";
import { contextsOf, targetKindOfKey } from "./targets.ts";

/** A selection read from the page: what was selected, in the reader's words, trimmed and cut to `QUOTE_MAX`, and where
 *  it is on the page. */
export type SelectedWords = {
	readonly quote: string;
	readonly rect: DOMRect;
	/** Where the selected words start in the target's normalized text (the anchor an annotation keeps): white space
	 *  collapsed and trimmed, as `rowText` reads it. */
	readonly at: number;
};

/** What a selection is on: the transcript row it lies in. */
export type RowTarget = {
	/** The row's kind, as the transcript marks it: "answer", "user", "thinking", "call", "step", "results", "entry",
	 *  "activity", "marker", "nested", "failed", "handed". */
	readonly kind: string;
	/** The element the transcript draws the row with (the marked element the selection lies in). */
	readonly element: HTMLElement;
	/** A key naming the row: `kind:hash` of the row's drawn words (stable while the row's text stays). */
	readonly key: string;
};

/** The transcript's row markers, each a row kind (`kindOf` reads the attribute's name out of the matched one). */
const ROW_MARKERS = [
	"answer",
	"user",
	"thought",
	"thought-row",
	"call",
	"step-row",
	"step",
	"results",
	"entry",
	"activity",
	"marker",
	"nested",
	"failed",
	"handed-row",
	"note",
] as const;

/** The kind the marker `marker` names: the attribute's name after `data-transcript-`. */
function kindOf(marker: string): string {
	switch (marker) {
		case "thought":
		case "thought-row":
			return "thinking";
		case "step-row":
		case "step":
			return "step";
		case "results":
			return "results";
		case "handed-row":
			return "handed";
		default:
			return marker;
	}
}

/** `text` with every run of white space as one space, trimmed. */
function normalized(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

/** FNV-1a, 32 bits, as 8 hex digits: a short stable digest of a row's text for its key. */
export function digest(text: string): string {
	let hash = 0x811c9dc5;
	for (let at = 0; at < text.length; at++) {
		hash ^= text.charCodeAt(at);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, "0");
}

/** `text` cut to `QUOTE_MAX` code units, never between a surrogate pair's halves. */
export function cutQuote(text: string): string {
	if (text.length <= QUOTE_MAX) return text;
	const low = text.charCodeAt(QUOTE_MAX);
	return `${text.slice(0, low >= 0xdc00 && low <= 0xdfff ? QUOTE_MAX - 1 : QUOTE_MAX)}…`;
}

/** A selection is in `root` when both its ends are in it. */
function selectionIn(root: HTMLElement, selection: Selection | null): boolean {
	if (selection === null || selection.rangeCount === 0 || selection.isCollapsed) return false;
	const range = selection.getRangeAt(0);
	return root.contains(range.startContainer) && root.contains(range.endContainer);
}

/** The transcript row element `node` is in: the closest marker in `ROW_MARKERS` inside a transcript
 *  (`[data-transcript]`), or `undefined` when `node` is not in a transcript row (the composer, a pane, a title). */
export function rowElementOf(node: Node | null): { readonly element: HTMLElement; readonly marker: string } | undefined {
	const start = node instanceof Element ? node : (node?.parentElement ?? null);
	if (start === null) return undefined;
	const transcript = start.closest("[data-transcript]");
	if (transcript === null) return undefined;
	const selector = ROW_MARKERS.map((marker) => `[data-transcript-${marker}]`).join(", ");
	const element = start.closest(selector);
	if (element === null || !transcript.contains(element)) return undefined;
	// The marker attribute the element carries (the first of the list it has).
	const marker = ROW_MARKERS.find((candidate) => element.hasAttribute(`data-transcript-${candidate}`)) ?? "answer";
	return { element: element as HTMLElement, marker };
}

/** The target of a selection in `element` (a row's marked element): its kind, element and key. */
export function targetOf(element: HTMLElement, marker: string): RowTarget {
	const kind = kindOf(marker);
	// The row's own key, as the transcript's row wrapper carries it (`data-row-key`: `a:<time>` for an answer,
	// `e:<entry>` for a message, …): stable across re-renders and time labels, and the same key the transcript's own
	// anchors use. An answer's key is the answer's own (`a:<time>`, the foot's `answer.key`); any other row's is
	// `<kind>:<row key>`. A row without a wrapper (a row drawn outside the transcript's list) falls back to
	// `<kind>:<digest>` of its drawn words.
	const rowKey = element.closest("[data-row-key]")?.getAttribute("data-row-key") ?? "";
	if (rowKey !== "") return { kind, element, key: kind === "answer" ? rowKey : `${kind}:${rowKey}` };
	const words = normalized((element as HTMLElement).innerText ?? element.textContent ?? "");
	return { kind, element, key: `${kind}:${digest(words)}` };
}

/** A row key's kind: the transcript answer key (`a:<time>`) is an answer; any other key is `<kind>:…` (its prefix). */
export function kindOfKey(key: string): string {
	const prefix = key.split(":")[0] ?? "";
	return prefix === "" || prefix === "a" || prefix === "answer" ? "answer" : prefix;
}

/**
 * A person's selection in a transcript row, followed (`selectionchange` on the page): the words selected (trimmed,
 * white space collapsed, cut to `QUOTE_MAX`), where they are on the page (`rect`), and the row they are in (`target`);
 * `undefined` while nothing is selected in one. `enabled` false reads nothing.
 */
export function useTranscriptSelection(enabled: boolean): (SelectedWords & { readonly target: RowTarget }) | undefined {
	const [selection, setSelection] = useState<(SelectedWords & { readonly target: RowTarget }) | undefined>();
	useEffect(() => {
		if (!enabled) return;
		const page = document;
		const changed = () => {
			const sel = page.getSelection();
			const node = sel?.anchorNode ?? null;
			const row = rowElementOf(node);
			const next = row === undefined ? undefined : readSelection(row.element, row.marker, sel);
			// Field by field: a selection grown by a character elsewhere renders nothing.
			setSelection((now) =>
				now?.quote === next?.quote &&
				now?.target.element === next?.target.element &&
				now?.target.key === next?.target.key &&
				now?.rect.x === next?.rect.x &&
				now?.rect.y === next?.rect.y &&
				now?.rect.width === next?.rect.width &&
				now?.rect.height === next?.rect.height
					? now
					: next,
			);
		};
		page.addEventListener("selectionchange", changed);
		changed();
		return () => page.removeEventListener("selectionchange", changed);
	}, [enabled]);
	return selection;
}

/** The selection in row element `root` (both its ends in it): the words, where they are and the target; `undefined`
 *  when empty or not wholly in `root`. */
function readSelection(
	root: HTMLElement,
	marker: string,
	selection: Selection | null,
): (SelectedWords & { readonly target: RowTarget }) | undefined {
	if (selection === null || !selectionIn(root, selection)) return undefined;
	const range = selection.getRangeAt(0);
	const words = normalized(selection.toString());
	if (words === "") return undefined;
	return {
		quote: cutQuote(words),
		rect: range.getBoundingClientRect(),
		at: offsetIn(root, range),
		target: targetOf(root, marker),
	};
}

/** Where selection `range`'s start is in `root`'s normalized text: the normalized text from `root`'s start to the
 *  range's start, trimmed's length (white space collapsed, as `normalized` reads a row's words). */
function offsetIn(root: HTMLElement, range: Range): number {
	const before = range.cloneRange();
	before.selectNodeContents(root);
	before.setEnd(range.startContainer, range.startOffset);
	return normalized(before.toString()).length;
}

/** Where a floating card goes near `rect`: below it, centred, kept on the page (the card is `width` × `height` at
 *  most); above it when there is no room below and some above. */
function placeNear(rect: DOMRect, width: number, height: number): { readonly left: number; readonly top: number } {
	const margin = 8;
	const left = Math.max(margin, Math.min(window.innerWidth - width - margin, rect.left + rect.width / 2 - width / 2));
	const below = rect.bottom + margin;
	const top = below + height <= window.innerHeight - margin ? below : Math.max(margin, rect.top - margin - height);
	return { left, top };
}

/**
 * The id a quick response is known by in Plannotator's quick-label list: its word in kebab case, else `response-<place>`.
 * The toolbar hands the label back by this id, so the response it is is found whatever two responses share.
 */
export function quickLabelId(response: QuickResponse, at: number): string {
	return (
		response.text
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || `response-${at}`
	);
}

/**
 * The person's quick responses as Plannotator's `QuickLabel`s (its toolbar and picker read those from its config store):
 * the emoji, the word and the note as `tip`; the response's own colour (Plannotator's palette), and the id from the word.
 */
export function plannotatorQuickLabels(responses: readonly QuickResponse[]): QuickLabel[] {
	return responses.map((response, at) => ({
		id: quickLabelId(response, at),
		emoji: response.emoji,
		text: response.text,
		color: colourOf(response, at),
		...(response.tip === undefined ? {} : { tip: response.tip }),
	}));
}

/** Writes the person's quick responses into Plannotator's config store (`getQuickLabels()` reads them there); run at
 *  the layer's start and whenever the preference changes. */
export function syncQuickLabels(responses: readonly QuickResponse[]): void {
	saveQuickLabels(plannotatorQuickLabels(responses));
}

/**
 * The selection toolbar: **Plannotator's own `AnnotationToolbar`** (`@plannotator/ui`, its `pn-ui` styles), placed above
 * the selected words. It shows what Plannotator's does — Copy, Comment, ⚡ Quick label (its picker of the person's quick
 * responses) and the one-click 👍 Looks good — without Delete (a chat has no redline) and without Side. The element it
 * places itself against is an anchor `span` at the selection's rect (`position: fixed`, empty), the selection's words
 * are its `copyText`.
 *
 * A quick label pressed adds its comment at once (the note as `tip`, else the word: `quickResponseText`); Comment asks
 * for the comment card (`onComment`); ✕ and Escape close (`onCancel`).
 */
export function SelectionToolbar({
	selection,
	onComment,
	onQuick,
	onCancel,
}: {
	readonly selection: SelectedWords;
	/** Opens the comment card (one's own words). */
	readonly onComment: () => void;
	/** A quick response pressed, with the colour its annotation takes: adds its annotation at once. */
	readonly onQuick: (response: QuickResponse, color: import("./preferences.ts").ColourKey) => void;
	readonly onCancel: () => void;
}) {
	const [quicks] = usePreference(QuickResponses);
	const [quickShown] = usePreference(QuickResponsesShown);
	const scope = usePlannotatorScope();
	const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
	// The anchor at the selection's rect: the toolbar reads its bounding rect, on every scroll and resize.
	useLayoutEffect(() => {
		if (anchor === null) return;
		const place = () => {
			anchor.style.left = `${selection.rect.left}px`;
			anchor.style.top = `${selection.rect.top}px`;
			anchor.style.width = `${Math.max(1, selection.rect.width)}px`;
			anchor.style.height = `${Math.max(1, selection.rect.height)}px`;
		};
		place();
		window.addEventListener("scroll", place, true);
		window.addEventListener("resize", place);
		return () => {
			window.removeEventListener("scroll", place, true);
			window.removeEventListener("resize", place);
		};
	}, [anchor, selection.rect]);
	useEffect(() => syncQuickLabels(quicks), [quicks]);
	return (
		<>
			<span
				aria-hidden="true"
				data-toaster-plannotator-anchor=""
				ref={setAnchor}
				style={{ position: "fixed", pointerEvents: "none", visibility: "hidden", zIndex: "-1" }}
			/>
			{anchor === null ? null : (
				<div className={scope} data-toaster-plannotator-toolbar-scope="">
					<AnnotationToolbar
						copyText={selection.quote}
						element={anchor}
						onAnnotate={() => undefined}
						onClose={onCancel}
						onQuickLabel={(label) => {
							// Plannotator's own 👍 button hands `THUMBS_UP_LABEL` (id "thumbs-up"), not one of the person's
							// quick-label ids: matched by its word and emoji then, as the picker's labels are by id. A label
							// none of the person's responses match (they removed it) still annotates: the pressed label
							// itself, in Plannotator's colour for its word.
							const byId = quicks.findIndex((each, at) => quickLabelId(each, at) === label.id);
							const at =
								byId >= 0
									? byId
									: quicks.findIndex((each) => each.text === label.text && each.emoji === label.emoji);
							if (at >= 0) onQuick(quicks[at]!, colourOf(quicks[at]!, at));
							else {
								const response: QuickResponse = { emoji: label.emoji, text: label.text, ...(label.tip === undefined ? {} : { tip: label.tip }) };
								onQuick(response, colourOf(response, 0));
							}
						}}
						onRequestComment={() => onComment()}
						positionMode="center-above"
						quickLabels={quickShown}
						showDelete={false}
					/>
				</div>
			)}
		</>
	);
}

/** What a quick response writes: the row's note for the agent (`tip`), or its word when it has none. */
export function quickResponseText(response: QuickResponse): string {
	const tip = response.tip?.trim() ?? "";
	return tip === "" ? response.text : tip;
}

/** The words for a row's kind (its marker), for the Remarks panel's group headings. */
export type KindKey = "targetAnswer" | "targetUser" | "targetThinking" | "targetCall" | "targetResult" | "targetEntry" | "targetActivity";
const KIND_KEY: { readonly [kind: string]: KindKey } = {
	answer: "targetAnswer",
	user: "targetUser",
	thinking: "targetThinking",
	call: "targetCall",
	step: "targetCall",
	results: "targetResult",
	entry: "targetEntry",
	activity: "targetActivity",
};

export function kindLabel(t: (key: KindKey) => string, kind: string): string {
	const key = KIND_KEY[kind];
	return key === undefined ? kind : t(key);
}


/**
 * The comment card: **Plannotator's own `CommentPopover`** (`@plannotator/ui`, its `pn-ui` styles) anchored at the
 * selected words' rect — the quote in its header, its field, Cancel and Add (Save when editing an existing comment).
 * Its `@` mentions, `/` skills and pictures are off (a chat comment has none).
 */
export function CommentCard({
	selection,
	onAdd,
	onCancel,
	editing,
}: {
	readonly selection: SelectedWords;
	readonly onAdd: (text: string) => void;
	readonly onCancel: () => void;
	/** The existing comment's text and its quote when editing one; `undefined` for a new comment. */
	readonly editing?: { readonly quote: string; readonly text: string };
}) {
	const scope = usePlannotatorScope();
	const quote = editing?.quote ?? selection.quote;
	return (
		<div className={scope} data-toaster-plannotator-comment-scope="">
			<CommentPopover
				allowImages={false}
				anchorRect={selection.rect as DOMRect}
				contextText={quote}
				initialText={editing?.text}
				isGlobal={false}
				onClose={onCancel}
				onSubmit={(text) => {
					const trimmed = text.trim();
					if (trimmed !== "") onAdd(trimmed);
				}}
				placement="below"
				skillReferences={false}
				submitLabel={editing === undefined ? undefined : "Save"}
			/>
		</div>
	);
}

/**
 * The send side of the panel: Plannotator's decision control — its copy from Plannotator's own spec
 * (`buildDecisionSpec`, the annotate app, not a gate: `@plannotator/ui/utils/decisionSpec`). The joined split pill's
 * primary reads **Send Feedback** (sends the row's comments); its caret holds **Send with a note…** (its composer:
 * an overall note sent on top of the comments, "Send feedback with note") and **Done, discard N notes…** (asks to
 * confirm: "Discard & finish", then drops them).
 *
 * Plannotator's `DecisionControl` component itself cannot be bundled (it imports `@base-ui/react/dialog`, which a Pi
 * Roam plugin may not), so this draws the same two-segment pill with Plannotator's own `Button`
 * (`@plannotator/ui/components/ui/button`), an Elanor `Menu` for the caret and a textarea for the note, and takes the
 * words and items from the spec. Every send offers "Send with a note…": a row's send sends that row's annotations
 * with the final note, the panel's sends every target's.
 */
export function SendDecision({
	count,
	busy,
	onSend,
	onClear,
	error,
}: {
	/** How many comments are to be sent (not sent yet). */
	readonly count: number;
	readonly busy: boolean;
	/** Sends them, with the final note when one was written (the composer's "Send with a note"). */
	readonly onSend: (note?: string) => void;
	/** Drops them (after Plannotator's own confirm). */
	readonly onClear: () => void;
	readonly error: string | undefined;
}) {
	const { t } = useMessages(messages);
	const scope = usePlannotatorScope();
	const spec: DecisionSpec = buildDecisionSpec({
		app: "annotate",
		gate: false,
		count,
		hasFeedback: count > 0,
		approvalNotesSupported: false,
	});
	// Every send's caret offers "Send with a note…" and "Done, discard N notes…" (Plannotator's own items).
	const items = spec.items;
	const popup = usePopup();
	// The item whose composer or confirm shows in place of the menu (`undefined`: the menu closed).
	const [showing, setShowing] = useState<DecisionMenuItem | undefined>();
	const [note, setNote] = useState("");
	const confirm = showing?.confirm;
	const composer = showing?.composer;
	const blank = note.trim() === "";
	/** A caret item picked: a composer or a confirm shows; a plain item applies at once. */
	const pick = (item: DecisionMenuItem) => {
		if (item.composer !== undefined || item.confirm !== undefined) {
			setShowing(item);
			return;
		}
		apply(item.id);
	};
	const apply = (id: string, written?: string) => {
		setShowing(undefined);
		setNote("");
		if (id === "primary" || id === "note-with-feedback" || id === "note-with-approval" || id === "request-changes") {
			onSend(written);
		} else if (id === "discard-and-finish") {
			onClear();
		}
	};
	return (
		<div
			className={`${scope} toaster-plannotator-send`}
			data-toaster-plannotator-send-decision=""
			style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-end", width: "100%" }}
		>
			{composer === undefined ? null : (
				<div
					data-toaster-plannotator-note-composer=""
					style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}
				>
					<span className="text-[13px] font-medium text-foreground">{composer.title}</span>
					<textarea
						aria-label={composer.placeholder}
						autoFocus
						className="w-full min-h-[9em] rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
						data-toaster-plannotator-note=""
						maxLength={COMMENT_MAX}
						onChange={(event) => setNote(event.currentTarget.value)}
						placeholder={composer.placeholder}
						rows={7}
						value={note}
					/>
					<div className="flex justify-end gap-2">
						<PnButton
							disabled={busy}
							onClick={() => {
								setShowing(undefined);
								setNote("");
							}}
							size="sm"
							type="button"
							variant="ghost"
						>
							{t("cancel")}
						</PnButton>
						<PnButton
							data-toaster-plannotator-note-send=""
							disabled={busy || blank}
							iconLeft={<ReplyIcon />}
							onClick={() => apply(showing!.id, note.trim())}
							size="sm"
							type="button"
							variant={composer.tone === "success" ? "success" : "default"}
						>
							{composer.actionLabel}
						</PnButton>
					</div>
				</div>
			)}
			{confirm === undefined ? null : (
				<div data-toaster-plannotator-confirm="" style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
					<span className="text-[13px] font-medium text-foreground">{confirm.title}</span>
					<span className="text-[12px] text-muted-foreground">{confirm.message}</span>
					<div className="flex justify-end gap-2">
						<PnButton onClick={() => setShowing(undefined)} size="sm" type="button" variant="ghost">
							{t("cancel")}
						</PnButton>
						<PnButton
							data-toaster-plannotator-confirm-ok=""
							onClick={() => apply(showing!.id)}
							size="sm"
							type="button"
							variant="destructive"
						>
							{confirm.confirmText}
						</PnButton>
					</div>
				</div>
			)}
			<div
				data-toaster-plannotator-split-pill=""
				style={{
					display: "inline-flex",
					alignItems: "center",
					border: "1px solid var(--border)",
					borderRadius: "999px",
					overflow: "hidden",
					background: "var(--background)",
				}}
			>
				<PnButton
					data-toaster-plannotator-send=""
					disabled={busy}
					iconLeft={<ReplyIcon />}
					onClick={() => apply(spec.primary.id)}
					size="xs"
					type="button"
					variant="default"
				>
					{busy ? t("sending") : spec.primary.label}
				</PnButton>
				{items.length === 0 ? null : (
					<>
						<span aria-hidden="true" className="w-px self-stretch bg-border" />
						<Menu.Root popup={popup}>
							<Menu.Trigger
								render={
									<button
										aria-label={t("moreSend")}
										className="flex h-6 items-center px-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
										data-toaster-plannotator-send-more=""
										disabled={busy}
										type="button"
									>
										<KeyboardArrowDownIcon />
									</button>
								}
							/>
							<Menu.Portal>
								<Menu.Positioner align="end" sideOffset={4}>
									<Menu.Popup>
										{items.map((item) => (
											<Menu.Item
												data-toaster-plannotator-send-item={item.id}
												key={item.id}
												onClick={() => pick(item)}
											>
												<span style={{ display: "block" }}>{item.label}</span>
												<span className="block text-[11px] text-muted-foreground">{item.subtitle}</span>
											</Menu.Item>
										))}
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</>
				)}
			</div>
			{error === undefined ? null : (
				<span data-toaster-plannotator-error="" className="text-[12px] text-destructive">
					{error}
				</span>
			)}
		</div>
	);
}

/**
 * A row's comments not sent yet, in a panel: each drawn by Plannotator's `AnnotationCard` (its pencil edits it in
 * place, its trash deletes it), then the `SendDecision` when `onSend`/`onClear` are given (absent: the Remarks panel
 * sends). While a send is out the list is frozen. `editing` is the index being edited (or `undefined`).
 */
/**
 * One annotation's colour mark: the quick label that wrote it (its emoji and word) in the annotation's colour, or a
 * neutral dot for one written by hand. Drawn above the Plannotator annotation card, in the card's panel colour.
 */
export function RemarkMark({ comment }: { readonly comment: DraftComment }) {
	const label = comment.label;
	if (label === undefined) return null;
	return (
		<span className={remarkStyles.label} data-toaster-plannotator-mark={label.id} data-color={comment.color ?? ""}>
			{label.emoji === "" ? null : <span aria-hidden="true">{label.emoji}</span>}
			<span>{label.text}</span>
		</span>
	);
}

/** One annotation, drawn as Plannotator's `AnnotationCard` with its colour mark above it (a panel's row). Clicking it
 *  (not its edit or delete controls) asks to reveal its words where they are shown (`onReveal`). When its words could
 *  not be found (`lost`), a line says so. */
export function RemarkCard({
	comment,
	index,
	frozen,
	onSaveEdit,
	onRemove,
	onReveal,
	lost,
	active,
}: {
	readonly comment: DraftComment;
	readonly index: number;
	readonly frozen: boolean;
	readonly onSaveEdit: (text: string) => void;
	readonly onRemove: () => void;
	readonly onReveal?: (() => void) | undefined;
	readonly lost?: boolean | undefined;
	readonly active?: boolean | undefined;
}) {
	const { t } = useMessages(messages);
	return (
		<div
			className={remarkStyles.remark}
			data-color={comment.color ?? ""}
			data-toaster-plannotator-draft={index}
			data-toaster-plannotator-active={active ? "" : undefined}
			onClick={
				onReveal === undefined
					? undefined
					: (event) => {
							// A press on the card's own controls (its edit box, its trash) does not reveal.
							const target = event.target as HTMLElement | null;
							if (target?.closest("button, input, textarea, [contenteditable='true'], [role='textbox']") !== null) return;
							onReveal();
						}
			}
			role={onReveal === undefined ? undefined : "button"}
			tabIndex={onReveal === undefined ? undefined : 0}
			onKeyDown={
				onReveal === undefined
					? undefined
					: (event) => {
							if (event.key === "Enter" && event.target === event.currentTarget) onReveal();
						}
			}
		>
			<RemarkMark comment={comment} />
			<AnnotationCard
				annotation={annotationOf(comment)}
				onDelete={frozen ? undefined : onRemove}
				onEdit={
					frozen
						? undefined
						: (updates) => {
								if (updates.text !== undefined) onSaveEdit(updates.text);
							}
				}
			/>
			{lost === true ? (
				<span className={remarkStyles.lost} data-toaster-plannotator-lost="">
					{t("cannotShow")}
				</span>
			) : null}
		</div>
	);
}

/**
 * A target's annotations not sent yet, in a panel: each drawn by `RemarkCard` (its colour mark, Plannotator's
 * `AnnotationCard`, edit in place, delete), then the `SendDecision` when `onSend`/`onClear` are given (absent: the
 * Annotations panel sends). While a send is out the list is frozen. `editing` is the index being edited (or
 * `undefined`). `onReveal(index)` asks to show the annotation's words where they are; `lost` holds the indices whose
 * words could not be found.
 */
export function CommentPanel({
	drafts,
	editing,
	onEdit,
	onSaveEdit,
	onRemove,
	onClear,
	onSend,
	sending,
	error,
	onReveal,
	lost,
	activeId,
}: {
	readonly drafts: DraftComments;
	readonly editing: number | undefined;
	readonly onEdit: (index: number | undefined) => void;
	readonly onSaveEdit: (index: number, text: string) => void;
	readonly onRemove: (index: number) => void;
	/** Drops this target's annotations (`undefined`: no send control here — the Annotations panel's global one sends). */
	readonly onClear?: (() => void) | undefined;
	readonly onSend?: ((note?: string) => void) | undefined;
	readonly sending: boolean;
	readonly error: string | undefined;
	/** Reveals an annotation's words where they are shown (`undefined`: not offered). */
	readonly onReveal?: ((index: number) => void) | undefined;
	/** The indices whose words could not be found (the panel says so on them). */
	readonly lost?: ReadonlySet<number> | undefined;
	/** The annotation being looked at (its id), marked in the panel. */
	readonly activeId?: string | undefined;
}) {
	const { t } = useMessages(messages);
	const scope = usePlannotatorScope();
	const frozen = drafts.sending || sending;
	return (
		<section
			className={`${scope} toaster-plannotator-panel`}
			data-toaster-plannotator-list={drafts.comments.length}
			style={{
				display: "flex",
				flexDirection: "column",
				gap: "6px",
				marginTop: "8px",
				padding: "8px 10px",
				background: "var(--background)",
				color: "var(--foreground)",
				border: "1px solid var(--border)",
				borderRadius: "10px",
			}}
		>
			<span className="text-[12px] text-muted-foreground">
				{t("annotationsTitle")} · {drafts.comments.length}
			</span>
			<div data-toaster-plannotator-cards="" style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
				{drafts.comments.map((comment, index) => (
					<RemarkCard
						active={activeId === comment.id}
						comment={comment}
						frozen={frozen}
						index={index}
						key={comment.id}
						lost={lost?.has(index)}
						onRemove={() => onRemove(index)}
						onReveal={onReveal === undefined ? undefined : () => onReveal(index)}
						onSaveEdit={(text) => onSaveEdit(index, text)}
					/>
				))}
			</div>
			{onSend === undefined || onClear === undefined ? null : (
				<div style={{ display: "flex", justifyContent: "flex-end" }}>
					<SendDecision
						busy={frozen}
						count={drafts.comments.length}
						error={error}
						onClear={onClear}
						onSend={onSend}
					/>
				</div>
			)}
		</section>
	);
}

/**
 * The class names a Plannotator UI part needs on its scope root: `pn-ui` (the scoped stylesheet's root,
 * `styles.scoped.css`) and a theme class — its colour tokens (`--background`, `--muted-foreground`, …) are defined
 * only under `theme-<id>`. The theme is the person's own (`RemarkTheme`, `preferences.ts`; `plannotator` by default,
 * Plannotator's dark look); `light` follows Pi's colour scheme (`<html data-color-scheme>`, else the device's
 * `prefers-color-scheme`).
 */
export function usePlannotatorScope(): string {
	const [theme] = usePreference(RemarkTheme);
	const scheme = document.documentElement.dataset.colorScheme;
	const light = scheme === "light" || (scheme !== "dark" && window.matchMedia("(prefers-color-scheme: light)").matches);
	const scope = `pn-ui theme-${theme}${light ? " light" : ""}`;
	usePlannotatorHtmlTheme(scope);
	return scope;
}

/**
 * Plannotator's own parts portal to `<body>` (`[data-pn-portal]`, above the page); their theme class must then be on
 * an ancestor of that portal, as Plannotator's `ThemeProvider` puts it on `<html>`. This adds the scope classes to
 * `document.documentElement` while a part is mounted (a count, so several parts share it) and takes them off after
 * the last (the theme class and `light` only: `pn-ui` stays off `<html>`, the scoped stylesheet's rules match it as a
 * root, not an ancestor of everything).
 */
let htmlThemeUsers = 0;
let htmlThemeAdded: string[] = [];
function usePlannotatorHtmlTheme(scope: string): void {
	useEffect(() => {
		const classes = scope.split(" ").filter((name) => name.startsWith("theme-") || name === "light");
		const root = document.documentElement;
		htmlThemeUsers += 1;
		for (const name of classes) {
			if (!root.classList.contains(name)) {
				root.classList.add(name);
				htmlThemeAdded.push(name);
			}
		}
		return () => {
			htmlThemeUsers -= 1;
			if (htmlThemeUsers > 0) return;
			for (const name of htmlThemeAdded) root.classList.remove(name);
			htmlThemeAdded = [];
		};
	}, [scope]);
}

/** A draft as a Plannotator `Annotation` (the card's own edit box and delete button act on it): its own id, the words
 *  it quotes (`originalText`), its comment (`text`), whether a quick label wrote it (`isQuickLabel`, its note as
 *  `quickLabelTip`), and when it was written. */
export function annotationOf(comment: DraftComment): Annotation {
	return {
		id: comment.id,
		blockId: "",
		startOffset: 0,
		endOffset: 0,
		type: AnnotationType.COMMENT,
		text: comment.text,
		originalText: quoteOf(comment),
		createdA: comment.createdA ?? 0,
		...(comment.isQuickLabel === undefined ? {} : { isQuickLabel: comment.isQuickLabel }),
		...(comment.quickLabelTip === undefined ? {} : { quickLabelTip: comment.quickLabelTip }),
	};
}

/** `drafts` with the comment at `index` changed to `text` (a new request id: the send is a send of its own), or
 *  without it when it was removed; `null` once none is left. */
export function withComment(drafts: DraftComments | null, index: number, text: string | undefined): DraftComments | null {
	const comments = drafts?.comments ?? [];
	const next =
		text === undefined
			? comments.filter((_, at) => at !== index)
			: comments.map((c, at) => (at === index ? { ...c, text } : c));
	return draftsOf(next);
}

/** A comment of `drafts` as `DraftComment` (the comment panel's rows). */
export type { DraftComment };

/**
 * The side Annotations panel (`AnnotationsPane`): every target's annotations not sent yet, one group per target (a
 * heading: a transcript row's kind, a file's name, a change's path and lines), each group a `CommentPanel` (edit,
 * delete, reveal), and at the foot one global `SendDecision` that sends every group's annotations in one message, with
 * the optional final note. Clicking an annotation asks to reveal its words (`onReveal`); the annotations whose words
 * could not be found (`lost`) say so on their own card.
 */
export function AnnotationsSide({
	record,
	onChange,
	onSendAll,
	onClearAll,
	onSendContext,
	onClearContext,
	onReveal,
	lost,
	activeId,
	sending,
	error,
}: {
	readonly record: DraftRecord;
	readonly onChange: (key: string, next: (now: DraftComments | null) => DraftComments | null) => void;
	/** Sends every context's annotations in one message, with the final note when one was written ("Send with a note"). */
	readonly onSendAll: (note?: string) => void;
	/** Drops every context's annotations (after the control's confirm). */
	readonly onClearAll: () => void;
	/** Sends one context's annotations (its targets' keys), one message, with the context's optional final note. */
	readonly onSendContext: (keys: readonly string[], note?: string) => void;
	/** Drops one context's annotations (its targets' keys), after the control's confirm. */
	readonly onClearContext: (keys: readonly string[]) => void;
	/** Reveals an annotation's words where they are shown: the target's key and the annotation's id. */
	readonly onReveal: (key: string, id: string) => void;
	/** The annotation ids (by target key) whose words could not be found. */
	readonly lost: ReadonlyMap<string, ReadonlySet<string>>;
	/** The annotation being looked at (its id), marked in the panel. */
	readonly activeId: string | undefined;
	readonly sending: boolean;
	readonly error: string | undefined;
}) {
	const { t } = useMessages(messages);
	const scope = usePlannotatorScope();
	const [editing, setEditing] = useState<{ readonly key: string; readonly index: number } | undefined>();
	const contexts = contextsOf(record);
	// The contexts in the order each was first annotated (the record's keys); the count of every annotation in the panel.
	const count = Object.keys(record).reduce((sum, key) => sum + (record[key]?.comments.length ?? 0), 0);
	/** One target's annotations, as a CommentPanel: edit, delete, reveal, the lost note; the send is the context's. */
	const targetPanel = (key: string, withSend: boolean, keys: readonly string[]) => {
		const drafts = record[key];
		if (drafts === undefined) return null;
		const kind = targetKindOfKey(key);
		const lostHere = lost.get(key);
		const lostIndices = new Set<number>();
		if (lostHere !== undefined) {
			drafts.comments.forEach((comment, index) => {
				if (lostHere.has(comment.id)) lostIndices.add(index);
			});
		}
		return (
			<div className={remarkStyles.group} data-toaster-plannotator-side-group={key} data-kind={kind} key={key}>
				<GroupTitle groupKey={key} t={t} />
				<CommentPanel
					activeId={activeId}
					drafts={drafts}
					editing={editing?.key === key ? editing.index : undefined}
					lost={lostIndices.size === 0 ? undefined : lostIndices}
					onClear={withSend ? () => onClearContext(keys) : undefined}
					onEdit={(index) => setEditing(index === undefined ? undefined : { key, index })}
					onReveal={(index) => {
						const comment = drafts.comments[index];
						if (comment !== undefined) onReveal(key, comment.id);
					}}
					onSaveEdit={(index, text) => {
						onChange(key, (now) => withComment(now, index, text));
						setEditing(undefined);
					}}
					onRemove={(index) => {
						onChange(key, (now) => withComment(now, index, undefined));
						if (editing?.key === key) setEditing(undefined);
					}}
					onSend={withSend ? (note) => onSendContext(keys, note) : undefined}
					sending={sending}
					error={error}
				/>
			</div>
		);
	};
	return (
		<div
			className={`${scope} toaster-plannotator-side`}
			data-toaster-plannotator-side=""
			style={{
				display: "flex",
				flexDirection: "column",
				gap: "12px",
				padding: "12px",
				overflowY: "auto",
				height: "100%",
				background: "var(--background)",
				color: "var(--foreground)",
			}}
		>
			<span className="text-[12px] text-muted-foreground">
				{t("annotationsTitle")} · {count}
			</span>
			{count === 0 ? <span className="text-[13px] text-muted-foreground">{t("sideEmpty")}</span> : null}
			{contexts.map((context) => {
				const contextCount = context.keys.reduce((sum, key) => sum + (record[key]?.comments.length ?? 0), 0);
				return (
					<div
						className={remarkStyles.context}
						data-toaster-plannotator-context={context.id}
						data-kind={context.kind}
						key={context.id}
					>
						{context.kind === "conversation" ? (
							// The conversation: its rows (each its own heading), one Send Feedback for them all.
							<>
								<span className={remarkStyles.contextTitle}>{t("conversationContext")}</span>
								{context.keys.map((key) => targetPanel(key, false, context.keys))}
								<div style={{ display: "flex", justifyContent: "flex-end" }}>
									<SendDecision
										busy={sending}
										count={contextCount}
										error={error}
										onClear={() => onClearContext(context.keys)}
										onSend={(note) => onSendContext(context.keys, note)}
									/>
								</div>
							</>
						) : (
							// A file or a change: one group, its own Send Feedback.
							targetPanel(context.keys[0]!, true, context.keys)
						)}
					</div>
				);
			})}
			{count === 0 ? null : (
				<div style={{ display: "flex", flexDirection: "column", width: "100%", position: "sticky", bottom: 0 }}>
					<SendDecision
						busy={sending}
						count={count}
						error={error}
						onClear={onClearAll}
						onSend={(note) => onSendAll(note)}
					/>
				</div>
			)}
		</div>
	);
}

/** A group's heading in the Annotations panel: a transcript row's kind (its word, `kindLabel`), a file's name (its
 *  path as a tooltip), a change's path and lines. */
function GroupTitle({ groupKey, t }: { readonly groupKey: string; readonly t: (key: "targetAnswer" | "targetUser" | "targetThinking" | "targetCall" | "targetResult" | "targetEntry" | "targetActivity") => string }) {
	const kind = targetKindOfKey(groupKey);
	if (kind === "file") {
		const path = groupKey.slice("file:".length);
		const name = path.split("/").pop() ?? path;
		return (
			<span className={remarkStyles.groupTitle} title={path}>
				{name}
			</span>
		);
	}
	if (kind === "change") {
		const title = changeTitle(groupKey);
		return (
			<span className={remarkStyles.groupTitle} title={title.detail}>
				{title.title}
			</span>
		);
	}
	return <span className={remarkStyles.groupTitle}>{kindLabel(t, kindOfKey(groupKey))}</span>;
}

/** A change key's heading: its file's path and the side and lines it annotates. */
function changeTitle(key: string): { readonly title: string; readonly detail: string } {
	const rest = key.slice("change:".length);
	const lastDash = rest.lastIndexOf("-");
	const lastColon = lastDash >= 0 ? rest.lastIndexOf(":", lastDash) : -1;
	const beforeSide = lastColon >= 0 ? rest.lastIndexOf(":", lastColon - 1) : -1;
	if (beforeSide < 0) return { title: rest, detail: rest };
	const path = rest.slice(0, beforeSide);
	const side = rest.slice(beforeSide + 1, lastColon);
	const from = rest.slice(lastColon + 1, lastDash);
	const to = rest.slice(lastDash + 1);
	return { title: `${path} · ${side} lines ${from === to ? from : `${from}–${to}`}`, detail: path };
}
