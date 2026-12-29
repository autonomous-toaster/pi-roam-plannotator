// The composer's Plannotator button (a `composerPart` of the `controls` slot, beside Send): starts the vanilla
// Plannotator CLI in the person's browser for the conversation — review its current changes, or annotate a picked file
// or folder. The plugin's server runs the CLI on the conversation's machine (`AnnotateRun`), the CLI opens the browser
// there and blocks until the person submits, and the result is placed in the conversation as the person's annotation
// message (the plugin's `toaster.plannotator.comments` entry). No agent turn.
//
// The button shows only in a session whose conversation is known, and while the `BrowserButtonShown` preference is on.
// A press opens a menu — Review current changes / Annotate a file… / Annotate a folder… — the last two through the
// File pane's pickers (`pi.files`' `FilePicker`/`FolderPicker`), at the conversation's location. The outcome (not
// installed, path gone, cancelled, refused) is said next to the button.

import { IconButton, Text } from "@earendil-works/elanor-react";
import { useAction, useHeld, useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { FilePicker, FolderPicker } from "@earendil-works/pi-roam/v1/web/files";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { DrawIcon, Menu } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { AnnotateRun, type RunOutcome } from "./contract.ts";
import { messages } from "./messages.ts";
import { BrowserButtonShown } from "./preferences.ts";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";

/** A run of one kind in flight, or the last outcome (`undefined`: none yet). */
type State =
	| { readonly kind: "idle" }
	| { readonly kind: "running"; readonly what: "review" | "annotate" }
	| { readonly kind: "done"; readonly outcome: RunOutcome };

/** The composer button: see the file's head. */
export function BrowserButton({ where }: ComposerButtonProps) {
	const [shown] = usePreference(BrowserButtonShown);
	const session = where.session;
	const conversation = where.conversation;
	if (!shown || session === undefined || conversation === undefined) return null;
	// Keyed by the session and conversation: another conversation's button is a fresh one (no outcome leaking over).
	return <Button key={`${session}\n${conversation}`} session={session} conversation={conversation} />;
}

/** The button of one conversation. */
function Button({ session, conversation }: { readonly session: string; readonly conversation: string }) {
	const { t } = useMessages(messages);
	const hold = useHeld(AnnotateRun, { session: session as never }, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const [state, setState] = useState<State>({ kind: "idle" });
	// The picker sheet open: a file's or a folder's.
	const [picking, setPicking] = useState<"file" | "folder" | undefined>();
	const location = useConversationLocation(session as never, conversation as never);
	const at = location.kind === "ready" && location.chosen !== null ? location.chosen : undefined;
	const machine = at?.machine;
	const folder = at?.folder;
	const popup = usePopup();
	const running = state.kind === "running" || action.pending;
	const run = (what: "review" | "annotate", path?: string) => {
		if (held === undefined) return;
		setState({ kind: "running", what });
		void action
			.overlap((ctx) =>
				what === "review"
					? held.plain.review({ conversation, at: { machine: machine!, folder: folder! } }, ctx)
					: held.plain.annotate({ conversation, at: { machine: machine!, folder: folder! }, path: path! }, ctx),
			)
			.then((result) => {
				if (result.kind === "done") setState({ kind: "done", outcome: result.value });
				else setState({ kind: "done", outcome: { placed: false, error: undefined } });
			});
	};
	const outcome = state.kind === "done" ? state.outcome : undefined;
	const note =
		outcome === undefined
			? undefined
			: outcome.placed
				? t("runPlaced")
				: outcome.cancelled === true
					? t("runCancelled")
					: outcome.error === "notInstalled"
						? t("runNotInstalled")
						: outcome.error === "noPath"
							? t("runNoPath")
							: outcome.error === "nothingToSend"
								? t("runNothingToSend")
								: t("runFailed");
	if (machine === undefined || folder === undefined) return null;
	return (
		<>
			<Menu.Root popup={popup}>
				<Menu.Trigger
					render={
						<IconButton
							aria-label={t("browserButton")}
							data-toaster-plannotator-browser-button=""
							disabled={running || held === undefined}
							hierarchy="tertiary"
						>
							<DrawIcon />
						</IconButton>
					}
				/>
				<Menu.Portal>
					<Menu.Positioner align="end" sideOffset={4}>
						<Menu.Popup>
							<Menu.Item
								data-toaster-plannotator-browser-item="review"
								onClick={() => run("review")}
							>
								{t("runReview")}
							</Menu.Item>
							<Menu.Item data-toaster-plannotator-browser-item="file" onClick={() => setPicking("file")}>
								{t("runAnnotateFile")}
							</Menu.Item>
							<Menu.Item
								data-toaster-plannotator-browser-item="folder"
								onClick={() => setPicking("folder")}
							>
								{t("runAnnotateFolder")}
							</Menu.Item>
						</Menu.Popup>
					</Menu.Positioner>
				</Menu.Portal>
			</Menu.Root>
			{state.kind === "running" ? (
				<Text data-toaster-plannotator-run-state="running" style={{ color: "var(--semantic-color-text-secondary)" }}>
					{t("runRunning")}
				</Text>
			) : note === undefined ? null : (
				<Text data-toaster-plannotator-run-state="done" style={{ color: "var(--semantic-color-text-secondary)" }}>
					{note}
				</Text>
			)}
			{picking === "file" ? (
				<FilePicker
					machine={machine as never}
					onClose={() => setPicking(undefined)}
					onPick={(path) => {
						setPicking(undefined);
						run("annotate", path);
					}}
					start={folder}
					workspace={whereWorkspace(session)}
				/>
			) : null}
			{picking === "folder" ? (
				<FolderPicker
					machine={machine as never}
					onClose={() => setPicking(undefined)}
					onPick={(path) => {
						setPicking(undefined);
						run("annotate", path);
					}}
					start={folder}
					workspace={whereWorkspace(session)}
				/>
			) : null}
		</>
	);
}

/** No member read: only what the reader may do. */
const NO_READ = [] as const;

/** The workspace a session's things live in: the session itself. */
function whereWorkspace(session: string): never {
	return session as never;
}
