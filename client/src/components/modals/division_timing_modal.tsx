import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Radio,
  TextInput,
  Checkbox,
  Group,
  Modal,
  NumberInput,
  Paper,
  ScrollArea,
  Stack,
  Table,
  Text,
} from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { showNotification } from "@mantine/notifications";
import { useTranslation } from "next-i18next/pages";
import { mutate } from "swr";
import ModalFooter from "./modal_footer";

import type { Division, DivisionUpdateValues } from "../../interfaces/division";
import type { TournamentSchedulePayload } from "../../interfaces/schedule_timetable";
import { requestSucceeded } from "../../services/adapter";
import { fetchDivisionBrackets } from "../../services/bracket";
import { fetchDivisionPlayers, updateDivision } from "../../services/division";
import { fetchScheduleTimetable } from "../../services/schedule_timetable";
import {
  applyPlacementDurations,
  eliminationMatchCount,
  estimateBlockMins,
  placementDurationsOverlap,
} from "../../utils/schedule_timetable";

type BracketRow = {
  id: number;
  index: number;
  title?: string | null;
  num_players: number;
};

type LengthChange = {
  placementId: string;
  label: string;
  fromMins: number;
  toMins: number;
};

type ConfirmState = {
  durationMins: number;
  marginMins: number;
  changes: LengthChange[];
  overlaps: boolean;
  schedule: TournamentSchedulePayload;
};

function asNumber(value: number | string): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function clockTime(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function bracketLabel(bracket: BracketRow): string {
  const title = bracket.title?.trim();
  return title ? title : `Group ${bracket.index}`;
}

export default function DivisionTimingModal({
  division,
  tournamentId,
  onClose,
  onSaved,
}: {
  division: Division;
  tournamentId: number;
  onClose: () => void;
  onSaved: () => Promise<unknown> | void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(division.name);
  const [description, setDescription] = useState(division.description ?? "");
  const [prefix, setPrefix] = useState(division.prefix ?? "");
  const [hasPlayers, setHasPlayers] = useState<boolean | null>(null);
  const [duration, setDuration] = useState<number | string>(division.duration_mins);
  const [margin, setMargin] = useState<number | string>(division.margin_mins);
  const [brackets, setBrackets] = useState<BracketRow[]>([]);
  const [loadingBrackets, setLoadingBrackets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [pushLater, setPushLater] = useState(false);
  const [updateBlocks, setUpdateBlocks] = useState(false);
  const divisionId = division.id;
  const isTeams = division.division_type === "TEAMS";

  useEffect(() => {
    if (isTeams) return;
    let cancelled = false;
    fetchDivisionPlayers(divisionId)
      .then(({ data }) => {
        if (!cancelled) setHasPlayers(data.players.length > 0);
      })
      .catch(() => {
        if (!cancelled) setHasPlayers(null);
      });
    return () => {
      cancelled = true;
    };
  }, [divisionId, isTeams]);

  useEffect(() => {
    let cancelled = false;
    setLoadingBrackets(true);
    fetchDivisionBrackets(divisionId)
      .then((res) => {
        if (cancelled) return;
        const list = (res.data?.data ?? []) as BracketRow[];
        setBrackets(list);
      })
      .catch(() => {
        if (!cancelled) setBrackets([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBrackets(false);
      });
    return () => {
      cancelled = true;
    };
  }, [divisionId]);

  const durationMins = asNumber(duration);
  const marginMins = asNumber(margin);
  const timingValid =
    durationMins != null && Number.isInteger(durationMins) && durationMins > 0 &&
    marginMins != null && Number.isInteger(marginMins) && marginMins >= 0;

  const previews = useMemo(() => {
    if (durationMins == null || marginMins == null) return [];
    return brackets
      .slice()
      .sort((a, b) => a.index - b.index)
      .map((bracket) => ({
        id: bracket.id,
        label: bracketLabel(bracket),
        count: Number(bracket.num_players ?? 0),
        matches: eliminationMatchCount(Number(bracket.num_players ?? 0)),
        mins: estimateBlockMins(durationMins, marginMins, Number(bracket.num_players ?? 0)),
      }));
  }, [brackets, durationMins, marginMins]);

  const delayedBlocks = useMemo(() => {
    if (!confirm?.overlaps || !updateBlocks || !pushLater) return [];
    const durations = new Map(confirm.changes.map((c) => [c.placementId, c.toMins]));
    const original = confirm.schedule.placements;
    return applyPlacementDurations(original, durations, true).flatMap((block, index) => {
      const previousStart = original[index].startTime;
      return previousStart === block.startTime ? [] : [{ ...block, previousStart }];
    });
  }, [confirm, updateBlocks, pushLater]);

  const close = () => {
    if (saving) return;
    setConfirm(null);
    onClose();
  };

  const persistDivision = async (
    nextDuration: number,
    nextMargin: number,
    scheduleUpdate?: DivisionUpdateValues["schedule_update"],
  ) => {
    const result = await updateDivision(division.id, {
      name: name.trim(),
      description,
      prefix: hasPlayers === false ? prefix || null : division.prefix,
      duration_mins: nextDuration,
      margin_mins: nextMargin,
      division_type: division.division_type,
      schedule_update: scheduleUpdate ?? null,
    });
    return requestSucceeded(result);
  };

  const finish = async (message: string) => {
    setConfirm(null);
    onClose();
    await mutate(`tournaments/${tournamentId}/schedule_timetable`);
    await onSaved();
    showNotification({
      color: "green",
      title: t("division_saved", "Division saved"),
      message,
    });
  };

  const handleSave = async () => {
    if (saving || !name.trim() || !timingValid || durationMins == null || marginMins == null) return;
    setSaving(true);
    try {
      if (durationMins === division.duration_mins && marginMins === division.margin_mins) {
        if (await persistDivision(durationMins, marginMins)) {
          onClose();
          await onSaved();
        }
        return;
      }
      const [bracketRes, schedule] = await Promise.all([
        fetchDivisionBrackets(division.id),
        fetchScheduleTimetable(tournamentId),
      ]);
      if (!schedule) return;

      const freshBrackets = (bracketRes.data?.data ?? []) as BracketRow[];
      setBrackets(freshBrackets);
      const byBracketId = new Map(freshBrackets.map((b) => [Number(b.id), b]));
      const durationById = new Map<string, number>();
      const changes: LengthChange[] = [];

      for (const placement of schedule.placements) {
        if (placement.kind !== "division") continue;
        if (Number(placement.divisionId) !== division.id) continue;
        const bracket = byBracketId.get(Number(placement.bracketId));
        if (!bracket) continue;
        const toMins = estimateBlockMins(
          durationMins,
          marginMins,
          Number(bracket.num_players ?? 0),
        );
        if (toMins <= 0 || toMins === placement.durationMins) continue;
        durationById.set(placement.id, toMins);
        changes.push({
          placementId: placement.id,
          label: placement.label,
          fromMins: placement.durationMins,
          toMins,
        });
      }

      if (changes.length === 0) {
        const ok = await persistDivision(durationMins, marginMins);
        if (!ok) return;
        const placed = schedule.placements.some(
          (placement) =>
            placement.kind === "division" && Number(placement.divisionId) === division.id,
        );
        await finish(
          placed
            ? t(
                "timing_saved_already_matches",
                "Division timing was updated. Placed blocks already match this estimate.",
              )
            : t("timing_saved_division", "Division timing was updated."),
        );
        return;
      }

      setUpdateBlocks(false);
      changes.sort((a, b) => a.label.localeCompare(b.label));
      setPushLater(false);
      setConfirm({
        durationMins,
        marginMins,
        changes,
        overlaps: placementDurationsOverlap(schedule.placements, durationById),
        schedule,
      });
    } catch {
      showNotification({
        color: "red",
        title: t("error", "An error occurred"),
        message: t("timing_load_failed", "Could not check the schedule. Try again."),
      });
    } finally {
      setSaving(false);
    }
  };

  const applyConfirm = async () => {
    if (!confirm || saving) return;
    setSaving(true);
    try {
      const scheduleUpdate = updateBlocks ? {
        placement_ids: confirm.schedule.placements.map((p) => Number(p.id)),
        durations: Object.fromEntries(confirm.changes.map((c) => [c.placementId, c.toMins])),
        push_later: confirm.overlaps && pushLater,
      } : undefined;
      if (!await persistDivision(confirm.durationMins, confirm.marginMins, scheduleUpdate)) return;
      if (!updateBlocks) {
        await finish(t("timing_saved_division_only", "Current schedule kept."));
        return;
      }
      const message =
        confirm.overlaps && pushLater
          ? t(
              "timing_saved_schedule_shifted",
              "Division timing was updated. Block lengths changed, and later blocks on the same court were pushed so nothing overlaps.",
            )
          : confirm.overlaps
            ? t(
                "timing_saved_schedule_overlap",
                "Division timing and block lengths were updated. Overlapping blocks were left for you to fix on the schedule.",
              )
            : t(
                "timing_saved_schedule",
                "Division timing and schedule block lengths were updated. Start times stayed put.",
              );
      await finish(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      opened
      onClose={close}
      title={
        confirm
          ? t("update_schedule_title", "Update schedule?")
          : t("edit_division", "Edit division")
      }
      centered
      closeOnClickOutside={false}
      size="lg"
    >
      {confirm ? (
        <Stack gap="md">
          <Text size="sm">
            {confirm.changes.length === 1
              ? t(
                  "update_schedule_intro_one",
                  "1 group from {{name}} is already on the schedule.",
                  { name: division.name },
                )
              : t(
                  "update_schedule_intro",
                  "{{count}} groups from {{name}} are already on the schedule.",
                  { count: confirm.changes.length, name: division.name },
                )}
          </Text>
          <ScrollArea.Autosize mah={220}>
            <Stack gap={4}>
              {confirm.changes.map((change) => (
                <Text key={change.placementId} size="sm">
                  {change.label}: {change.fromMins} {t("minutes_short", "min")} → {change.toMins}{" "}
                  {t("minutes_short", "min")}
                </Text>
              ))}
            </Stack>
          </ScrollArea.Autosize>
          <Radio.Group
            value={updateBlocks ? "update" : "keep"}
            onChange={(value) => setUpdateBlocks(value === "update")}
          >
            <Stack gap="xs">
              <Radio
                value="keep"
                label="Keep current schedule"
                description="Save division details and keep all placed blocks as they are."
                disabled={saving}
              />
              <Radio
                value="update"
                label="Update scheduled blocks"
                description="Replace the listed block lengths, including any manual adjustments."
                disabled={saving}
              />
            </Stack>
          </Radio.Group>
          {updateBlocks && confirm.overlaps && (
            <Alert
              variant="light"
              color="yellow"
              icon={<IconInfoCircle size={16} />}
            >
              <Stack gap="xs">
                <Text size="sm">
                  {t(
                    "timing_overlap_warning",
                    "Longer blocks overlap the next block on that court.",
                  )}
                </Text>
                <Checkbox
                  disabled={saving}
                  checked={pushLater}
                  onChange={(e) => setPushLater(e.currentTarget.checked)}
                  label={t(
                    "push_later_blocks",
                    "Push later blocks on the same court so nothing overlaps",
                  )}
                />
                {delayedBlocks.map((block) => (
                  <Text size="sm" key={block.id}>
                    {block.label}: {clockTime(block.previousStart)} → {clockTime(block.startTime)}
                  </Text>
                ))}
              </Stack>
            </Alert>
          )}
          <ModalFooter
            onCancel={() => setConfirm(null)}
            cancelLabel={t("back", "Back")}
            primaryAction="save"
            primaryLabel={t("save", "Save")}
            primaryLoading={saving}
            hideCancel={saving}
            onPrimary={() => void applyConfirm()}
          />
        </Stack>
      ) : (
        <form onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}>
          <Stack gap="md">
            <TextInput
              label={t("division_name", "Division name")}
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
              required
              data-autofocus
            />
            <TextInput
              label={t("division_description", "Description (optional)")}
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
            />
            {!isTeams && (
              <TextInput
                label={t("prefix", "Prefix")}
                value={prefix}
                disabled={hasPlayers !== false}
                description={
                  hasPlayers === null
                    ? "The roster must be verified before editing the prefix."
                    : hasPlayers
                      ? "The prefix is locked while players are in this division."
                      : "Optional single letter used for player codes."
                }
                maxLength={1}
                onChange={(event) => setPrefix(event.currentTarget.value.replace(/[^A-Za-z]/g, "").toUpperCase())}
              />
            )}
            <Text fw={600}>{t("edit_timing", "Match timing")}</Text>
            <Group grow>
              <NumberInput
                label={t("duration_minutes", "Duration (minutes)")}
                description={t("duration_hint", "Playing time for each match")}
                min={1}
                step={1}
                allowDecimal={false}
                value={duration}
                onChange={setDuration}
              />
              <NumberInput
                label={t("margin_minutes", "Margin (minutes)")}
                description={t("margin_hint", "Extra minutes after each match")}
                min={0}
                step={1}
                allowDecimal={false}
                value={margin}
                onChange={setMargin}
              />
            </Group>
            <Text size="sm" c="dimmed">
              {isTeams
                ? t(
                    "timing_formula_teams",
                    "Elimination: a group of N teams plays N − 1 matches. Length is (match + margin) × matches, rounded to 10 minutes.",
                  )
                : t(
                    "timing_formula_players",
                    "Elimination: a group of N players plays N − 1 matches. Length is (match + margin) × matches, rounded to 10 minutes.",
                  )}
            </Text>
            {loadingBrackets ? (
              <Text size="sm" c="dimmed">
                {t("loading", "Loading…")}
              </Text>
            ) : previews.length === 0 ? (
              <Text size="sm" c="dimmed">
                {t(
                  "timing_no_groups",
                  "Estimates appear once this division has groups.",
                )}
              </Text>
            ) : (
              <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
                <ScrollArea.Autosize mah={240}>
                  <Table stickyHeader horizontalSpacing="sm" verticalSpacing="xs" fz="sm">
                    <Table.Thead bg="var(--mantine-color-default-hover)">
                      <Table.Tr>
                        <Table.Th>{t("group", "Group")}</Table.Th>
                        <Table.Th ta="right">
                          {isTeams ? t("teams", "Teams") : t("players", "Players")}
                        </Table.Th>
                        <Table.Th ta="right">{t("matches", "Matches")}</Table.Th>
                        <Table.Th ta="right">{t("estimated_time", "Est. time")}</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody style={{ fontVariantNumeric: "tabular-nums" }}>
                      {previews.map((row) => (
                        <Table.Tr key={row.id}>
                          <Table.Td fw={500} style={{ overflowWrap: "anywhere" }}>
                            {row.label}
                          </Table.Td>
                          <Table.Td ta="right">{row.count}</Table.Td>
                          <Table.Td ta="right">{row.matches}</Table.Td>
                          <Table.Td ta="right" fw={600} style={{ whiteSpace: "nowrap" }}>
                            {row.mins} {t("minutes_short", "min")}
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              </Paper>
            )}
            <ModalFooter
              onCancel={close}
              primaryAction="save"
              primaryLabel={t("save", "Save")}
              primaryLoading={saving}
              primaryDisabled={!name.trim() || !timingValid || saving}
              primaryType="submit"
            />
          </Stack>
        </form>
      )}
    </Modal>
  );
}
