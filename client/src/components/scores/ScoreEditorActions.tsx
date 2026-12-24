import { Button, Group } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";

import { cancelAction, editAction, saveAction } from "../buttons/action_styles";
import viewClasses from "../layout/tournament_view.module.css";

export function ScoreEditorActions({
  editing,
  saving,
  lockedByOther,
  scorekeeper,
  onCancel,
  onSave,
  onEdit,
}: {
  editing: boolean;
  saving: boolean;
  lockedByOther: boolean;
  scorekeeper: boolean;
  onCancel: () => void;
  onSave: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Group gap="xs" style={{ flexShrink: 0 }}>
      {editing ? (
        <>
          <Button
            {...cancelAction}
            className={scorekeeper ? viewClasses.bracketAction : undefined}
            size="xs"
            disabled={saving}
            onClick={onCancel}
          >
            {t("cancel", "Cancel")}
          </Button>
          <Button
            {...saveAction}
            className={scorekeeper ? viewClasses.bracketAction : undefined}
            size="xs"
            loading={saving}
            onClick={onSave}
          >
            {t("save", "Save")}
          </Button>
        </>
      ) : (
        <Button
          {...editAction}
          className={scorekeeper ? viewClasses.bracketAction : undefined}
          size="xs"
          disabled={lockedByOther}
          onClick={onEdit}
        >
          {t("edit", "Edit")}
        </Button>
      )}
    </Group>
  );
}
