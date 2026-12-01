import {
  ActionIcon,
  Box,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { showNotification } from '@mantine/notifications';
import { IconBrackets, IconLayoutColumns, IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'next-i18next/pages';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SWRResponse } from 'swr';
import { v4 as uuidv4 } from 'uuid';

import {
  addAction,
  cancelAction,
  removeIconAction,
  saveAction,
} from "../../../components/buttons/action_styles";
import { PageHeader } from '../../../components/layout/page_header';
import { EmptyRoster } from '../../../components/no_content/empty_table_info';
import CourtModal from '../../../components/modals/create_court_modal';
import CourtTimetable, {
  PaletteDragPayload,
  colorForDivision,
} from '../../../components/schedule/CourtTimetable';
import ScorekeeperScheduleView from '../../../components/scorekeeper/ScorekeeperScheduleView';
import { getTournamentIdFromRouter, responseIsValid } from '../../../components/utils/util';
import { useAuth } from '../../../context/AuthContext';
import { Court } from '../../../interfaces/court';
import type {
  ScheduleBlock,
  ScheduleCustomBlock,
  SchedulePlacement,
  TimetableConfig,
} from '../../../interfaces/schedule_timetable';
import {
  getCourts,
  getScheduleTimetable,
  getTournamentById,
  requestSucceeded,
} from '../../../services/adapter';
import { deleteCourt, reorderCourts, updateCourt } from '../../../services/court';
import { fetchScheduleBlocks } from '../../../services/division';
import { stringToColour } from '../../../services/lookups';
import { saveScheduleTimetable } from '../../../services/schedule_timetable';
import { getScorekeeperToken } from '../../../utils/scorekeeper_access';
import {
  SNAP_GRID_MINS,
  autoAssignDivisionBlocks,
  eliminationMatchCount,
  formatScheduleBlockLabel,
  getTimetableConfigKey,
  snapDurationMins,
} from '../../../utils/schedule_timetable';
import TournamentLayout from '../_tournament_layout';

const customBlockInputStyles = {
  label: { fontSize: 'var(--mantine-font-size-xs)' },
  input: { fontSize: 'var(--mantine-font-size-xs)' },
};

const DEFAULT_CONFIG: TimetableConfig = {
  startTime: '09:00',
  endTime: '17:00',
  intervalMins: 5,
};

function loadConfig(tournamentId: number): TimetableConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(getTimetableConfigKey(tournamentId));
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as TimetableConfig;
    return {
      startTime: parsed.startTime ?? DEFAULT_CONFIG.startTime,
      endTime: parsed.endTime ?? DEFAULT_CONFIG.endTime,
      intervalMins: parsed.intervalMins ?? DEFAULT_CONFIG.intervalMins,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveConfig(tournamentId: number, config: TimetableConfig) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(getTimetableConfigKey(tournamentId), JSON.stringify(config));
}

type SavedSchedule = {
  placements: SchedulePlacement[];
  customBlocks: ScheduleCustomBlock[];
};

function parseSavedSchedule(data: any): SavedSchedule {
  const placements: SchedulePlacement[] = (data?.placements ?? []).map((p: any) => ({
    id: String(p.id ?? uuidv4()),
    courtId: Number(p.court_id ?? p.courtId),
    startTime: String(p.start_time ?? p.startTime),
    kind: p.kind === 'custom' ? 'custom' : 'division',
    divisionId: p.division_id ?? p.divisionId,
    bracketId: p.bracket_id ?? p.bracketId,
    label: String(p.label ?? 'Block'),
    durationMins: Number(p.duration_mins ?? p.durationMins ?? 0),
    color: p.color ?? null,
  }));
  const customBlocks: ScheduleCustomBlock[] = (data?.custom_blocks ?? data?.customBlocks ?? []).map(
    (b: any) => ({
      id: String(b.id ?? uuidv4()),
      label: String(b.label ?? 'Custom'),
      durationMins: Number(b.duration_mins ?? b.durationMins ?? 30),
    })
  );
  return { placements, customBlocks };
}

function scheduleFingerprint(schedule: SavedSchedule): string {
  return JSON.stringify(schedule);
}

function TimetableConfigForm({
  tournamentId,
  config,
  setConfig,
}: {
  tournamentId: number;
  config: TimetableConfig;
  setConfig: (c: TimetableConfig) => void;
}) {
  const update = useCallback(
    (updates: Partial<TimetableConfig>) => {
      const next = { ...config, ...updates };
      setConfig(next);
      saveConfig(tournamentId, next);
    },
    [config, tournamentId, setConfig]
  );

  return (
    <Card component="section" withBorder padding="sm" radius="md">
      <Text component="h3" size="sm" fw={600} mb="xs">
        Timetable hours
      </Text>
      <SimpleGrid cols={2} spacing="xs">
        <NumberInput
          size="xs"
          label="Start (hour)"
          min={0}
          max={23}
          value={parseInt(config.startTime.split(':')[0], 10)}
          onChange={(v) => {
            const h = String(Number(v) ?? 0).padStart(2, '0');
            update({ startTime: `${h}:${config.startTime.split(':')[1]}` });
          }}
        />
        <NumberInput
          size="xs"
          label="Start (min)"
          min={0}
          max={59}
          step={5}
          value={parseInt(config.startTime.split(':')[1], 10)}
          onChange={(v) => {
            const m = String(Number(v) ?? 0).padStart(2, '0');
            update({ startTime: `${config.startTime.split(':')[0]}:${m}` });
          }}
        />
        <NumberInput
          size="xs"
          label="End (hour)"
          min={0}
          max={23}
          value={parseInt(config.endTime.split(':')[0], 10)}
          onChange={(v) => {
            const h = String(Number(v) ?? 0).padStart(2, '0');
            update({ endTime: `${h}:${config.endTime.split(':')[1]}` });
          }}
        />
        <NumberInput
          size="xs"
          label="End (min)"
          min={0}
          max={59}
          step={5}
          value={parseInt(config.endTime.split(':')[1], 10)}
          onChange={(v) => {
            const m = String(Number(v) ?? 0).padStart(2, '0');
            update({ endTime: `${config.endTime.split(':')[0]}:${m}` });
          }}
        />
      </SimpleGrid>
    </Card>
  );
}

function ScheduleBlockCard({
  block,
  onDragStart,
}: {
  block: ScheduleBlock;
  onDragStart: (payload: PaletteDragPayload) => void;
}) {
  const color = stringToColour(String(block.divisionId));
  const durationMins = snapDurationMins(block.estimatedMins, SNAP_GRID_MINS);
  const label = formatScheduleBlockLabel(`${block.divisionName} – ${block.bracketName}`, block.kind);
  return (
    <Card
      withBorder
      padding="sm"
      radius="md"
      style={{
        backgroundColor: `var(--mantine-color-${color}-1)`,
        borderColor: `var(--mantine-color-${color}-3)`,
        cursor: 'grab',
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        onDragStart({
          source: 'palette',
          kind: 'division',
          label,
          durationMins,
          divisionId: block.divisionId,
          bracketId: block.bracketId,
          divisionName: block.divisionName,
          bracketName: block.bracketName,
          color: colorForDivision(block.divisionId),
        });
      }}
    >
      <Text size="sm" fw={600}>
        {label}
      </Text>
      <Text size="xs" c="dimmed">
        {durationMins} mins ({eliminationMatchCount(block.numPlayers)} matches)
      </Text>
    </Card>
  );
}

function OrganizerSchedulePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { tournamentData } = getTournamentIdFromRouter();
  const swrCourts = getCourts(tournamentData.id);
  const swrTournament = getTournamentById(tournamentData.id);
  const swrSchedule = getScheduleTimetable(tournamentData.id);

  const courts: Court[] = responseIsValid(swrCourts) ? swrCourts.data?.data ?? [] : [];
  const tournamentStartTime = responseIsValid(swrTournament)
    ? swrTournament.data?.data?.start_time
    : null;

  const scheduleDate = useMemo(() => {
    if (tournamentStartTime) {
      const d = new Date(tournamentStartTime);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    return new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  }, [tournamentStartTime]);

  const [config, setConfigState] = useState<TimetableConfig>(() => loadConfig(tournamentData.id));
  const [placements, setPlacements] = useState<SchedulePlacement[]>([]);
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [customBlocks, setCustomBlocks] = useState<ScheduleCustomBlock[]>([]);
  const [customLabel, setCustomLabel] = useState('Lunch');
  const [customDuration, setCustomDuration] = useState<number>(30);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [scheduleLoaded, setScheduleLoaded] = useState(false);
  const [savedSchedule, setSavedSchedule] = useState<SavedSchedule>({
    placements: [],
    customBlocks: [],
  });
  const [saving, setSaving] = useState(false);
  const [courtToRename, setCourtToRename] = useState<Court | null>(null);
  const [renameCourtName, setRenameCourtName] = useState('');
  const [paletteDrag, setPaletteDrag] = useState<PaletteDragPayload | null>(null);

  useEffect(() => {
    setConfigState(loadConfig(tournamentData.id));
    setConfigLoaded(true);
    setScheduleLoaded(false);
  }, [tournamentData.id]);

  useEffect(() => {
    if (scheduleLoaded || !responseIsValid(swrSchedule)) return;
    const next = parseSavedSchedule(swrSchedule.data?.data);
    setPlacements(next.placements);
    setCustomBlocks(next.customBlocks);
    setSavedSchedule(next);
    setScheduleLoaded(true);
  }, [scheduleLoaded, swrSchedule.data, swrSchedule]);

  useEffect(() => {
    if (!tournamentData.id) return;
    fetchScheduleBlocks(tournamentData.id)
      .then(setBlocks)
      .catch(() => setBlocks([]));
  }, [tournamentData.id]);

  const setConfig = useCallback(
    (c: TimetableConfig) => {
      setConfigState(c);
      if (configLoaded) saveConfig(tournamentData.id, c);
    },
    [tournamentData.id, configLoaded]
  );

  const dirty = useMemo(
    () =>
      scheduleFingerprint({ placements, customBlocks }) !== scheduleFingerprint(savedSchedule),
    [placements, customBlocks, savedSchedule]
  );

  const saveSchedule = useCallback(async () => {
    setSaving(true);
    try {
      const next = { placements, customBlocks };
      const result = await saveScheduleTimetable(tournamentData.id, next);
      if (result && requestSucceeded(result)) {
        setSavedSchedule(next);
        showNotification({
          color: 'green',
          title: 'Schedule saved',
          message: 'Time blocks were saved.',
        });
      }
    } finally {
      setSaving(false);
    }
  }, [customBlocks, placements, tournamentData.id]);

  const cancelScheduleEdits = useCallback(() => {
    const ok = window.confirm(
      t(
        'discard_schedule_changes',
        'You have unsaved changes. Continue anyway?',
      ),
    );
    if (!ok) return;
    setPlacements(savedSchedule.placements);
    setCustomBlocks(savedSchedule.customBlocks);
  }, [savedSchedule, t]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const onRouteStart = (url: string) => {
      if (url === router.asPath) return;
      const ok = window.confirm(
        t(
          'discard_schedule_changes',
          'You have unsaved changes. Continue anyway?',
        ),
      );
      if (!ok) {
        router.events.emit('routeChangeError');
        throw 'Route change aborted.';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    router.events.on('routeChangeStart', onRouteStart);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      router.events.off('routeChangeStart', onRouteStart);
    };
  }, [dirty, router, t]);

  const removePlacement = useCallback((id: string) => {
    setPlacements((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleAutoAssignCourts = useCallback(() => {
    if (courts.length === 0 || blocks.length === 0) return;

    const courtsReady = window.confirm(
      t(
        'auto_assign_courts_ready_confirm',
        'You currently have {{count}} court(s). Have you finished adding all courts?\n\nAuto-assign will only use the courts that exist now.',
        { count: courts.length },
      ),
    );
    if (!courtsReady) return;

    const hasExistingDivision = placements.some((p) => p.kind === 'division');
    if (hasExistingDivision) {
      const ok = window.confirm(
        t(
          'auto_assign_courts_confirm',
          'This will clear and reassign all division blocks. Custom blocks stay put.',
        ),
      );
      if (!ok) return;
    }

    const customPlacements = placements.filter((p) => p.kind === 'custom');
    const { assigned, unplaced } = autoAssignDivisionBlocks({
      blocks,
      courtIds: courts.map((c) => c.id),
      config,
      scheduleDate,
      fixedPlacements: customPlacements.map((p) => ({
        id: p.id,
        courtId: p.courtId,
        startTime: p.startTime,
        durationMins: p.durationMins,
      })),
    });

    const divisionPlacements: SchedulePlacement[] = assigned.map((a) => ({
      id: uuidv4(),
      courtId: a.courtId,
      startTime: a.startTime,
      kind: 'division',
      divisionId: a.divisionId,
      bracketId: a.bracketId,
      divisionName: a.divisionName,
      bracketName: a.bracketName,
      label: a.label,
      durationMins: a.durationMins,
      color: colorForDivision(a.divisionId),
    }));

    setPlacements([...customPlacements, ...divisionPlacements]);

    if (unplaced.length > 0) {
      showNotification({
        color: 'orange',
        title: t('auto_assign_partial_title', 'Could not place every group'),
        message: t(
          'auto_assign_partial_message',
          '{{count}} group(s) did not fit in the day window and were left in the sidebar.',
          { count: unplaced.length },
        ),
      });
    } else {
      showNotification({
        color: 'green',
        title: t('auto_assign_success_title', 'Courts assigned'),
        message: t(
          'auto_assign_success_message',
          'All division groups were placed. Review the timetable, then Save.',
        ),
      });
    }
  }, [blocks, config, courts, placements, scheduleDate, t]);

  const moveCourt = useCallback(
    async (courtId: number, direction: -1 | 1) => {
      const index = courts.findIndex((c) => c.id === courtId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= courts.length) return;
      const next = [...courts];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      await reorderCourts(
        tournamentData.id,
        next.map((c) => c.id)
      );
      await swrCourts.mutate();
    },
    [courts, tournamentData.id, swrCourts]
  );

  if (!responseIsValid(swrCourts)) return null;

  const hasCourts = courts.length > 0;

  return (
    <TournamentLayout tournament_id={tournamentData.id}>
      <Stack gap="lg">
        <PageHeader
          title={t('schedule_title', 'Schedule')}
          description={t(
            'schedule_page_subtitle',
            'Set the day and match length, then drag each block to place it onto a court.',
          )}
        />
        <Modal
          opened={courtToRename != null}
          onClose={() => {
            setCourtToRename(null);
            setRenameCourtName('');
          }}
          title={t('rename_court')}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!courtToRename) return;
              const name = renameCourtName.trim();
              if (!name) return;
              await updateCourt(tournamentData.id, courtToRename.id, name);
              await swrCourts.mutate();
              setCourtToRename(null);
              setRenameCourtName('');
            }}
          >
            <TextInput
              label={t('name_input_label')}
              placeholder={t('court_name_input_placeholder')}
              value={renameCourtName}
              onChange={(ev) => setRenameCourtName(ev.currentTarget.value)}
              autoFocus
            />
            <Button {...saveAction} type="submit" fullWidth mt="md">
              {t('save_button')}
            </Button>
          </form>
        </Modal>

        <Group align="flex-start" wrap="nowrap" style={{ alignItems: 'stretch' }}>
          <Box style={{ flex: '1 1 auto', minWidth: 0 }}>
            {!hasCourts && (
              <Stack gap="md">
                <Group>
                  <CourtModal
                    tournamentId={tournamentData.id}
                    swrCourtsResponse={swrCourts as SWRResponse}
                    buttonSize="xs"
                  />
                </Group>
                <EmptyRoster
                  icon={<IconLayoutColumns size={22} stroke={1.5} />}
                  title={t('no_courts_title', 'No courts yet')}
                  description={t(
                    'no_courts_empty_description',
                    'Add a court, then place division groups on the timetable.',
                  )}
                />
              </Stack>
            )}

            {hasCourts && (
              <>
                <Group mb="sm" justify="space-between" align="center">
                  <Text size="sm" c={dirty ? 'orange' : 'dimmed'}>
                    {dirty ? 'Unsaved time block changes' : 'Time blocks are saved'}
                  </Text>
                  <Group gap="xs">
                    <Button
                      {...cancelAction}
                      size="xs"
                      disabled={!dirty || saving}
                      onClick={cancelScheduleEdits}
                    >
                      Cancel
                    </Button>
                    <Button {...saveAction} size="xs" disabled={!dirty} loading={saving} onClick={() => void saveSchedule()}>
                      Save
                    </Button>
                    <Tooltip
                      label={
                        blocks.length === 0
                          ? t(
                              'auto_assign_no_blocks',
                              'Generate brackets first so there are groups to place.',
                            )
                          : t(
                              'auto_assign_courts_hint',
                              'Finish creating all courts, then auto-assign division groups. Custom blocks are not moved.',
                            )
                      }
                    >
                      <span>
                        <Button
                          variant="light"
                          size="xs"
                          disabled={blocks.length === 0}
                          onClick={handleAutoAssignCourts}
                        >
                          {t('auto_assign_courts_button', 'Auto-assign courts')}
                        </Button>
                      </span>
                    </Tooltip>
                    <CourtModal
                      tournamentId={tournamentData.id}
                      swrCourtsResponse={swrCourts as SWRResponse}
                      buttonSize="xs"
                    />
                  </Group>
                </Group>

                <CourtTimetable
                  courts={courts}
                  placements={placements}
                  config={config}
                  scheduleDate={scheduleDate}
                  onPlacementsChange={setPlacements}
                  onRemovePlacement={removePlacement}
                  paletteDrag={paletteDrag}
                  onPaletteDragEnd={() => setPaletteDrag(null)}
                  onRenameCourt={(court) => {
                    setCourtToRename(court);
                    setRenameCourtName(court.name);
                  }}
                  onDeleteCourt={async (court) => {
                    setPlacements((prev) => prev.filter((p) => p.courtId !== court.id));
                    await deleteCourt(tournamentData.id, court.id);
                    await swrCourts.mutate();
                  }}
                  onMoveCourt={moveCourt}
                />
                <Text size="xs" c="dimmed" mt="xs">
                  Drag blocks from the sidebar onto a court. Click a block to set its start/end
                  and color (division color applies to every block in that division). Use ← → in
                  the header to reorder courts. Drag edges to resize. Overlapped timeblocks are not allowed.
                </Text>
              </>
            )}
          </Box>

          <Box
            style={{
              width: 260,
              flexShrink: 0,
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 8,
              padding: 12,
              background: 'var(--mantine-color-default-subtle)',
              maxHeight: '80vh',
              overflow: 'auto',
            }}
          >
            <Stack gap="xs">
              <TimetableConfigForm
                tournamentId={tournamentData.id}
                config={config}
                setConfig={setConfig}
              />
              <Card component="section" withBorder padding="sm" radius="md">
                <Text component="h3" size="sm" fw={600} mb="xs">
                  Custom blocks
                </Text>
                <Group gap="xs" align="end" wrap="nowrap">
                  <TextInput
                    label="Label"
                    styles={customBlockInputStyles}
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.currentTarget.value)}
                    style={{ flex: 1 }}
                  />
                  <NumberInput
                    label="Mins"
                    styles={customBlockInputStyles}
                    min={5}
                    step={5}
                    value={customDuration}
                    onChange={(v) => setCustomDuration(Number(v) ?? 30)}
                    w={90}
                  />
                </Group>
                <Button
                  {...addAction}
                  mt="sm"
                  size="xs"
                  fullWidth
                  onClick={() => {
                    const b: ScheduleCustomBlock = {
                      id: uuidv4(),
                      label: customLabel.trim() ? customLabel.trim() : 'Custom',
                      durationMins: Math.max(5, customDuration || 30),
                    };
                    setCustomBlocks((prev) => [b, ...prev]);
                  }}
                >
                  Add custom block
                </Button>
              </Card>

              {customBlocks.map((b) => (
                <Card
                  key={b.id}
                  withBorder
                  padding="sm"
                  radius="md"
                  style={{ cursor: 'grab' }}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    if ((e.target as HTMLElement).closest('button')) return;
                    e.preventDefault();
                    setPaletteDrag({
                      source: 'palette',
                      kind: 'custom',
                      label: b.label,
                      durationMins: snapDurationMins(b.durationMins, SNAP_GRID_MINS),
                      color: '#e9ecef',
                    });
                  }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <div>
                      <Text size="sm" fw={600} lineClamp={1}>
                        {b.label}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {b.durationMins} mins
                      </Text>
                    </div>
                    <ActionIcon
                      {...removeIconAction}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCustomBlocks((prev) => prev.filter((x) => x.id !== b.id));
                      }}
                    >
                      <IconTrash size={14} />
                    </ActionIcon>
                  </Group>
                </Card>
              ))}

              {blocks
                .filter(
                  (block) =>
                    !placements.some(
                      (p) =>
                        p.kind === 'division' &&
                        p.divisionId === block.divisionId &&
                        p.bracketId === block.bracketId
                    )
                )
                .map((block) => (
                  <ScheduleBlockCard
                    key={`${block.divisionId}-${block.bracketId}`}
                    block={block}
                    onDragStart={setPaletteDrag}
                  />
                ))}

              {blocks.length === 0 && (
                <EmptyRoster
                  icon={<IconBrackets size={22} stroke={1.5} />}
                  title={t('no_divisions_title', 'No divisions yet')}
                  description={t(
                    'no_schedule_blocks_description',
                    'Generate brackets from Players or Teams, then drag groups onto a court.',
                  )}
                />
              )}
              {blocks.length > 0 &&
                blocks.every((block) =>
                  placements.some(
                    (p) =>
                      p.kind === 'division' &&
                      p.divisionId === block.divisionId &&
                      p.bracketId === block.bracketId
                  )
                ) && (
                  <Text size="xs" c="dimmed">
                    Every group is on the schedule. Remove a block to place it again.
                  </Text>
                )}
            </Stack>
          </Box>
        </Group>
      </Stack>
    </TournamentLayout>
  );
}

export default function SchedulePage() {
  const { user } = useAuth();
  const { tournamentData } = getTournamentIdFromRouter();
  const tournamentResponse = getTournamentById(tournamentData.id);
  const roleFromApi = responseIsValid(tournamentResponse)
    ? (tournamentResponse.data.data?.my_role as 'organizer' | 'scorekeeper' | null | undefined)
    : undefined;
  const isScorekeeper =
    roleFromApi === 'scorekeeper' ||
    (roleFromApi == null && !user && Boolean(getScorekeeperToken(tournamentData.id)));

  if (isScorekeeper) {
    return (
      <TournamentLayout tournament_id={tournamentData.id}>
        <ScorekeeperScheduleView tournamentId={tournamentData.id} />
      </TournamentLayout>
    );
  }

  return <OrganizerSchedulePage />;
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
