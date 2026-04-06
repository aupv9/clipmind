import { invoke } from "@tauri-apps/api/core";

// ─── Types ───────────────────────────────────────────────────────────────────

export type ClipType = "text" | "url" | "email" | "code" | "image_path";

export type AIAction =
  | { type: "TranslateViEn" }
  | { type: "TranslateEnVi" }
  | { type: "Summarize" }
  | { type: "RewriteFormal" }
  | { type: "FixGrammar" }
  | { type: "Custom"; value: string };

export interface Clip {
  id: string;
  content: string;
  clip_type: string;
  hash: string;
  pinned: boolean;
  tags: string[];
  ai_summary: string | null;
  created_at: number;
  used_at: number | null;
}

export interface AIChunk {
  clip_id: string;
  delta: string;
  done: boolean;
}

// ─── IPC Wrappers ─────────────────────────────────────────────────────────────

export const ipc = {
  // Clips
  getClips: (limit: number, offset: number) =>
    invoke<Clip[]>("get_clips", { limit, offset }),

  searchClips: (query: string) =>
    invoke<Clip[]>("search_clips", { query }),

  pinClip: (id: string, pinned: boolean) =>
    invoke<void>("pin_clip", { id, pinned }),

  deleteClip: (id: string) =>
    invoke<void>("delete_clip", { id }),

  // AI
  transformClip: (clipId: string, action: AIAction) =>
    invoke<void>("transform_clip", { clipId, action }),

  // Settings
  getSetting: (key: string) =>
    invoke<string | null>("get_setting", { key }),

  setSetting: (key: string, value: string) =>
    invoke<void>("set_setting", { key, value }),

  setApiKey: (key: string) =>
    invoke<void>("set_api_key", { key }),

  hasApiKey: () =>
    invoke<boolean>("has_api_key"),
};
