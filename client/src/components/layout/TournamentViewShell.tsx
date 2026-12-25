import { AppShell, Container, Image, Stack, Text, Tooltip, UnstyledButton } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { LOGO_SRC } from '../marketing/fixtures';
import { ColorSchemeToggle } from './color_scheme_toggle';
import { LanguageMenu } from './language_menu';
import classes from './tournament_view.module.css';

export type TournamentViewLink = {
  href: string;
  label: string;
  icon: Icon;
  active: boolean;
  mobileOnly?: boolean;
};

export function TournamentViewShell({
  children,
  homeHref,
  homeLabel,
  links,
  navigationLabel,
  tournamentName,
  viewLabel,
  displayName,
}: {
  children: ReactNode;
  homeHref: string;
  homeLabel: string;
  links: TournamentViewLink[];
  navigationLabel: string;
  tournamentName: string;
  viewLabel: string;
  displayName?: string | null;
}) {
  return (
    <AppShell
      className={classes.shell}
      header={{ height: { base: 60, sm: 64 } }}
      navbar={{ width: 80, breakpoint: 'sm', collapsed: { mobile: true } }}
      padding={{ base: 'sm', sm: 'md' }}
      classNames={{ main: classes.main }}
    >
      <AppShell.Header>
        <Container className={classes.headerInner} fluid px={{ base: 'sm', sm: 'md' }}>
          <UnstyledButton
            component={Link}
            href={homeHref}
            className={classes.brand}
            aria-label={homeLabel}
          >
            <Image src={LOGO_SRC} alt="" h={28} w={42} fit="contain" />
            <Text className={classes.brandTitle}>KenManage</Text>
          </UnstyledButton>
          <div className={classes.headerMeta}>
            <div className={classes.tournamentMeta}>
              <Text className={classes.viewLabel}>{viewLabel}</Text>
              <Text className={classes.tournamentName} title={tournamentName}>
                {tournamentName}
              </Text>
              {displayName && (
                <Text className={classes.displayName} title={displayName}>
                  {displayName}
                </Text>
              )}
            </div>
            <LanguageMenu />
            <ColorSchemeToggle />
          </div>
        </Container>
      </AppShell.Header>

      <AppShell.Navbar component="nav" aria-label={navigationLabel} p="md" visibleFrom="sm">
        <Stack gap={4} align="center">
          {links.filter(({ mobileOnly }) => !mobileOnly).map(({ href, label, icon: NavIcon, active }) => (
            <Tooltip key={href} position="right" label={label} transitionProps={{ duration: 0 }}>
              <UnstyledButton
                component={Link}
                href={href}
                className={classes.railLink}
                data-active={active || undefined}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
              >
                <NavIcon stroke={1.5} />
              </UnstyledButton>
            </Tooltip>
          ))}
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>{children}</AppShell.Main>

      <nav className={classes.bottomNav} aria-label={navigationLabel}>
        {links.map(({ href, label, icon: NavIcon, active }) => (
          <UnstyledButton
            key={href}
            component={Link}
            href={href}
            className={classes.tab}
            data-active={active || undefined}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
          >
            <NavIcon className={classes.tabIcon} stroke={active ? 2 : 1.6} />
            <span className={classes.tabLabel}>{label}</span>
          </UnstyledButton>
        ))}
      </nav>
    </AppShell>
  );
}
