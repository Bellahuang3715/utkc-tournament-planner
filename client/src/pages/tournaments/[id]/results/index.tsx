import {
  Badge,
  Group,
  Paper,
  Stack,
  Text,
} from '@mantine/core';
import { IconMedal, IconTrophy } from '@tabler/icons-react';
import { useTranslation } from 'next-i18next/pages';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import { PageHeader } from '../../../../components/layout/page_header';
import { EmptyRoster } from '../../../../components/no_content/empty_table_info';
import RequestErrorAlert from '../../../../components/utils/error_alert';
import {
  getTournamentIdFromRouter,
  responseIsValid,
} from '../../../../components/utils/util';
import { getTournamentResults } from '../../../../services/adapter';
import TournamentLayout from '../../_tournament_layout';

type Place = 1 | 2 | 3;

type Placement = {
  place: number;
  name: string;
  club_name?: string | null;
};

type DivisionResults = {
  id: number;
  name: string;
  division_type: 'INDIVIDUALS' | 'TEAMS';
  placements: Placement[];
};

const PLACE_META: Record<
  Place,
  { label: string; color: string; medalColor: string }
> = {
  1: { label: '1st', color: 'yellow', medalColor: '#d4a017' },
  2: { label: '2nd', color: 'gray', medalColor: '#8a8a8a' },
  3: { label: '3rd', color: 'orange', medalColor: '#b87333' },
};

function asPlace(place: number): Place | null {
  return place === 1 || place === 2 || place === 3 ? place : null;
}

function PlaceBadge({ place }: { place: Place }) {
  const meta = PLACE_META[place];
  return (
    <Badge
      size="lg"
      variant="light"
      color={meta.color}
      leftSection={<IconMedal size={16} color={meta.medalColor} />}
      style={{ minWidth: 72 }}
    >
      {meta.label}
    </Badge>
  );
}

function PlacerRow({ placer }: { placer: Placement }) {
  const place = asPlace(placer.place);
  return (
    <Group justify="space-between" wrap="nowrap" gap="md">
      <Group gap="md" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
        {place ? <PlaceBadge place={place} /> : (
          <Badge size="lg" variant="light" color="gray" style={{ minWidth: 72 }}>
            {placer.place}
          </Badge>
        )}
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Text fw={600} truncate>
            {placer.name}
          </Text>
          {placer.club_name && (
            <Text size="sm" c="dimmed" truncate>
              {placer.club_name}
            </Text>
          )}
        </Stack>
      </Group>
    </Group>
  );
}

function DivisionResultsCard({ division }: { division: DivisionResults }) {
  const { t } = useTranslation();
  const ready = division.placements.length > 0;

  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" mb="md" wrap="wrap" gap="xs">
        <Text fw={600}>{division.name}</Text>
        <Group gap="xs">
          <Badge variant="outline" color="blue">
            {division.division_type === 'INDIVIDUALS'
              ? t('players_title', 'Players')
              : t('teams_title', 'Teams')}
          </Badge>
          <Badge variant="light" color={ready ? 'teal' : 'gray'}>
            {ready
              ? t('results_ready', 'Results ready')
              : t('results_not_out', 'Results not out yet')}
          </Badge>
        </Group>
      </Group>

      {ready ? (
        <Stack gap="sm">
          {division.placements.map((placer, idx) => (
            <PlacerRow
              key={`${placer.place}-${placer.name}-${idx}`}
              placer={placer}
            />
          ))}
        </Stack>
      ) : (
        <Text size="sm" c="dimmed">
          {t(
            'results_pending_division',
            'Placements appear here after this division is fully scored.',
          )}
        </Text>
      )}
    </Paper>
  );
}

export default function ResultsPage() {
  const { t } = useTranslation();
  const { id: tournamentId, tournamentData } = getTournamentIdFromRouter();
  const tournamentIdValid = Number.isFinite(tournamentId);
  const swrResults = getTournamentResults(tournamentIdValid ? tournamentData.id : null);
  const divisions: DivisionResults[] | undefined = responseIsValid(swrResults)
    ? swrResults.data.data
    : undefined;
  const anyReady = Boolean(divisions?.some((division) => division.placements.length > 0));

  return (
    <TournamentLayout tournament_id={tournamentData.id}>
      <Stack gap="lg">
        <PageHeader
          title={t('results_title', 'Results')}
          description={t(
            'results_page_subtitle',
            'Final placements for each division once scoring is finished.',
          )}
        />

        {swrResults.error && <RequestErrorAlert error={swrResults.error} />}

        {!swrResults.error && (!tournamentIdValid || (!divisions && !swrResults.data)) && (
          <Text c="dimmed">{t('loading', 'Loading…')}</Text>
        )}

        {divisions && (divisions.length === 0 || !anyReady) && (
          <EmptyRoster
            icon={<IconTrophy size={22} stroke={1.5} />}
            title={t('no_results_title', 'No results yet')}
            description={t(
              'no_results_description',
              'Final placements show up here after divisions are scored.',
            )}
          />
        )}

        {divisions && divisions.length > 0 && anyReady && (
          <Stack gap="md">
            {divisions.map((division) => (
              <DivisionResultsCard key={division.id} division={division} />
            ))}
          </Stack>
        )}
      </Stack>
    </TournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
