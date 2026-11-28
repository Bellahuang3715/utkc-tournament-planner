import { Anchor, Button, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';

import { GuestEntryShell } from '../components/layout/guest_entry';
import { ErrorAlert } from '../components/utils/error_alert';
import { createPublicAxios } from '../services/adapter';

const LAST_CODE_KEY = 'participant_last_tournament_code';

/** Accept a slug or a pasted /t/{slug} URL. */
function normalizeTournamentCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  try {
    const asUrl = trimmed.includes('://') ? new URL(trimmed) : null;
    if (asUrl) {
      const parts = asUrl.pathname.split('/').filter(Boolean);
      const tIndex = parts.indexOf('t');
      if (tIndex >= 0 && parts[tIndex + 1]) return parts[tIndex + 1];
    }
  } catch {
    /* not a URL */
  }

  const pathMatch = trimmed.match(/(?:^|\/)t\/([^/?#]+)/i);
  if (pathMatch) return pathMatch[1];

  return trimmed.replace(/^\/+|\/+$/g, '');
}

/**
 * Participant-only join screen. Does not use organizer layout or auth.
 */
export default function JoinTournamentPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    initialValues: { code: '' },
    validate: {
      code: (v) =>
        normalizeTournamentCode(v).length > 0 ? null : 'Enter a tournament code',
    },
  });

  useEffect(() => {
    const last = localStorage.getItem(LAST_CODE_KEY);
    if (last) form.setFieldValue('code', last);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = form.onSubmit(async (values) => {
    const code = normalizeTournamentCode(values.code);
    setSubmitting(true);
    setError(null);
    try {
      const axios = await createPublicAxios();
      await axios.get(`public/tournaments/${encodeURIComponent(code)}`);
      localStorage.setItem(LAST_CODE_KEY, code);
      await router.push(`/t/${encodeURIComponent(code)}`);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404) {
        setError('No tournament found with that code. Check with your organizer.');
      } else if (status === 403) {
        setError(
          'This tournament is not published yet. Ask your organizer for a preview link, or wait until they publish.'
        );
      } else if (err?.code === 'ERR_NETWORK') {
        setError('Could not reach the server. Please try again.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <GuestEntryShell
      title="Enter tournament code"
      description={
        <>
          Your organizer shares a short code (for example <code>utkc-spring-2026</code>). You can
          also paste the full participant link. Works best on a phone.
        </>
      }
    >
      <form onSubmit={onSubmit}>
        <Stack gap="md">
          <TextInput
            size="md"
            label="Tournament code"
            placeholder="utkc-spring-2026"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            {...form.getInputProps('code')}
          />
          {error && (
            <ErrorAlert title="Could not join" message={error} />
          )}
          <Button type="submit" size="md" fullWidth loading={submitting}>
            Continue
          </Button>
          <Text size="sm" c="dimmed" ta="center">
            Organizer?{' '}
            <Anchor component="button" type="button" size="sm" onClick={() => router.push('/login')}>
              Log in
            </Anchor>
          </Text>
        </Stack>
      </form>
    </GuestEntryShell>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
