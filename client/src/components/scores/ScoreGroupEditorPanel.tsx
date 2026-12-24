import { Badge, Group, Paper, Stack, Text } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import { Expanded } from "tournament-brackets-ui";

import type { BracketWithPlayers, BracketWithTeams } from "../../interfaces/bracket";
import {
  mergeCellsIntoUiPlayers,
  mergeCellsIntoUiTeams,
  toUIPlayersWithClubAbbrev,
  toUITeamSlots,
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
import ScoreStatusBadge from "./ScoreStatusBadge";
import { ScoreEditorActions } from "./ScoreEditorActions";
import { ScoreEditorBracketFrame } from "./ScoreEditorBracketFrame";
import { ScoreEditorLockNotice } from "./ScoreEditorLockNotice";
import type { BracketUiMode, ExpandedSize } from "./division_score_editor_helpers";
import { DEFAULT_BOOKLET } from "../utils/brackets_editor/shared";

export function ScoreGroupEditorPanel({
  bracket,
  isTeams,
  isScorekeeper,
  editing,
  saving,
  status,
  lockHolderName,
  canForceRelease,
  forceReleasing,
  bracketRevision,
  bracketTheme,
  bracketTextStyles,
  clubAbbrevByName,
  playerCells,
  teamCells,
  onCancel,
  onSave,
  onEdit,
  onForceRelease,
  onPlayersChange,
  onTeamsChange,
}: {
  bracket: BracketWithPlayers | BracketWithTeams;
  isTeams: boolean;
  isScorekeeper: boolean;
  editing: boolean;
  saving: boolean;
  status: ScoreStatus;
  lockHolderName: string | null;
  canForceRelease: boolean;
  forceReleasing: boolean;
  bracketRevision: number;
  bracketTheme: "light" | "dark";
  bracketTextStyles: {
    playerId: { fontFamily: string; fontSize: number };
    playerText: { fontFamily: string; fontSize: number };
  };
  clubAbbrevByName: Map<string, string>;
  playerCells: BracketCell[];
  teamCells: TeamBracketCell[];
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
      cell.slot_idx >= bracket.num_players &&
      (("player_id" in cell && cell.player_id != null) ||
        ("team_id" in cell && cell.team_id != null)),
  ).length;
  const matchCount = Math.max(bracket.num_players - 1, 0);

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
            <Badge variant="light">
              {editing
                ? t("editing_group", "Editing: Group {{n}}", { n: bracket.index })
                : t("viewing_group", "Viewing: Group {{n}}", { n: bracket.index })}
            </Badge>
            <ScoreStatusBadge status={status} />
            <Text size="sm" c="dimmed">
              {matchesCompletedLabel(completedMatches, matchCount)}
            </Text>
          </Group>
          {lockHolderName && (
            <ScoreEditorLockNotice
              holderName={lockHolderName}
              canForceRelease={canForceRelease}
              releasing={forceReleasing}
              onForceRelease={onForceRelease}
            />
          )}
        </Stack>
        <ScoreEditorActions
          editing={editing}
          saving={saving}
          lockedByOther={Boolean(lockHolderName)}
          scorekeeper={isScorekeeper}
          onCancel={onCancel}
          onSave={onSave}
          onEdit={onEdit}
        />
      </Group>
      <ScoreEditorBracketFrame scorekeeper={isScorekeeper} editing={editing}>
        {isTeams ? (
          <Expanded.Teams
            key={`teams-${bracket.id}-${bracketRevision}-${bracketTheme}-${mode}`}
            size={bracket.num_players as ExpandedSize}
            teams={
              mergeCellsIntoUiTeams(
                toUITeamSlots(bracket as BracketWithTeams),
                teamCells,
              ) as any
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
            key={`individuals-${bracket.id}-${bracketRevision}-${bracketTheme}-${mode}`}
            size={bracket.num_players}
            players={
              mergeCellsIntoUiPlayers(
                toUIPlayersWithClubAbbrev(
                  bracket as BracketWithPlayers,
                  clubAbbrevByName,
                ),
                playerCells,
                clubAbbrevByName,
              ) as any
            }
            mode={mode}
            theme={bracketTheme}
            textStyles={bracketTextStyles}
            scoreInputTransform={tournamentMkdtScoreInput}
            formatScoreDisplay={circledScoreDisplay}
            onPlayersChange={onPlayersChange}
          />
        )}
      </ScoreEditorBracketFrame>
    </Paper>
  );
}
