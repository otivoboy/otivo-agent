import { Trash2 } from 'lucide-react';
import { CommandHistoryItem, CursorConfig, SafetyConfig } from '../core/agentProtocol';

interface SettingsViewProps {
  cursorConfig: CursorConfig;
  safetyConfig: SafetyConfig;
  history: CommandHistoryItem[];
  onChangeCursor: (next: CursorConfig) => void;
  onChangeSafety: (next: SafetyConfig) => void;
  onClearHistory: () => void;
}

const SWATCHES = [
  { hex: '#00F0FF', label: 'Electric Cyan' },
  { hex: '#7C3AED', label: 'Violet' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#F59E0B', label: 'Amber' },
];

export function SettingsView({
  cursorConfig,
  safetyConfig,
  history,
  onChangeCursor,
  onChangeSafety,
  onClearHistory,
}: SettingsViewProps) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="border-b border-[#1F2937] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          Settings & History
        </h1>
        <p className="mt-1 text-sm text-[#8B95A5]">
          Tune the virtual cursor overlay, safety guardrails, spoken feedback, and review completed tasks.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cursor customization */}
        <section className="rounded-2xl border border-[#1F2937] bg-[#121620] p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#E5E9F0]">Cursor Customization</h2>
            <p className="mt-0.5 text-xs text-[#8B95A5]">
              Changes apply immediately to the live phone overlay.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="cursor-size" className="text-[#CBD5E1]">
                Cursor Size
              </label>
              <span className="font-mono text-[#00F0FF] tabular-nums">{cursorConfig.sizePx}px</span>
            </div>
            <input
              id="cursor-size"
              type="range"
              min={20}
              max={42}
              value={cursorConfig.sizePx}
              onChange={(e) =>
                onChangeCursor({ ...cursorConfig, sizePx: Number(e.target.value) })
              }
              className="w-full accent-[#00F0FF]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="cursor-speed" className="text-[#CBD5E1]">
                Glide Duration
              </label>
              <span className="font-mono text-[#00F0FF] tabular-nums">{cursorConfig.speedMs}ms</span>
            </div>
            <input
              id="cursor-speed"
              type="range"
              min={200}
              max={750}
              step={20}
              value={cursorConfig.speedMs}
              onChange={(e) =>
                onChangeCursor({ ...cursorConfig, speedMs: Number(e.target.value) })
              }
              className="w-full accent-[#00F0FF]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs text-[#CBD5E1]">Cursor Accent Color</span>
            <div className="flex items-center gap-3">
              {SWATCHES.map((swatch) => {
                const selected = cursorConfig.color === swatch.hex;
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Set cursor color to ${swatch.label}`}
                    aria-pressed={selected}
                    onClick={() => onChangeCursor({ ...cursorConfig, color: swatch.hex })}
                    className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-105 ${
                      selected ? 'border-white scale-105' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* Live mini cursor preview */}
          <div className="flex items-center justify-between border-t border-[#1F2937] pt-4">
            <span className="text-xs text-[#8B95A5]">Preview</span>
            <svg
              width={cursorConfig.sizePx}
              height={cursorConfig.sizePx}
              viewBox="0 0 28 28"
              fill="none"
              style={{ filter: `drop-shadow(0 0 8px ${cursorConfig.color})` }}
            >
              <path
                d="M4 3L4 23L10 17.5L15.5 25L18.5 23L13 15.5L21 15.5L4 3Z"
                fill={cursorConfig.color}
                stroke="#090B10"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </section>

        {/* Safety & Voice */}
        <section className="rounded-2xl border border-[#1F2937] bg-[#121620] p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#E5E9F0]">Safety & Voice</h2>
            <p className="mt-0.5 text-xs text-[#8B95A5]">
              Control autonomy boundaries and spoken feedback.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="max-steps" className="text-[#CBD5E1]">
                Max Steps per Task
              </label>
              <span className="font-mono text-[#00F0FF] tabular-nums">{safetyConfig.maxSteps}</span>
            </div>
            <input
              id="max-steps"
              type="range"
              min={5}
              max={25}
              value={safetyConfig.maxSteps}
              onChange={(e) =>
                onChangeSafety({ ...safetyConfig, maxSteps: Number(e.target.value) })
              }
              className="w-full accent-[#00F0FF]"
            />
          </div>

          <SettingSwitch
            id="confirm-sensitive"
            label="Confirm sensitive taps"
            description="Pause and ask before tapping buttons like Send, Delete, or Pay."
            checked={safetyConfig.confirmSensitiveTaps}
            onChange={(val) =>
              onChangeSafety({ ...safetyConfig, confirmSensitiveTaps: val })
            }
          />

          <SettingSwitch
            id="tts-enabled"
            label="Spoken confirmations (TTS)"
            description="Read the final outcome aloud when a task finishes."
            checked={safetyConfig.ttsEnabled}
            onChange={(val) => onChangeSafety({ ...safetyConfig, ttsEnabled: val })}
          />
        </section>
      </div>

      {/* Command History */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#121620] p-5">
        <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
          <h2 className="text-base font-semibold text-[#E5E9F0]">
            Recent Commands{' '}
            <span className="text-xs font-normal text-[#8B95A5] tabular-nums">
              · {history.length}
            </span>
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#EF4444] transition-colors hover:bg-[#EF4444]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8B95A5]">
            Completed tasks will appear here automatically.
          </p>
        ) : (
          <div className="divide-y divide-[#1F2937]/70">
            {history.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#E5E9F0] truncate">{item.goal}</div>
                  <div className="mt-0.5 text-xs text-[#8B95A5]">
                    {item.outcome} · {item.steps} {item.steps === 1 ? 'step' : 'steps'}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#6B7688] tabular-nums">
                  {item.timestamp}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SettingSwitch({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-[#1F2937] pt-4">
      <div>
        <label htmlFor={id} className="text-xs font-medium text-[#E5E9F0] cursor-pointer">
          {label}
        </label>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[#8B95A5]">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'border-[#00F0FF] bg-[#00F0FF]'
            : 'border-[#334155] bg-[#181D2B]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full transition-transform ${
            checked
              ? 'translate-x-5 bg-[#090B10]'
              : 'translate-x-1 bg-[#8B95A5]'
          }`}
        />
      </button>
    </div>
  );
}
