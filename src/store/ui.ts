import { create } from "zustand";
import type { AIAction } from "../lib/ipc";

type View = "history" | "settings";

interface AIState {
  clipId: string | null;
  action: AIAction | null;
  result: string;
  isStreaming: boolean;
}

interface UIState {
  view: View;
  activeClipId: string | null;
  showActionMenu: boolean;
  ai: AIState;

  setView: (view: View) => void;
  setActiveClipId: (id: string | null) => void;
  setShowActionMenu: (show: boolean) => void;

  // AI streaming state
  startStreaming: (clipId: string, action: AIAction) => void;
  appendDelta: (clipId: string, delta: string) => void;
  finishStreaming: (clipId: string) => void;
  clearAI: () => void;
}

const initialAI: AIState = {
  clipId: null,
  action: null,
  result: "",
  isStreaming: false,
};

export const useUIStore = create<UIState>((set) => ({
  view: "history",
  activeClipId: null,
  showActionMenu: false,
  ai: initialAI,

  setView: (view) => set({ view }),
  setActiveClipId: (activeClipId) => set({ activeClipId }),
  setShowActionMenu: (showActionMenu) => set({ showActionMenu }),

  startStreaming: (clipId, action) =>
    set({ ai: { clipId, action, result: "", isStreaming: true } }),

  appendDelta: (clipId, delta) =>
    set((state) => {
      if (state.ai.clipId !== clipId) return state;
      return { ai: { ...state.ai, result: state.ai.result + delta } };
    }),

  finishStreaming: (clipId) =>
    set((state) => {
      if (state.ai.clipId !== clipId) return state;
      return { ai: { ...state.ai, isStreaming: false } };
    }),

  clearAI: () => set({ ai: initialAI }),
}));
