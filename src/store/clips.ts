import { create } from "zustand";
import type { Clip } from "../lib/ipc";

interface ClipsState {
  clips: Clip[];
  query: string;
  isLoading: boolean;
  setClips: (clips: Clip[]) => void;
  prependClip: (clip: Clip) => void;
  updateClip: (id: string, updates: Partial<Clip>) => void;
  removeClip: (id: string) => void;
  setQuery: (query: string) => void;
  setLoading: (loading: boolean) => void;
}

export const useClipsStore = create<ClipsState>((set) => ({
  clips: [],
  query: "",
  isLoading: false,

  setClips: (clips) => set({ clips }),

  prependClip: (clip) =>
    set((state) => ({
      // Deduplicate by id in case event fires multiple times
      clips: [clip, ...state.clips.filter((c) => c.id !== clip.id)],
    })),

  updateClip: (id, updates) =>
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    })),

  removeClip: (id) =>
    set((state) => ({
      clips: state.clips.filter((c) => c.id !== id),
    })),

  setQuery: (query) => set({ query }),
  setLoading: (isLoading) => set({ isLoading }),
}));
