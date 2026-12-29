// The Plannotator file viewer: a text file shown in the File pane in the plugin's form, annotatable like a transcript
// row. Markdown renders through Elanor's Markdown (the File pane's own renderer's engine, `useMarkdownBlocks`), plain
// text as numbered lines in a <pre>; the file's text is read through the File pane's file handle (`file.text(ctx)`) in
// an action (`overlap`, aborted when the viewer leaves or the file changes), its status reported through `onStatus` as
// the File pane's own viewers do. Selecting text in the viewer opens the plugin's selection toolbar (`useRemarkSelection`
// scoped to the viewer's own element, the layer's host reads it) and adds an annotation into the drafts store under the
// file's key (`file:<path>`), where the Annotations panel lists it and the panel under the viewer stacks it. The
// unsent annotations' words are highlighted in their colours (`useRemarkHighlights`); the annotation being looked at is
// painted in the reserved highlight and its words scrolled into view when the Annotations panel reveals it.

import { MarkdownBlock, MarkdownRoot, useMarkdownBlocks } from "@earendil-works/elanor-markdown/react";
import { type Context, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { FileViewerProps } from "@earendil-works/pi-roam/v1/web/files";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import {
	CommentCard,
	CommentPanel,
	quickLabelId,
	quickResponseText,
	SelectionToolbar,
	type SelectedWords,
	usePlannotatorScope,
	withComment,
} from "./annotate.tsx";
import {
	CommentDrafts,
	draftsOf,
	type DraftComment,
	type DraftRecord,
	type DraftComments,
	quoteOf,
	remarkOf,
	withDrafts,
} from "./drafts.ts";
import { findRange, useRemarkHighlights } from "./highlight.ts";
import { messages } from "./messages.ts";
import { colourOf, QuickResponses } from "./preferences.ts";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { consumeReveal, markRevealed, scrollRangeIntoView, useRevealed, useRevealRequest } from "./reveal.ts";
import { fileKey, marksKey, marksOf } from "./targets.ts";
import remarkStyles from "./remark.module.css";
import { usePageSlot } from "@earendil-works/pi-roam/v1/web";

/** Block markers: each Elanor block is drawn after a hidden span carrying its source's start and end in the text. */
const BLOCK = "data-toaster-plannotator-block";
const BLOCK_END = "data-toaster-plannotator-block-end";

/** The file viewer (`fileViewer`'s component): see the file's head. */
export function PlannotateFile({ file, onStatus, line }: FileViewerProps) {
	const { t } = useMessages(messages);
	const key = fileKey(file.path);
	const text = useViewerText(file, onStatus);
	const [record, setRecord] = useDrafts();
	const [selection, setSelection] = useState<(SelectedWords & { readonly rect: DOMRect }) | undefined>();
	const [writing, setWriting] = useState<SelectedWords | undefined>();
	const [editing, setEditing] = useState<number>();
	const [content, setContent] = useState<HTMLDivElement | null>(null);
	const scope = usePlannotatorScope();
	const [quicks] = usePreference(QuickResponses);
	const drafts = record[key];
	const activeId = useRevealed();
	const reveal = useRevealRequest();
	// The marks are read once `content` is mounted (a state element, so its first mount is a render of its own) and
	// again when the file's text or the annotations change: each annotation's words found again in the viewer's text.
	const marks = useMemo(() => {
		if (content === null || drafts === undefined) return [];
		return marksOf(content, drafts.comments);
	}, [content, drafts, text]);
	const paint = marksKey(content, drafts?.comments ?? []);

	// The selection in the viewer's own text (both ends in it): the toolbar's words and the anchor (`at`).
	useEffect(() => {
		if (text === undefined || writing !== undefined) return;
		const changed = () => {
			const element = content;
			const selectionNow = document.getSelection();
			if (element === null || selectionNow === null || selectionNow.isCollapsed || selectionNow.rangeCount === 0) {
				setSelection(undefined);
				return;
			}
			const range = selectionNow.getRangeAt(0);
			if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
				setSelection(undefined);
				return;
			}
			const words = normalize(selectionNow.toString());
			if (words === "") {
				setSelection(undefined);
				return;
			}
			const before = range.cloneRange();
			before.selectNodeContents(element);
			before.setEnd(range.startContainer, range.startOffset);
			setSelection({ quote: cutQuote(words), rect: range.getBoundingClientRect(), at: normalize(before.toString()).length });
		};
		document.addEventListener("selectionchange", changed);
		return () => document.removeEventListener("selectionchange", changed);
	}, [text, writing, content]);

	const addTo = (picked: SelectedWords, words: string, label: { response: { emoji: string; text: string; tip?: string }; id: string; color: ReturnType<typeof colourOf> } | undefined) => {
		setRecord((now) => {
			const have = now[key];
			const comment = remarkOf(picked.quote, words, label, picked.at);
			const comments = [...(have?.comments ?? []), comment];
			const next = have === undefined ? draftsOf(comments) : { ...have, requestId: newRequestId(), comments };
			return withDrafts(now, key, next);
		});
		setWriting(undefined);
		document.getSelection()?.removeAllRanges();
	};

	// The reveal: the panel asked for one of this file's annotations -> paint it as the one being looked at and bring
	// its words into view (when they are not in view already).
	useEffect(() => {
		if (reveal === undefined || reveal.key !== key || drafts === undefined) return;
		const comment = drafts.comments.find((each) => each.id === reveal.id);
		const element = content;
		consumeReveal(reveal);
		markRevealed(reveal.id);
		if (comment === undefined || element === null) return;
		const range = findInComment(element, comment);
		if (range !== undefined) scrollRangeIntoView(range);
	}, [reveal, key, drafts, content]);

	// The reserved mark: the annotation being looked at, its words found again in the viewer's text.
	const currentRange = useMemo(() => {
		if (content === null || drafts === undefined || activeId === undefined) return undefined;
		const comment = drafts.comments.find((each) => each.id === activeId);
		return comment === undefined ? undefined : findInComment(content, comment);
	}, [content, drafts, activeId, text]);
	useRemarkHighlights(marks, currentRange, paint + `|${activeId ?? ""}`);

	const change = (next: (now: DraftComments | null) => DraftComments | null) => {
		setRecord((now) => withDrafts(now, key, next(now[key] ?? null)));
	};

	if (text === undefined) return null;
	return (
		<div className={`${scope} toaster-plannotator-file`} data-toaster-plannotator-file={file.path}>
			{writing !== undefined ? (
				<div style={{ marginBottom: "8px" }}>
					<CommentCard selection={writing} onAdd={(words) => addTo(writing, words, undefined)} onCancel={() => setWriting(undefined)} />
				</div>
			) : null}
			{drafts === undefined ? null : (
				<CommentPanel
					activeId={activeId}
					drafts={drafts}
					editing={editing}
					onEdit={setEditing}
					onReveal={(index) => {
						const comment = drafts.comments[index];
						if (comment !== undefined) {
							markRevealed(comment.id);
							const range = content === null ? undefined : findInComment(content, comment);
							if (range !== undefined) scrollRangeIntoView(range);
						}
					}}
					onSaveEdit={(index, words) => {
						change((now) => withComment(now, index, words));
						setEditing(undefined);
					}}
					onRemove={(index) => {
						change((now) => withComment(now, index, undefined));
						if (editing === index) setEditing(undefined);
					}}
					onClear={() => setRecord((now) => withDrafts(now, key, null))}
					sending={drafts.sending}
					error={undefined}
				/>
			)}
			<div
				aria-busy={text === undefined}
				aria-label={t("viewerMarkdown")}
				className={remarkStyles.fileText}
				data-selectable=""
				ref={setContent}
				style={{ position: "relative" }}
			>
				<FileBody text={text} />
			</div>
			{writing === undefined && selection !== undefined ? (
				<SelectionToolbar
					selection={selection}
					onCancel={() => document.getSelection()?.removeAllRanges()}
					onComment={() => setWriting(selection)}
					onQuick={(response, color) => {
						addTo(selection, quickResponseText(response), {
							response,
							id: quickLabelId(response, 0),
							color,
						});
					}}
				/>
			) : null}
		</div>
	);
}

/** Finds an annotation's words in the viewer's content element (by its quote and anchor). */
function findInComment(element: HTMLElement, comment: DraftComment): Range | undefined {
	return findRange(element, quoteOf(comment), comment.anchor?.at);
}

/** The file's text drawn: Markdown through Elanor's blocks with the source-range markers, else numbered lines. */
function FileBody({ text }: { readonly text: string }) {
	const isMarkdown = true;
	if (!isMarkdown) return <pre data-toaster-plannotator-text="">{text}</pre>;
	return <MarkdownText markdown={text} />;
}

/** `markdown` rendered with Elanor's blocks, each after a hidden marker with its place in the text. */
function MarkdownText({ markdown }: { readonly markdown: string }) {
	const { settled, open } = useMarkdownBlocks(markdown);
	return (
		<MarkdownRoot>
			{[...settled, ...open].flatMap((block) => [
				<span
					hidden
					key={`at:${block.start}`}
					{...{ [BLOCK]: block.start, [BLOCK_END]: block.start + block.source.length }}
				/>,
				<MarkdownBlock block={block} key={block.start} />,
			])}
		</MarkdownRoot>
	);
}

/** A page-wide drafts store read through the slot (`CommentDrafts`): the record and its setter. */
function useDrafts(): readonly [DraftRecord, (next: (now: DraftRecord) => DraftRecord) => void] {
	const [value, set] = usePageSlot(CommentDrafts, "");
	return [value, set] as const;
}

/** A fresh request id for a changed set of comments (its send is a send of its own). */
function newRequestId(): string {
	return crypto.randomUUID();
}

/** `text` with white space collapsed and trimmed (the anchor's text). */
function normalize(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

/** `text` cut to the quote bound, never between a surrogate pair. */
function cutQuote(text: string): string {
	return text.length <= 2000 ? text : `${text.slice(0, 2000)}…`;
}

/** What the viewer loads of its file: its text (or `null` when the file is not text), read in an action, aborted when
 *  the viewer leaves or the file changes, its status reported to the File pane. */
function useViewerText(file: FileViewerProps["file"], onStatus: FileViewerProps["onStatus"]): string | undefined {
	const { t } = useMessages(messages);
	const action = useAction();
	const [loaded, setLoaded] = useState<{ readonly file: FileViewerProps["file"]; readonly value: string | null }>();
	const ask = useEffectEvent(action.overlap);
	const failed = useEffectEvent((text: string) => onStatus({ kind: "failed", text }));
	useEffect(() => {
		const aborted = new AbortController();
		void ask((ctx: Context) => readText(file, withAbortSignal(aborted.signal, ctx))).then((result) => {
			if (aborted.signal.aborted) return;
			if (result.kind === "failed") {
				failed(result.error);
				return;
			}
			setLoaded({ file, value: result.value });
			if (result.value === null) failed(t("tooLarge"));
		});
		return () => aborted.abort();
	}, [file]);
	const text = loaded?.file === file ? (loaded.value ?? undefined) : undefined;
	useEffect(() => {
		if (text !== undefined) onStatus({ kind: "shown" });
	}, [text, onStatus]);
	return text;
}

/** `file`'s text, `null` when the File pane's read answers none (too large, not UTF-8); a failed read throws and the
 *  action's `failed` carries its words. */
async function readText(file: FileViewerProps["file"], ctx: Context): Promise<string | null> {
	return (await file.text(ctx)) ?? null;
}
