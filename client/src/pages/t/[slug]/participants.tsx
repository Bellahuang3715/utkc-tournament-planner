import { Accordion, Stack, Text } from '@mantine/core';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useMemo, useState } from 'react';

import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantPageTitle,
  ParticipantSearchInput,
  participantUiClasses as uiClasses,
} from '../../../components/participant/ParticipantUi';
import { ErrorAlert } from '../../../components/utils/error_alert';
import { responseIsValid } from '../../../components/utils/util';
import { Player } from '../../../interfaces/player';
import { getPublicPlayers } from '../../../services/adapter';

type ClubGroup = {
  clubId: number;
  name: string;
  abbreviation: string | null;
  players: Player[];
};

function playerRank(p: Player): string | null {
  const rank = p.data?.rank;
  return typeof rank === 'string' ? rank.trim() || null : null;
}

function rankOrder(rank: string | null) {
  if (!rank) return { tier: 3, order: 0 };

  const match = /^(?:(\d+)(?:st|nd|rd|th)?[\s-]*)?(dan|d|kyu|kyū|k)$/i.exec(rank);
  if (!match) return { tier: 2, order: 0 };

  const [, level, kind] = match;
  const isDan = /^d/i.test(kind);
  const order = level ? Number(level) * (isDan ? -1 : 1) : Infinity;
  return { tier: isDan ? 0 : 1, order };
}

function comparePlayers(a: Player, b: Player): number {
  const rankA = playerRank(a);
  const rankB = playerRank(b);
  const aOrder = rankOrder(rankA);
  const bOrder = rankOrder(rankB);
  const tierDifference = aOrder.tier - bOrder.tier;
  if (tierDifference) return tierDifference;

  if (aOrder.order !== bOrder.order) return aOrder.order - bOrder.order;
  if (aOrder.tier === 2 && rankA && rankB) {
    const labelDifference = rankA.localeCompare(rankB, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (labelDifference) return labelDifference;
  }
  return a.name.localeCompare(b.name);
}

export default function ParticipantPlayersPage() {
  const { slug, preview } = useParticipantTournamentSlug();
  const [query, setQuery] = useState('');
  const [openClubs, setOpenClubs] = useState<string[]>([]);
  const [closedSearchClubs, setClosedSearchClubs] = useState<string[]>([]);
  const swrPlayers = getPublicPlayers(slug || null, preview);

  const players: Player[] = responseIsValid(swrPlayers)
    ? swrPlayers.data.data.players ?? []
    : [];

  const q = query.trim().toLowerCase();
  const clubs = useMemo(() => {
    const byClub = new Map<number, ClubGroup>();

    for (const p of players) {
      if (q) {
        const haystack =
          `${p.name} ${p.code ?? ''} ${p.club ?? ''} ${p.club_abbreviation ?? ''} ${p.data?.rank ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) continue;
      }

      const existing = byClub.get(p.club_id);
      if (existing) {
        existing.players.push(p);
      } else {
        byClub.set(p.club_id, {
          clubId: p.club_id,
          name: p.club?.trim() || 'Unknown club',
          abbreviation: p.club_abbreviation ?? null,
          players: [p],
        });
      }
    }

    return [...byClub.values()]
      .map((club) => ({
        ...club,
        players: [...club.players].sort(comparePlayers),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [players, q]);

  const filteredCount = clubs.reduce((n, c) => n + c.players.length, 0);
  const matchingClubIds = clubs.map((club) => String(club.clubId));
  const expandedClubs = q
    ? matchingClubIds.filter((id) => !closedSearchClubs.includes(id))
    : openClubs;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        <ParticipantPageTitle
          title="Players"
          subtitle="Everyone entered in this tournament, grouped by club."
        />
        <ParticipantSearchInput
          label="Search players"
          value={query}
          onChange={(value) => {
            setQuery(value);
            if (value.trim().toLowerCase() !== q) setClosedSearchClubs([]);
          }}
          placeholder="Search name, code, rank, or club"
        />

        {q && swrPlayers.data && players.length > 0 && (
          <Text className={uiClasses.clubMeta} role="status">
            Showing {filteredCount} of {players.length} players
          </Text>
        )}

        {!swrPlayers.data && !swrPlayers.error && <ParticipantLoading />}

        {swrPlayers.error && (
          <ErrorAlert
            title="Players unavailable"
            message="Could not load players. Please try again."
          />
        )}

        {!swrPlayers.error && swrPlayers.data && clubs.length === 0 && (
          <ParticipantEmpty>
            {players.length === 0
              ? 'No players published yet.'
              : 'No players match your search.'}
          </ParticipantEmpty>
        )}

        {clubs.length > 0 && (
          <Accordion
            classNames={{
              control: uiClasses.accordionControl,
              label: uiClasses.accordionLabel,
              panel: uiClasses.accordionPanel,
              content: uiClasses.accordionContent,
              item: uiClasses.accordionItem,
            }}
            variant="separated"
            radius="md"
            multiple
            value={expandedClubs}
            onChange={(ids) => {
              if (q) {
                setClosedSearchClubs(matchingClubIds.filter((id) => !ids.includes(id)));
              } else {
                setOpenClubs(ids);
              }
            }}
          >
            {clubs.map((club) => (
              <Accordion.Item key={club.clubId} value={String(club.clubId)}>
                <Accordion.Control>
                  <span className={uiClasses.clubHeader}>
                    <span className={uiClasses.clubName}>
                      {club.name}
                      {club.abbreviation ? ` (${club.abbreviation})` : ''}
                    </span>
                    <span className={uiClasses.clubMeta}>
                      {club.players.length} {club.players.length === 1 ? 'player' : 'players'}
                    </span>
                  </span>
                </Accordion.Control>
                <Accordion.Panel>
                  <table className={uiClasses.playerTable} aria-label={`${club.name} roster`}>
                    <thead>
                      <tr>
                        <th scope="col">Name</th>
                        <th scope="col">Rank</th>
                        <th scope="col">Player code</th>
                      </tr>
                    </thead>
                    <tbody>
                      {club.players.map((p) => (
                        <tr key={p.id}>
                          <th scope="row">{p.name}</th>
                          <td>{playerRank(p) ?? '—'}</td>
                          <td>
                            {p.code ? <span className={uiClasses.playerCode}>{p.code}</span> : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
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
