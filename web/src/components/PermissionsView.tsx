import { CheckCircle2, CircleAlert, Mic, MousePointer2, ShieldCheck, Sparkles } from 'lucide-react';
import { AiProviderPreference } from '../core/providerConfig';

export interface WebPermissionsState {
  accessibility: boolean;
  overlay: boolean;
  microphone: boolean;
  aiReady: boolean | null;
  activeProvider: 'gemini' | 'openrouter' | null;
  providers: {
    gemini: boolean;
    openrouter: boolean;
  };
  openRouterModel: string;
}

interface PermissionsViewProps {
  permissions: WebPermissionsState;
  providerPreference: AiProviderPreference;
  onChangeProviderPreference: (next: AiProviderPreference) => void;
  onToggleAccessibility: () => void;
  onToggleOverlay: () => void;
  onRequestMicrophone: () => void;
  onOpenAndroidCode: () => void;
}

export function PermissionsView({
  permissions,
  providerPreference,
  onChangeProviderPreference,
  onToggleAccessibility,
  onToggleOverlay,
  onRequestMicrophone,
  onOpenAndroidCode,
}: PermissionsViewProps) {
  const cards = [
    {
      id: 'accessibility',
      title: 'Accessibility Service',
      meta: 'AgentAccessibilityService · gestures & UI nodes',
      description:
        'Reads the active window hierarchy (text, boundsInScreen, isClickable, isEditable) and dispatches taps, swipes, typing, and global navigation keys.',
      granted: permissions.accessibility,
      icon: <ShieldCheck className="h-5 w-5" />,
      actionLabel: permissions.accessibility ? 'Disable' : 'Enable Service',
      onAction: onToggleAccessibility,
    },
    {
      id: 'overlay',
      title: 'Display Over Other Apps',
      meta: 'SYSTEM_ALERT_WINDOW · CursorOverlayService',
      description:
        'Renders the glowing virtual mouse cursor arrow with spring glide and click ripple plus the draggable floating assistant pill with emergency stop.',
      granted: permissions.overlay,
      icon: <MousePointer2 className="h-5 w-5" />,
      actionLabel: permissions.overlay ? 'Hide Overlay' : 'Grant Overlay',
      onAction: onToggleOverlay,
    },
    {
      id: 'microphone',
      title: 'Microphone Access',
      meta: 'RECORD_AUDIO · SpeechRecognizer',
      description:
        'Enables live voice commands and waveform feedback on the AI Core Orb. Uses your browser microphone here and Android SpeechRecognizer in the native app.',
      granted: permissions.microphone,
      icon: <Mic className="h-5 w-5" />,
      actionLabel: permissions.microphone ? 'Ready' : 'Request Mic',
      onAction: onRequestMicrophone,
    },
  ];

  const grantedCount = [
    permissions.accessibility,
    permissions.overlay,
    permissions.microphone,
    Boolean(permissions.aiReady),
  ].filter(Boolean).length;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-[#1F2937] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Permissions & Setup
          </h1>
          <p className="mt-1 text-sm text-[#8B95A5]">
            Verify each capability required for screen observation, virtual cursor control, and voice input.
          </p>
        </div>
        <div className="text-xs text-[#8B95A5] tabular-nums shrink-0">
          {grantedCount} of 4 ready
        </div>
      </div>

      <div className="space-y-3">
        {cards.map((card) => (
          <div
            key={card.id}
            className="flex flex-col gap-4 rounded-2xl border border-[#1F2937] bg-[#121620] p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4 min-w-0">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  card.granted
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                }`}
              >
                {card.icon}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-base font-semibold text-[#E5E9F0]">{card.title}</h2>
                  <span
                    className={`text-xs font-medium ${
                      card.granted ? 'text-[#10B981]' : 'text-[#F59E0B]'
                    }`}
                  >
                    {card.granted ? 'Granted' : 'Pending'}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#6B7688]">{card.meta}</p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#8B95A5]">
                  {card.description}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={card.onAction}
              className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                card.granted
                  ? 'border-[#1F2937] bg-[#181D2B] text-[#E5E9F0] hover:border-[#334155]'
                  : 'border-[#00F0FF]/50 bg-[#00F0FF]/10 text-[#00F0FF] hover:bg-[#00F0FF]/20'
              }`}
            >
              {card.actionLabel}
            </button>
          </div>
        ))}

        {/* Server AI Planner status card (read-only env status + provider switch) */}
        <div className="rounded-2xl border border-[#1F2937] bg-[#121620] p-5 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  permissions.aiReady
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#1F2937] bg-[#181D2B] text-[#8B95A5]'
                }`}
              >
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[#E5E9F0]">AI Reasoning Engine</h2>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      permissions.aiReady === null
                        ? 'text-[#8B95A5]'
                        : permissions.aiReady
                          ? 'text-[#10B981]'
                          : 'text-[#F59E0B]'
                    }`}
                  >
                    {permissions.aiReady ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Connected
                      </>
                    ) : (
                      <>
                        <CircleAlert className="h-3.5 w-3.5" />
                        {permissions.aiReady === null ? 'Checking' : 'Unavailable'}
                      </>
                    )}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#6B7688]">
                  Gemini: {permissions.providers.gemini ? 'configured' : 'unset'} · OpenRouter: {permissions.providers.openrouter ? `configured (${permissions.openRouterModel})` : 'unset'}
                </p>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#8B95A5]">
                  Set <span className="font-mono text-[#CBD5E1]">GEMINI_API_KEY</span> or <span className="font-mono text-[#CBD5E1]">OPENROUTER_API_KEY</span> (and optional <span className="font-mono text-[#CBD5E1]">AI_PROVIDER</span>) in <span className="font-mono text-[#CBD5E1]">.env</span> or Secrets. The native Android project includes the same <span className="font-mono text-[#CBD5E1]">.env.example</span> wiring.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAndroidCode}
              className="shrink-0 rounded-xl border border-[#1F2937] bg-[#181D2B] px-4 py-2 text-xs font-medium text-[#E5E9F0] transition-colors hover:border-[#00F0FF]/50 hover:text-[#00F0FF] whitespace-nowrap"
            >
              Inspect Android Code
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2937] pt-3.5">
            <span className="text-xs text-[#8B95A5]">
              Preferred provider
            </span>
            <div className="inline-flex items-center gap-1 rounded-xl border border-[#1F2937] bg-[#0D111A] p-1">
              {([
                { key: 'auto', label: 'Auto' },
                { key: 'gemini', label: 'Gemini' },
                { key: 'openrouter', label: 'OpenRouter' },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={providerPreference === opt.key}
                  onClick={() => onChangeProviderPreference(opt.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    providerPreference === opt.key
                      ? 'bg-[#00F0FF] text-[#090B10]'
                      : 'text-[#8B95A5] hover:text-[#E5E9F0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
