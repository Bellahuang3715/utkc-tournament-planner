import { showErrorNotification } from "../../../../components/utils/error_notification";
import { useState, useEffect, useMemo } from "react";
import {
  Accordion,
  ActionIcon,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Stack,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import { IconBrackets, IconDownload, IconPencil, IconTrash } from "@tabler/icons-react";

import { editAction, removeIconAction } from "../../../../components/buttons/action_styles";
import { PageHeader } from "../../../../components/layout/page_header";
import { EmptyRoster } from "../../../../components/no_content/empty_table_info";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useRouter } from "next/router";

import TournamentLayout from "../../_tournament_layout";
import { getTournamentIdFromRouter } from "../../../../components/utils/util";
// BracketExportModal kept for future expanded/collapsed multi-export UI:
// import BracketExportModal from "../../../../components/modals/bracket_export_modal";
import DivisionPlayersTable from "../../../../components/tables/division_players";
import DivisionTeamsTable from "../../../../components/tables/division_teams";
import ModalFooter from "../../../../components/modals/modal_footer";
import type { Division } from "../../../../interfaces/division";
import { getDivisions, getClubs, getDivisionLock, requestSucceeded } from "../../../../services/adapter";
import RequestErrorAlert from "../../../../components/utils/error_alert";
import { WarningAlert } from "../../../../components/utils/warning_alert";
import { deleteDivision, updateDivisionDescription } from "../../../../services/division";
import {
  BracketPairsSection,
  PosterGroupsSection,
  BracketPairsSectionTeams,
  PosterGroupsSectionTeams,
} from "../../../../components/utils/brackets_editor/index";
import {
  DEFAULT_BOOKLET,
  DEFAULT_POSTER,
} from "../../../../components/utils/brackets_editor/shared";
import {
  BracketWithPlayers,
  BracketWithTeams,
} from "../../../../interfaces/bracket";
import {
  fetchDivisionBracketsWithPlayers,
  fetchDivisionBracketsWithTeams,
} from "../../../../services/bracket";
import { ViewMode } from "../../../../interfaces/bracket";


function DivisionTimingLine({
  durationMins,
  marginMins,
}: {
  durationMins: number;
  marginMins: number;
}) {
  const { t } = useTranslation();
  return (
    <Text size="sm" c="dimmed">
      {durationMins} {t("minutes_short", "min")} {t("match_duration_short", "match")}
      {" · "}
      {marginMins} {t("minutes_short", "min")} {t("margin_short", "margin")}
    </Text>
  );
}

function EditTreesControls({
  tournamentId,
  divisionId,
}: {
  tournamentId: number;
  divisionId: number;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const swrLock = getDivisionLock(divisionId);
  const locked = Boolean(swrLock.data?.data?.locked);

  return (
    <Stack gap="sm">
      {locked && (
        <WarningAlert title={t("division_locked", "Locked")}>
          {t(
            "division_locked_roster_alert",
            "Scorekeeping has started — roster and seeding are locked. Unlock from Scores by clearing all scores.",
          )}
        </WarningAlert>
      )}
      <Group justify="space-between" align="center" wrap="wrap">
        <Text c="dimmed" size="sm" maw={420}>
          {t(
            "trees_note",
            "Preview booklet or poster layout for this division’s trees.",
          )}
        </Text>
        <Button
          {...editAction}
          size="sm"
          leftSection={<IconPencil size={16} />}
          disabled={locked}
          onClick={() =>
            router.push(`/tournaments/${tournamentId}/divisions/${divisionId}/edit`)
          }
        >
          {t("edit_trees", "Edit trees")}
        </Button>
      </Group>
    </Stack>
  );
}

export default function BracketsPage() {
  const { t } = useTranslation();

  // control which accordion item is open (so we can know collapsed/expanded)
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [descriptionDivisionId, setDescriptionDivisionId] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [savingDescription, setSavingDescription] = useState(false);

  const { id: tournamentId, tournamentData } = getTournamentIdFromRouter();
  const tournamentIdValid = Number.isFinite(tournamentId);

  const [brackets, setBrackets] = useState<BracketWithPlayers[] | null>(null);
  const [bracketsTeams, setBracketsTeams] = useState<BracketWithTeams[] | null>(
    null
  );

  const [viewMode, setViewMode] = useState<ViewMode>("booklet");

  const swrDivisions = getDivisions(tournamentIdValid ? tournamentData.id : null);
  const groups = useMemo(() => {
    const list: Array<Division & { totalPlayers?: number }> = swrDivisions.data?.data ?? [];
    return list
      .slice()
      .sort((a, b) =>
        String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, {
          sensitivity: "base",
        }),
      );
  }, [swrDivisions.data?.data]);
  const descriptionDivision = groups.find((group) => group.id === descriptionDivisionId);
  const swrClubs = getClubs();
  const clubs = swrClubs.data?.data ?? [];
  const clubAbbrevByName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of clubs) m.set(c.name, c.abbreviation);
    return m;
  }, [clubs]);

  const refreshOpenDivisionBrackets = async () => {
    if (!openItem) return;
    const divisionId = Number(openItem);
    if (!Number.isFinite(divisionId)) return;

    const group = groups.find((g) => g.id === divisionId);
    if (group?.division_type === "TEAMS") {
      const res = await fetchDivisionBracketsWithTeams(divisionId);
      setBracketsTeams(res.data.data);
    } else {
      const res = await fetchDivisionBracketsWithPlayers(divisionId);
      setBrackets(res.data.data);
    }
  };

  useEffect(() => {
    if (!openItem) return;

    const divisionId = Number(openItem);
    if (!Number.isFinite(divisionId)) return;

    const group = groups.find((g) => g.id === divisionId);
    if (group?.division_type === "TEAMS") {
      setBrackets(null);
      fetchDivisionBracketsWithTeams(divisionId).then((res) => {
        setBracketsTeams(res.data.data);
      });
    } else {
      setBracketsTeams(null);
      fetchDivisionBracketsWithPlayers(divisionId).then((res) => {
        setBrackets(res.data.data);
      });
    }
  }, [openItem, groups]);

  const sorted = useMemo(
    () => (brackets ?? []).slice().sort((a, b) => a.index - b.index),
    [brackets],
  );

  const pairs = useMemo(() => {
    const out: Array<{ left: BracketWithPlayers; right?: BracketWithPlayers }> =
      [];
    for (let i = 0; i < sorted.length; i += 2) {
      out.push({ left: sorted[i], right: sorted[i + 1] });
    }
    return out;
  }, [sorted]);

  const sortedTeams = useMemo(
    () => (bracketsTeams ?? []).slice().sort((a, b) => a.index - b.index),
    [bracketsTeams],
  );

  const pairsTeams = useMemo(() => {
    const out: Array<{ left: BracketWithTeams; right?: BracketWithTeams }> = [];
    for (let i = 0; i < sortedTeams.length; i += 2) {
      out.push({ left: sortedTeams[i], right: sortedTeams[i + 1] });
    }
    return out;
  }, [sortedTeams]);

  if (swrDivisions.error)
    return <RequestErrorAlert error={swrDivisions.error} />;

  if (!tournamentIdValid || !swrDivisions.data) {
    return (
      <Center style={{ minHeight: 400 }}>
        <Loader />
      </Center>
    );
  }

  const saveDescription = async () => {
    if (!descriptionDivision || savingDescription) return;
    setSavingDescription(true);
    try {
      const result = await updateDivisionDescription(descriptionDivision.id, description);
      if (requestSucceeded(result)) {
        setDescriptionDivisionId(null);
        await swrDivisions.mutate();
      }
    } finally {
      setSavingDescription(false);
    }
  };

  const downloadExcel = async (divisionId: number) => {
    const group = groups.find((g) => g.id === divisionId);
    const divisionName = group?.name ?? `Division ${divisionId}`;
    const isTeams = group?.division_type === "TEAMS";

    try {
      if (isTeams) {
        const [{ exportTeamBracketsToExcel }, res] = await Promise.all([
          import("../../../../components/export/exportExcel"),
          fetchDivisionBracketsWithTeams(divisionId),
        ]);
        await exportTeamBracketsToExcel(
          divisionName,
          res.data.data as BracketWithTeams[],
          `${divisionName}.xlsx`,
        );
      } else {
        const [{ exportBracketsToExcel }, res] = await Promise.all([
          import("../../../../components/export/exportExcel"),
          fetchDivisionBracketsWithPlayers(divisionId),
        ]);
        await exportBracketsToExcel(
          divisionName,
          res.data.data as BracketWithPlayers[],
          `${divisionName}.xlsx`,
          clubAbbrevByName,
          undefined,
          "expanded",
        );
      }
    } catch (err: any) {
      showErrorNotification(err?.message || t("export_failed", "Export failed"));
    }
  };

  return (
    <TournamentLayout tournament_id={tournamentData.id}>
      <Stack gap="lg">
        <PageHeader
          title={t("divisions_title", "Divisions")}
          description={t(
            "divisions_page_subtitle",
            "Open a division to manage its roster and bracket trees.",
          )}
        />

        {groups.length === 0 ? (
          <EmptyRoster
            icon={<IconBrackets size={22} stroke={1.5} />}
            title={t("no_divisions_title", "No divisions yet")}
            description={t(
              "no_divisions_description",
              "Generate brackets from Players or Teams to create your first division.",
            )}
          />
        ) : (
          <Accordion
            variant="separated"
            radius="md"
            value={openItem}
            onChange={setOpenItem}
            chevronPosition="left"
          >
            {groups.map((group) => {
              const opened = openItem === String(group.id);
              const isTeams = group.division_type === "TEAMS";
              const countLabel =
                typeof group.totalPlayers === "number"
                  ? `${group.totalPlayers} ${
                      isTeams
                        ? t("teams_title", "teams")
                        : t("players", "players")
                    }`
                  : null;

              return (
                <Accordion.Item key={group.id} value={String(group.id)}>
                  <Accordion.Control>
                    <Group justify="space-between" wrap="nowrap" w="100%" pr="xs">
                      <Stack gap={4} style={{ minWidth: 0 }}>
                        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                          <Text fw={600} truncate>
                            {group.name}
                          </Text>
                          <Badge
                            variant="light"
                            color={isTeams ? "blue" : "violet"}
                            size="sm"
                          >
                            {isTeams
                              ? t("teams_title", "Teams")
                              : t("individuals", "Individuals")}
                          </Badge>
                          {group.prefix ? (
                            <Badge variant="outline" color="gray" size="sm">
                              {group.prefix}
                            </Badge>
                          ) : null}
                          {countLabel ? (
                            <Text size="sm" c="dimmed" visibleFrom="sm">
                              {countLabel}
                            </Text>
                          ) : null}
                        </Group>
                        {group.description && (
                          <Text size="sm" c="dimmed" style={{ overflowWrap: "anywhere" }}>
                            {group.description}
                          </Text>
                        )}
                      </Stack>

                      {!opened && (
                        <Group
                          gap={4}
                          wrap="nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Tooltip label={t("download_excel", "Download Excel")}>
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              aria-label={t("download_excel", "Download Excel")}
                              onClick={() => void downloadExcel(group.id)}
                            >
                              <IconDownload size={18} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label={t("delete", "Delete")}>
                            <ActionIcon
                              {...removeIconAction}
                              aria-label={t("delete", "Delete")}
                              onClick={async () => {
                                if (
                                  confirm(
                                    t(
                                      "confirm_delete_group",
                                      "Delete this division?",
                                    ),
                                  )
                                ) {
                                  await deleteDivision(group.id);
                                  await swrDivisions.mutate();
                                }
                              }}
                            >
                              <IconTrash size={18} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      )}
                    </Group>
                  </Accordion.Control>

                  <Accordion.Panel>
                    <Button
                      {...editAction}
                      size="xs"
                      mb="sm"
                      leftSection={<IconPencil size={14} />}
                      onClick={() => {
                        setDescription(group.description ?? "");
                        setDescriptionDivisionId(group.id);
                      }}
                    >
                      {t("edit_division_description", "Edit description")}
                    </Button>
                    <Tabs defaultValue={isTeams ? "teams" : "players"}>
                      <Tabs.List>
                        {isTeams ? (
                          <Tabs.Tab value="teams">
                            {t("teams_title", "Teams")}
                          </Tabs.Tab>
                        ) : (
                          <Tabs.Tab value="players">
                            {t("players", "Players")}
                          </Tabs.Tab>
                        )}
                        <Tabs.Tab value="trees">
                          {t("trees", "Trees")}
                        </Tabs.Tab>
                      </Tabs.List>

                      {isTeams ? (
                        <Tabs.Panel value="teams" pt="md">
                          <Stack gap="md">
                            <DivisionTimingLine
                              durationMins={group.duration_mins}
                              marginMins={group.margin_mins}
                            />
                            <DivisionTeamsTable
                              tournamentId={tournamentData.id}
                              divisionId={group.id}
                              onBracketsChanged={refreshOpenDivisionBrackets}
                            />
                          </Stack>
                        </Tabs.Panel>
                      ) : (
                        <Tabs.Panel value="players" pt="md">
                          <Stack gap="md">
                            <DivisionTimingLine
                              durationMins={group.duration_mins}
                              marginMins={group.margin_mins}
                            />
                            <DivisionPlayersTable
                              tournamentId={tournamentData.id}
                              divisionId={group.id}
                              divisionName={group.name}
                              divisionPrefix={group.prefix}
                              onBracketsChanged={refreshOpenDivisionBrackets}
                            />
                          </Stack>
                        </Tabs.Panel>
                      )}

                      <Tabs.Panel value="trees" pt="md">
                        <Stack gap="md">
                          <EditTreesControls
                            tournamentId={tournamentData.id}
                            divisionId={group.id}
                          />

                          <SegmentedControl
                            value={viewMode}
                            onChange={(v) => setViewMode(v as ViewMode)}
                            data={[
                              {
                                label: t("booklet", "Booklet"),
                                value: "booklet",
                              },
                              {
                                label: t("poster", "Poster"),
                                value: "poster",
                              },
                            ]}
                          />

                          <Stack gap="sm">
                            {isTeams ? (
                              viewMode === "booklet" ? (
                                <BracketPairsSectionTeams
                                  brackets={bracketsTeams}
                                  pairs={pairsTeams}
                                  formatStyles={DEFAULT_BOOKLET}
                                />
                              ) : (
                                <PosterGroupsSectionTeams
                                  brackets={bracketsTeams}
                                  formatStyles={DEFAULT_POSTER}
                                />
                              )
                            ) : viewMode === "booklet" ? (
                              <BracketPairsSection
                                brackets={brackets}
                                pairs={pairs}
                                formatStyles={DEFAULT_BOOKLET}
                              />
                            ) : (
                              <PosterGroupsSection brackets={brackets} />
                            )}
                          </Stack>
                        </Stack>
                      </Tabs.Panel>
                    </Tabs>
                  </Accordion.Panel>
                </Accordion.Item>
              );
            })}
          </Accordion>
        )}

        {/* BracketExportModal (expanded/collapsed multi-select) — re-enable later */}
      </Stack>
      <Modal
        opened={Boolean(descriptionDivision)}
        onClose={() => {
          if (!savingDescription) setDescriptionDivisionId(null);
        }}
        title={t("edit_division_description", "Edit description")}
      >
        <form onSubmit={(event) => {
          event.preventDefault();
          void saveDescription();
        }}>
          <TextInput
            label={t("division_description", "Description (optional)")}
            placeholder={t("division_description_example", "e.g. Mudansha and Shodan")}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            disabled={savingDescription}
            data-autofocus
          />
          <ModalFooter
            onCancel={() => setDescriptionDivisionId(null)}
            hideCancel={savingDescription}
            primaryLabel={t("save", "Save")}
            primaryType="submit"
            primaryAction="save"
            primaryLoading={savingDescription}
          />
        </form>
      </Modal>
    </TournamentLayout>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "en", ["common"])),
  },
});
