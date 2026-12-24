import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { ComponentType } from "react";
import { useTranslation } from "next-i18next/pages";
import { SWRResponse } from "swr";
import {
  MantineReactTable,
  useMantineReactTable,
  type MRT_ColumnDef,
  type MRT_Row,
} from "mantine-react-table-open";
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconDownload,
  IconListDetails,
  IconPencil,
  IconPlus,
  IconTrash,
  IconUsersGroup,
} from "@tabler/icons-react";
import { mkConfig, generateCsv, download } from "export-to-csv";

import {
  editIconAction,
  removeIconAction,
  addAction,
} from "../buttons/action_styles";
import { TeamInterface } from "../../interfaces/team";
import { TournamentMinimal } from "../../interfaces/tournament";
import { deleteTeam } from "../../services/team";
import { categoryChipBackground, chipTextColor } from "../../utils/chipStyle";
import { showErrorNotification } from "../utils/error_notification";
import CategoryConfigModal from "../modals/category_config_modal";
import TeamModal from "../modals/team_modal";
import { EmptyRoster } from "../no_content/empty_table_info";
import RequestErrorAlert from "../utils/error_alert";
import { TableSkeletonSingleColumn } from "../utils/skeletons";
import {
  RosterActions,
  RosterSelectionAction,
  rosterTableInitialState,
  rosterTablePresentation,
} from "./roster_actions";

const GenerateBracketsButtonTeams = dynamic(() =>
  import("../modals/bracket_create_modal").then(
    (mod) =>
      mod.GenerateBracketsButtonTeams as unknown as ComponentType<{ table: unknown }>,
  ),
);

export default function TeamsTable({
  tournamentData,
  swrTeamsResponse,
  teams,
}: {
  tournamentData: TournamentMinimal;
  swrTeamsResponse: SWRResponse;
  teams: TeamInterface[];
}) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<TeamInterface | undefined>(
    undefined,
  );

  const csvConfig = mkConfig({
    fieldSeparator: ",",
    decimalSeparator: ".",
    useKeysAsHeaders: true,
  });

  const formatPosition = (position?: string | null) => {
    if (!position) return null;
    return position.charAt(0) + position.slice(1).toLowerCase();
  };

  const memberLabel = (player: NonNullable<TeamInterface["players"]>[number]) => {
    const name = player?.name?.trim();
    if (!name) return null;
    const abbrev = player.club_abbreviation?.trim();
    const withClub = abbrev ? `${name} (${abbrev})` : name;
    const position = formatPosition(player.position);
    return position ? `${withClub} - ${position}` : withClub;
  };

  const memberLabels = (team: TeamInterface) =>
    (team.players ?? [])
      .map(memberLabel)
      .filter((label): label is string => Boolean(label));

  const handleExportAll = () => {
    const rows = teams.map((team) => ({
      id: team.id,
      code: team.code,
      club: team.club,
      members: memberLabels(team).join(", "),
      category: team.category,
      created: team.created,
      wins: team.wins,
    }));
    const csv = generateCsv(csvConfig)(rows as any);
    download(csvConfig)(csv);
  };

  const handleDeleteRows = async (rows: MRT_Row<TeamInterface>[]) => {
    if (!rows.length) return;
    const ok = window.confirm(
      t(
        "confirm_remove_teams",
        "Are you sure you want to remove the selected team(s)?",
      ),
    );
    if (!ok) return;
    try {
      await Promise.all(
        rows.map((row) => deleteTeam(tournamentData.id, row.original.id)),
      );
      await swrTeamsResponse.mutate();
    } catch {
      showErrorNotification("Could not delete the selected teams. Please try again.");
    }
  };

  const openCreate = () => {
    setEditingTeam(undefined);
    setModalOpen(true);
  };

  const openEdit = (team: TeamInterface) => {
    setEditingTeam(team);
    setModalOpen(true);
  };

  const columns = useMemo<MRT_ColumnDef<TeamInterface>[]>(() => {
    const categoryFilterOptions = [
      ...new Set(teams.map((x) => x.category).filter(Boolean)),
    ].sort() as string[];

    return [
      {
        accessorKey: "code",
        header: t("name_table_header", "Name"),
        filterVariant: "text",
        Cell: ({ cell }) => (
          <Text fw={600} size="sm">
            {cell.getValue<string>()}
          </Text>
        ),
      },
      {
        accessorKey: "club",
        header: t("team_clubs_label", "Clubs"),
        enableSorting: false,
        filterVariant: "text",
        Cell: ({ cell }) => cell.getValue<string | null>() || "—",
      },
      {
        id: "members",
        header: t("members_table_header", "Members"),
        enableSorting: false,
        filterVariant: "text",
        accessorFn: (row) => memberLabels(row).join(" "),
        Cell: ({ row }) => {
          const players = row.original.players ?? [];
          if (!players.length) return "—";
          return (
            <Stack gap={2}>
              {players.map((player) => {
                const label = memberLabel(player);
                if (!label) return null;
                return (
                  <Text key={player.id} size="sm" lh={1.35}>
                    {label}
                  </Text>
                );
              })}
            </Stack>
          );
        },
      },
      {
        accessorKey: "category",
        header: t("category_table_header", "Category"),
        enableSorting: false,
        filterVariant: "multi-select",
        mantineFilterMultiSelectProps: {
          data: categoryFilterOptions,
        },
        // OR across selected categories (row matches if its category is any of them).
        filterFn: (row, columnId, filterValue: string[]) => {
          if (!filterValue?.length) return true;
          const value = row.getValue<unknown>(columnId);
          return filterValue.includes(value as string);
        },
        Cell: ({ row }) => {
          const label = row.original.category ?? "";
          const bg = categoryChipBackground(
            row.original.category_color,
            label,
          );
          return (
            <Badge
              style={{
                backgroundColor: bg,
                color: chipTextColor(bg),
              }}
            >
              {label}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: t("actions_header", "Actions"),
        enableColumnFilter: false,
        enableSorting: false,
        size: 100,
        Cell: ({ row }) => (
          <Group gap={4} wrap="nowrap">
            <Tooltip label={t("edit_team_button", "Edit")}>
              <ActionIcon
                {...editIconAction}
                aria-label={t("edit_team_button", "Edit")}
                onClick={() => openEdit(row.original)}
              >
                <IconPencil size={18} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t("delete_button", "Delete")}>
              <ActionIcon
                {...removeIconAction}
                aria-label={t("delete_button", "Delete")}
                onClick={() => void handleDeleteRows([row])}
              >
                <IconTrash size={18} />
              </ActionIcon>
            </Tooltip>
          </Group>
        ),
      },
    ];
  }, [t, teams]);

  const table = useMantineReactTable({
    ...rosterTablePresentation,
    columns,
    data: teams,
    getRowId: (row) => String(row.id),
    enableRowSelection: true,
    selectAllMode: "all",
    enableColumnFilters: true,
    enableSorting: true,
    enablePagination: true,
    enableColumnOrdering: false,
    enableColumnPinning: true,
    initialState: {
      ...rosterTableInitialState,
      showColumnFilters: false,
    },
    renderTopToolbarCustomActions: ({ table: tableInstance }) => {
      const selected = tableInstance.getSelectedRowModel().rows;
      return (
        <RosterActions>
          <Button
            {...addAction}
            leftSection={<IconPlus size={16} />}
            onClick={openCreate}
          >
            {t("add_team_button", "Add team")}
          </Button>
          <Button
            leftSection={<IconListDetails size={16} />}
            variant="outline"
            onClick={() => setCategoriesModalOpen(true)}
          >
            {t("manage_teams_categories", "Manage Teams Categories")}
          </Button>
          <RosterSelectionAction
            showIcon
            disabled={!selected.length}
            onClick={async () => {
              await handleDeleteRows(selected);
              tableInstance.resetRowSelection();
            }}
          >
            {t("delete_selected", "Delete selected")}
          </RosterSelectionAction>
        </RosterActions>
      );
    },
    renderBottomToolbarCustomActions: ({ table: tableInstance }) => (
      <Group gap="md" p="xs" wrap="wrap">
        <Button
          leftSection={<IconDownload size={16} />}
          variant="light"
          onClick={handleExportAll}
        >
          {t("export_all_data", "Export All Data")}
        </Button>
        <GenerateBracketsButtonTeams table={tableInstance} />
      </Group>
    ),
  });

  if (swrTeamsResponse.error) {
    return <RequestErrorAlert error={swrTeamsResponse.error} />;
  }

  if (swrTeamsResponse.isLoading) {
    return <TableSkeletonSingleColumn />;
  }

  return (
    <>
      <TeamModal
        team={editingTeam}
        tournament_id={tournamentData.id}
        swrTeamsResponse={swrTeamsResponse}
        opened={modalOpen}
        setOpened={setModalOpen}
      />
      <CategoryConfigModal
        tournament_id={tournamentData.id}
        opened={categoriesModalOpen}
        onClose={() => setCategoriesModalOpen(false)}
        onSaved={() => swrTeamsResponse.mutate()}
      />
      {teams.length === 0 ? (
        <Stack gap="md">
          <RosterActions>
            <Button {...addAction} leftSection={<IconPlus size={16} />} onClick={openCreate}>
              {t("add_team_button", "Add team")}
            </Button>
            <Button
              leftSection={<IconListDetails size={16} />}
              variant="outline"
              onClick={() => setCategoriesModalOpen(true)}
            >
              {t("manage_teams_categories", "Manage Teams Categories")}
            </Button>
          </RosterActions>
          <EmptyRoster
            icon={<IconUsersGroup size={22} stroke={1.5} />}
            title={t("no_teams_title", "No teams yet")}
            description={t(
              "no_teams_description",
              "Add teams to this tournament to get started.",
            )}
          />
        </Stack>
      ) : (
        <MantineReactTable table={table} />
      )}
    </>
  );
}
