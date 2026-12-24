import { Box } from "@mantine/core";
import type { ReactNode } from "react";

import { ParticipantBracketFrame } from "../participant/ParticipantUi";

export function ScoreEditorBracketFrame({
  scorekeeper,
  editing,
  children,
}: {
  scorekeeper: boolean;
  editing: boolean;
  children: ReactNode;
}) {
  return scorekeeper ? (
    <ParticipantBracketFrame editing={editing}>{children}</ParticipantBracketFrame>
  ) : (
    <Box style={{ maxWidth: "100%", overflowX: "auto", marginTop: 8 }}>{children}</Box>
  );
}
