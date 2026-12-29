// Unit tests for the plugin's pure helpers (`node --experimental-strip-types --test test/*.test.ts`): the quote finder
// and normalizer, the quick-response colours, the target keys, the change-key parser and a remark's shape.

import assert from "node:assert/strict";
import { test } from "node:test";
import { findQuote, normalize } from "../highlight.ts";
import { COLOUR_KEYS, colourOf, DEFAULT_QUICK_RESPONSES, withColour } from "../preferences.ts";
import { changeKey, contextOf, contextsOf, parseChangeKey, parseFileKey, targetKindOfKey, fileKey } from "../targets.ts";
import { quoteOf } from "../drafts.ts";
import { colourOf as colourOfAgain } from "../preferences.ts";

test("normalize collapses white space and trims", () => {
	assert.equal(normalize("  hello \n\t world  "), "hello world");
	assert.equal(normalize("a  b"), "a b");
});

test("findQuote finds the occurrence at the anchor", () => {
	const text = normalize("Hello world. Hello world.");
	assert.equal(findQuote(text, "Hello world.", 0), 0);
	// The second occurrence: found at its anchor, not the first.
	assert.equal(findQuote(text, "Hello world.", 10), 13);
});

test("findQuote falls back to the first occurrence after the anchor, then anywhere", () => {
	const text = normalize("alpha beta alpha beta");
	// Anchor past both occurrences but the words moved: the first occurrence at/after the anchor.
	assert.equal(findQuote(text, "alpha beta", 5), 11);
	// Anchor before the words: found from there.
	assert.equal(findQuote(text, "beta", 0), 6);
	// Anchor inside the first word: the first occurrence at or after the anchor (the second "alpha").
	assert.equal(findQuote(text, "alpha", 4), 11);
	// Anchor past every occurrence: the first anywhere.
	assert.equal(findQuote(text, "alpha", 20), 0);
});

test("findQuote does not find words that are gone", () => {
	assert.equal(findQuote(normalize("nothing here"), "alpha", 0), -1);
	assert.equal(findQuote("", "alpha", 0), -1);
	assert.equal(findQuote("alpha", "", 0), -1);
});

test("every default quick response has one of Plannotator's colours", () => {
	for (const response of DEFAULT_QUICK_RESPONSES) {
		assert.ok(response.color !== undefined, `${response.text} has a colour`);
		assert.ok(COLOUR_KEYS.includes(response.color), `${response.text}'s colour is a palette key`);
	}
});

test("colourOf prefers the response's own colour, then a default by word, then by place", () => {
	// Own colour.
	assert.equal(colourOf({ emoji: "🧪", text: "Needs tests", color: "red" }, 0), "red");
	// A stored list before colours: a default label's word takes Plannotator's colour for it.
	assert.equal(colourOf({ emoji: "🧪", text: "Needs tests" }, 3), "blue");
	assert.equal(colourOf({ emoji: "👍", text: "Looks good" }, 7), "green");
	// A word no default has: the palette's colour by place.
	const custom = { emoji: "🔥", text: "Hot take" };
	assert.equal(colourOf(custom, 0), COLOUR_KEYS[0]);
	assert.equal(colourOf(custom, 3), COLOUR_KEYS[3]);
});

test("withColour settles a response's colour", () => {
	const settled = withColour({ emoji: "🧪", text: "Needs tests" }, 2);
	assert.equal(settled.color, "blue");
	assert.equal(settled.text, "Needs tests");
});

test("quick responses are drawn in Plannotator's colours, not the position's", () => {
	const responses = [
		{ emoji: "🧪", text: "Needs tests", color: "blue" as const },
		{ emoji: "👍", text: "Looks good", color: "green" as const },
	];
	// Reorder: colour follows the response.
	assert.equal(colourOf(responses[1]!, 0), "green");
	assert.equal(colourOfAgain(responses[0]!, 1), "blue");
});

test("target keys name a file, a change and a row", () => {
	assert.equal(targetKindOfKey("file:/tmp/notes.md"), "file");
	assert.equal(targetKindOfKey("change:src/a.ts:new:3-4"), "change");
	assert.equal(targetKindOfKey("a:1798543480046"), "row");
	assert.equal(targetKindOfKey("user:e:8"), "row");
	assert.equal(fileKey("/tmp/notes.md"), "file:/tmp/notes.md");
	assert.equal(parseFileKey("file:/tmp/notes.md"), "/tmp/notes.md");
	assert.equal(parseFileKey("a:1"), undefined);
});

test("changeKey and parseChangeKey round-trip, a path with colons too", () => {
	const key = changeKey("src/a.ts", "new", 12, 15);
	assert.equal(key, "change:src/a.ts:new:12-15");
	assert.deepEqual(parseChangeKey(key), { path: "src/a.ts", side: "new", from: 12, to: 15 });
	const odd = changeKey("dir:x/a.ts", "old", 1, 2);
	assert.deepEqual(parseChangeKey(odd), { path: "dir:x/a.ts", side: "old", from: 1, to: 2 });
	assert.equal(parseChangeKey("change:src/a.ts:bogus:1-2"), undefined);
	assert.equal(parseChangeKey("file:/x"), undefined);
});

test("a stored remark's quote is read from originalText or the older quote field", async () => {
	const { remarkOf } = await import("../drafts.ts");
	const hand = remarkOf("the words", "what they say", undefined, 4);
	assert.equal(quoteOf(hand), "the words");
	assert.equal(hand.isQuickLabel, undefined);
	assert.equal(hand.anchor?.at, 4);
	const label = {
		response: { emoji: "🧪", text: "Needs tests" },
		id: "needs-tests",
		color: "blue" as const,
	};
	const quick = remarkOf("the words", "Needs tests", label, 4, "61");
	assert.equal(quick.isQuickLabel, true);
	assert.equal(quick.quickLabelTip, "Needs tests");
	assert.equal(quick.color, "blue");
	assert.deepEqual(quick.label, { id: "needs-tests", emoji: "🧪", text: "Needs tests" });
	assert.equal(quick.anchor?.entry, "61");
	// A remark stored before the rename: its quote under `quote`.
	assert.equal(quoteOf({ id: "x", text: "t", quote: "old" }), "old");
});

test("contextsOf merges transcript rows into one conversation context, files and changes of their own", () => {
	const record = {
		"a:1798543480046": {},
		"user:e:8": {},
		"file:/tmp/notes.md": {},
		"a:1798543488706": {},
		"change:src/a.ts:new:3-4": {},
		"file:/tmp/other.md": {},
	};
	const contexts = contextsOf(record);
	assert.deepEqual(
		contexts.map((context) => ({ id: context.id, kind: context.kind, keys: context.keys })),
		[
			{ id: "conversation", kind: "conversation", keys: ["a:1798543480046", "user:e:8", "a:1798543488706"] },
			{ id: "file:/tmp/notes.md", kind: "file", keys: ["file:/tmp/notes.md"] },
			{ id: "change:src/a.ts:new:3-4", kind: "change", keys: ["change:src/a.ts:new:3-4"] },
			{ id: "file:/tmp/other.md", kind: "file", keys: ["file:/tmp/other.md"] },
		],
	);
	assert.deepEqual(contextOf("thinking:e:12"), { id: "conversation", kind: "conversation" });
	assert.deepEqual(contextOf("file:/tmp/notes.md"), { id: "file:/tmp/notes.md", kind: "file" });
	assert.deepEqual(contextOf("change:src/a.ts:old:1-2"), { id: "change:src/a.ts:old:1-2", kind: "change" });
});

test("cliResult reads the CLI's annotate and review JSON", async () => {
	const { cliResult } = await import("../cli-result.ts");
	// annotate: feedback text is the message.
	assert.deepEqual(cliResult("annotate", JSON.stringify({ feedback: "# Plan Feedback\n\nLooks good" })), {
		kind: "message",
		text: "# Plan Feedback\n\nLooks good",
	});
	// exit: the person closed the window without submitting.
	assert.deepEqual(cliResult("annotate", JSON.stringify({ feedback: "", exit: true })), { kind: "cancelled" });
	assert.deepEqual(cliResult("review", JSON.stringify({ approved: false, exit: true })), { kind: "cancelled" });
	// nothing to send.
	assert.deepEqual(cliResult("annotate", JSON.stringify({ feedback: "", nothingToSend: true })), {
		kind: "nothingToSend",
	});
	assert.deepEqual(cliResult("annotate", JSON.stringify({ feedback: "   " })), { kind: "nothingToSend" });
	// review: approved with no words.
	assert.deepEqual(cliResult("review", JSON.stringify({ approved: true })), { kind: "message", text: "Approved" });
	assert.deepEqual(cliResult("review", JSON.stringify({ approved: true, feedback: "Looks fine." })), {
		kind: "message",
		text: "Looks fine.",
	});
	assert.deepEqual(cliResult("review", JSON.stringify({ approved: false, feedback: "Rename this." })), {
		kind: "message",
		text: "Rename this.",
	});
	// empty stdout: nothing.
	assert.deepEqual(cliResult("review", ""), { kind: "nothingToSend" });
	// a shape not recognised is kept as raw text.
	assert.deepEqual(cliResult("annotate", "not json"), { kind: "message", text: "not json" });
});
