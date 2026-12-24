import { Group, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

import { PageHelpButton } from "./page_help";

export function PageHeader({
  title,
  description,
  actions,
  compact = false,
}: {
  title: ReactNode;
  description: ReactNode;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <Group
      justify="space-between"
      align="flex-end"
      wrap="wrap"
      gap={compact ? "0.4rem" : "md"}
    >
      <Stack
        gap={compact ? 2 : 4}
        style={{ flex: compact ? "1 1 14rem" : "1 1 16rem", minWidth: 0 }}
      >
        <Title
          order={2}
          fz={compact ? "var(--tournament-title-size, 1rem)" : undefined}
          fw={compact ? 750 : undefined}
          lh={compact ? 1.25 : undefined}
          style={compact ? { overflowWrap: "anywhere" } : undefined}
        >
          {title}
        </Title>
        <Text
          fz={compact ? "var(--tournament-detail-size, 0.8125rem)" : "sm"}
          c={compact ? "var(--tournament-muted, var(--mantine-color-dimmed))" : "dimmed"}
          lh={compact ? 1.45 : undefined}
          maw={compact ? "36rem" : 560}
        >
          {description}
        </Text>
      </Stack>
      {compact ? (
        actions
      ) : (
        <Group gap="sm" justify="flex-end" w={actions ? { base: "100%", xs: "auto" } : undefined}>
          {actions}
          <PageHelpButton />
        </Group>
      )}
    </Group>
  );
}
