import { Anchor, Group, Stack, Text } from '@mantine/core';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import ParticipantTournamentLayout from '../../../components/participant/ParticipantTournamentLayout';
import {
  ParticipantPageTitle,
  participantUiClasses as classes,
} from '../../../components/participant/ParticipantUi';
import { GITHUB_ISSUES_URL } from '../../../components/marketing/fixtures';

export default function ParticipantAboutPage() {
  return (
    <ParticipantTournamentLayout>
      <Stack gap="md" maw="42rem">
        <ParticipantPageTitle
          title="About KenManage"
          subtitle="The software behind this participant site."
        />

        <Stack gap="xs" className={classes.cardSurface}>
          <Text className={classes.bodyText}>
            KenManage is free software for running kendo tournaments end to end — roster, brackets,
            court schedule, scorekeeping, and the public board you are using now.
          </Text>
          <Text className={classes.sectionCardDesc}>
            It started with the University of Toronto Kendo Club&apos;s annual tournament: a day
            with hundreds of participants, many courts, and little room for spreadsheet mistakes.
            Licensed under AGPL-3.0.
          </Text>
          <Group gap="md">
            <Anchor component={Link} href="/" className={classes.contentLink}>
              Product site
            </Anchor>
            <Anchor component={Link} href="/license" className={classes.contentLink}>
              License
            </Anchor>
          </Group>
        </Stack>

        <Stack
          component="section"
          gap={6}
          pt="md"
          style={{ borderTop: '1px solid var(--tournament-card-border)' }}
        >
          <Text component="h3" className={classes.sectionCardLabel}>
            Something wrong?
          </Text>
          <Text className={classes.sectionCardDesc}>
            If a page looks broken, a match is missing, or something is unclear, please report it.
          </Text>
          <Anchor
            href={GITHUB_ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={classes.contentLink}
          >
            Report a bug on GitHub
          </Anchor>
        </Stack>
      </Stack>
    </ParticipantTournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
