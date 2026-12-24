import { Stack } from '@mantine/core';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import viewClasses from '../../../components/layout/tournament_view.module.css';

import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantLinkCard,
  ParticipantPageTitle,
} from '../../../components/participant/ParticipantUi';
import ScoreStatusBadge from '../../../components/scores/ScoreStatusBadge';
import { ErrorAlert } from '../../../components/utils/error_alert';
import { usePublicScoreOverview } from '../../../services/adapter';
import { groupsCompletedLabel } from '../../../utils/score_progress';
import { SCORE_STATUS_ACCENT } from '../../../utils/score_status';

export default function ParticipantScoresPage() {
  const { slug, preview, previewQs } = useParticipantTournamentSlug();
  const { data, error, isLoading } = usePublicScoreOverview(slug, preview);
  const errorStatus = error?.response?.status;
  const accessLost = errorStatus === 403 || errorStatus === 404;
  const divisions = accessLost ? undefined : data?.data;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        <ParticipantPageTitle
          title="Scores"
          subtitle="Live match results. This page refreshes automatically."
        />

        {isLoading && <ParticipantLoading />}

        {error && !divisions && (
          <ErrorAlert title="Scores unavailable" message="Could not load scores. Please try again." />
        )}

        {divisions?.length === 0 && (
          <ParticipantEmpty>No divisions published yet.</ParticipantEmpty>
        )}

        {divisions && divisions.length > 0 && (
          <div className={viewClasses.cardGrid}>
            {divisions.map(({
              id,
              name,
              group_count: groupCount,
              completed_group_count: completedGroupCount,
              status,
            }) => (
              <ParticipantLinkCard
                key={id}
                href={`/t/${slug}/scores/${id}${previewQs}`}
                title={name}
                description={groupsCompletedLabel(completedGroupCount ?? 0, groupCount)}
                accent={SCORE_STATUS_ACCENT[status]}
                badge={<ScoreStatusBadge status={status} size="sm" />}
              />
            ))}
          </div>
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
