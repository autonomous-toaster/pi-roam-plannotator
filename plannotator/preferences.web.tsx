// The Plannotator plugin's settings in the person's own settings (`pi.preferences`): the remark cards' theme (a choice
// row in Preferences, under the plugin's group) and the quick responses (a section under "Your preferences": the
// comment card's chips — each with an emoji, its word and an optional note for the agent — added, removed, edited, then
// Save; a Reset puts Plannotator's defaults back, and a switch turns the chips off).

import { Button, IconButton, Input, Text, TextArea, Tooltip } from "@earendil-works/elanor-react";
import { CloseIcon, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	type PreferenceSectionProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";
import { messages } from "./messages.ts";
import {
	DEFAULT_QUICK_RESPONSES,
	type QuickResponse,
	QuickResponses,
	QuickResponsesShown,
	RemarkTheme,
	THEMES,
	type ThemeId,
} from "./preferences.ts";

/** One theme's name as the person reads it: the id's words capitalised (`plannotator-modern` → "Plannotator Modern"). */
export function themeLabel(id: string): string {
	return id
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

/** The remark cards' theme, a choice row: a pick is saved at once, a refusal under it. */
export function ThemePicker(named: PreferenceControlProps) {
	const [theme, set] = usePreference(RemarkTheme);
	return (
		<PreferenceChoice
			data={{ "data-toaster-plannotator-theme": "" }}
			onPick={(value: ThemeId, ctx) => set(value, ctx)}
			options={THEMES.map((id) => ({ value: id, label: themeLabel(id) }))}
			value={theme}
			{...named}
		/>
	);
}

/** A row being edited: its emoji, word and note as typed (empty note: none). */
type DraftRow = { readonly emoji: string; readonly text: string; readonly tip: string };

function draftsOf(responses: readonly QuickResponse[]): DraftRow[] {
	return responses.map(({ emoji, text, tip }) => ({ emoji, text, tip: tip ?? "" }));
}

function responsesOf(rows: readonly DraftRow[]): QuickResponse[] {
	return rows
		.filter((row) => row.text.trim() !== "")
		.map((row) => {
			const tip = row.tip.trim();
			return { emoji: row.emoji.trim() === "" ? "💬" : row.emoji.trim(), text: row.text.trim(), ...(tip === "" ? {} : { tip }) };
		});
}

/** The quick responses' editor (a preference section): see the file's head. */
export function QuickResponsesSection(_props: PreferenceSectionProps) {
	const { t } = useMessages(messages);
	const [saved, setSaved] = usePreference(QuickResponses);
	const [shown, setShown] = usePreference(QuickResponsesShown);
	const [rows, setRows] = useState<DraftRow[]>(() => draftsOf(saved));
	const action = useAction();
	const [failed, setFailed] = useState<string | undefined>();
	const save = async () => {
		const result = await action.run((ctx) => setSaved(responsesOf(rows), ctx));
		setFailed(result.kind === "done" ? undefined : t("saveFailed"));
	};
	const change = (index: number, patch: Partial<DraftRow>) =>
		setRows((now) => now.map((row, at) => (at === index ? { ...row, ...patch } : row)));
	return (
		<div
			data-toaster-plannotator-quick-responses=""
			style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "44rem", padding: "16px" }}
		>
			<Text style={{ display: "block", color: "var(--semantic-color-text-secondary)" }}>{t("quickResponsesHint")}</Text>
			<label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
				<input
					checked={shown}
					data-toaster-plannotator-quick-responses-shown=""
					onChange={(event) => void action.run((ctx) => setShown(event.currentTarget.checked, ctx))}
					type="checkbox"
				/>
				<Text>{t("quickResponsesShown")}</Text>
			</label>
			<ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
				{rows.map((row, index) => (
					<li
						data-toaster-plannotator-quick-response-row={index}
						key={index}
						style={{ display: "grid", gridTemplateColumns: "4rem 1fr auto", gap: "8px", alignItems: "start" }}
					>
						<Input
							aria-label={t("quickEmoji")}
							data-toaster-plannotator-quick-emoji={index}
							onValueChange={(value: string) => change(index, { emoji: value })}
							value={row.emoji}
						/>
						<div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
							<Input
								aria-label={t("quickText")}
								data-toaster-plannotator-quick-text={index}
								onValueChange={(value: string) => change(index, { text: value })}
								value={row.text}
							/>
							<TextArea
								aria-label={t("quickTip")}
								data-toaster-plannotator-quick-tip={index}
								onValueChange={(value: string) => change(index, { tip: value })}
								placeholder={t("quickTip")}
								value={row.tip}
							/>
						</div>
						<Tooltip.Root>
							<Tooltip.Trigger
								render={
									<IconButton
										aria-label={t("remove")}
										data-toaster-plannotator-quick-remove={index}
										density="compact"
										hierarchy="tertiary"
										onClick={() => setRows((now) => now.filter((_, at) => at !== index))}
									>
										<CloseIcon />
									</IconButton>
								}
							/>
							<Tooltip.Portal>
								<Tooltip.Positioner>
									<Tooltip.Popup>{t("remove")}</Tooltip.Popup>
								</Tooltip.Positioner>
							</Tooltip.Portal>
						</Tooltip.Root>
					</li>
				))}
			</ol>
			<div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
				<Button
					data-toaster-plannotator-quick-add=""
					density="compact"
					hierarchy="secondary"
					onClick={() => setRows((now) => [...now, { emoji: "💬", text: "", tip: "" }])}
				>
					{t("quickAdd")}
				</Button>
				<Button data-toaster-plannotator-quick-save="" density="compact" onClick={() => void save()}>
					{t("save")}
				</Button>
				<Button
					data-toaster-plannotator-quick-reset=""
					density="compact"
					hierarchy="tertiary"
					onClick={() => setRows(draftsOf(DEFAULT_QUICK_RESPONSES))}
				>
					{t("quickReset")}
				</Button>
			</div>
			{failed === undefined ? null : (
				<Text data-toaster-plannotator-save-failed="" style={{ color: "var(--semantic-color-text-negative)" }}>
					{failed}
				</Text>
			)}
		</div>
	);
}
