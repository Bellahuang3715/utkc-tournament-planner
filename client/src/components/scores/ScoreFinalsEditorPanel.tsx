import { Badge, Group, Paper, Stack, Text } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import { Expanded } from "tournament-brackets-ui";

import {
  mergeCellsIntoUiPlayers,
  mergeCellsIntoUiTeams,
  type BracketCell,
  type BracketUIPlayerSlot,
  type BracketUITeamSlot,
  type TeamBracketCell,
} from "../../services/bracket";
import {
  circledScoreDisplay,
  tournamentMkdtScoreInput,
} from "../../utils/score_notation";
import { matchesCompletedLabel } from "../../utils/score_progress";
import { SCORE_STATUS_ACCENT, type ScoreStatus } from "../../utils/score_status";
import viewClasses from "../layout/tournament_view.module.css";
import { DEFAULT_BOOKLET } from "../utils/brackets_editor/shared";
import ScoreStatusBadge from "./ScoreStatusBadge";
import { ScoreEditorActions } from "./ScoreEditorActions";
import { ScoreEditorBracketFrame } from "./ScoreEditorBracketFrame";
import { ScoreEditorLockNotice } from "./ScoreEditorLockNotice";
import {
  emptyPlayoffPlayers,
  emptyPlayoffTeams,
  type BracketUiMode,
  type PlayoffStage,
} from "./division_score_editor_helpers";

export function ScoreFinalsEditorPanel({
  stage,
  isTeams,
  isScorekeeper,
  editing,
  saving,
  status,
  lockHolderName,
  canForceRelease,
  forceReleasing,
  finalsBracketId,
  bracketRevision,
  bracketTheme,
  bracketTextStyles,
  clubAbbrevByName,
  playerCells,
  teamCells,
  finalsOpeningSlotLabels,
  finalsPlayerOptions,
  onCancel,
  onSave,
  onEdit,
  onForceRelease,
  onPlayersChange,
  onTeamsChange,
}: {
  stage: PlayoffStage;
  isTeams: boolean;
  isScorekeeper: boolean;
  editing: boolean;
  saving: boolean;
  status: ScoreStatus;
  lockHolderName: string | null;
  canForceRelease: boolean;
  forceReleasing: boolean;
  finalsBracketId: number | null;
  bracketRevision: number;
  bracketTheme: "light" | "dark";
  bracketTextStyles: {
    playerId: { fontFamily: string; fontSize: number };
    playerText: { fontFamily: string; fontSize: number };
  };
  clubAbbrevByName: Map<string, string>;
  playerCells: BracketCell[];
  teamCells: TeamBracketCell[];
  finalsOpeningSlotLabels?: string[];
  finalsPlayerOptions?: Array<{ id: string; name: string; club?: string | null }>;
  onCancel: () => void;
  onSave: () => void;
  onEdit: () => void;
  onForceRelease: () => void;
  onPlayersChange: (players: BracketUIPlayerSlot[]) => void;
  onTeamsChange: (teams: BracketUITeamSlot[]) => void;
}) {
  const { t } = useTranslation();
  const mode: BracketUiMode = editing ? "fillable" : "view";
  const cells = isTeams ? teamCells : playerCells;
  const completedMatches = cells.filter(
    (cell) =>
      cell.slot_idx >= stage.size &&
      (("player_id" in cell && cell.player_id != null) ||
        ("team_id" in cell && cell.team_id != null)),
  ).length;
  const matchCount = Math.max(stage.size - 1, 0);

  return (
    <Paper
      withBorder
      radius="md"
      p={isScorekeeper ? undefined : "md"}
      className={isScorekeeper ? viewClasses.bracketPanel : undefined}
      style={
        isScorekeeper
          ? { borderInlineStartColor: SCORE_STATUS_ACCENT[status] }
          : undefined
      }
    >
      <Group
        justify="space-between"
        mb="sm"
        wrap={isScorekeeper ? "wrap" : "nowrap"}
        align="flex-start"
      >
        <Stack gap={4} style={{ minWidth: 0 }}>
          <Group gap="xs" wrap="wrap">
            <Badge variant="light" color="grape">
              {editing
                ? `${t("edit", "Edit")}: ${t(stage.labelKey, stage.labelDefault, { n: stage.size })}`
                : `${t("view", "View")}: ${t(stage.labelKey, stage.labelDefault, { n: stage.size })}`}
            </Badge>
            <ScoreStatusBadge status={status} />
            <Text size="sm" c="dimmed">
              {matchesCompletedLabel(completedMatches, matchCount)}
            </Text>
          </Group>
          {lockHolderName && (
            <ScoreEditorLockNotice
              holderName={lockHolderName}
              canForceRelease={canForceRelease && finalsBracketId != null}
              releasing={forceReleasing}
              onForceRelease={onForceRelease}
            />
          )}
        </Stack>
        {isScorekeeper && finalsBracketId == null ? (
          <Text size="sm" c="dimmed">
            Ask the organizer to create the finals before entering scores.
          </Text>
        ) : (
          <ScoreEditorActions
            editing={editing && finalsBracketId != null}
            saving={saving}
            lockedByOther={Boolean(lockHolderName)}
            scorekeeper={isScorekeeper}
            onCancel={onCancel}
            onSave={onSave}
            onEdit={onEdit}
          />
        )}
      </Group>
      <ScoreEditorBracketFrame scorekeeper={isScorekeeper} editing={editing}>
        {isTeams ? (
          <Expanded.Teams
            key={`playoff-teams-${stage.size}-${bracketRevision}-${bracketTheme}-${mode}-${finalsBracketId ?? "new"}`}
            size={stage.size}
            teams={
              mergeCellsIntoUiTeams(emptyPlayoffTeams(stage.size), teamCells) as any
            }
            mode={mode}
            theme={bracketTheme}
            teamIDFontFamily={DEFAULT_BOOKLET.playerId.fontFamily}
            teamIDFontSize={DEFAULT_BOOKLET.playerId.fontSize}
            scoreInputTransform={tournamentMkdtScoreInput}
            formatScoreDisplay={circledScoreDisplay}
            onTeamsChange={onTeamsChange}
          />
        ) : (
          <Expanded.Individuals
            key={`playoff-individuals-${stage.size}-${bracketRevision}-${bracketTheme}-${mode}-${finalsBracketId ?? "new"}`}
            size={stage.size}
            players={
              mergeCellsIntoUiPlayers(
                emptyPlayoffPlayers(stage.size),
                playerCells,
                clubAbbrevByName,
              ) as any
            }
            mode={mode}
            theme={bracketTheme}
            textStyles={bracketTextStyles}
            scoreInputTransform={tournamentMkdtScoreInput}
            formatScoreDisplay={circledScoreDisplay}
            openingSlotLabels={editing ? finalsOpeningSlotLabels : undefined}
            playerOptions={
              editing && finalsPlayerOptions?.length ? finalsPlayerOptions : undefined
            }
            onPlayersChange={onPlayersChange}
          />
        )}
      </ScoreEditorBracketFrame>
    </Paper>
  );
}
