import { Button, Container, Paper, Stack, Text, Title } from "@mantine/core";
import { showNotification } from "@mantine/notifications";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { useRouter } from "next/router";
import { useState } from "react";

import { useAuth } from "../../context/AuthContext";
import { getErrorDetail } from "../../services/adapter";

export default function VerifyEmail() {
  const { t } = useTranslation();
  const { user, logout, sendVerificationEmail, refreshUser } = useAuth();
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);

  return (
    <Container size={460} my={80}>
      <Title order={2} ta="center">
        {t("verify_email_title", "Verify your email")}
      </Title>
      <Text c="dimmed" size="sm" ta="center" mt="sm">
        {t(
          "verify_email_description",
          "We sent a verification link to {{email}}. Open it, then continue here.",
          { email: user?.email ?? "" },
        )}
      </Text>
      <Paper withBorder shadow="md" p={30} radius="md" mt="xl">
        <Stack gap="sm">
          <Button
            fullWidth
            loading={checking}
            onClick={async () => {
              setChecking(true);
              try {
                const refreshed = await refreshUser();
                if (refreshed?.emailVerified) {
                  return;
                }
                showNotification({
                  color: "yellow",
                  title: t("verify_email_still_unverified_title", "Not verified yet"),
                  message: t(
                    "verify_email_still_unverified",
                    "We still don't see a verified address. Check your inbox and try again.",
                  ),
                });
              } finally {
                setChecking(false);
              }
            }}
          >
            {t("verify_email_continue", "I have verified my email")}
          </Button>
          <Button
            fullWidth
            variant="default"
            loading={sending}
            onClick={async () => {
              setSending(true);
              try {
                await sendVerificationEmail();
                showNotification({
                  color: "green",
                  title: t("verify_email_resend_success_title", "Email sent"),
                  icon: <IconCheck />,
                  message: t(
                    "verify_email_resend_success",
                    "Check your inbox for a new verification link.",
                  ),
                });
              } catch (error) {
                showNotification({
                  color: "red",
                  title: t("verify_email_resend_error_title", "Could not send email"),
                  message:
                    getErrorDetail(error) ??
                    t("verify_email_resend_error", "Please wait a moment and try again."),
                });
              } finally {
                setSending(false);
              }
            }}
          >
            {t("verify_email_resend", "Resend verification email")}
          </Button>
          <Button
            fullWidth
            variant="subtle"
            color="gray"
            type="button"
            onClick={() => logout(t, router)}
          >
            {t("finish_signup_switch_account", "Use a different account")}
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}
