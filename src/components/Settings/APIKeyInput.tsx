import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ipc } from "../../lib/ipc";
import { useSettingsStore } from "../../store/settings";

export default function APIKeyInput() {
  const { t } = useTranslation();
  const hasApiKey = useSettingsStore((s) => s.hasApiKey);
  const setHasApiKey = useSettingsStore((s) => s.setHasApiKey);
  const [key, setKey] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    if (!key.startsWith("sk-ant-")) {
      setError("API key should start with sk-ant-");
      return;
    }
    try {
      await ipc.setApiKey(key);
      setHasApiKey(true);
      setKey("");
      setSaved(true);
      setError("");
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{t("settings.api_key")}</label>
      {hasApiKey && (
        <p className="text-xs text-green-600" data-testid="api-key-status">
          {t("settings.api_key_saved")} ✓
        </p>
      )}
      <div className="flex gap-2">
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={t("settings.api_key_placeholder")}
          className="flex-1 rounded border px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
          data-testid="api-key-input"
        />
        <button
          onClick={handleSave}
          disabled={!key}
          className="px-3 py-1.5 text-sm rounded border hover:bg-muted disabled:opacity-50"
          data-testid="save-api-key"
        >
          {saved ? "✓" : t("settings.api_key_save")}
        </button>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <p className="text-xs text-muted-foreground">{t("settings.api_key_hint")}</p>
    </div>
  );
}
