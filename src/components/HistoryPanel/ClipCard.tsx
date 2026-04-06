import { useTranslation } from "react-i18next";
import { ipc, type Clip } from "../../lib/ipc";
import { truncate, clipTypeBadgeClass, formatRelativeTime } from "../../lib/utils";
import { useClipsStore } from "../../store/clips";

interface ClipCardProps {
  clip: Clip;
  onAIAction: (clip: Clip) => void;
}

export default function ClipCard({ clip, onAIAction }: ClipCardProps) {
  const { t } = useTranslation();
  const updateClip = useClipsStore((s) => s.updateClip);
  const removeClip = useClipsStore((s) => s.removeClip);

  async function handleCopy() {
    await navigator.clipboard.writeText(clip.content);
  }

  async function handlePin() {
    const newPinned = !clip.pinned;
    await ipc.pinClip(clip.id, newPinned);
    updateClip(clip.id, { pinned: newPinned });
  }

  async function handleDelete() {
    await ipc.deleteClip(clip.id);
    removeClip(clip.id);
  }

  return (
    <div
      className="flex flex-col gap-1 border-b px-4 py-3 hover:bg-muted/50 cursor-default select-none"
      data-testid="clip-card"
    >
      {/* Header row */}
      <div className="flex items-center gap-2">
        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${clipTypeBadgeClass(clip.clip_type)}`}>
          {clip.clip_type}
        </span>
        {clip.pinned && (
          <span className="text-xs text-amber-500">📌</span>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {formatRelativeTime(clip.created_at)}
        </span>
      </div>

      {/* Content preview */}
      <p className="text-sm leading-snug break-all line-clamp-2 text-foreground font-mono">
        {truncate(clip.content, 200)}
      </p>

      {/* Actions */}
      <div className="flex gap-1 mt-1">
        <button
          onClick={handleCopy}
          className="px-2 py-0.5 text-xs rounded hover:bg-muted"
        >
          {t("clip.copy")}
        </button>
        <button
          onClick={handlePin}
          className="px-2 py-0.5 text-xs rounded hover:bg-muted"
          data-testid="pin-button"
        >
          {clip.pinned ? t("clip.unpin") : t("clip.pin")}
        </button>
        <button
          onClick={() => onAIAction(clip)}
          className="px-2 py-0.5 text-xs rounded hover:bg-muted"
        >
          AI
        </button>
        <button
          onClick={handleDelete}
          className="px-2 py-0.5 text-xs rounded hover:bg-red-100 text-red-600 ml-auto"
        >
          {t("clip.delete")}
        </button>
      </div>
    </div>
  );
}
