import {
  AppShell,
  Container,
  Image,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { Icon, IconCalendar, IconScoreboard, IconUser } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ReactNode, useEffect, useMemo, useState } from 'react';

import { LOGO_SRC } from '../marketing/fixtures';
import header from '../participant/participant_layout.module.css';
import { getScorekeeperDisplayName } from '../../utils/scorekeeper_access';
import classes from './scorekeeper_layout.module.css';

type NavItem = {
  href: string;
  label: string;
  icon: Icon;
};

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
    const items: NavItem[] = [
      { href: `${base}/schedule`, label: 'Schedule', icon: IconCalendar },
      { href: scoresHome, label: 'Scorekeeping', icon: IconScoreboard },
      { href: `${base}/profile`, label: 'My profile', icon: IconUser },
    ];
    return items.map((item) => {
      const activePath = item.href.replace(/\/+$/, '');
      const active = path === activePath || path.startsWith(`${activePath}/`);
      return { ...item, active };
    });
  }, [base, path, scoresHome]);

  return (
    <AppShell
      className={header.shell}
      header={{ height: 68 }}
      navbar={{
        width: 80,
        breakpoint: 'sm',
        collapsed: { mobile: true },
      }}
      padding={{ base: 'sm', sm: 'md' }}
      classNames={{ main: header.main }}
    >
      <AppShell.Header>
        <Container className={header.headerInner} fluid px="md">
          <UnstyledButton
            component={Link}
            href={scoresHome}
            className={header.brand}
            aria-label="KenManage scores"
          >
            <Image src={LOGO_SRC} alt="" h={28} w={42} fit="contain" />
            <Text className={header.brandTitle}>KenManage</Text>
          </UnstyledButton>
          <div className={header.tournamentMeta}>
            <Text className={`${header.viewLabel} ${classes.viewLabel}`}>Scorekeeper View</Text>
            <Text className={header.tournamentName} title={tournamentName}>
              {tournamentName}
            </Text>
            {displayName ? (
              <Text className={classes.keeperName} title={displayName}>
                {displayName}
              </Text>
            ) : null}
          </div>
        </Container>
      </AppShell.Header>

      <AppShell.Navbar p="md" className={header.sideNav} visibleFrom="sm">
        <AppShell.Section grow>
          <Stack gap={4} align="center">
            {links.map((item) => {
              const NavIcon = item.icon;
              return (
                <Tooltip
                  key={item.href}
                  position="right"
                  label={item.label}
                  transitionProps={{ duration: 0 }}
                >
                  <UnstyledButton
                    component={Link}
                    href={item.href}
                    className={header.railLink}
                    data-active={item.active || undefined}
                    aria-label={item.label}
                    aria-current={item.active ? 'page' : undefined}
                  >
                    <NavIcon stroke={1.5} />
                  </UnstyledButton>
                </Tooltip>
              );
            })}
          </Stack>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>{children}</AppShell.Main>

      <nav className={header.bottomNav} aria-label="Scorekeeper sections">
        {links.map((item) => {
          const NavIcon = item.icon;
          return (
            <UnstyledButton
              key={item.href}
              component={Link}
              href={item.href}
              className={header.tab}
              data-active={item.active || undefined}
              aria-label={item.label}
              aria-current={item.active ? 'page' : undefined}
            >
              <NavIcon className={header.tabIcon} stroke={item.active ? 2 : 1.6} />
              <span className={header.tabLabel}>{item.label}</span>
            </UnstyledButton>
          );
        })}
      </nav>
    </AppShell>
  );
}
