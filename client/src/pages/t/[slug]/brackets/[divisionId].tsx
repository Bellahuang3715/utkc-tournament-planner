import { Paper, Stack, Tabs, Text, useComputedColorScheme } from '@mantine/core';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useEffect, useMemo, useState } from 'react';
import {
  Expanded,
  EXPANDED_SIZES_INDIVIDUALS,
  EXPANDED_SIZES_TEAMS,
} from 'tournament-brackets-ui';
import 'tournament-brackets-ui/style.css';

import viewClasses from '../../../../components/layout/tournament_view.module.css';

import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../../components/participant/ParticipantTournamentLayout';
import {
  PARTICIPANT_BRACKET_TEAM_ID_FONT_SIZE,
  PARTICIPANT_BRACKET_TEXT_STYLES,
  ParticipantBracketFrame,
  ParticipantEmpty,
  ParticipantLoading,
  ParticipantPageTitle,
} from '../../../../components/participant/ParticipantUi';
import uiClasses from '../../../../components/participant/participant_ui.module.css';
import { groupLabel } from '../../../../components/participant/scores_shared';
import { DEFAULT_BOOKLET } from '../../../../components/utils/brackets_editor/shared';
import { ErrorAlert } from '../../../../components/utils/error_alert';
import { responseIsValid } from '../../../../components/utils/util';
import { BracketWithPlayers, BracketWithTeams } from '../../../../interfaces/bracket';
import { getPublicDivisionBracketView } from '../../../../services/adapter';
import { toUIPlayers, toUITeamSlots } from '../../../../services/bracket';

type ExpandedSize = (typeof EXPANDED_SIZES_INDIVIDUALS)[number];

export default function ParticipantDivisionBracketsPage() {
  const router = useRouter();
  const { slug, preview } = useParticipantTournamentSlug();
  const colorScheme = useComputedColorScheme('light');
  const bracketTheme = colorScheme === 'dark' ? 'dark' : 'light';

  const divisionId =
    typeof router.query.divisionId === 'string' && /^\d+$/.test(router.query.divisionId)
      ? Number(router.query.divisionId)
      : null;

  const swrView = getPublicDivisionBracketView(slug || null, preview, divisionId);
  const view = responseIsValid(swrView) ? swrView.data.data : null;
  const isTeams = view?.division_type === 'TEAMS';

  const brackets = useMemo(() => {
    const raw = view?.brackets ?? [];
    return [...raw]
      .filter((b: { title?: string | null }) => (b.title ?? '') !== 'Finals')
      .sort((a: { index: number }, b: { index: number }) => a.index - b.index);
  }, [view]);

  const [activeId, setActiveId] = useState<number | null>(null);
  useEffect(() => {
    if (brackets.length === 0) {
      setActiveId(null);
      return;
    }
    if (activeId == null || !brackets.some((b: { id: number }) => b.id === activeId)) {
      setActiveId(brackets[0].id);
    }
  }, [brackets, activeId]);

  const active = brackets.find((b: { id: number }) => b.id === activeId) ?? null;
  const loading = divisionId != null && !swrView.data && !swrView.error;
  const errorStatus = (swrView.error as { response?: { status?: number } } | undefined)?.response
    ?.status;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md">
        {loading && <ParticipantLoading />}

        {!loading && divisionId == null && (
          <ParticipantEmpty>Invalid division.</ParticipantEmpty>
        )}

        {!loading && swrView.error && errorStatus !== 404 && (
          <ErrorAlert
            title="Brackets unavailable"
            message="Could not load this division. Please try again."
          />
        )}

        {!loading && swrView.error && errorStatus === 404 && (
          <ParticipantEmpty>Division not found.</ParticipantEmpty>
        )}

        {view && (
          <>
            <ParticipantPageTitle
              title={view.name}
              subtitle={view.description ?? 'Groups and seeding for this division.'}
            />

            {brackets.length === 0 && (
              <ParticipantEmpty>
                No brackets generated for this division yet.
              </ParticipantEmpty>
            )}

            {brackets.length > 0 && (
              <Tabs
                className={uiClasses.stickyGroupTabs}
                value={activeId != null ? String(activeId) : null}
                onChange={(value) => setActiveId(value != null ? Number(value) : null)}
              >
                <Tabs.List className={viewClasses.groupTabs}>
                  {brackets.map((b: { id: number; title?: string | null; index: number }) => (
                    <Tabs.Tab key={b.id} value={String(b.id)} className={viewClasses.groupTab}>
                      {groupLabel(b)}
                    </Tabs.Tab>
                  ))}
                </Tabs.List>
              </Tabs>
            )}

            {active && <BracketGroup viewName={view.name} bracket={active} isTeams={isTeams} theme={bracketTheme} />}
          </>
        )}
      </Stack>
    </ParticipantTournamentLayout>
  );
}

function BracketGroup({
  viewName,
  bracket,
  isTeams,
  theme,
}: {
  viewName: string;
  bracket: BracketWithPlayers | BracketWithTeams;
  isTeams: boolean;
  theme: 'light' | 'dark';
}) {
  const heading = `${viewName} - ${groupLabel(bracket)}`;
  const sizeOk = isTeams
    ? (EXPANDED_SIZES_TEAMS as readonly number[]).includes(bracket.num_players)
    : (EXPANDED_SIZES_INDIVIDUALS as readonly number[]).includes(bracket.num_players);
  const accent = isTeams
    ? 'var(--mantine-color-teal-6)'
    : 'var(--mantine-color-indigo-6)';

  return (
    <Paper
      withBorder
      radius="md"
      className={viewClasses.bracketPanel}
      style={{ borderInlineStartColor: accent }}
    >
      <Text component="h3" className={uiClasses.sectionCardLabel} mb="xs">
        {heading}
      </Text>
      {!sizeOk ? (
        <Text className={uiClasses.sectionCardDesc}>
          Bracket size {bracket.num_players} is not supported for display.
        </Text>
      ) : (
        <ParticipantBracketFrame>
          {isTeams ? (
            <Expanded.Teams
              key={`teams-${bracket.id}-${theme}`}
              size={bracket.num_players as ExpandedSize}
              teams={toUITeamSlots(bracket as BracketWithTeams) as any}
              mode="view"
              theme={theme}
              teamIDFontFamily={DEFAULT_BOOKLET.playerId.fontFamily}
              teamIDFontSize={PARTICIPANT_BRACKET_TEAM_ID_FONT_SIZE}
            />
          ) : (
            <Expanded.Individuals
              key={`individuals-${bracket.id}-${theme}`}
              size={bracket.num_players}
              players={toUIPlayers(bracket as BracketWithPlayers) as any}
              mode="view"
              theme={theme}
              textStyles={PARTICIPANT_BRACKET_TEXT_STYLES}
            />
          )}
        </ParticipantBracketFrame>
      )}
    </Paper>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
