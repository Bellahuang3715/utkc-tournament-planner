import { Badge, Button, Group } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";

export function ScoreEditorLockNotice({
  holderName,
  canForceRelease,
  releasing,
  onForceRelease,
}: {
  holderName: string;
  canForceRelease: boolean;
  releasing: boolean;
  onForceRelease: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Group gap="xs" wrap="wrap">
      <Badge color="orange" variant="light" w="fit-content">
        {t("editing_by", "Editing: {{name}}", { name: holderName })}
      </Badge>
      {canForceRelease && (
        <Button
          variant="light"
          color="orange"
          size="xs"
          loading={releasing}
          onClick={onForceRelease}
        >
          {t("force_release_lock", "Release lock")}
        </Button>
      )}
    </Group>
  );
}
