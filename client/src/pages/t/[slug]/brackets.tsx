import { Badge, Stack } from '@mantine/core';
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
  participantUiClasses,
} from '../../../components/participant/ParticipantUi';
import { ErrorAlert } from '../../../components/utils/error_alert';
import { responseIsValid } from '../../../components/utils/util';
import { getPublicDivisions } from '../../../services/adapter';

export default function ParticipantBracketsPage() {
  const { slug, preview, previewQs } = useParticipantTournamentSlug();
  const swrDivisions = getPublicDivisions(slug || null, preview);
  const divisions = responseIsValid(swrDivisions)
    ? swrDivisions.data.data ?? []
    : [];
  const loadingDivisions = !swrDivisions.data && !swrDivisions.error;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        <ParticipantPageTitle title="Brackets" subtitle="Groups and seeding by division." />

        {loadingDivisions && <ParticipantLoading />}

        {swrDivisions.error && (
          <ErrorAlert
            title="Brackets unavailable"
            message="Could not load brackets. Please try again."
          />
        )}

        {!loadingDivisions && !swrDivisions.error && divisions.length === 0 && (
          <ParticipantEmpty>No divisions published yet.</ParticipantEmpty>
        )}

        {!swrDivisions.error && divisions.length > 0 && (
          <div className={viewClasses.cardGrid}>
            {divisions.map((d: any) => {
              const isTeams = d.division_type === 'TEAMS';
              return (
                <ParticipantLinkCard
                  key={d.id}
                  href={`/t/${slug}/brackets/${d.id}${previewQs}`}
                  title={d.name}
                  description={d.description ?? 'View bracket seeding'}
                  accent={isTeams ? 'var(--mantine-color-teal-6)' : 'var(--mantine-color-indigo-6)'}
                  badge={
                    <Badge
                      color={isTeams ? 'teal' : 'indigo'}
                      variant="light"
                      size="sm"
                      className={participantUiClasses.divisionBadge}
                    >
                      {isTeams ? 'Teams' : 'Individuals'}
                    </Badge>
                  }
                />
              );
            })}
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
