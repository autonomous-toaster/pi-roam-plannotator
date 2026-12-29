// The Plannotator plugin's messages: its title, its entry's texts, the words its page shows. English only (`messages.ts`
// is the plugin's catalog; a translation adds a catalog of its own to `messages.translations`).

import { plannotatorPlugin } from "./plugin.ts";

export const messages = plannotatorPlugin.messages({
	en: {
		save: "Save",
		remove: "Remove",
		cancel: "Cancel",
		sending: "Sending…",
		commentsTitle: "Comments",
		sentFrom: "On the",
		targetAnswer: "answer",
		targetUser: "message",
		targetThinking: "thinking",
		targetCall: "tool call",
		targetResult: "tool result",
		targetEntry: "entry",
		targetActivity: "activity",
		saveFailed: "Couldn't save that. Try again.",
		quickResponsesHint:
			"The chips of the selection toolbar's quick-label picker: a press adds a comment with the emoji and the word below it, and its note for the agent (the word itself when it has no note).",
		quickResponsesShown: "Show the quick responses in the selection toolbar",
		quickEmoji: "Emoji",
		quickText: "Word",
		quickTip: "Note for the agent (optional)",
		quickAdd: "Add a response",
		quickReset: "Plannotator's defaults",
		quickResponsesTitle: "Quick responses",
		themeTitle: "Remark cards theme",
		themeGroup: "Plannotator",
		themeHint: "Plannotator's look for the remark cards (their theme; light or dark follows your theme).",
		moreSend: "More ways to send",
		sideEmpty: "No remarks yet. Select text in the chat to comment on it.",
		remarks: "Remarks",
		tooLong: "The comments are too long to send",
		failed: "The comments could not be sent",
	},
});
