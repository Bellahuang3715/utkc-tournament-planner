import { IconBook, IconCalendar, IconScoreboard } from '@tabler/icons-react';
import { useRouter } from 'next/router';
import { ReactNode, useEffect, useMemo, useState } from 'react';

import { getScorekeeperDisplayName } from '../../utils/scorekeeper_access';
import { TournamentViewShell } from '../layout/TournamentViewShell';

export default function ScorekeeperTournamentLayout({
  children,
  tournamentId,
  tournamentName,
}: {
  children: ReactNode;
  tournamentId: number;
  tournamentName: string;
}) {
  const router = useRouter();
  const base = `/tournaments/${tournamentId}`;
  const scoresHome = `${base}/scores`;
  const path = router.asPath.split('?')[0].replace(/\/+$/, '');

  const [nameTick, setNameTick] = useState(0);
  useEffect(() => {
    const onUpdate = () => setNameTick((n) => n + 1);
    window.addEventListener('scorekeeper-access-updated', onUpdate);
    return () => window.removeEventListener('scorekeeper-access-updated', onUpdate);
  }, []);

  const displayName = useMemo(
    () => getScorekeeperDisplayName(tournamentId),
    [tournamentId, nameTick]
  );

  const links = useMemo(() => {
    const items = [
      { href: `${base}/schedule`, label: 'Schedule', icon: IconCalendar },
      { href: scoresHome, label: 'Scorekeeping', icon: IconScoreboard },
      { href: `${base}/guide`, label: 'Guide', icon: IconBook },
    ];
    return items.map((item) => {
      const activePath = item.href.replace(/\/+$/, '');
      const active = path === activePath || path.startsWith(`${activePath}/`);
      return { ...item, active };
    });
  }, [base, path, scoresHome]);

  return (
    <TournamentViewShell
      homeHref={scoresHome}
      homeLabel="KenManage scores"
      navigationLabel="Scorekeeper sections"
      tournamentName={tournamentName}
      viewLabel="Scorekeeper View"
      displayName={displayName}
      links={links}
    >
      {children}
    </TournamentViewShell>
  );
}
