import { create } from "zustand";

interface SettingsState {
  hotkey: string;
  historyLimit: number;
  language: "en" | "vi";
  theme: "system" | "light" | "dark";
  hasApiKey: boolean;
  setHotkey: (hotkey: string) => void;
  setHistoryLimit: (limit: number) => void;
  setLanguage: (lang: "en" | "vi") => void;
  setTheme: (theme: "system" | "light" | "dark") => void;
  setHasApiKey: (has: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  hotkey: "Ctrl+Shift+V",
  historyLimit: 5000,
  language: "en",
  theme: "system",
  hasApiKey: false,

  setHotkey: (hotkey) => set({ hotkey }),
  setHistoryLimit: (historyLimit) => set({ historyLimit }),
  setLanguage: (language) => set({ language }),
  setTheme: (theme) => set({ theme }),
  setHasApiKey: (hasApiKey) => set({ hasApiKey }),
}));
