import { useTranslation } from "react-i18next";
import { ipc } from "../../lib/ipc";
import { useSettingsStore } from "../../store/settings";

const HOTKEY_OPTIONS = [
  "Ctrl+Shift+V",
  "Ctrl+Alt+V",
  "Super+V",
  "Ctrl+Shift+C",
];

export default function HotkeyConfig() {
  const { t } = useTranslation();
  const hotkey = useSettingsStore((s) => s.hotkey);
  const setHotkey = useSettingsStore((s) => s.setHotkey);

  async function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const value = e.target.value;
    await ipc.setSetting("hotkey", JSON.stringify(value));
    setHotkey(value);
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{t("settings.hotkey")}</label>
      <select
        value={hotkey}
        onChange={handleChange}
        className="w-full rounded border px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
      >
        {HOTKEY_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </div>
  );
}
