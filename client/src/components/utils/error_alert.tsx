import { getErrorDetail } from '../../services/adapter';
import { Alert } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';

export function ErrorAlert({ title, message }: { title: string; message: string }) {
  return (
    <Alert
      icon={<IconAlertCircle size={18} />}
      title={title}
      color="red"
      radius="md"
      variant="light"
      role="alert"
    >
      {message}
    </Alert>
  );
}

export default function RequestErrorAlert({ error }: { error: unknown }) {
  return (
    <ErrorAlert
      title="Error"
      message={getErrorDetail(error) ?? "The request failed. Please try again."}
    />
  );
}
