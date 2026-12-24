import { useEffect, useState } from "react";
import { Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "next-i18next/pages";
import ModalFooter from "./modal_footer";

/** Expanded-only export prompt. Collapsed Excel export is not offered. */
export default function BracketExportModal({
  opened,
  divisionName,
  onClose,
  onConfirm,
}: {
  opened: boolean;
  divisionName: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (opened) {
      setBusy(false);
    }
  }, [opened]);

  const handleExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("export_brackets_title", "Export brackets")}
      centered
      closeOnClickOutside={false}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t(
            "export_brackets_expanded_prompt",
            "Download expanded brackets for {{name}}.",
            { name: divisionName },
          )}
        </Text>
        <ModalFooter
          onCancel={onClose}
          primaryLabel={t("download", "Download")}
          primaryDisabled={busy}
          primaryLoading={busy}
          onPrimary={() => void handleExport()}
        />
      </Stack>
    </Modal>
  );
}
