import { Stack } from '@mantine/core';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import viewClasses from '../../../../components/layout/tournament_view.module.css';

import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantLinkCard,
  ParticipantPageTitle,
} from '../../../../components/participant/ParticipantUi';
import {
  groupLabel,
  parseRouteId,
} from '../../../../components/participant/scores_shared';
import ScoreStatusBadge from '../../../../components/scores/ScoreStatusBadge';
import { ErrorAlert } from '../../../../components/utils/error_alert';
import { responseIsValid } from '../../../../components/utils/util';
import { getPublicDivisionScoreGroups } from '../../../../services/adapter';
import {
  completedGroupCount,
  groupsCompletedLabel,
  matchesCompletedLabel,
} from '../../../../utils/score_progress';
import {
  SCORE_STATUS_ACCENT,
  aggregateScoreStatuses,
  type ScoreStatus,
} from '../../../../utils/score_status';

type ScoreGroup = {
  id: number;
  index: number;
  title?: string | null;
  num_players: number;
  status: ScoreStatus;
  completed_matches?: number;
  match_count?: number;
};

export default function ParticipantScoresDivisionPage() {
  const router = useRouter();
  const { slug, preview, previewQs } = useParticipantTournamentSlug();
  const divisionId = parseRouteId(router.query.divisionId);

  const swrGroups = getPublicDivisionScoreGroups(slug || null, preview, divisionId);
  const overview = responseIsValid(swrGroups) ? swrGroups.data.data : null;
  const groups: ScoreGroup[] = overview?.groups ?? [];
  const isTeams = overview?.division_type === 'TEAMS';

  const loading = divisionId != null && !swrGroups.data && !swrGroups.error;
  const errorStatus = (swrGroups.error as { response?: { status?: number } } | undefined)?.response
    ?.status;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        {loading && <ParticipantLoading />}

        {!loading && divisionId == null && (
          <ParticipantEmpty>Invalid division.</ParticipantEmpty>
        )}

        {!loading && swrGroups.error && errorStatus !== 404 && (
          <ErrorAlert
            title="Scores unavailable"
            message="Could not load scores. Please try again."
          />
        )}

        {!loading && swrGroups.error && errorStatus === 404 && (
          <ParticipantEmpty>Division not found.</ParticipantEmpty>
        )}

        {overview && (
          <>
            <ParticipantPageTitle
              title={overview.name}
              subtitle={groupsCompletedLabel(completedGroupCount(groups), groups.length)}
              actions={
                <ScoreStatusBadge
                  size="sm"
                  status={aggregateScoreStatuses(groups.map((g) => g.status))}
                />
              }
            />

            {groups.length === 0 && (
              <ParticipantEmpty>
                No brackets to score in this division yet.
              </ParticipantEmpty>
            )}

            <div className={viewClasses.cardGrid}>
              {groups.map((g) => (
                <ParticipantLinkCard
                  key={g.id}
                  href={`/t/${slug}/scores/${divisionId}/${g.id}${previewQs}`}
                  title={groupLabel(g)}
                  description={matchesCompletedLabel(
                    g.completed_matches ?? 0,
                    g.match_count ?? Math.max(g.num_players - 1, 0),
                  )}
                  accent={SCORE_STATUS_ACCENT[g.status]}
                  badge={<ScoreStatusBadge status={g.status} size="sm" />}
                />
              ))}
            </div>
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
