import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useTranslation } from "react-i18next";
import { useUIStore } from "../../store/ui";
import type { AIChunk } from "../../lib/ipc";

interface AIResultPaneProps {
  clipId: string;
}

export default function AIResultPane({ clipId }: AIResultPaneProps) {
  const { t } = useTranslation();
  const ai = useUIStore((s) => s.ai);
  const appendDelta = useUIStore((s) => s.appendDelta);
  const finishStreaming = useUIStore((s) => s.finishStreaming);

  useEffect(() => {
    const unlisten = listen<AIChunk>("ai-chunk", ({ payload }) => {
      if (payload.clip_id !== clipId) return;
      if (payload.done) {
        finishStreaming(clipId);
        return;
      }
      appendDelta(clipId, payload.delta);
    });
    return () => {
      unlisten.then((f) => f());
    };
  }, [clipId, appendDelta, finishStreaming]);

  if (!ai.result && !ai.isStreaming) return null;

  return (
    <div className="mt-3 rounded border bg-muted/30 p-3" data-testid="ai-result">
      {ai.isStreaming && (
        <span className="text-xs text-muted-foreground animate-pulse mr-2">
          {t("ai.processing")}
        </span>
      )}
      <p className="text-sm whitespace-pre-wrap">{ai.result}</p>
    </div>
  );
}
