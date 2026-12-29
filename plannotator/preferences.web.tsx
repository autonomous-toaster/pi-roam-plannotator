// The Plannotator plugin's settings in the person's own settings (`pi.preferences`): the remark cards' theme (a choice
// row in Preferences, under the plugin's group) and the quick responses (a section under "Your preferences": the
// comment card's chips — each with an emoji, its word and an optional note for the agent — added, removed, edited, then
// Save; a Reset puts Plannotator's defaults back, and a switch turns the chips off).

import { Button, IconButton, Input, Text, TextArea, Tooltip } from "@earendil-works/elanor-react";
import { CloseIcon, SwitchRow, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	type PreferenceSectionProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";
import { messages } from "./messages.ts";
import {
	BrowserButtonShown,
	COLOUR_KEYS,
	type ColourKey,
	colourOf,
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

/** Each colour's swatch: Plannotator's own label colour (`LABEL_COLOR_MAP`'s `bg`), the chip the toolbar draws it in. */
const LABEL_BG: { readonly [colour in ColourKey]: string } = {
	blue: "rgba(59,130,246,0.55)",
	red: "rgba(239,68,68,0.55)",
	orange: "rgba(249,115,22,0.55)",
	yellow: "rgba(234,179,8,0.55)",
	purple: "rgba(147,51,234,0.55)",
	teal: "rgba(20,184,166,0.55)",
	pink: "rgba(236,72,153,0.55)",
	green: "rgba(34,197,94,0.55)",
	cyan: "rgba(8,145,178,0.55)",
	amber: "rgba(180,83,9,0.55)",
};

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

/** A row being edited: its emoji, word, note as typed (empty note: none) and its colour. */
type DraftRow = { readonly emoji: string; readonly text: string; readonly tip: string; readonly color: ColourKey };

function draftsOf(responses: readonly QuickResponse[]): DraftRow[] {
	return responses.map((response, at) => ({
		emoji: response.emoji,
		text: response.text,
		tip: response.tip ?? "",
		color: colourOf(response, at),
	}));
}

function responsesOf(rows: readonly DraftRow[]): QuickResponse[] {
	return rows
		.filter((row) => row.text.trim() !== "")
		.map((row) => {
			const tip = row.tip.trim();
			return {
				emoji: row.emoji.trim() === "" ? "💬" : row.emoji.trim(),
				text: row.text.trim(),
				color: row.color,
				...(tip === "" ? {} : { tip }),
			};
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
						style={{ display: "grid", gridTemplateColumns: "4rem 1fr auto auto", gap: "8px", alignItems: "start" }}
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
						<div
							aria-label={t("quickColour")}
							data-toaster-plannotator-quick-colour={index}
							role="radiogroup"
							style={{ display: "flex", flexWrap: "wrap", gap: "4px", maxWidth: "7rem" }}
						>
							{COLOUR_KEYS.map((colour) => (
								<button
									aria-checked={row.color === colour}
									aria-label={colour}
									data-toaster-plannotator-quick-colour-pick={colour}
									key={colour}
									onClick={() => change(index, { color: colour })}
									role="radio"
									style={{
										width: "18px",
										height: "18px",
										borderRadius: "999px",
										border: row.color === colour ? "2px solid var(--semantic-color-text-primary, currentColor)" : "1px solid var(--semantic-color-border-primary)",
										background: LABEL_BG[colour],
										cursor: "pointer",
										padding: 0,
									}}
									type="button"
								/>
							))}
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
					onClick={() => setRows((now) => [...now, { emoji: "💬", text: "", tip: "", color: "blue" }])}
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

/** Whether the composer shows the Plannotator button (the vanilla CLI in the browser): a switch row. */
export function BrowserButtonToggle(named: PreferenceControlProps) {
	const [shown, set] = usePreference(BrowserButtonShown);
	const action = useAction();
	return (
		<SwitchRow
			checked={shown}
			data={{ "data-toaster-plannotator-browser-button-toggle": "" }}
			description={named.description}
			label={named.label}
			onChange={(next) => void action.run((ctx) => set(next, ctx))}
		/>
	);
}
