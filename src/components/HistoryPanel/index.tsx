import { useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useTranslation } from "react-i18next";
import { ipc, type Clip } from "../../lib/ipc";
import { useClipsStore } from "../../store/clips";
import { debounce } from "../../lib/utils";
import ClipCard from "./ClipCard";
import ActionMenu from "../ActionMenu";

export default function HistoryPanel() {
  const { t } = useTranslation();
  const clips = useClipsStore((s) => s.clips);
  const query = useClipsStore((s) => s.query);
  const setClips = useClipsStore((s) => s.setClips);
  const setQuery = useClipsStore((s) => s.setQuery);
  const setLoading = useClipsStore((s) => s.setLoading);

  const [selectedClip, setSelectedClip] = useState<Clip | null>(null);

  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: clips.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 96,
    overscan: 5,
  });

  // Load initial clips
  useEffect(() => {
    setLoading(true);
    ipc.getClips(100, 0)
      .then(setClips)
      .finally(() => setLoading(false));
  }, [setClips, setLoading]);

  // Debounced search
  const search = debounce(async (q: string) => {
    setLoading(true);
    const results = await ipc.searchClips(q).catch(() => []);
    setClips(results);
    setLoading(false);
  }, 100);

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    setQuery(q);
    search(q);
  }

  return (
    <div className="flex h-full flex-col">
      {/* Search bar */}
      <div className="px-4 py-2 border-b">
        <input
          type="search"
          value={query}
          onChange={handleQueryChange}
          placeholder={t("clip.copy") + "…"}
          className="w-full rounded border px-3 py-1.5 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ring"
          data-testid="search-bar"
        />
      </div>

      {/* Virtual clip list */}
      <div ref={parentRef} className="flex-1 overflow-auto">
        {clips.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {query ? t("clip.no_results", { query }) : t("clip.empty")}
          </p>
        ) : (
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                style={{
                  position: "absolute",
                  top: item.start,
                  left: 0,
                  right: 0,
                  height: item.size,
                }}
              >
                <ClipCard
                  clip={clips[item.index]}
                  onAIAction={setSelectedClip}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Action Menu (shown when clip is selected) */}
      {selectedClip && (
        <ActionMenu
          clip={selectedClip}
          onClose={() => setSelectedClip(null)}
        />
      )}
    </div>
  );
}
