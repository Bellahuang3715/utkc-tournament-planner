import { Anchor, Button, Stack, Text, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { showNotification } from "@mantine/notifications";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useRouter } from "next/router";
import { useState } from "react";

import { GuestEntryShell } from "../components/layout/guest_entry";
import { ErrorAlert } from "../components/utils/error_alert";
import { useAuth } from "../context/AuthContext";

export default function PasswordReset() {
  const router = useRouter();
  const { t } = useTranslation();
  const { sendPasswordReset } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const form = useForm({
    initialValues: { email: "" },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : t("invalid_email_validation"),
    },
  });

  return (
    <GuestEntryShell
      title={t("password_reset_title", "Reset your password")}
      description={t(
        "password_reset_description",
        "Enter the email for your organizer account. We will send a reset link if that account exists.",
      )}
    >
      <Stack gap="md">
        {errorMessage && (
          <ErrorAlert
            title={t("password_reset_error_title", "Could not send reset email")}
            message={errorMessage}
          />
        )}
        {sent ? (
          <Text size="sm" c="dimmed">
            {t(
              "password_reset_success_message",
              "If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.",
            )}
          </Text>
        ) : (
          <form
            onSubmit={form.onSubmit(async (values) => {
              setErrorMessage(null);
              try {
                await sendPasswordReset(values.email);
                setSent(true);
                showNotification({
                  color: "green",
                  title: t("password_reset_success_title", "Reset email sent"),
                  icon: <IconCheck />,
                  message: "",
                });
              } catch {
                setErrorMessage(
                  t(
                    "password_reset_error_message",
                    "Could not send a reset email. Check the address and try again.",
                  ),
                );
              }
            })}
          >
            <Stack gap="md">
              <TextInput
                size="md"
                label={t("email_input_label")}
                placeholder={t("email_input_placeholder")}
                required
                type="email"
                {...form.getInputProps("email")}
              />
              <Button size="md" fullWidth type="submit">
                {t("password_reset_submit", "Send reset link")}
              </Button>
            </Stack>
          </form>
        )}
        <Text c="dimmed" size="sm" ta="center">
          <Anchor
            component="button"
            type="button"
            size="sm"
            onClick={() => router.push("/login")}
          >
            {t("back_to_login_nav")}
          </Anchor>
        </Text>
      </Stack>
    </GuestEntryShell>
  );
}

export const getServerSideProps = async ({ locale = "en" }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale, ["common"])),
  },
});
