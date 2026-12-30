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
	// A quick label with no tip has no quickLabelTip (its text is the label's word, Plannotator's shape).
	assert.equal(quick.quickLabelTip, undefined);
	assert.equal(quick.color, "blue");
	assert.deepEqual(quick.label, { id: "needs-tests", emoji: "🧪", text: "Needs tests" });
	assert.equal(quick.anchor?.entry, "61");
	// A quick label with a tip carries it as quickLabelTip.
	const tipped = remarkOf("the words", "Provide a narrative overview", { ...label, response: { emoji: "🗺️", text: "Missing overview", tip: "Provide a narrative overview" } }, 4);
	assert.equal(tipped.quickLabelTip, "Provide a narrative overview");
	assert.equal(tipped.text, "Provide a narrative overview");
	// A remark stored before the rename: its quote under `quote`.
	assert.equal(quoteOf({ id: "x", text: "t", quote: "old" }), "old");
});

test("a quick label with no tip reads once: the note is its tip, and empty when it has none", async () => {
	const { noteOf, remarkOf } = await import("../drafts.ts");
	const { commentNote, sentCommentLine, messageSections } = await import("../message.ts");
	const noTip = { response: { emoji: "👍", text: "Looks good" }, id: "looks-good", color: "green" as const };
	const tip = { response: { emoji: "🗺️", text: "Missing overview", tip: "Provide a narrative overview" }, id: "missing-overview", color: "purple" as const };
	const bare = remarkOf("the words", "Looks good", noTip, 0);
	const tipped = remarkOf("the words", "Provide a narrative overview", tip, 0);
	const hand = remarkOf("the words", "please reword", undefined, 0);
	// noteOf: no note for a tip-less quick label (its label is the note), the tip for a tipped one, the words for a hand-written one.
	assert.equal(noteOf(bare), undefined);
	assert.equal(noteOf(tipped), "Provide a narrative overview");
	assert.equal(noteOf(hand), "please reword");
	// An older remark stored with the word as its tip reads the same way.
	assert.equal(noteOf({ ...bare, quickLabelTip: "Looks good" }), undefined);
	// commentNote / sentCommentLine: the label once, · note only when there is one.
	assert.equal(commentNote("Looks good", "Looks good"), "");
	assert.equal(commentNote("Provide a narrative overview", "Missing overview"), "Provide a narrative overview");
	assert.equal(sentCommentLine("Looks good", "Looks good"), "Looks good");
	assert.equal(sentCommentLine("Provide a narrative overview", "Missing overview"), "Missing overview · Provide a narrative overview");
	assert.equal(sentCommentLine("please reword", undefined), "please reword");
	// The message's sections: a tip-less quick label names the label once and has no > line; a tip has its note line; a hand-written remark its > words.
	const row = (comment: { quote: string; text: string; label?: string }) => ({
		rows: [{ targetKind: "page", answerKey: "page:1a2b3c4d", answerAt: "openspec · change · proposal", comments: [comment] }],
	});
	const bareMessage = messageSections(row({ quote: "the words", text: "Looks good", label: "Looks good" }));
	assert.ok(bareMessage.includes('### 1. Feedback on: "the words" (Looks good)\n'));
	assert.equal(bareMessage.includes('> Looks good'), false);
	assert.equal(bareMessage.includes("> Looks good"), false);
	const tippedMessage = messageSections(row({ quote: "the words", text: "Provide a narrative overview", label: "Missing overview" }));
	assert.ok(tippedMessage.includes('### 1. Feedback on: "the words" (Missing overview)\n> Provide a narrative overview\n'));
	const handMessage = messageSections(row({ quote: "the words", text: "please reword" }));
	assert.ok(handMessage.includes('### 1. Feedback on: "the words"\n> please reword\n'));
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

/** A fake element for the page-block rules: tag, attributes, children; text is the concatenation of `own` and the
 *  children's text (as `textContent` reads it). */
type Fake = {
	tagName: string;
	parentElement: Fake | null;
	children: Fake[];
	textContent: string | null;
	getAttribute(name: string): string | null;
};
function el(tag: string, attrs: Record<string, string> = {}, ...children: (Fake | string)[]): Fake {
	const node: Fake = {
		tagName: tag.toUpperCase(),
		parentElement: null,
		children: [],
		textContent: null,
		getAttribute(name: string) {
			return Object.hasOwn(attrs, name) ? attrs[name]! : null;
		},
	};
	let text = "";
	for (const child of children) {
		if (typeof child === "string") text += child;
		else {
			child.parentElement = node;
			node.children.push(child);
			text += child.textContent ?? "";
		}
	}
	node.textContent = text;
	return node;
}

test("a page place key is page:<route>:<block>, parsed back, and its route is the page's address", async () => {
	const { pageKey, parsePageKey, pageRouteId } = await import("../targets.ts");
	const route = pageRouteId({
		kind: "target",
		path: ["ws", "proj"],
		face: { kind: "view", view: "toaster.openspec" },
		piece: ["annotate-everything", "proposal"],
	});
	assert.equal(route, "target|ws/proj|view:toaster.openspec|annotate-everything/proposal");
	const key = pageKey(route, "loc:P0>DIV1~abcd1234");
	assert.deepEqual(parsePageKey(key), { route, block: "loc:P0>DIV1~abcd1234" });
	assert.equal(parsePageKey("file:/tmp/a.md"), undefined);
	// A session's page: an app's face.
	assert.equal(
		pageRouteId({ kind: "target", path: ["ws", "s1"], face: { kind: "app", app: "pi.coding.app" }, piece: [] }),
		"target|ws/s1|app:pi.coding.app|",
	);
	assert.deepEqual(contextOf(key), { id: key, kind: "page" });
	assert.equal(targetKindOfKey(key), "page");
});

test("a page context's title reads its anchor when named, else the page's view and piece", async () => {
	const { pageKey, pageTitle } = await import("../targets.ts");
	const route = "target|ws/proj|view:toaster.openspec|annotate-everything/proposal";
	// An anchor reads as its parts.
	assert.deepEqual(pageTitle(pageKey(route, "anchor:openspec:proposal")), {
		title: "openspec · proposal",
		detail: "openspec · annotate-everything · proposal (proj)",
	});
	assert.equal(pageTitle(pageKey(route, "anchor:openspec:annotate-everything:proposal")).title, "openspec · annotate-everything · proposal");
	assert.deepEqual(pageTitle(pageKey(route, "loc:P0~abcd1234")), {
		title: "openspec · annotate-everything · proposal",
		detail: "openspec · annotate-everything · proposal (proj)",
	});
	// A view's id reads without its maker's prefix, and a doubled segment once (toaster.openspec.openspec → openspec).
	assert.equal(pageTitle(pageKey(route, "loc:P0~abcd1234")).detail.startsWith("openspec ·"), true);
	// A session's side pane: the pane's view and its piece, not the hosting app nor the address's markers.
	const session = "target|ws/toaster/proj/s1|app:pi.coding.app|~side/toaster.openspec.pane/annotate-everything/proposal";
	assert.deepEqual(pageTitle(pageKey(session, "loc:P0~abcd1234")), {
		title: "openspec · annotate-everything · proposal",
		detail: "openspec · annotate-everything · proposal (s1)",
	});
	assert.equal(pageTitle(pageKey(session, "anchor:openspec:annotate-everything:proposal")).title, "openspec · annotate-everything · proposal");
	// Other app markers read by their kind (no opaque id).
	assert.equal(pageTitle(pageKey("target|ws/s1|app:pi.coding.app|~thing/01a2c3f3-9200-77d3-9db3-05eb39838d00", "loc:P0~abcd1234")).title, "thing");
	assert.equal(pageTitle(pageKey("target|ws/s1|app:pi.coding.app|~settings", "loc:P0~abcd1234")).title, "settings");
	assert.equal(pageTitle(pageKey("target|ws/s1|app:pi.coding.app|~entry/e:3", "loc:P0~abcd1234")).title, "entry");
	// A side part id without a maker prefix keeps its last segment; another plugin's part reads its plugin.
	assert.equal(pageTitle(pageKey("target|ws/s1|app:pi.coding.app|~side/steps/x", "loc:P0~abcd1234")).title, "steps · x");
	assert.equal(pageTitle(pageKey("target|ws/s1|app:pi.coding.app|~side/pi.transcript.steps/x", "loc:P0~abcd1234")).title, "transcript · x");
});

test("a page block is the nearest block-level ancestor inside main, an anchor names it, and exclusions hold", async () => {
	const { blockOf, locatorOf, elementAt } = await import("../page-block.ts");
	const { pageBlockId, pageBlockDigest } = await import("../targets.ts");
	const { normalize } = await import("../highlight.ts");
	// main > article > p(anchor) > span("the words")
	const span = el("span", {}, "the words");
	const p = el("p", { "data-plannotator-anchor": "openspec:x:proposal" }, span);
	const article = el("article", {}, p, el("p", {}, "second"));
	const main = el("main", {}, article);
	// A selection in the span: the nearest block-level ancestor is the anchor's block (p).
	const found = blockOf(span as never);
	assert.equal(found?.block, p);
	assert.equal(found?.main, main);
	// The plain paragraph second: no anchor, the block-level ancestor itself.
	const second = blockOf(article.children[1] as never);
	assert.equal(second?.block, article.children[1]);
	// The locator of the second paragraph in main: ARTICLE0>P1.
	assert.equal(locatorOf(article.children[1] as never, main as never), "ARTICLE0>P1");
	assert.equal(elementAt(main as never, "ARTICLE0>P1"), article.children[1]);
	// The id of the anchored block is the anchor; a plain block's is loc:<path>~<digest>.
	assert.equal(pageBlockId(p as never, "the words", "ARTICLE0>P0"), "anchor:openspec:x:proposal");
	assert.equal(
		pageBlockId(article.children[1] as never, "second", "ARTICLE0>P1"),
		`loc:ARTICLE0>P1~${pageBlockDigest(normalize("  second "))}`,
	);
	// Exclusions: a selection in a field, a button, a menu, the transcript, a diff or a markdown document yields.
	assert.equal(blockOf(el("span", {}, "x") as never), null, "outside main");
	const button = el("button", {}, "Press");
	const withButton = el("main", {}, el("p", {}, button));
	button.parentElement = withButton.children[0]!;
	assert.equal(blockOf(button as never), null);
	const composer = el("main", {}, el("div", { "data-composer": "" }, el("p", {}, "draft")));
	const inComposer = composer.children[0]!.children[0]!;
	assert.equal(blockOf(inComposer as never), null);
	const transcript = el("main", {}, el("div", { "data-transcript": "" }, el("p", {}, "answer")));
	assert.equal(blockOf(transcript.children[0]!.children[0] as never), null);
	const doc = el("main", {}, el("div", { "data-markdown-documents-view": "" }, el("p", {}, "doc")));
	assert.equal(blockOf(doc.children[0]!.children[0] as never), null);
});

test("blockFor chases the words: stored locator, a block with the same text, then any block holding the words", async () => {
	const { blockFor, locatorOf } = await import("../page-block.ts");
	const { pageBlockDigest } = await import("../targets.ts");
	const { normalize } = await import("../highlight.ts");
	const words = (block: { textContent: string | null }, quote: string) => (block.textContent ?? "").includes(quote);
	// A view with two paragraphs; the annotated one is the second.
	const p1 = el("p", {}, "first paragraph");
	const p2 = el("p", {}, "the release notes read well");
	const main = el("main", {}, p1, p2);
	const digest = pageBlockDigest(normalize("the release notes read well"));
	const id = `loc:${locatorOf(p2 as never, main as never)}~${digest}`;
	const quotes = [{ quote: "release notes", at: 4 }];
	assert.equal(blockFor(main as never, id, quotes, words), p2);
	// The block moved: a paragraph was inserted above it, so the stored locator now resolves to another block.
	const moved = el("main", {}, el("p", {}, "inserted"), p1, p2);
	assert.equal(blockFor(moved as never, id, quotes, words), p2);
	// The block was edited around the words: its text no longer has the digest; the words are still found.
	const edited = el("main", {}, p1, el("p", {}, "a new sentence; the release notes read well"));
	assert.equal(blockFor(edited as never, id, quotes, words), edited.children[1]);
	// The words are gone: none holds them.
	const gone = el("main", {}, p1, el("p", {}, "something else entirely"));
	assert.equal(blockFor(gone as never, id, quotes, words), null);
	// An anchored block is found by its anchor, not its locator.
	const anchored = el("main", {}, el("p", { "data-plannotator-anchor": "openspec:x:proposal" }, "the words"));
	assert.equal(blockFor(anchored as never, "anchor:openspec:x:proposal", quotes, words), anchored.children[0]);
});

test("a send row's answerKey is a short target id, not the drafts key", async () => {
	const { checkValue } = await import("@earendil-works/pi-roam/v1");
	const { SendRow } = await import("../contract.ts");
	const { rowOf, targetId, sendRequestId, rowsOf } = await import("../send-rows.ts");
	const { pageKey, pageRouteId, fileKey, changeKey } = await import("../targets.ts");
	// A page place in a coding session: its drafts key is ~250 characters.
	const route = pageRouteId({
		kind: "target",
		path: ["01a2a2f2-bfd2-748f-993d-680f4009dd7c", "01a2c3f3-9200-77d3-9db3-05eb39838d00", "01a2c183-34fe-77d3-9db2-7606e3697f23", "01a2c186-f993-77d3-9db2-76b58bd3adb4"],
		face: { kind: "app", app: "pi.coding.app" },
		piece: [],
	});
	const pagePlace = pageKey(route, "loc:DIV0>DIV0>DIV2>DIV0>P0>UL0>LI3~9d54b308");
	assert.ok(pagePlace.length > 200, `the drafts key is long: ${pagePlace.length}`);
	const drafts = { requestId: "r-1", sending: false, comments: [{ id: "c1", originalText: "the words", text: "Looks good" }] };
	const pageRow = rowOf(pagePlace, drafts as never, "");
	assert.equal(pageRow.answerKey, targetId(pagePlace));
	assert.ok(pageRow.answerKey.length <= 15, `short id: ${pageRow.answerKey}`);
	assert.match(pageRow.answerKey, /^page:[0-9a-f]{8}$/);
	assert.equal(checkValue(SendRow, pageRow), undefined);
	assert.equal(pageRow.targetKind, "page");
	assert.ok((pageRow.answerAt ?? "").length <= 120);
	// A file with a long path: the path stays in the target's file field, the id is short.
	const longPath = `/tmp/${"a/".repeat(150)}README.md`;
	const fileRow = rowOf(fileKey(longPath), drafts as never, "");
	assert.equal(fileRow.file?.path, longPath);
	assert.ok(fileRow.answerKey.length <= 15);
	assert.equal(checkValue(SendRow, fileRow), undefined);
	// A change: its id is short too.
	const changeRow = rowOf(changeKey("src/a.ts", "new", 3, 4), drafts as never, "");
	assert.equal(changeRow.answerKey, targetId(changeKey("src/a.ts", "new", 3, 4)));
	assert.ok(changeRow.answerKey.length <= 15);
	assert.equal(checkValue(SendRow, changeRow), undefined);
	// A transcript row keeps its own key.
	assert.equal(targetId("a:1798543480046"), "a:1798543480046");
	assert.equal(targetId("user:e:8"), "user:e:8");
	assert.equal(rowsOf({ [pagePlace]: drafts as never }).length, 1);
	// The request id: short, ends with the page's request id, differs by rows and by request id.
	const id1 = sendRequestId([pageRow], "r-1");
	const id2 = sendRequestId([pageRow], "r-2");
	const id3 = sendRequestId([fileRow], "r-1");
	assert.ok(id1.length <= 200);
	assert.ok(id1.startsWith("annotate:"));
	assert.ok(id1.endsWith(":r-1"));
	assert.notEqual(id1, id2);
	assert.notEqual(id1, id3);
	assert.equal(sendRequestId([pageRow], "r-1"), id1);
	assert.equal(sendRequestId([pageRow], "r-1").slice(0, 200), sendRequestId([pageRow], "r-1"));
});
