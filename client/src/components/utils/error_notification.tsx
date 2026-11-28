import { showNotification } from "@mantine/notifications";
import { IconAlertCircle } from "@tabler/icons-react";

export function showErrorNotification(message: string, title = "Error") {
  showNotification({
    title,
    message,
    color: "red",
    icon: <IconAlertCircle size={18} />,
    autoClose: 10000,
  });
}
