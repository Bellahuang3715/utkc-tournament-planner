import { showErrorNotification } from "../utils/error_notification";
import { useMemo, useState } from "react";
import { Badge, Button } from "@mantine/core";
import { IconUsersGroup } from "@tabler/icons-react";
import {
  MantineReactTable,
  useMantineReactTable,
  type MRT_ColumnDef,
} from "mantine-react-table-open";
import { useTranslation } from "next-i18next/pages";

import { saveAction } from "../buttons/action_styles";
import { getDivisionTeams, getTeams, getDivisionLock } from "../../services/adapter";
import AddNewTeamModal from "../modals/add_new_team_modal";
import RequestErrorAlert from "../utils/error_alert";
import { WarningAlert } from "../utils/warning_alert";
import { TableSkeletonSingleColumn } from "../utils/skeletons";
import { EmptyRoster } from "../no_content/empty_table_info";
import {
  addTeamsToDivision,
  removeTeamsFromDivision,
} from "../../services/division";
import {
  fetchDivisionBracketsWithTeams,
  postDivisionBracketsTeams,
  replaceDivisionBracketsTeams,
} from "../../services/bracket";
import type { DivisionTeam } from "../../interfaces/division";
import type { BracketWithTeams } from "../../interfaces/bracket";
import {
  assignTeamBrackets,
  MIN_TEAM_BRACKET_SIZE,
  pickClosestSizesTeams,
} from "../utils/seeding_teams";
import { categoryChipBackground, chipTextColor } from "../../utils/chipStyle";
import {
  RosterActions,
  RosterSelectionAction,
  rosterTableInitialState,
  rosterTablePresentation,
} from "./roster_actions";

export default function DivisionTeamsTable({
  tournamentId,
  divisionId,
  onBracketsChanged,
}: {
  tournamentId: number;
  divisionId: number;
  onBracketsChanged?: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [addNewTeamModalOpen, setAddNewTeamModalOpen] = useState(false);

  const swrDivisionTeamsResponse = getDivisionTeams(divisionId);
  const swrAllTeamsResponse = getTeams(tournamentId);
  const swrLock = getDivisionLock(divisionId);
  const locked = Boolean(swrLock.data?.data?.locked);

  const teams: DivisionTeam[] = swrDivisionTeamsResponse.data?.teams ?? [];

  const rawAllTeams = swrAllTeamsResponse.data;
  const allTeams: DivisionTeam[] = Array.isArray(rawAllTeams?.data?.teams)
    ? rawAllTeams.data.teams
    : Array.isArray(rawAllTeams?.teams)
      ? rawAllTeams.teams
      : Array.isArray(rawAllTeams?.data)
        ? rawAllTeams.data
        : [];

  const divisionTeamIds = new Set(teams.map((x) => x.id));
  const availableToAdd = allTeams.filter((team) => !divisionTeamIds.has(team.id));

  const columns = useMemo<MRT_ColumnDef<DivisionTeam>[]>(
    () => [
      { accessorKey: "code", header: t("team_name", "Team name") },
      {
        accessorKey: "category",
        header: t("category_table_header", "Category"),
        Cell: ({ row }) => {
          const label = row.original.category;
          const bg = categoryChipBackground(row.original.category_color, label);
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
        accessorKey: "bias",
        header: t("bias", "Bias"),
        Cell: ({ cell }) => (cell.getValue<boolean>() ? t("yes") : t("no")),
      },
    ],
    [t],
  );

  const onChangeRosterAndBrackets = async (
    nextTeamIds: number[],
    nextTeamsOverride?: DivisionTeam[],
  ) => {
    const currentBracketsRes = await fetchDivisionBracketsWithTeams(divisionId);
    const currentBrackets = (currentBracketsRes.data?.data ?? []) as BracketWithTeams[];
    const currentSizes = currentBrackets.map((b) => Number(b.num_players ?? 0));

    const totalNew = nextTeamIds.length;
    const proposedSizes = pickClosestSizesTeams(currentSizes, totalNew);

    const currentSummary = currentSizes.length
      ? `${currentSizes.length} ${t("brackets", "brackets")}: [${currentSizes.join(", ")}]`
      : t("no_existing_brackets", "No existing brackets (fresh seeding).");

    const proposedSummary = `${proposedSizes.length} ${t("brackets", "brackets")}: [${proposedSizes.join(", ")}]`;

    const ok = window.confirm(
      t(
        "update_division_brackets_confirm_teams",
        "You currently have {{current}}.\nWith {{count}} teams, the new layout will be {{proposed}}.\n\nDo you want to apply this new layout and regenerate all seeding for this division?",
        {
          current: currentSummary,
          proposed: proposedSummary,
          count: totalNew,
        },
      ),
    );
    if (!ok) return false;

    const nextTeams =
      nextTeamsOverride ??
      (() => {
        const teamMetaById = new Map<number, DivisionTeam>();
        for (const x of allTeams) teamMetaById.set(x.id, x);
        return nextTeamIds
          .map((id) => teamMetaById.get(id))
          .filter((x): x is DivisionTeam => !!x);
      })();

    const teamCodes = nextTeams.map((team) => team.code);
    const biasTeamIds = nextTeams.filter((team) => team.bias).map((team) => team.id);
    const seeded = assignTeamBrackets(teamCodes, {
      teamIds: nextTeamIds,
      biasTeamIds: biasTeamIds.length ? biasTeamIds : undefined,
      sizes: proposedSizes,
    });

    await postDivisionBracketsTeams(divisionId, seeded, true);
    await onBracketsChanged?.();
    return true;
  };

  const handleAddNewTeamSuccess = async (
    newTeamId: number,
    newTeam: {
      code: string;
      category: string;
      category_color?: string | null;
      club: string;
      club_id: number | null;
    },
  ) => {
    await addTeamsToDivision(divisionId, [newTeamId]);
    const nextIds = [...divisionTeamIds, newTeamId];
    const nextTeams: DivisionTeam[] = [
      ...teams,
      {
        id: newTeamId,
        code: newTeam.code,
        club_id: newTeam.club_id ?? undefined,
        club: newTeam.club,
        category: newTeam.category,
        category_color: newTeam.category_color ?? undefined,
        bias: false,
      },
    ];
    const applied = await onChangeRosterAndBrackets(nextIds, nextTeams);
    if (!applied) return;
    await swrDivisionTeamsResponse.mutate();
    await swrAllTeamsResponse.mutate();
  };

  const handleAddTeams = async () => {
    if (locked) return;
    if (!availableToAdd.length) {
      showErrorNotification(
        t("no_available_teams_to_add", "There are no additional teams to add to this division."),
      );
      return;
    }

    const names = availableToAdd.map((team) => `${team.code} (${team.category ?? "-"})`).join("\n");
    const ok = window.confirm(
      t(
        "confirm_add_all_teams_division",
        "Add the following teams to this division?\n\n{{names}}",
        { names },
      ),
    );
    if (!ok) return;

    const nextIds = [...divisionTeamIds, ...availableToAdd.map((team) => team.id)];
    const applied = await onChangeRosterAndBrackets(Array.from(nextIds));
    if (!applied) return;

    await addTeamsToDivision(
      divisionId,
      availableToAdd.map((team) => team.id),
    );
    await swrDivisionTeamsResponse.mutate();
  };

  const handleRemoveSelected = async (
    tableInstance: { resetRowSelection: () => void },
    selectedIds: number[],
  ) => {
    if (locked || !selectedIds.length) return;

    const remaining = teams.length - selectedIds.length;
    if (remaining < MIN_TEAM_BRACKET_SIZE) {
      showErrorNotification(
        t(
          "cannot_remove_below_min_teams",
          "A division needs at least {{min}} teams. Removing these would leave {{remaining}}.",
          { min: MIN_TEAM_BRACKET_SIZE, remaining },
        ),
      );
      return;
    }

    if (selectedIds.length > 1) {
      showErrorNotification(
        t(
          "remove_one_team_at_a_time",
          "Please remove one team at a time if you want bracket groups to be minimally adjusted.",
        ),
      );
      return;
    }

    tableInstance.resetRowSelection();

    const removedId = selectedIds[0];
    const nextTeamIds = teams.map((t) => t.id).filter((id) => id !== removedId);

    const bracketsRes = await fetchDivisionBracketsWithTeams(divisionId);
    const brackets = (bracketsRes.data?.data ?? []) as BracketWithTeams[];

    if (brackets.length) {
      const updated = brackets.map((b) => ({
        ...b,
        teams: [...(b.teams ?? [])],
      }));

      const findTeamLoc = (teamId: number) => {
        for (const b of updated) {
          const idx = b.teams.findIndex((slot) => Number(slot.team_id) === teamId);
          if (idx >= 0) return { bracket: b, bracketTeamIndex: idx };
        }
        return null;
      };

      const loc = findTeamLoc(removedId);

      if (loc) {
        const { bracket: sourceBracket, bracketTeamIndex } = loc;
        const sourceSize = sourceBracket.num_players;

        const maxSize = Math.max(...updated.map((b) => b.num_players));
        const largestBrackets = updated
          .filter((b) => b.num_players === maxSize)
          .sort((a, b) => a.index - b.index);
        const largestBracket =
          largestBrackets.find((b) => b.id !== sourceBracket.id) ?? largestBrackets[0] ?? null;

        const isSourceLargest = sourceBracket.num_players === maxSize;
        const shrinkTargetSize = isSourceLargest
          ? sourceSize
          : (largestBracket?.num_players ?? sourceSize);
        if (shrinkTargetSize - 1 < MIN_TEAM_BRACKET_SIZE) {
          const applied = await onChangeRosterAndBrackets(nextTeamIds);
          if (!applied) return;
          await removeTeamsFromDivision(divisionId, selectedIds);
          await swrDivisionTeamsResponse.mutate();
          return;
        }

        if (isSourceLargest) {
          const lastIdx = sourceSize - 1;
          const slots = sourceBracket.teams;
          const removedSlot = slots[bracketTeamIndex];

          if (lastIdx !== bracketTeamIndex) {
            const lastSlot = slots.find((s) => s.bracket_idx === lastIdx);
            if (lastSlot) {
              lastSlot.bracket_idx = removedSlot.bracket_idx;
            }
          }

          sourceBracket.teams = slots
            .filter((s) => s.team_id !== removedId)
            .filter((s) => s.bracket_idx < lastIdx);
          sourceBracket.num_players = sourceSize - 1;
        } else if (largestBracket && largestBracket.num_players > 0) {
          const targetSlots = sourceBracket.teams;
          const removedSlot = targetSlots[bracketTeamIndex];

          sourceBracket.teams = targetSlots.filter((s) => s.team_id !== removedId);

          const largeSize = largestBracket.num_players;
          const lastIdxLarge = largeSize - 1;
          const largeSlots = largestBracket.teams;
          const donor = largeSlots.find((s) => s.bracket_idx === lastIdxLarge);

          if (donor) {
            largestBracket.teams = largeSlots.filter(
              (s) => s.team_id !== donor.team_id,
            );
            largestBracket.num_players = largeSize - 1;

            const moved = { ...donor, bracket_idx: removedSlot.bracket_idx };
            sourceBracket.teams = [...sourceBracket.teams, moved];
          }
        }

        await replaceDivisionBracketsTeams(divisionId, updated);
        await onBracketsChanged?.();
      }
    }

    await removeTeamsFromDivision(divisionId, selectedIds);
    await swrDivisionTeamsResponse.mutate();
  };

  const table = useMantineReactTable({
    ...rosterTablePresentation,
    columns,
    data: teams,
    getRowId: (row) => String(row.id),
    enableRowSelection: true,
    selectAllMode: "all",
    enableStickyHeader: true,
    enableColumnPinning: true,
    enableRowNumbers: true,
    initialState: { ...rosterTableInitialState, showColumnFilters: false },
    renderTopToolbarCustomActions: ({ table: tableInstance }) => {
      const selected = tableInstance
        .getSelectedRowModel()
        .rows.map((r) => r.original.id);
      return (
        <RosterActions>
          <Button
            {...saveAction}
            size="xs"
            onClick={() => setAddNewTeamModalOpen(true)}
            disabled={locked}
          >
            {t("add_new_team", "Add new team")}
          </Button>
          <Button
            {...saveAction}
            size="xs"
            onClick={handleAddTeams}
            disabled={locked}
          >
            {t("add_teams_to_division", "Add teams to division")}
          </Button>
          <RosterSelectionAction
            size="xs"
            onClick={() => void handleRemoveSelected(tableInstance, selected)}
            disabled={locked || !selected.length}
          >
            {t("remove_from_division", "Remove from division")}
          </RosterSelectionAction>
        </RosterActions>
      );
    },
  });

  if (swrDivisionTeamsResponse.error) {
    return <RequestErrorAlert error={swrDivisionTeamsResponse.error} />;
  }
  if (swrDivisionTeamsResponse.isLoading) {
    return <TableSkeletonSingleColumn />;
  }

  if (teams.length === 0) {
    return (
      <>
        {locked && (
          <WarningAlert mb="sm" title={t("division_locked", "Locked")}>
            {t(
              "division_locked_roster_alert",
              "Scorekeeping has started — roster and seeding are locked. Unlock from Scores by clearing all scores.",
            )}
          </WarningAlert>
        )}
        <RosterActions mb="sm" justify="flex-start">
          <Button
            {...saveAction}
            size="sm"
            onClick={() => setAddNewTeamModalOpen(true)}
            disabled={locked}
          >
            {t("add_new_team", "Add new team")}
          </Button>
          <Button
            {...saveAction}
            size="sm"
            onClick={handleAddTeams}
            disabled={locked}
          >
            {t("add_teams_to_division", "Add teams to division")}
          </Button>
        </RosterActions>
        <EmptyRoster
          icon={<IconUsersGroup size={22} stroke={1.5} />}
          title={t("no_teams_in_division_title", "No teams in this division")}
          description={t(
            "no_teams_in_division_description",
            "Add teams to this division to build its bracket.",
          )}
        />
        <AddNewTeamModal
          tournamentId={tournamentId}
          opened={addNewTeamModalOpen}
          onClose={() => setAddNewTeamModalOpen(false)}
          onSuccess={handleAddNewTeamSuccess}
        />
      </>
    );
  }

  return (
    <>
      {locked && (
        <WarningAlert mb="sm" title={t("division_locked", "Locked")}>
          {t(
            "division_locked_roster_alert",
            "Scorekeeping has started — roster and seeding are locked. Unlock from Scores by clearing all scores.",
          )}
        </WarningAlert>
      )}
      <AddNewTeamModal
        tournamentId={tournamentId}
        opened={addNewTeamModalOpen}
        onClose={() => setAddNewTeamModalOpen(false)}
        onSuccess={handleAddNewTeamSuccess}
      />
      <MantineReactTable table={table} />
    </>
  );
}
