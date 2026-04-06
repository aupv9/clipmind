import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useTranslation } from "react-i18next";
import HistoryPanel from "./components/HistoryPanel";
import Settings from "./components/Settings";
import { useClipsStore } from "./store/clips";
import { useUIStore } from "./store/ui";
import type { Clip } from "./lib/ipc";

export default function App() {
  const { t } = useTranslation();
  const prependClip = useClipsStore((s) => s.prependClip);
  const view = useUIStore((s) => s.view);
  const setView = useUIStore((s) => s.setView);

  // Listen for new clips from clipboard watcher
  useEffect(() => {
    const unlisten = listen<Clip>("clip-new", ({ payload }) => {
      prependClip(payload);
    });
    return () => {
      unlisten.then((f) => f());
    };
  }, [prependClip]);

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* Navigation */}
      <nav className="flex border-b px-4 py-2 gap-2">
        <button
          onClick={() => setView("history")}
          className={`px-3 py-1 rounded text-sm ${view === "history" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          {t("nav.history")}
        </button>
        <button
          onClick={() => setView("settings")}
          className={`px-3 py-1 rounded text-sm ${view === "settings" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          {t("nav.settings")}
        </button>
      </nav>

      {/* Content */}
      <main className="flex-1 overflow-hidden">
        {view === "history" ? <HistoryPanel /> : <Settings />}
      </main>
    </div>
  );
}
