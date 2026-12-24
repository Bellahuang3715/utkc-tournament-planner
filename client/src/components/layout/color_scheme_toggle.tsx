import { ActionIcon, useComputedColorScheme, useMantineColorScheme } from "@mantine/core";
import { IconMoonStars, IconSun } from "@tabler/icons-react";

import classes from "./color_scheme_toggle.module.css";

export function ColorSchemeToggle({ size = 30 }: { size?: number }) {
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme("light", {
    getInitialValueInEffect: true,
  });

  return (
    <ActionIcon
      variant="default"
      onClick={() =>
        setColorScheme(computedColorScheme === "light" ? "dark" : "light")
      }
      size={size}
      aria-label={
        computedColorScheme === "light" ? "Switch to dark mode" : "Switch to light mode"
      }
    >
      <IconSun size={16} className={classes.light} />
      <IconMoonStars size={16} className={classes.dark} />
    </ActionIcon>
  );
}
