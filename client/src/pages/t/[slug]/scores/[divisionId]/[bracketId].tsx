import { Paper, Stack, Text, useComputedColorScheme } from '@mantine/core';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useMemo } from 'react';
import {
  Expanded,
  EXPANDED_SIZES_INDIVIDUALS,
  EXPANDED_SIZES_TEAMS,
} from 'tournament-brackets-ui';
import 'tournament-brackets-ui/style.css';

import viewClasses from '../../../../../components/layout/tournament_view.module.css';

import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../../../components/participant/ParticipantTournamentLayout';
import {
  PARTICIPANT_BRACKET_TEAM_ID_FONT_SIZE,
  PARTICIPANT_BRACKET_TEXT_STYLES,
  ParticipantBracketFrame,
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantPageTitle,
} from '../../../../../components/participant/ParticipantUi';
import {
  groupLabel,
  parseRouteId,
} from '../../../../../components/participant/scores_shared';
import ScoreStatusBadge from '../../../../../components/scores/ScoreStatusBadge';
import { DEFAULT_BOOKLET } from '../../../../../components/utils/brackets_editor/shared';
import { ErrorAlert } from '../../../../../components/utils/error_alert';
import { responseIsValid } from '../../../../../components/utils/util';
import { BracketWithPlayers, BracketWithTeams } from '../../../../../interfaces/bracket';
import {
  getPublicDivisionBracketCells,
  getPublicDivisionBracketView,
  getPublicDivisionTeamBracketCells,
} from '../../../../../services/adapter';
import {
  isFinalsBracket,
  mergeCellsIntoUiPlayers,
  mergeCellsIntoUiTeams,
  toUIPlayers,
  toUITeamSlots,
} from '../../../../../services/bracket';
import { circledScoreDisplay } from '../../../../../utils/score_notation';
import {
  SCORE_STATUS_ACCENT,
  computeBracketScoreStatus,
} from '../../../../../utils/score_status';

type ExpandedSize = (typeof EXPANDED_SIZES_INDIVIDUALS)[number];

export default function ParticipantScoresGroupPage() {
  const router = useRouter();
  const { slug, preview } = useParticipantTournamentSlug();
  const divisionId = parseRouteId(router.query.divisionId);
  const bracketId = parseRouteId(router.query.bracketId);
  const colorScheme = useComputedColorScheme('light');
  const bracketTheme = colorScheme === 'dark' ? 'dark' : 'light';

  const swrView = getPublicDivisionBracketView(slug || null, preview, divisionId);
  const selected = responseIsValid(swrView) ? swrView.data.data : null;
  const divisionType = selected?.division_type ?? null;
  const isTeams = divisionType === 'TEAMS';
  const swrPlayerCells = getPublicDivisionBracketCells(
    slug || null,
    preview,
    divisionType === 'INDIVIDUALS' ? divisionId : null
  );
  const swrTeamCells = getPublicDivisionTeamBracketCells(
    slug || null,
    preview,
    divisionType === 'TEAMS' ? divisionId : null
  );

  const brackets = useMemo(() => {
    const raw = selected?.brackets ?? [];
    return [...raw].filter((b: { title?: string | null }) => !isFinalsBracket(b));
  }, [selected]);

  const cellsByBracket = useMemo(() => {
    const cells = isTeams
      ? responseIsValid(swrTeamCells)
        ? swrTeamCells.data.data ?? []
        : []
      : responseIsValid(swrPlayerCells)
        ? swrPlayerCells.data.data ?? []
        : [];
    const map = new Map<number, any[]>();
    for (const cell of cells) {
      const list = map.get(cell.bracket_id) ?? [];
      list.push(cell);
      map.set(cell.bracket_id, list);
    }
    return map;
  }, [isTeams, swrPlayerCells, swrTeamCells]);

  const selectedBracket = brackets.find((b: any) => b.id === bracketId) ?? null;

  const loadingDivisions = divisionId != null && !swrView.data && !swrView.error;
  const loadingBracket =
    selected != null &&
    ((isTeams && !swrTeamCells.data && !swrTeamCells.error) ||
      (!isTeams && !swrPlayerCells.data && !swrPlayerCells.error));
  const viewErrorStatus = (swrView.error as { response?: { status?: number } } | undefined)
    ?.response?.status;
  const cellsError = isTeams ? swrTeamCells.error : swrPlayerCells.error;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        {loadingDivisions && <ParticipantLoading />}

        {!loadingDivisions && (divisionId == null || bracketId == null) && (
          <ParticipantEmpty>Invalid scores link.</ParticipantEmpty>
        )}

        {!loadingDivisions && swrView.error && viewErrorStatus !== 404 && (
          <ErrorAlert
            title="Scores unavailable"
            message="Could not load scores. Please try again."
          />
        )}

        {!loadingDivisions && divisionId != null && !selected && !swrView.error && (
          <ParticipantEmpty>Division not found.</ParticipantEmpty>
        )}

        {!loadingDivisions && swrView.error && viewErrorStatus === 404 && (
          <ParticipantEmpty>Division not found.</ParticipantEmpty>
        )}

        {selected && (
          <>
            {loadingBracket && <ParticipantLoading />}

            {!loadingBracket && cellsError && (
              <ErrorAlert
                title="Scores unavailable"
                message="Could not load scores. Please try again."
              />
            )}

            {!loadingBracket && !cellsError && !selectedBracket && (
              <ParticipantEmpty>Group not found.</ParticipantEmpty>
            )}

            {!loadingBracket && selectedBracket && (() => {
              const b = selectedBracket as any;
              const heading = `${selected.name} - ${groupLabel(b)}`;
              const sizeOk = isTeams
                ? (EXPANDED_SIZES_TEAMS as readonly number[]).includes(b.num_players)
                : (EXPANDED_SIZES_INDIVIDUALS as readonly number[]).includes(b.num_players);
              const status = computeBracketScoreStatus(
                b.num_players,
                cellsByBracket.get(b.id) ?? []
              );

              return (
                <>
                  <ParticipantPageTitle
                    title={heading}
                    subtitle="Live scores for this group."
                    actions={<ScoreStatusBadge status={status} size="sm" />}
                  />
                  <Paper
                    withBorder
                    radius="md"
                    className={viewClasses.bracketPanel}
                    style={{ borderInlineStartColor: SCORE_STATUS_ACCENT[status] }}
                  >
                    {!sizeOk ? (
                      <Text size="sm" c="dimmed">
                        Bracket size {b.num_players} is not supported for display.
                      </Text>
                    ) : (
                      <ParticipantBracketFrame>
                        {isTeams ? (
                          <Expanded.Teams
                            key={`teams-scores-${b.id}-${bracketTheme}`}
                            size={b.num_players as ExpandedSize}
                            teams={
                              mergeCellsIntoUiTeams(
                                toUITeamSlots(b as BracketWithTeams),
                                cellsByBracket.get(b.id) ?? []
                              ) as any
                            }
                            mode="view"
                            theme={bracketTheme}
                            teamIDFontFamily={DEFAULT_BOOKLET.playerId.fontFamily}
                            teamIDFontSize={PARTICIPANT_BRACKET_TEAM_ID_FONT_SIZE}
                            formatScoreDisplay={circledScoreDisplay}
                          />
                        ) : (
                          <Expanded.Individuals
                            key={`individuals-scores-${b.id}-${bracketTheme}`}
                            size={b.num_players}
                            players={
                              mergeCellsIntoUiPlayers(
                                toUIPlayers(b as BracketWithPlayers) as any,
                                cellsByBracket.get(b.id) ?? []
                              ) as any
                            }
                            mode="view"
                            theme={bracketTheme}
                            textStyles={PARTICIPANT_BRACKET_TEXT_STYLES}
                            formatScoreDisplay={circledScoreDisplay}
                          />
                        )}
                      </ParticipantBracketFrame>
                    )}
                  </Paper>
                </>
              );
            })()}
          </>
        )}
      </Stack>
    </ParticipantTournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
