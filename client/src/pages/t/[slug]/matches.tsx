import { Stack } from '@mantine/core';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useMemo, useState } from 'react';

import viewClasses from '../../../components/layout/tournament_view.module.css';
import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantPageTitle,
  ParticipantSearchInput,
  formatParticipantClock,
} from '../../../components/participant/ParticipantUi';
import uiClasses from '../../../components/participant/participant_ui.module.css';
import { ErrorAlert } from '../../../components/utils/error_alert';
import { responseIsValid } from '../../../components/utils/util';
import { getPublicMatchDirectory, getPublicScheduleTimetable } from '../../../services/adapter';
import { parseScheduleTimetable } from '../../../services/schedule_timetable';
import { addMinutes } from '../../../utils/schedule_timetable';

type MatchDirectoryEntry = {
  player_id: number;
  name: string;
  code: string | null;
  club: string | null;
  division_id: number | null;
  division_name: string | null;
  bracket_id: number | null;
  bracket_index: number | null;
  court_id: number | null;
  court_name: string | null;
};

function MatchResultCard({ entry, groupTime }: { entry: MatchDirectoryEntry; groupTime?: string }) {
  const divisionLabel = entry.division_name && entry.bracket_index != null
    ? `${entry.division_name}-${entry.bracket_index}`
    : entry.division_name || 'Unassigned';

  return (
    <article className={uiClasses.resultCard}>
      <div className={uiClasses.resultHeader}>
        <div>
          <h3 className={uiClasses.resultName}>{entry.name}</h3>
          {entry.club && <p className={uiClasses.resultClub}>{entry.club}</p>}
        </div>
        {entry.code && <span className={uiClasses.playerCode}>{entry.code}</span>}
      </div>

      <dl className={uiClasses.resultDetails}>
        <div>
          <dt>Division</dt>
          <dd>{divisionLabel}</dd>
        </div>
        {groupTime && (
          <div>
            <dt>Group time</dt>
            <dd>{groupTime}</dd>
          </div>
        )}
        {(entry.court_name || entry.court_id != null) && (
          <div>
            <dt>Court</dt>
            <dd>{entry.court_name || `Court ${entry.court_id}`}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

function matchesQuery(entry: MatchDirectoryEntry, q: string): boolean {
  if (!q) return false;
  const hay =
    `${entry.name} ${entry.code ?? ''} ${entry.club ?? ''} ${entry.division_name ?? ''}`.toLowerCase();
  return hay.includes(q);
}

export default function ParticipantFindMatchesPage() {
  const { slug, preview } = useParticipantTournamentSlug();
  const [query, setQuery] = useState('');

  const swrDirectory = getPublicMatchDirectory(slug || null, preview);
  const swrSchedule = getPublicScheduleTimetable(slug || null, preview);
  const schedule = swrSchedule.data?.data;
  const entries: MatchDirectoryEntry[] = responseIsValid(swrDirectory)
    ? swrDirectory.data.data ?? []
    : [];

  const q = query.trim().toLowerCase();
  const hits = useMemo(() => {
    if (q.length < 1) return [];
    return entries.filter((e) => matchesQuery(e, q)).slice(0, 60);
  }, [entries, q]);

  const groupTimes = useMemo(() => {
    const times = new Map<number, string>();
    for (const block of parseScheduleTimetable(schedule).placements) {
      if (block.kind !== 'division' || block.bracketId == null || !Number.isFinite(block.courtId)) {
        continue;
      }

      const start = new Date(block.startTime);
      const end = addMinutes(start, block.durationMins);
      if (Number.isNaN(end.getTime()) || end <= start || times.has(block.bracketId)) continue;

      times.set(block.bracketId, `${formatParticipantClock(start)} – ${formatParticipantClock(end)}`);
    }
    return times;
  }, [schedule]);

  const loading = !swrDirectory.data && !swrDirectory.error;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        <ParticipantPageTitle
          title="Find matches"
          subtitle="Search to find your matches."
        />
        <ParticipantSearchInput
          label="Search matches"
          value={query}
          onChange={setQuery}
          placeholder="Name, club, or code (e.g. A12)"
        />

        {loading && <ParticipantLoading />}

        {swrDirectory.error && (
          <ErrorAlert
            title="Matches unavailable"
            message="Could not load matches. Please try again."
          />
        )}

        {!loading && !swrDirectory.error && q.length > 0 && hits.length === 0 && (
          <ParticipantEmpty>No players match “{query.trim()}”.</ParticipantEmpty>
        )}

        {hits.length > 0 && (
          <div className={viewClasses.cardGrid}>
            {hits.map((entry) => (
              <MatchResultCard
                key={`${entry.player_id}-${entry.division_id ?? 'none'}-${entry.bracket_id ?? 'none'}`}
                entry={entry}
                groupTime={entry.bracket_id == null ? undefined : groupTimes.get(entry.bracket_id)}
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
