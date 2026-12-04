import { Anchor, Badge, Group, Stack, Text } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import viewClasses from '../../../components/layout/tournament_view.module.css';
import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantNotice,
  ParticipantPageTitle,
  participantUiClasses as classes,
} from '../../../components/participant/ParticipantUi';
import { ErrorAlert } from '../../../components/utils/error_alert';
import { responseIsValid } from '../../../components/utils/util';
import { getPublicDivisions } from '../../../services/adapter';

type ResultsDivision = {
  id: number;
  name: string;
  // The public division list currently omits placements. Only published placements belong here.
  published_results?: { place: number; name: string; club_name?: string | null }[] | null;
};

function DivisionResultsCard({ division }: { division: ResultsDivision }) {
  const placements = division.published_results;
  const ready = Boolean(placements?.length);
  const heading = (
    <>
      <Text className={classes.sectionCardLabel} component="span" style={{ flex: 1, minWidth: 0 }}>
        {division.name}
      </Text>
      <Group gap={4} wrap="nowrap">
        <Badge
          size="sm"
          variant="light"
          color={ready ? 'teal' : 'gray'}
          className={viewClasses.statusBadge}
          data-status={ready ? 'completed' : 'not_started'}
        >
          {ready ? 'Results ready' : 'Results not out yet'}
        </Badge>
        {ready && <IconChevronDown aria-hidden size={14} />}
      </Group>
    </>
  );

  if (!placements?.length) {
    return (
      <article className={classes.linkCard}>
        <Group justify="space-between" gap="xs" wrap="nowrap" align="flex-start">
          {heading}
        </Group>
      </article>
    );
  }

  return (
    <details className={classes.linkCard}>
      <Group
        component="summary"
        className={classes.resultsSummary}
        justify="space-between"
        gap="xs"
        wrap="nowrap"
        align="flex-start"
      >
        {heading}
      </Group>
      <ol className={classes.resultsPlacements}>
        {placements.map((placement) => (
          <li key={`${placement.place}-${placement.name}-${placement.club_name ?? ''}`} value={placement.place}>
            <Text className={classes.sectionCardLabel} component="span">{placement.name}</Text>
            {placement.club_name && (
              <Text className={classes.sectionCardDesc}>{placement.club_name}</Text>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

export default function ParticipantResultsPage() {
  const { slug, preview, previewQs } = useParticipantTournamentSlug();
  const response = getPublicDivisions(slug || null, preview);
  const divisions: ResultsDivision[] | undefined = responseIsValid(response)
    ? response.data.data
    : undefined;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        <ParticipantPageTitle
          title="Results"
          subtitle="Final placements for each division."
        />
        <ParticipantNotice>
          Results are only published once a division is complete. In the meantime, check the{' '}
          <Anchor component={Link} href={`/t/${slug}/scores${previewQs}`} inherit underline="always">
            Scores page
          </Anchor>{' '}
          for live match scores.
        </ParticipantNotice>
        {!divisions && !response.error && <ParticipantLoading />}
        {!divisions && response.error && (
          <ErrorAlert title="Results unavailable" message="Could not load divisions. Please try again." />
        )}
        {divisions?.length === 0 && <ParticipantEmpty>No divisions published yet.</ParticipantEmpty>}
        {divisions && divisions.length > 0 && (
          <div className={viewClasses.cardGrid}>
            {divisions.map((division) => <DivisionResultsCard key={division.id} division={division} />)}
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
