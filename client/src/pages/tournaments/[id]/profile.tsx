import { Button, Stack, TextInput } from '@mantine/core';
import { showNotification } from '@mantine/notifications';
import { useTranslation } from 'next-i18next/pages';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';

import { ParticipantPageTitle } from '../../../components/participant/ParticipantUi';
import { getTournamentIdFromRouter } from '../../../components/utils/util';
import {
  clearScorekeeperToken,
  getScorekeeperAccess,
  storeScorekeeperAccess,
} from '../../../utils/scorekeeper_access';
import TournamentLayout from '../_tournament_layout';

export default function ScorekeeperProfilePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { tournamentData } = getTournamentIdFromRouter();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  useEffect(() => {
    const current = getScorekeeperAccess(tournamentData.id);
    if (!current) {
      void router.replace(`/tournaments/${tournamentData.id}/scores`);
      return;
    }
    setFirstName(current.firstName);
    setLastName(current.lastName);
  }, [tournamentData.id, router]);

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    const current = getScorekeeperAccess(tournamentData.id);
    if (!current?.token) {
      void router.replace('/scorekeeping');
      return;
    }
    const first = firstName.trim();
    const last = lastName.trim();
    if (!first || !last) {
      showNotification({
        color: 'red',
        title: t('scorekeeper_name_required', 'Name required'),
        message: t(
          'scorekeeper_name_required_message',
          'Enter your first and last name.',
        ),
      });
      return;
    }
    storeScorekeeperAccess(tournamentData.id, {
      token: current.token,
      firstName: first,
      lastName: last,
    });
    showNotification({
      color: 'green',
      title: t('saved', 'Saved'),
      message: t(
        'scorekeeper_name_saved',
        'Your name is shown to others while you edit a group.',
      ),
    });
  };

  const onLeave = () => {
    clearScorekeeperToken(tournamentData.id);
    void router.push('/scorekeeping');
  };

  return (
    <TournamentLayout tournament_id={tournamentData.id}>
      <Stack gap="md" maw={420}>
        <ParticipantPageTitle
          title={t('scorekeeper_profile_title', 'My profile')}
          subtitle={t(
            'scorekeeper_profile_subtitle',
            'Update the name other scorekeepers see when you edit a group.',
          )}
        />
        <form onSubmit={onSave}>
          <Stack gap="sm">
            <TextInput
              size="sm"
              label={t('first_name', 'First name')}
              value={firstName}
              onChange={(e) => setFirstName(e.currentTarget.value)}
              required
            />
            <TextInput
              size="sm"
              label={t('last_name', 'Last name')}
              value={lastName}
              onChange={(e) => setLastName(e.currentTarget.value)}
              required
            />
            <Button type="submit" size="sm">
              {t('save', 'Save')}
            </Button>
            <Button type="button" size="sm" variant="default" color="red" onClick={onLeave}>
              {t('leave_tournament', 'Leave tournament')}
            </Button>
          </Stack>
        </form>
      </Stack>
    </TournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
