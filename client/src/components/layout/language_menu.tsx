import { ActionIcon, Menu } from "@mantine/core";
import { IconCheck, IconLanguage } from "@tabler/icons-react";
import { useTranslation } from "next-i18next/pages";
import { useRouter } from "next/router";

const languageNames: Record<string, string> = {
  en: "English",
  nl: "Nederlands",
  de: "Deutsch",
  es: "Español",
  zh: "中文",
  fr: "Français",
  pt: "Português",
  it: "Italiano",
  ja: "日本語",
  sv: "Svenska",
  el: "Ελληνικά",
};

export function LanguageMenu() {
  const { t } = useTranslation();
  const router = useRouter();
  const label = t("language", "Language");

  function selectLanguage(locale: string) {
    document.cookie = `NEXT_LOCALE=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    const { pathname, query, asPath } = router;
    void router.replace({ pathname, query }, asPath, { locale, scroll: false });
  }

  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon size={30} variant="default" aria-label={label} title={label}>
          <IconLanguage size={18} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown mah="75dvh" style={{ overflowY: "auto" }}>
        {router.locales?.map((locale) => (
          <Menu.Item
            key={locale}
            lang={locale}
            rightSection={router.locale === locale && <IconCheck size={16} />}
            onClick={() => selectLanguage(locale)}
          >
            {languageNames[locale] ?? locale}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
