import { useMemo } from "react";
import {
  Badge,
  Card,
  Center,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";
import { IconScoreboard } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useRouter } from "next/router";

import { PageHeader } from "../../../../components/layout/page_header";
import { EmptyRoster } from "../../../../components/no_content/empty_table_info";
import viewClasses from "../../../../components/layout/tournament_view.module.css";
import {
  ParticipantEmpty,
  ParticipantLinkCard,
  ParticipantPageTitle,
  participantUiClasses,
} from "../../../../components/participant/ParticipantUi";
import TournamentLayout from "../../_tournament_layout";
import ScoreStatusBadge from "../../../../components/scores/ScoreStatusBadge";
import {
  getTournamentIdFromRouter,
  responseIsValid,
} from "../../../../components/utils/util";
import RequestErrorAlert from "../../../../components/utils/error_alert";
import { useAuth } from "../../../../context/AuthContext";
import {
  getDivisions,
  getScoreOverview,
  getTournamentById,
} from "../../../../services/adapter";
import {
  completedGroupCount,
  groupsCompletedLabel,
  matchesCompletedLabel,
} from "../../../../utils/score_progress";
import { SCORE_STATUS_ACCENT } from "../../../../utils/score_status";
import { getScorekeeperToken } from "../../../../utils/scorekeeper_access";

type DivisionOption = {
  id: number;
  name: string;
  prefix: string | null | undefined;
  division_type: string;
  totalPlayers: number | undefined;
};

export default function ScoresPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { id: tournamentId, tournamentData } = getTournamentIdFromRouter();
  const tournamentIdValid = Number.isFinite(tournamentId);
  const tournamentResponse = getTournamentById(tournamentData.id);
  const roleFromApi = responseIsValid(tournamentResponse)
    ? (tournamentResponse.data.data?.my_role as
        | "organizer"
        | "scorekeeper"
        | null
        | undefined)
    : undefined;
  const isScorekeeper =
    roleFromApi === "scorekeeper" ||
    (roleFromApi == null &&
      !user &&
      Boolean(getScorekeeperToken(tournamentData.id)));

  const swrDivisions = getDivisions(tournamentIdValid ? tournamentData.id : null);
  const swrOverview = getScoreOverview(tournamentIdValid ? tournamentData.id : null);
  const divisions = swrDivisions.data?.data ?? [];

  const divisionOptions = useMemo((): DivisionOption[] => {
    return (divisions as any[])
      .map(
        (d: any): DivisionOption => ({
          id: d.id as number,
          name: d.name as string,
          prefix: (d as any).prefix as string | null | undefined,
          division_type: d.division_type as string,
          totalPlayers: (d as any).totalPlayers as number | undefined,
        }),
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [divisions]);

  const overviewByDivision = useMemo(() => {
    const rows = swrOverview.data?.data ?? [];
    return new Map(rows.map((row) => [row.id, row]));
  }, [swrOverview.data]);

  if (swrDivisions.error) return <RequestErrorAlert error={swrDivisions.error} />;
  if (swrOverview.error) return <RequestErrorAlert error={swrOverview.error} />;

  if (!tournamentIdValid || !swrDivisions.data) {
    return (
      <TournamentLayout tournament_id={tournamentData.id}>
        <Center style={{ minHeight: 400 }}>
          <Loader />
        </Center>
      </TournamentLayout>
    );
  }

  return (
    <TournamentLayout tournament_id={tournamentData.id}>
      <Stack gap={isScorekeeper ? "md" : "lg"}>
        {isScorekeeper ? (
          <ParticipantPageTitle
            title={t("scores_title", "Scores")}
            subtitle={t(
              "scores_page_subtitle",
              "Pick a division to open the scoring editor.",
            )}
          />
        ) : (
          <PageHeader
            title={t("scores_title", "Scores")}
            description={t(
              "scores_page_subtitle",
              "Pick a division to open the scoring editor.",
            )}
          />
        )}

        {!swrDivisions.data || swrDivisions.isLoading ? (
          <Center style={{ minHeight: 220 }}>
            <Loader />
          </Center>
        ) : divisionOptions.length === 0 ? (
          isScorekeeper ? (
            <ParticipantEmpty>{t("no_divisions_title", "No divisions yet")}</ParticipantEmpty>
          ) : (
            <EmptyRoster
              icon={<IconScoreboard size={22} stroke={1.5} />}
              title={t("no_divisions_title", "No divisions yet")}
              description={t(
                "no_divisions_description",
                "Generate brackets from Players or Teams to create your first division.",
              )}
            />
          )
        ) : (
          <SimpleGrid
            cols={{ base: 1, sm: 2, md: 3 }}
            spacing="md"
            unstyled={isScorekeeper}
            className={isScorekeeper ? viewClasses.cardGrid : undefined}
          >
            {divisionOptions.map((d) => {
              const overview = overviewByDivision.get(d.id);
              const groupCount = overview?.group_count ?? 0;
              const progressLabel =
                overview != null
                  ? groupsCompletedLabel(
                      overview.completed_group_count ??
                        completedGroupCount(overview.groups),
                      groupCount,
                    )
                  : undefined;
              const subtitle =
                progressLabel ??
                (typeof d.totalPlayers === "number"
                  ? `${d.totalPlayers} ${t("players", "players")}`
                  : !isScorekeeper && d.prefix
                    ? `Prefix: ${d.prefix}`
                    : undefined);
              const loadingStatus = swrOverview.isLoading && !overview;
              const href = `/tournaments/${tournamentData.id}/scores/${d.id}`;
              const status = overview?.status;
              const statusBadge = loadingStatus ? (
                <Loader size="xs" />
              ) : status ? (
                <ScoreStatusBadge status={status} />
              ) : null;
              const groupDetails = overview?.groups?.length ? (
                <Stack gap={4}>
                  {overview.groups.map((group) => (
                    <Group key={group.id} justify="space-between" gap="xs">
                      <Text
                        className={isScorekeeper ? participantUiClasses.sectionCardDesc : undefined}
                        size={isScorekeeper ? undefined : "xs"}
                        c={isScorekeeper ? undefined : "dimmed"}
                        style={{ overflowWrap: "anywhere" }}
                      >
                        {group.title?.trim() ||
                          t("bracket_group_label", "Group {{n}}", { n: group.index })}
                      </Text>
                      <Group gap="xs" wrap="nowrap">
                        <Text
                          size={isScorekeeper ? undefined : "xs"}
                          c="dimmed"
                          className={isScorekeeper ? participantUiClasses.sectionCardDesc : undefined}
                        >
                          {matchesCompletedLabel(
                            group.completed_matches ?? 0,
                            group.match_count ?? Math.max(group.num_players - 1, 0),
                          )}
                        </Text>
                        <ScoreStatusBadge status={group.status} size={isScorekeeper ? "sm" : "xs"} />
                      </Group>
                    </Group>
                  ))}
                </Stack>
              ) : overview && overview.group_count > 0 ? (
                <Text size="xs" c="dimmed">
                  {overview.group_count === 1
                    ? t("score_group_count_one", "1 group")
                    : t("score_group_count_other", "{{count}} groups", {
                        count: overview.group_count,
                      })}
                </Text>
              ) : null;

              if (isScorekeeper) {
                return (
                  <ParticipantLinkCard
                    key={d.id}
                    href={href}
                    title={d.name}
                    description={subtitle}
                    accent={status ? SCORE_STATUS_ACCENT[status] : undefined}
                    badge={statusBadge}
                  >
                    {groupDetails}
                  </ParticipantLinkCard>
                );
              }

              return (
                <Card
                  key={d.id}
                  withBorder
                  radius="md"
                  p="md"
                  style={{ cursor: "pointer" }}
                  onClick={() => router.push(href)}
                >
                  <Stack gap="sm">
                    <Group justify="space-between" align="flex-start" wrap="nowrap">
                      <Stack gap={2} style={{ minWidth: 0 }}>
                        <Text fw={600}>
                          {d.name}
                        </Text>
                        {subtitle && (
                          <Text size="sm" c="dimmed">
                            {subtitle}
                          </Text>
                        )}
                      </Stack>
                      <Stack gap={6} align="flex-end">
                        <Badge
                          color={d.division_type === "TEAMS" ? "blue" : "violet"}
                          variant="light"
                        >
                          {d.division_type === "TEAMS"
                            ? t("teams", "Teams")
                            : t("individuals", "Individuals")}
                        </Badge>
                        {statusBadge}
                      </Stack>
                    </Group>

                    {groupDetails}
                  </Stack>
                </Card>
              );
            })}
          </SimpleGrid>
        )}
      </Stack>
    </TournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "en", ["common"])),
  },
});
