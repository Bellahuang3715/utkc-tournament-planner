import { Anchor, Stack, Text } from '@mantine/core';
import {
  IconBug,
  IconCalendar,
  IconChevronRight,
  IconInfoCircle,
  IconList,
  IconScoreboard,
  IconSearch,
  IconTrophy,
  IconUsers,
} from '@tabler/icons-react';
import clsx from 'clsx';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import viewClasses from '../../../components/layout/tournament_view.module.css';
import { GITHUB_ISSUES_URL } from '../../../components/marketing/fixtures';
import ParticipantTournamentLayout, {
  useParticipantTournamentSlug,
} from '../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantLinkCard,
  participantUiClasses,
} from '../../../components/participant/ParticipantUi';

const PRIMARY = {
  href: '/matches',
  label: 'Find my matches',
  description: 'Look up when and where you play',
  icon: IconSearch,
} as const;

const SHORTCUTS = [
  { href: '/schedule', label: 'Schedule', description: 'Court timetable', icon: IconCalendar },
  { href: '/brackets', label: 'Brackets', description: 'Elimination trees', icon: IconList },
  { href: '/participants', label: 'Players', description: 'Roster by club', icon: IconUsers },
  { href: '/scores', label: 'Scores', description: 'Live match results', icon: IconScoreboard },
  { href: '/results', label: 'Results', description: 'Final placements', icon: IconTrophy },
  { href: '/#about', label: 'About', description: 'KenManage & feedback', icon: IconInfoCircle },
] as const;

export default function ParticipantTournamentHomePage() {
  const { slug, previewQs } = useParticipantTournamentSlug();
  const PrimaryIcon = PRIMARY.icon;

  return (
    <ParticipantTournamentLayout>
      <Stack gap="md" className={participantUiClasses.homePage}>
        <Stack gap="sm">
          <ParticipantLinkCard
            href={`/t/${slug}${PRIMARY.href}${previewQs}`}
            title={PRIMARY.label}
            description={PRIMARY.description}
            icon={<PrimaryIcon stroke={1.5} />}
            className={clsx(participantUiClasses.homeShortcut, participantUiClasses.homeFeatured)}
            badge={
              <IconChevronRight
                className={participantUiClasses.homeShortcutArrow}
                size={18}
                aria-hidden
              />
            }
          />

          <div className={viewClasses.cardGrid}>
            {SHORTCUTS.map((item) => {
              const Icon = item.icon;
              return (
                <ParticipantLinkCard
                  key={item.href}
                  href={`/t/${slug}${item.href}${previewQs}`}
                  title={item.label}
                  description={item.description}
                  icon={<Icon stroke={1.5} />}
                  className={participantUiClasses.homeShortcut}
                  badge={
                    <IconChevronRight
                      className={participantUiClasses.homeShortcutArrow}
                      size={16}
                      aria-hidden
                    />
                  }
                />
              );
            })}
          </div>
        </Stack>

        <Text className={participantUiClasses.homeReport} component="p">
          <Anchor
            href={GITHUB_ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={participantUiClasses.homeReportLink}
          >
            <IconBug size={14} stroke={1.75} aria-hidden />
            Report a bug
          </Anchor>
        </Text>
      </Stack>
    </ParticipantTournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
