// The Plannotator plugin's preferences: what a person may change about how remarks look and what the quick responses are
// (kept per person, following them to every browser: `pi.preferences`). Declared here (shared by the server facet,
// which contributes them, and the page, which reads and edits them); the settings rows are `preferences.web.tsx`.

import { arr, bool, obj, oneOf, opt, str } from "@earendil-works/pi-roam/v1";
import { plannotatorPlugin } from "./plugin.ts";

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
});

/** A quick response (see `QuickResponse`). */
export type QuickResponse = { readonly emoji: string; readonly text: string; readonly tip?: string };

/** Plannotator's default quick labels (`@plannotator/ui`'s `DEFAULT_QUICK_LABELS`), their tips as the comment. */
export const DEFAULT_QUICK_RESPONSES: readonly QuickResponse[] = [
	{ emoji: "❓", text: "Clarify this" },
	{ emoji: "🗺️", text: "Missing overview", tip: "Provide a narrative overview of what is being built, why it is being built, and how it will be built. Add this before the implementation details." },
	{ emoji: "🔍", text: "Verify this", tip: "This seems like an assumption. Verify by reading the actual code before proceeding." },
	{ emoji: "🔬", text: "Give me an example", tip: "This is too abstract. Show a before/after, a sample input/output, or a specific scenario so I can see how this actually works." },
	{ emoji: "🧬", text: "Match existing patterns", tip: "Search the codebase for existing patterns, components, or utilities that already solve this. Reuse what exists rather than introducing a new approach." },
	{ emoji: "🔄", text: "Consider alternatives", tip: "Propose 2-3 alternative approaches with trade-offs based on the actual codebase." },
	{ emoji: "📉", text: "Ensure no regression", tip: "Verify that this change will not break existing behavior. Identify what could regress and how to protect against it." },
	{ emoji: "🚫", text: "Out of scope", tip: "This is not part of the current task. Remove it and stay focused on what was actually requested." },
	{ emoji: "🧪", text: "Needs tests" },
	{ emoji: "👍", text: "Looks good" },
];

/** The comment card's quick responses (the person's own list; `DEFAULT_QUICK_RESPONSES` when not edited). */
export const QuickResponses = plannotatorPlugin.preference<QuickResponse[]>("quick-responses", {
	version: 1,
	schema: arr(QuickResponse, { min: 0, max: 30 }),
	default: [...DEFAULT_QUICK_RESPONSES],
});

/** Whether the quick responses show in the comment card (`true` when not chosen: the chips are the card's default). */
export const QuickResponsesShown = plannotatorPlugin.preference<boolean>("quick-responses-shown", {
	version: 1,
	schema: bool(),
	default: true,
});
