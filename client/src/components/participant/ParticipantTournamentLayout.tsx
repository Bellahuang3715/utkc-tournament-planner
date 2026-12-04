import { Alert, Anchor } from '@mantine/core';
import { Icon, IconCalendar, IconHome, IconList, IconSearch } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ReactNode, useMemo } from 'react';

import { TournamentPublic } from '../../interfaces/tournament';
import { getPublicTournamentByEndpoint } from '../../services/adapter';
import { TournamentViewShell } from '../layout/TournamentViewShell';
import { responseIsValid } from '../utils/util';

type NavItem = {
  href: string;
  label: string;
  icon: Icon;
  mobileOnly?: boolean;
};

const NAV: NavItem[] = [
  { href: '', label: 'Home', icon: IconHome },
  { href: '/matches', label: 'Find matches', icon: IconSearch, mobileOnly: true },
  { href: '/schedule', label: 'Schedule', icon: IconCalendar },
  { href: '/brackets', label: 'Brackets', icon: IconList },
];

function previewQuery(preview: string | string[] | undefined): string {
  if (typeof preview === 'string' && preview.length > 0) {
    return `?preview=${encodeURIComponent(preview)}`;
  }
  return '';
}

export function useParticipantTournamentSlug() {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const preview =
    typeof router.query.preview === 'string' ? router.query.preview : null;
  return { slug, preview, previewQs: previewQuery(router.query.preview) };
}

export default function ParticipantTournamentLayout({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  const router = useRouter();
  const { slug, preview, previewQs } = useParticipantTournamentSlug();
  const swr = getPublicTournamentByEndpoint(slug || null, preview);
  const tournament: TournamentPublic | null = responseIsValid(swr)
    ? swr.data.data
    : null;

  const base = `/t/${slug}`;
  const path = router.asPath.split('?')[0].replace(/\/+$/, '') || base;
  const tournamentName = tournament?.name ?? title ?? 'Tournament';

  const errorStatus = (swr.error as any)?.response?.status;
  const isForbidden = errorStatus === 403;
  const isMissing = errorStatus === 404;

  const links = useMemo(
    () =>
      NAV.map((item) => {
        const href = `${base}${item.href}${previewQs}`;
        const activePath = `${base}${item.href}`.replace(/\/+$/, '') || base;
        const active =
          path === activePath ||
          (item.href !== '' && path.startsWith(`${activePath}/`)) ||
          (item.href === '' && path === base);
        return { ...item, href, active };
      }),
    [base, path, previewQs]
  );

  return (
    <TournamentViewShell
      homeHref={`${base}${previewQs}`}
      homeLabel="KenManage tournament home"
      navigationLabel="Tournament sections"
      tournamentName={tournamentName}
      viewLabel="Participant View"
      links={links}
    >
      {preview && (
        <Alert color="yellow" mb="md" py={6} px="sm">
          Preview — not published yet
        </Alert>
      )}
      {isMissing && (
        <Alert color="red" title="Not found">
          This tournament code is invalid.{' '}
          <Anchor component={Link} href="/join">
            Try another code
          </Anchor>
          .
        </Alert>
      )}
      {isForbidden && (
        <Alert color="orange" title="Not published">
          This tournament isn&apos;t public yet. Ask your organizer for a preview link, or wait
          until they publish.
        </Alert>
      )}
      {!isMissing && !isForbidden && children}
    </TournamentViewShell>
  );
}
