import { Button, Code, Group, Stack, Text, Title } from '@mantine/core';
import { IconArrowRight, IconCalendar } from '@tabler/icons-react';
import { useTranslation } from 'next-i18next/pages';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import Link from 'next/link';

import { ParticipantPageTitle } from '../../../components/participant/ParticipantUi';
import { SCORE_LEGEND } from '../../../components/scorekeeper/score_legend';
import styles from '../../../components/scorekeeper/scorekeeper_guide.module.css';
import { getTournamentIdFromRouter } from '../../../components/utils/util';
import TournamentLayout from '../_tournament_layout';

export default function ScorekeeperGuidePage() {
  const { t } = useTranslation();
  const { tournamentData } = getTournamentIdFromRouter();
  const base = `/tournaments/${tournamentData.id}`;

  const steps = [
    {
      title: t('scorekeeper_guide_find_title', 'Find the groups from your court'),
      body: t(
        'scorekeeper_guide_find_body',
        'Check the court and group in Schedule. In Scorekeeping, choose the division and select Edit.',
      ),
    },
    {
      title: t('scorekeeper_guide_marks_title', 'Enter the score marks'),
      body: t(
        'scorekeeper_guide_marks_body',
        'Type the marks in the match’s score boxes. The editor’s Score legend shows what each mark means.',
      ),
    },
    {
      title: t('scorekeeper_guide_winner_title', 'Choose the winner'),
      body: t(
        'scorekeeper_guide_winner_body',
        'Select Pick and choose the winner to save the result and any marks you’ve entered.',
      ),
    },
    {
      title: t('scorekeeper_guide_finish_title', 'Finish with Save'),
      body: t(
        'scorekeeper_guide_finish_body',
        'Select Save to finish editing and keep any remaining changes.',
      ),
    },
  ];

  return (
    <TournamentLayout tournament_id={tournamentData.id}>
      <Stack gap="md" className={styles.guide}>
        <ParticipantPageTitle
          title={t('scorekeeper_guide_title', 'Guide')}
          subtitle={t(
            'scorekeeper_guide_group_assignment',
            'Designate one scorekeeper per division group.',
          )}
        />

        <div className={styles.columns}>
          <section className={styles.card} aria-labelledby="scorekeeper-guide-steps">
            <Title order={3} id="scorekeeper-guide-steps" className={styles.sectionTitle}>
              {t('scorekeeper_guide_steps_title', 'Record a match')}
            </Title>
            <ol className={styles.steps} role="list">
              {steps.map(({ title, body }, index) => (
                <li key={index} className={styles.step}>
                  <span className={styles.stepNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  <div>
                    <Title order={4} className={styles.detailTitle}>
                      {title}
                    </Title>
                    <Text className={styles.detail}>{body}</Text>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <div className={styles.reference}>
            <section className={styles.card} aria-labelledby="scorekeeper-guide-marks">
              <Title order={3} id="scorekeeper-guide-marks" className={styles.sectionTitle}>
                {t('scorekeeper_guide_score_marks', 'Score legend')}
              </Title>
              <dl className={styles.marks}>
                {SCORE_LEGEND.map(({ code, labelKey, labelDefault }) => (
                  <div key={code} className={styles.mark}>
                    <dt>
                      <Code className={styles.code}>{code}</Code>
                    </dt>
                    <dd>{t(labelKey, labelDefault)}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className={styles.card} aria-labelledby="scorekeeper-guide-corrections">
              <Title order={3} id="scorekeeper-guide-corrections" className={styles.sectionTitle}>
                {t('scorekeeper_guide_corrections_title', 'Corrections and handoff')}
              </Title>
              <Text className={styles.detail}>
                {t(
                  'scorekeeper_guide_corrections_body',
                  'Change or clear an incorrect winner in the sheet. Winner changes save automatically. Cancel discards unsaved edits and keeps results that already saved.',
                )}
              </Text>
              <Text className={styles.detail}>
                {t(
                  'scorekeeper_guide_handoff_body',
                  'If Edit is unavailable and another scorekeeper’s name is shown, wait for them to finish. Save or Cancel when you’re done so the next person can edit.',
                )}
              </Text>
            </section>
          </div>
        </div>
      </Stack>
    </TournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
