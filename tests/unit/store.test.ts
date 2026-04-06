import { describe, it, expect, beforeEach } from "vitest";
import { useClipsStore } from "../../src/store/clips";

const mockClip = {
  id: "1",
  content: "hello world",
  clip_type: "text",
  hash: "abc123",
  pinned: false,
  tags: [],
  ai_summary: null,
  created_at: Date.now(),
  used_at: null,
};

describe("clipsStore", () => {
  beforeEach(() => {
    useClipsStore.setState({ clips: [], query: "", isLoading: false });
  });

  it("setClips replaces clip list", () => {
    useClipsStore.getState().setClips([mockClip]);
    expect(useClipsStore.getState().clips).toHaveLength(1);
  });

  it("prependClip adds to front", () => {
    useClipsStore.getState().setClips([mockClip]);
    const newClip = { ...mockClip, id: "2", content: "new" };
    useClipsStore.getState().prependClip(newClip);
    expect(useClipsStore.getState().clips[0].id).toBe("2");
  });

  it("prependClip deduplicates by id", () => {
    useClipsStore.getState().setClips([mockClip]);
    useClipsStore.getState().prependClip(mockClip); // same id
    expect(useClipsStore.getState().clips).toHaveLength(1);
  });

  it("removeClip removes by id", () => {
    useClipsStore.getState().setClips([mockClip]);
    useClipsStore.getState().removeClip("1");
    expect(useClipsStore.getState().clips).toHaveLength(0);
  });
});
