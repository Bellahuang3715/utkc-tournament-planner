import { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Stack,
  MultiSelect,
} from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { getErrorDetail, requestSucceeded } from "../../services/adapter";
import { addPlayersToDivision, fetchDivisionPlayers } from "../../services/division";
import type { DivisionPlayer } from "../../interfaces/division";
import type { Player } from "../../interfaces/player";
import { WarningAlert } from "../utils/warning_alert";
import ModalFooter from "./modal_footer";

interface AddPlayersToDivisionModalProps {
  opened: boolean;
  onClose: () => void;
  tournamentId: number;
  divisionId: number;
  divisionName: string;
  divisionPrefix?: string | null;
  divisionPlayers: DivisionPlayer[];
  availableToAdd: Player[];
  onChangeRosterAndBrackets: (nextPlayerIds: number[]) => Promise<boolean>;
  onSuccess: () => void;
}

export default function AddPlayersToDivisionModal({
  opened,
  onClose,
  divisionId,
  divisionPrefix,
  divisionPlayers,
  availableToAdd,
  onChangeRosterAndBrackets,
  onSuccess,
}: AddPlayersToDivisionModalProps) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [selectedExistingIds, setSelectedExistingIds] = useState<string[]>([]);
  const [formWarning, setFormWarning] = useState<string | null>(null);

  const hasPrefix = Boolean((divisionPrefix ?? "").trim());

  const existingOptions = useMemo(
    () =>
      availableToAdd.map((p) => ({
        value: String(p.id),
        label: `${p.name ?? ""} (${p.club ?? "-"})`,
      })),
    [availableToAdd],
  );

  const handleAddExisting = async () => {
    const ids = selectedExistingIds.map((x) => Number(x)).filter(Number.isFinite);
    if (ids.length === 0) {
      return;
    }
    setAdding(true);
    setFormWarning(null);
    try {
      const nextIds = [...divisionPlayers.map((p) => p.id), ...ids];
      const applied = await onChangeRosterAndBrackets(nextIds);
      if (!applied) return;
      const res = await addPlayersToDivision(divisionId, ids);
      if (!res || !requestSucceeded(res)) {
        setFormWarning(
          getErrorDetail(res) ??
            t(
              "add_players_conflict",
              "One or more selected players cannot be added to this division.",
            ),
        );
        return;
      }
      if (hasPrefix) {
        const listed = await fetchDivisionPlayers(divisionId);
        const attached = listed?.data?.players ?? [];
        const missingCodes = ids.filter((id) => {
          const player = attached.find((row: { id: number; code?: string | null }) => row.id === id);
          return !(player?.code ?? "").trim();
        });
        if (missingCodes.length > 0) {
          setFormWarning(
            t(
              "add_players_code_error",
              "Players were added, but player codes were not assigned. Please try again.",
            ),
          );
          onSuccess();
          return;
        }
      }
      onSuccess();
      onClose();
      setSelectedExistingIds([]);
    } finally {
      setAdding(false);
    }
  };

  const canAddExisting = selectedExistingIds.length > 0 && !adding;

  return (
    <Modal
      opened={opened}
      onClose={() => {
        setFormWarning(null);
        onClose();
      }}
      closeOnClickOutside={false}
      centered
      title={t("add_players_to_division", "Add players to division")}
      size="md"
    >
      <Stack gap="md">
        {formWarning ? <WarningAlert>{formWarning}</WarningAlert> : null}
        {availableToAdd.length === 0 ? (
          <Alert
            variant="light"
            color="gray"
            icon={<IconInfoCircle size={16} />}
          >
            {t(
              "no_available_players_to_add",
              "There are no additional players to add to this division.",
            )}
          </Alert>
        ) : (
          <>
            <MultiSelect
              label={t("select_players", "Select players")}
              placeholder={t("search_players", "Search or select…")}
              data={existingOptions}
              value={selectedExistingIds}
              onChange={(next) => {
                setFormWarning(null);
                setSelectedExistingIds(next);
              }}
              searchable
              clearable
            />
            <ModalFooter
              onCancel={onClose}
              primaryAction="add"
              primaryLabel={t("add_selected", "Add selected")}
              primaryDisabled={!canAddExisting}
              primaryLoading={adding}
              onPrimary={() => void handleAddExisting()}
            />
          </>
        )}
      </Stack>
    </Modal>
  );
}
