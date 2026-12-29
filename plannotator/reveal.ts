// Revealing where an annotation was made: the panel's click asks the page to bring the annotation's words into view,
// and each surface that can show them (a transcript row, the plugin's file viewer, a diff) answers. Not stored: a
// request lives for the click and is consumed once, like the transcript's own "reveal this entry"; a page apply clears
// it with its components. `requestReveal(key, id)` names the annotation by its target's key and its own id; a surface
// that shows that target finds its words (the same finder the highlight uses) and scrolls them into view when they
// are not already in view. `markRevealed`/`useRevealed` is the annotation being looked at, for the reserved highlight.

import { useSyncExternalStore } from "react";


/** A request to reveal one annotation: its target's key (a draft record key) and the annotation's id. */
export type RevealRequest = { readonly key: string; readonly id: string; readonly count: number };

type Listener = () => void;

const listeners = new Set<Listener>();
let request: RevealRequest | undefined;

/** Asks the page to reveal annotation `id` of target `key` (the panel's click). */
export function requestReveal(key: string, id: string): void {
	request = { key, id, count: (request?.count ?? 0) + 1 };
	for (const listener of listeners) listener();
}

/** The request in force, if any (`useRevealRequest`). */
export function currentReveal(): RevealRequest | undefined {
	return request;
}

/** Takes back the request `asked` (a surface consumed it), leaving a later one. */
export function consumeReveal(asked: RevealRequest): void {
	if (request === asked) request = undefined;
}

function subscribe(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** The reveal request in force, followed (a new component reading it sees the current one). */
export function useRevealRequest(): RevealRequest | undefined {
	return useSyncExternalStore(subscribe, currentReveal, () => undefined);
}

/**
 * Whether `element` (the words' range's first element) is already on screen: wholly inside its scrolling ancestor's
 * view (the nearest one that scrolls, else the window), with a small margin. A range whose element is off page is
 * never in view.
 */
export function isInView(range: Range, margin = 24): boolean {
	const element = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
	if (element === null || !element.isConnected) return false;
	const rect = range.getBoundingClientRect();
	if (rect.width === 0 && rect.height === 0) {
		const fallback = element.getBoundingClientRect();
		if (fallback.width === 0 && fallback.height === 0) return false;
		return isRectInView(fallback, element, margin);
	}
	return isRectInView(rect, element, margin);
}

function isRectInView(rect: DOMRect, element: Element, margin: number): boolean {
	const scroller = scrollingAncestor(element);
	const view = scroller === null ? { top: 0, bottom: window.innerHeight } : scroller;
	return rect.top >= view.top + margin && rect.bottom <= view.bottom - margin;
}

/** The nearest ancestor of `element` that scrolls vertically, or `null` when none (the window scrolls). */
function scrollingAncestor(element: Element): { readonly top: number; readonly bottom: number } | null {
	for (let node = element.parentElement; node !== null; node = node.parentElement) {
		const style = node.ownerDocument.defaultView?.getComputedStyle(node);
		if (style === undefined) return null;
		if (/(auto|scroll|overlay)/.test(`${style.overflowY} ${style.overflow}`)) {
			const rect = node.getBoundingClientRect();
			return { top: rect.top, bottom: rect.bottom };
		}
	}
	return null;
}

/** Brings `range` into view (its first element's line a third of the way down the scroller), when it is not in view
 *  already; answers whether it scrolled. */
export function scrollRangeIntoView(range: Range, block: ScrollLogicalPosition = "center"): boolean {
	const element = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
	if (element === null || !element.isConnected) return false;
	if (isInView(range)) return false;
	element.scrollIntoView({ block, inline: "nearest" });
	return true;
}

/** The id of the annotation being looked at (the reserved highlight), and its colour, followed across the page. */
type LookedAt = { readonly id: string } | undefined;
const lookedAtListeners = new Set<Listener>();
let lookedAt: LookedAt;

/** Marks annotation `id` as the one being looked at (`undefined`: none). */
export function markRevealed(id: string | undefined): void {
	if (lookedAt?.id === id) return;
	lookedAt = id === undefined ? undefined : { id };
	for (const listener of lookedAtListeners) listener();
}

/** The annotation being looked at (its id), followed. */
export function useRevealed(): string | undefined {
	return useSyncExternalStore(
		(listener) => {
			lookedAtListeners.add(listener);
			return () => lookedAtListeners.delete(listener);
		},
		() => lookedAt?.id,
		() => undefined,
	);
}
