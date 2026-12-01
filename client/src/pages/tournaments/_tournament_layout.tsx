import React, { useEffect } from "react";
import { useRouter } from "next/router";
import { Badge, Group, Stack, Tabs, useMantineTheme } from "@mantine/core";
import { IconUser, IconUsers } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";

import { PageHeader } from "../../components/layout/page_header";
import { TournamentLinks } from "../../components/navbar/_main_links";
import ScorekeeperTournamentLayout from "../../components/scorekeeper/ScorekeeperTournamentLayout";
import { capitalize, responseIsValid } from "../../components/utils/util";
import { useAuth } from "../../context/AuthContext";
import { getTournamentById } from "../../services/adapter";
import { getScorekeeperToken } from "../../utils/scorekeeper_access";

import Layout from "../_layout";

export default function TournamentLayout({
  children,
  tournament_id,
}: {
  children: React.ReactNode;
  tournament_id: number;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const path = router.asPath.replace(/\/+$/, "");
  const base = `/tournaments/${tournament_id}`;
  const isParticipants = path.startsWith(`${base}/participants`);
  const isScores = path.startsWith(`${base}/scores`);
  const isScorekeeperArea =
    isScores ||
    path.startsWith(`${base}/schedule`) ||
    path.startsWith(`${base}/profile`);
  const theme = useMantineTheme();

  const tournamentResponse = getTournamentById(tournament_id);
  const tournament = responseIsValid(tournamentResponse)
    ? tournamentResponse.data.data
    : null;

  const roleFromApi = tournament?.my_role as
    | "organizer"
    | "scorekeeper"
    | null
    | undefined;
  // A signed-in organizer can still have a leftover scorekeeper token. Wait for
  // my_role in that case so the organizer shell does not flash the guest view.
  const role: "organizer" | "scorekeeper" | null =
    roleFromApi ??
    (!user && getScorekeeperToken(tournament_id) ? "scorekeeper" : null);

  useEffect(() => {
    if (role === "scorekeeper" && !isScorekeeperArea) {
      void router.replace(`${base}/scores`);
    }
  }, [role, isScorekeeperArea, base, router]);

  if (role === "scorekeeper") {
    return (
      <ScorekeeperTournamentLayout
        tournamentId={tournament_id}
        tournamentName={tournament?.name ?? "Tournament"}
      >
        {isScorekeeperArea ? children : null}
      </ScorekeeperTournamentLayout>
    );
  }

  const breadcrumbs = tournament ? (
    <Group gap="sm">
      <h2>/ {tournament.name}</h2>
      {tournament.status === "archived" ? (
        <Badge color="gray" variant="light">
          {t("archived", "Archived")}
        </Badge>
      ) : null}
    </Group>
  ) : null;

  return (
    <Layout
      additionalNavbarLinks={
        <TournamentLinks tournament_id={tournament_id} role={role} />
      }
      breadcrumbs={breadcrumbs}
    >
      {isParticipants && (
        <Stack gap="lg" mb="lg">
          <PageHeader
            title={capitalize(t("participants_title", "Participants"))}
            description={t(
              "participants_page_subtitle",
              "Add players and teams, then generate divisions from this roster.",
            )}
          />
          <Tabs
            value={path}
            onChange={(val) => val && router.push(val)}
            variant="outline"
            radius="md"
            styles={{
              list: {
                borderBottom: `2px solid ${theme.colors.gray[2]}`,
              },
              tab: {
                fontSize: theme.fontSizes.md,
                padding: "8px 16px",
                "&[data-active]": {
                  backgroundColor: theme.colors.blue[0],
                  color: theme.colors.blue[7],
                  fontWeight: 600,
                },
              },
            }}
          >
            <Tabs.List grow>
              <Tabs.Tab
                value={`${base}/participants/players`}
                leftSection={<IconUser size={16} stroke={1.5} />}
              >
                {t("players_title")}
              </Tabs.Tab>
              <Tabs.Tab
                value={`${base}/participants/teams`}
                leftSection={<IconUsers size={16} stroke={1.5} />}
              >
                {t("teams_title")}
              </Tabs.Tab>
            </Tabs.List>
          </Tabs>
        </Stack>
      )}

      {children}
    </Layout>
  );
}
