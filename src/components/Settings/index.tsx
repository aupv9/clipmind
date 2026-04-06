import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ipc } from "../../lib/ipc";
import { useSettingsStore } from "../../store/settings";
import APIKeyInput from "./APIKeyInput";
import HotkeyConfig from "./HotkeyConfig";

export default function Settings() {
  const { t, i18n } = useTranslation();
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const historyLimit = useSettingsStore((s) => s.historyLimit);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setHistoryLimit = useSettingsStore((s) => s.setHistoryLimit);
  const setHasApiKey = useSettingsStore((s) => s.setHasApiKey);

  // Load settings on mount
  useEffect(() => {
    ipc.hasApiKey().then(setHasApiKey).catch(() => {});
    ipc.getSetting("language").then((v) => {
      if (v) {
        const lang = JSON.parse(v) as "en" | "vi";
        setLanguage(lang);
        i18n.changeLanguage(lang);
      }
    }).catch(() => {});
    ipc.getSetting("history_limit").then((v) => {
      if (v) setHistoryLimit(parseInt(JSON.parse(v), 10));
    }).catch(() => {});
    ipc.getSetting("theme").then((v) => {
      if (v) setTheme(JSON.parse(v) as "system" | "light" | "dark");
    }).catch(() => {});
  }, [setHasApiKey, setLanguage, setHistoryLimit, setTheme, i18n]);

  async function handleLanguageChange(lang: "en" | "vi") {
    await ipc.setSetting("language", JSON.stringify(lang));
    setLanguage(lang);
    i18n.changeLanguage(lang);
  }

  async function handleThemeChange(t: "system" | "light" | "dark") {
    await ipc.setSetting("theme", JSON.stringify(t));
    setTheme(t);
    // Apply theme class to document root
    document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));
  }

  return (
    <div className="p-6 max-w-lg space-y-8">
      <h1 className="text-lg font-semibold">{t("settings.title")}</h1>

      <APIKeyInput />
      <HotkeyConfig />

      {/* History limit */}
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("settings.history_limit")}</label>
        <input
          type="range"
          min={100}
          max={50000}
          step={100}
          value={historyLimit}
          onChange={async (e) => {
            const v = parseInt(e.target.value, 10);
            setHistoryLimit(v);
            await ipc.setSetting("history_limit", JSON.stringify(v));
          }}
          className="w-full"
        />
        <p className="text-xs text-muted-foreground">
          {t("settings.history_limit_hint", { min: 100, max: 50000 })} — current: {historyLimit.toLocaleString()}
        </p>
      </div>

      {/* Language */}
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("settings.language")}</label>
        <div className="flex gap-2">
          {(["en", "vi"] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => handleLanguageChange(lang)}
              className={`px-4 py-1.5 text-sm rounded border ${language === lang ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {lang === "en" ? "English" : "Tiếng Việt"}
            </button>
          ))}
        </div>
      </div>

      {/* Theme */}
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("settings.theme")}</label>
        <div className="flex gap-2">
          {(["system", "light", "dark"] as const).map((th) => (
            <button
              key={th}
              onClick={() => handleThemeChange(th)}
              className={`px-4 py-1.5 text-sm rounded border ${theme === th ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {t(`settings.theme_${th}`)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
