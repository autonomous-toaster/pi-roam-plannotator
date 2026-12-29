// The page layer: one annotation layer for the whole page (a `pageHold` of `web.tsx`, rendered by the frame for the
// page's life, outside every view). Where the transcript layer (in `web.tsx`, drawn by an answer's foot) answers for
// transcript rows and the diff, this answers for any other page content: a view of another plugin (the OpenSpec view's
// rendered Markdown, a widget, a document's text), a side pane, a block of text anywhere in the page's main area
// (`main`). A selection there gets the same Plannotator toolbar (Comment, the person's quick labels, 👍 Looks good);
// its annotation is keyed by a *page place* — the page's route and the text block the selection is in (see
// `page-block.ts` and `targets.ts`'s `pageKey`) — stored in the same drafts slot, painted with the same CSS Custom
// Highlights, listed in the same Annotations panel (a page context) and sent with the same Send Feedback.
//
// Yielding: the page layer claims nothing inside a field, a control, a menu, a popup, a sheet, the plugin's own chrome,
// nor inside a surface with its own layer (the transcript, a diff, a file's text, a markdown document's view, the
// plugin's file viewer). An owner may name a block with `data-plannotator-anchor`; its id is then the anchor.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useMemo, useRef, useState } from "react";
import { CommentCard, cutQuote, digest, quickLabelId, quickResponseText, SelectionToolbar, type SelectedWords } from "./annotate.tsx";
import { type DraftComment, draftsOf, quoteOf, remarkOf, withDrafts, type RemarkLabelInput, type DraftRecord } from "./drafts.ts";
import { newRequestId, reportLost, useDrafts } from "./drafts-hook.ts";
import { findRange, normalize, useRemarkHighlights } from "./highlight.ts";
import { messages } from "./messages.ts";
import { blockFor, blockOf, blockText, locatorOf, mainOf, type El } from "./page-block.ts";
import { colourOf, QuickResponses, type ColourKey } from "./preferences.ts";
import { consumeReveal, markRevealed, scrollRangeIntoView, useRevealed, useRevealRequest } from "./reveal.ts";
import { pageBlockId, pageKey, pageRouteId, parsePageKey, targetKindOfKey } from "./targets.ts";

/** What a selection in page content is on: the place's block, its key and the words. */
type PageSelection = SelectedWords & {
	readonly key: string;
	/** The block element the selection is in (its marks and its words). */
	readonly block: HTMLElement;
	/** The page's main area at the time of the selection. */
	readonly main: HTMLElement;
};

/** A selection in page content, followed (`selectionchange` on the page): the words, where they are on the page, the
 *  block and the page place's key; `undefined` while nothing is selected in page content. */
function usePageSelection(enabled: boolean): PageSelection | undefined {
	const [selection, setSelection] = useState<PageSelection | undefined>();
	const route = useRoute();
	const routeId = useMemo(() => pageRouteId(route as never), [route]);
	useEffect(() => {
		if (!enabled) return;
		const changed = () => {
			const sel = document.getSelection();
			if (sel === null || sel.isCollapsed || sel.rangeCount === 0) {
				setSelection(undefined);
				return;
			}
			const range = sel.getRangeAt(0);
			const startNode = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
			const startElement = startNode instanceof Element ? startNode : null;
			if (startElement === null) {
				setSelection(undefined);
				return;
			}
			const found = blockOf(startElement as unknown as El);
			if (found === null) {
				setSelection(undefined);
				return;
			}
			const block = found.block as unknown as HTMLElement;
			if (!block.contains(range.endContainer)) {
				setSelection(undefined);
				return;
			}
			const words = normalize(sel.toString());
			if (words === "") {
				setSelection(undefined);
				return;
			}
			const before = range.cloneRange();
			before.selectNodeContents(block);
			before.setEnd(range.startContainer, range.startOffset);
			const text = blockText(block as unknown as El);
			const blockId = pageBlockId(block as never, text, locatorOf(found.block, found.main));
			const next: PageSelection = {
				quote: cutQuote(words),
				rect: range.getBoundingClientRect(),
				at: normalize(before.toString()).length,
				key: pageKey(routeId, blockId),
				block,
				main: found.main as unknown as HTMLElement,
			};
			setSelection((now) =>
				now?.quote === next.quote &&
				now?.key === next.key &&
				now?.block === next.block &&
				now?.rect.x === next.rect.x &&
				now?.rect.y === next.rect.y &&
				now?.rect.width === next.rect.width &&
				now?.rect.height === next.rect.height
					? now
					: next,
			);
		};
		document.addEventListener("selectionchange", changed);
		changed();
		return () => document.removeEventListener("selectionchange", changed);
	}, [enabled, routeId]);
	return selection;
}

/** The page's main area element (the nearest `MAIN` of the page), or `null` before the frame has drawn one. */
function mainElement(): HTMLElement | null {
	return document.querySelector("main");
}

/** The block of a page key in the page's main area, chasing the words (see `page-block.ts` `blockFor`): the stored
 *  block, a block with the same text, else the quoted words in a block; `null` when none holds them. */
function blockForKey(key: string, comments: readonly DraftComment[]): HTMLElement | null {
	const parsed = parsePageKey(key);
	const main = mainElement();
	if (parsed === undefined || main === null) return null;
	const quotes = comments.map((comment) => ({ quote: quoteOf(comment), at: comment.anchor?.at }));
	const hasWords = (block: El, quote: string, at: number | undefined) => findRange(block as never, quote, at) !== undefined;
	const found = blockFor(main as unknown as El, parsed.block, quotes, hasWords);
	return found as unknown as HTMLElement | null;
}

/** The page layer: see the file's head. */
export function PageLayer() {
	const { t } = useMessages(messages);
	const route = useRoute();
	const routeId = useMemo(() => pageRouteId(route as never), [route]);
	const [record, setRecord] = useDrafts();
	const [writing, setWriting] = useState<PageSelection | undefined>();
	const selection = usePageSelection(writing === undefined);
	const [quicks] = usePreference(QuickResponses);
	const activeId = useRevealed();
	const reveal = useRevealRequest();
	// A tick re-reads the page's marks after the page's content changed (a view re-rendered, a list scrolled in), coalesced
	// per frame: the observer walks the page's mutations and paints again once.
	const [tick, setTick] = useState(0);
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
		const main = mainElement();
		if (main !== null) observer.observe(main, { childList: true, subtree: true, characterData: true });
		return () => {
			observer.disconnect();
			if (frame !== 0) cancelAnimationFrame(frame);
		};
	}, [routeId]);
	// The marks of this page's page-place annotations: each key's block found by the layered lookup, each comment's words
	// found again in it, the one being looked at apart (the reserved highlight).
	const marks: { range: Range; color: ColourKey | undefined }[] = [];
	let current: Range | undefined;
	let paint = `${tick}|${activeId ?? ""}|${routeId}`;
	for (const [key, drafts] of Object.entries(record)) {
		if (targetKindOfKey(key) !== "page") continue;
		const parsed = parsePageKey(key);
		if (parsed === undefined || parsed.route !== routeId) continue;
		const block = blockForKey(key, drafts.comments);
		if (block === null) continue;
		for (const comment of drafts.comments) {
			const range = findRange(block, quoteOf(comment), comment.anchor?.at);
			if (range === undefined) continue;
			marks.push({ range, color: comment.color });
			if (comment.id === activeId) current = range;
			paint += `${key}:${comment.id}:${range.startOffset}:${range.endOffset}`;
		}
	}
	useRemarkHighlights(marks, current, paint);
	// The panel's reveal of a page annotation: find its block (the layered lookup), mark it, scroll its words into view.
	useEffect(() => {
		if (reveal === undefined || targetKindOfKey(reveal.key) !== "page") return;
		const parsed = parsePageKey(reveal.key);
		if (parsed === undefined || parsed.route !== routeId) return;
		const drafts = record[reveal.key];
		const comment = drafts?.comments.find((each) => each.id === reveal.id);
		consumeReveal(reveal);
		markRevealed(reveal.id);
		if (comment === undefined) {
			reportLost(reveal.key, reveal.id);
			return;
		}
		const block = blockForKey(reveal.key, drafts?.comments ?? []);
		const range = block === null ? undefined : findRange(block, quoteOf(comment), comment.anchor?.at);
		if (range === undefined) reportLost(reveal.key, reveal.id);
		else scrollRangeIntoView(range);
	}, [reveal, record, routeId]);
	/** Adds an annotation on the selected words: `label` when a quick response wrote it, else what the person wrote. */
	const addTo = (picked: PageSelection, text: string, label: RemarkLabelInput | undefined) => {
		setRecord((now) => {
			const have = now[picked.key];
			const comment = remarkOf(picked.quote, text, label, picked.at);
			const comments = [...(have?.comments ?? []), comment];
			const next = have === undefined ? draftsOf(comments) : { ...have, requestId: newRequestId(), comments };
			return withDrafts(now, picked.key, next);
		});
		setWriting(undefined);
		window.getSelection()?.removeAllRanges();
	};
	/** A quick response pressed: its label (id, emoji, word, note) and colour, as the transcript layer writes them. */
	const quick = (response: (typeof quicks)[number], color: ColourKey): RemarkLabelInput => ({
		response,
		id: quickLabelId(response, 0),
		color,
	});
	return (
		<>
			{writing !== undefined ? (
				<CommentCard
					selection={writing}
					onAdd={(text) => addTo(writing, text, undefined)}
					onCancel={() => setWriting(undefined)}
				/>
			) : null}
			{writing === undefined && selection !== undefined ? (
				<SelectionToolbar
					selection={selection}
					onCancel={() => window.getSelection()?.removeAllRanges()}
					onComment={() => setWriting(selection)}
					onQuick={(response, color) => addTo(selection, quickResponseText(response), quick(response, color))}
				/>
			) : null}
		</>
	);
}
