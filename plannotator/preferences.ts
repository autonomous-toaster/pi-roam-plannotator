// The Plannotator plugin's preferences: what a person may change about how remarks look and what the quick responses are
// (kept per person, following them to every browser: `pi.preferences`). Declared here (shared by the server facet,
// which contributes them, and the page, which reads and edits them); the settings rows are `preferences.web.tsx`.

import { arr, bool, obj, oneOf, opt, str } from "@earendil-works/pi-roam/v1";
import { plannotatorPlugin } from "./plugin.ts";

/**
 * The colours Plannotator's quick labels take: the keys of `@plannotator/ui`'s `LABEL_COLOR_MAP`, so a response is drawn
 * in Plannotator's own colours wherever it shows.
 */
export const COLOUR_KEYS = [
	"blue",
	"red",
	"orange",
	"yellow",
	"purple",
	"teal",
	"pink",
	"green",
	"cyan",
	"amber",
] as const;

/** One of Plannotator's quick-label colours (see `COLOUR_KEYS`). */
export type ColourKey = (typeof COLOUR_KEYS)[number];

/**
 * The Plannotator themes a person may pick for the remark cards (their own `theme-<id>` class in
 * `@plannotator/ui/styles.scoped.css`). `plannotator` is Plannotator's own dark look; the light variant of each
 * follows Pi's colour scheme (`light`).
 */
export const THEMES = [
	"plannotator",
	"plannotator-modern",
	"plannotator-graphite",
	"claude-plus",
	"github",
	"dracula",
	"nord",
	"solarized",
	"tokyo-night",
	"gruvbox",
	"one-dark-pro",
	"catppuccin",
	"everforest",
	"kanagawa-wave",
	"monokai-pro",
	"rose-pine",
	"cursor",
	"soft-pop",
	"material",
	"vitesse",
] as const;

/** A theme id (see `THEMES`). */
export type ThemeId = (typeof THEMES)[number];

/** The remark cards' theme: one of `THEMES` (`plannotator` when not chosen). */
export const RemarkTheme = plannotatorPlugin.preference<ThemeId>("theme", {
	version: 1,
	schema: oneOf(...THEMES),
	default: "plannotator",
});

/** A quick response: a chip in the comment card that adds a comment at once. `text` is the comment it writes; `tip`,
 * when given, is written instead of `text` (the note for the agent, as Plannotator's quick labels' `tip`). */
export const QuickResponse = obj({
	emoji: str({ max: 16 }),
	text: str({ min: 1, max: 120 }),
	tip: opt(str({ max: 2_000 })),
	// Absent in a list stored before colours existed (read through `colourOf`); a response the person adds has one.
	color: opt(oneOf(...COLOUR_KEYS)),
});

/** A quick response (see `QuickResponse`). */
export type QuickResponse = {
	readonly emoji: string;
	readonly text: string;
	readonly tip?: string;
	readonly color?: ColourKey;
};

/** Plannotator's colour for each of its default quick labels (`@plannotator/ui`'s `DEFAULT_QUICK_LABELS`). */
const DEFAULT_COLOURS: { readonly [text: string]: ColourKey } = {
	"Clarify this": "yellow",
	"Missing overview": "purple",
	"Verify this": "orange",
	"Give me an example": "cyan",
	"Match existing patterns": "teal",
	"Consider alternatives": "pink",
	"Ensure no regression": "amber",
	"Out of scope": "red",
	"Needs tests": "blue",
	"Looks good": "green",
	"👍": "green",
};

/**
 * A quick response's colour: its own `color` when it has one; else the colour a list stored before colours gave it by
 * its place (`at`, Plannotator's `LABEL_COLORS` order); else the colour Plannotator gives a default label of its word,
 * else the palette's colour by its place. A stored list therefore reads as it was drawn.
 */
export function colourOf(response: QuickResponse, at: number): ColourKey {
	if (response.color !== undefined) return response.color;
	const named = DEFAULT_COLOURS[response.text.trim()];
	if (named !== undefined) return named;
	return COLOUR_KEYS[at % COLOUR_KEYS.length]!;
}

/** A response with its colour settled (`colourOf` at its place): what the toolbar and a remark read. */
export function withColour(response: QuickResponse, at: number): QuickResponse & { readonly color: ColourKey } {
	return { ...response, color: colourOf(response, at) };
}

/** Plannotator's default quick labels (`@plannotator/ui`'s `DEFAULT_QUICK_LABELS`), their tips as the comment. */
export const DEFAULT_QUICK_RESPONSES: readonly QuickResponse[] = [
	{ emoji: "❓", text: "Clarify this", color: "yellow" },
	{ emoji: "🗺️", text: "Missing overview", color: "purple", tip: "Provide a narrative overview of what is being built, why it is being built, and how it will be built. Add this before the implementation details." },
	{ emoji: "🔍", text: "Verify this", color: "orange", tip: "This seems like an assumption. Verify by reading the actual code before proceeding." },
	{ emoji: "🔬", text: "Give me an example", color: "cyan", tip: "This is too abstract. Show a before/after, a sample input/output, or a specific scenario so I can see how this actually works." },
	{ emoji: "🧬", text: "Match existing patterns", color: "teal", tip: "Search the codebase for existing patterns, components, or utilities that already solve this. Reuse what exists rather than introducing a new approach." },
	{ emoji: "🔄", text: "Consider alternatives", color: "pink", tip: "Propose 2-3 alternative approaches with trade-offs based on the actual codebase." },
	{ emoji: "📉", text: "Ensure no regression", color: "amber", tip: "Verify that this change will not break existing behavior. Identify what could regress and how to protect against it." },
	{ emoji: "🚫", text: "Out of scope", color: "red", tip: "This is not part of the current task. Remove it and stay focused on what was actually requested." },
	{ emoji: "🧪", text: "Needs tests", color: "blue" },
	{ emoji: "👍", text: "Looks good", color: "green" },
];

/** The comment card's quick responses (the person's own list; `DEFAULT_QUICK_RESPONSES` when not edited). */
export const QuickResponses = plannotatorPlugin.preference<QuickResponse[]>("quick-responses", {
	version: 2,
	schema: arr(QuickResponse, { min: 0, max: 30 }),
	default: [...DEFAULT_QUICK_RESPONSES],
	// A list stored before colours existed (version 1): each response takes the colour `colourOf` gives it at its place.
	migrate: (old) =>
		(Array.isArray(old) ? old : []).map((each, at) => {
			const response = each as QuickResponse;
			return { ...response, color: colourOf(response, at) };
		}),
});

/** Whether the quick responses show in the comment card (`true` when not chosen: the chips are the card's default). */
export const QuickResponsesShown = plannotatorPlugin.preference<boolean>("quick-responses-shown", {
	version: 1,
	schema: bool(),
	default: true,
});

/** Whether the composer shows the Plannotator button beside Send (the vanilla CLI in the browser): true when not
 *  chosen. Off, the button is not offered; the in-place annotations are not affected. */
export const BrowserButtonShown = plannotatorPlugin.preference<boolean>("browser-button", {
	version: 1,
	schema: bool(),
	default: true,
});
