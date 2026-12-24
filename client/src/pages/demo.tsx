import { Anchor, Button, Stack, Text } from "@mantine/core";
import { showNotification } from "@mantine/notifications";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { useRouter } from "next/router";
import { useState } from "react";

import { GuestEntryShell } from "../components/layout/guest_entry";
import { ErrorAlert } from "../components/utils/error_alert";
import { ClientOnly } from "../components/utils/react";
import { HCaptchaInput } from "../components/utils/util";
import { useAuth } from "../context/AuthContext";
import { getErrorDetail } from "../services/adapter";
import { registerDemoUser } from "../services/user";
import { newDemoCredentials } from "../utils/demo_account";

export default function DemoPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { registerUser, deleteCurrentUser } = useAuth();
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const startDemo = async () => {
    setErrorMessage(null);
    setBusy(true);
    const { email, password } = newDemoCredentials();
    let created = false;
    try {
      await registerUser(email, password, t("demo_user_name", "Demo organizer"));
      created = true;
      await registerDemoUser(captchaToken);
      showNotification({
        color: "green",
        title: t("demo_start_success_title", "Demo ready"),
        icon: <IconCheck />,
        message: t(
          "demo_start_success_message",
          "This account and its sample tournament last about 30 minutes.",
        ),
      });
      await router.push("/tournaments");
    } catch (error) {
      if (created) {
        try {
          await deleteCurrentUser();
        } catch {
          // Best-effort cleanup of the throwaway Firebase user.
        }
      }
      setErrorMessage(
        getErrorDetail(error) ??
          t("demo_error_message", "Could not start a demo. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <GuestEntryShell
      title={t("demo_page_title", "Try a demo")}
      description={t(
        "demo_page_description",
        "Creates a temporary organizer account with a sample tournament. It is removed after about 30 minutes.",
      )}
    >
      <Stack gap="md">
        {errorMessage && (
          <ErrorAlert
            title={t("demo_error_title", "Demo failed")}
            message={errorMessage}
          />
        )}
        <ClientOnly>
          <HCaptchaInput
            siteKey={process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY}
            setCaptchaToken={setCaptchaToken}
          />
        </ClientOnly>
        <Button size="md" fullWidth loading={busy} onClick={() => void startDemo()}>
          {t("start_demo_button", "Start demo")}
        </Button>
        <Text size="sm" c="dimmed" ta="center">
          {t("demo_have_account", "Already have an account?")}{" "}
          <Anchor
            component="button"
            type="button"
            size="sm"
            onClick={() => router.push("/login")}
          >
            {t("sign_in_title")}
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
