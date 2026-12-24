import { ActionIcon, Code, Group, Popover, Stack, Text } from "@mantine/core";
import { IconQuestionMark } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";

import { SCORE_LEGEND } from "../scorekeeper/score_legend";

export function ScoreLegendPopover({ scorekeeper }: { scorekeeper: boolean }) {
  const { t } = useTranslation();
  return (
    <Popover width={220} position="bottom-end" withArrow shadow="md">
      <Popover.Target>
        <ActionIcon
          variant="default"
          radius="xl"
          size={scorekeeper ? 44 : "md"}
          aria-label={t("score_legend_aria", "Score legend")}
        >
          <IconQuestionMark size={16} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <Text size="sm" fw={600}>
            {t("score_legend_title", "Score legend")}
          </Text>
          <Text size="xs" c="dimmed">
            {t("score_legend_hint", "Enter letters in the score box:")}
          </Text>
          <Stack gap={6}>
            {SCORE_LEGEND.map((item) => (
              <Group key={item.code} gap="sm" wrap="nowrap">
                <Code w={28} ta="center" fw={700}>
                  {item.code}
                </Code>
                <Text size="sm">{t(item.labelKey, item.labelDefault)}</Text>
              </Group>
            ))}
          </Stack>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
