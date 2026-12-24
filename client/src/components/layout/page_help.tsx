import { ActionIcon, Popover, Stack, Text } from "@mantine/core";
import { IconQuestionMark } from "@tabler/icons-react";
import { useRouter } from "next/router";

import { pageHelpForPath } from "../../utils/page_help";

export function PageHelpButton({ size = "md" }: { size?: number | "md" | "lg" }) {
  const router = useRouter();
  const help = pageHelpForPath(router.pathname);
  if (!help) return null;

  return (
    <Popover width={280} position="bottom-end" withArrow shadow="md">
      <Popover.Target>
        <ActionIcon
          variant="default"
          radius="xl"
          size={size}
          aria-label="About this page"
        >
          <IconQuestionMark size={16} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap={6}>
          <Text size="sm" fw={600}>
            {help.title}
          </Text>
          <Text size="sm" c="dimmed">
            {help.body}
          </Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
