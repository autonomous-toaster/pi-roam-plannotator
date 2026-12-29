// The vanilla Plannotator CLI's `--json` result, read into what the plugin places: the person's annotations (a file's
// or a folder's) as one feedback text, or a review's decision and notes. The CLI's own shapes (Plannotator's), taken
// loosely: `annotate --json` → `{ feedback, exit?, approved?, nothingToSend? }`, `review --json` → `{ approved,
// feedback?, exit? }`. `exit: true` is the person closing the window without submitting; `nothingToSend` or an empty
// feedback is nothing to place; an approved review with no words becomes a short "Approved" line; a shape not
// recognised is kept as the raw text rather than dropped.

/** What a CLI run came to (see the file's head). */
export type CliResult =
	| { readonly kind: "cancelled" }
	| { readonly kind: "nothingToSend" }
	| { readonly kind: "message"; readonly text: string };

/** The longest message text kept, in UTF-16 code units (the input's bound, `SAID_MAX`, is checked by the server). */
export const CLI_TEXT_MAX = 100_000;

/** One JSON object of the CLI's stdout, or `undefined` when it is not JSON (or not an object). */
export function parseCliJson(stdout: string): Record<string, unknown> | undefined {
	const trimmed = stdout.trim();
	if (trimmed === "") return undefined;
	try {
		const value: unknown = JSON.parse(trimmed);
		return typeof value === "object" && value !== null && !Array.isArray(value)
			? (value as Record<string, unknown>)
			: undefined;
	} catch {
		return undefined;
	}
}

/**
 * `run`'s result as what the plugin places: cancelled when the person closed the window (`exit`), nothing to send when
 * the CLI says so (`nothingToSend`) or its feedback is empty, else the message text — the CLI's `feedback` (cut to
 * `CLI_TEXT_MAX`); a review approved with no words → "Approved". A stdout that is not JSON (or a shape without either
 * field) is kept as its raw text when there is some.
 */
export function cliResult(run: "review" | "annotate", stdout: string): CliResult {
	const json = parseCliJson(stdout);
	if (json === undefined) {
		const raw = stdout.trim();
		return raw === "" ? { kind: "nothingToSend" } : { kind: "message", text: cut(raw) };
	}
	if (json.exit === true) return { kind: "cancelled" };
	const feedback = typeof json.feedback === "string" ? json.feedback.trim() : "";
	if (feedback !== "") return { kind: "message", text: cut(feedback) };
	if (json.nothingToSend === true) return { kind: "nothingToSend" };
	if (run === "review" && json.approved === true) return { kind: "message", text: "Approved" };
	return { kind: "nothingToSend" };
}

/** `text` cut to `CLI_TEXT_MAX` code units. */
function cut(text: string): string {
	return text.length <= CLI_TEXT_MAX ? text : `${text.slice(0, CLI_TEXT_MAX - 1)}…`;
}
