import { useTranslation } from "react-i18next";
import { ipc, type AIAction, type Clip } from "../../lib/ipc";
import { useUIStore } from "../../store/ui";
import { useSettingsStore } from "../../store/settings";
import AIResultPane from "./AIResultPane";

interface ActionMenuProps {
  clip: Clip;
  onClose: () => void;
}

const AI_ACTIONS: Array<{ key: string; label: string; action: AIAction }> = [
  { key: "translate_vi_en", label: "clip.translate_vi_en", action: { type: "TranslateViEn" } },
  { key: "translate_en_vi", label: "clip.translate_en_vi", action: { type: "TranslateEnVi" } },
  { key: "summarize",       label: "clip.summarize",       action: { type: "Summarize" } },
  { key: "rewrite_formal",  label: "clip.rewrite_formal",  action: { type: "RewriteFormal" } },
  { key: "fix_grammar",     label: "clip.fix_grammar",     action: { type: "FixGrammar" } },
];

export default function ActionMenu({ clip, onClose }: ActionMenuProps) {
  const { t } = useTranslation();
  const hasApiKey = useSettingsStore((s) => s.hasApiKey);
  const startStreaming = useUIStore((s) => s.startStreaming);
  const clearAI = useUIStore((s) => s.clearAI);
  const ai = useUIStore((s) => s.ai);

  async function handleAction(action: AIAction) {
    if (!hasApiKey) return;
    startStreaming(clip.id, action);
    await ipc.transformClip(clip.id, action).catch(clearAI);
  }

  return (
    <div className="border-t bg-background p-4 shadow-lg">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium">AI Actions</span>
        <button onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground">
          ✕
        </button>
      </div>

      {!hasApiKey ? (
        <p className="text-xs text-muted-foreground">{t("ai.no_api_key")}</p>
      ) : (
        <div className="flex flex-wrap gap-2 mb-3">
          {AI_ACTIONS.map(({ key, label, action }) => (
            <button
              key={key}
              onClick={() => handleAction(action)}
              disabled={ai.isStreaming}
              className="px-3 py-1 text-xs rounded border hover:bg-muted disabled:opacity-50"
              data-testid={`action-${key}`}
            >
              {t(label)}
            </button>
          ))}
        </div>
      )}

      {ai.clipId === clip.id && <AIResultPane clipId={clip.id} />}
    </div>
  );
}
