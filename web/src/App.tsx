import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Globe, Mic, Send, Smartphone, Square } from 'lucide-react';
import {
  ActionLogEntry,
  AgentAction,
  AgentStatus,
  CommandHistoryItem,
  CursorConfig,
  isSensitiveAction,
  SafetyConfig,
} from './core/agentProtocol';
import { AiProviderPreference } from './core/providerConfig';
import {
  applyAgentAction,
  createInitialPhoneState,
  getUiNodes,
  PhoneState,
} from './core/phoneScene';
import { CapturedFrame, captureVirtualScreen } from './core/screenCapture';
import { AiCoreOrb } from './components/AiCoreOrb';
import { ActionTimeline } from './components/ActionTimeline';
import { PhoneStage } from './components/PhoneStage';
import { PermissionsView, WebPermissionsState } from './components/PermissionsView';
import { SettingsView } from './components/SettingsView';
import { AndroidCodeView, AndroidSourceFile } from './components/AndroidCodeView';

type TabKey = 'command' | 'permissions' | 'settings' | 'android';

const QUICK_SUGGESTIONS = [
  'Open YouTube and search music',
  'Turn on notifications',
  'Open Settings > Battery',
];

const STORAGE_CURSOR_KEY = 'otivo_cursor_config_v1';
const STORAGE_SAFETY_KEY = 'otivo_safety_config_v1';
const STORAGE_HISTORY_KEY = 'otivo_history_v1';
const STORAGE_PROVIDER_KEY = 'otivo_provider_pref_v1';
const STORAGE_VISION_KEY = 'otivo_vision_enabled_v1';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('command');
  const [phoneState, setPhoneState] = useState<PhoneState>(createInitialPhoneState);
  const phoneStateRef = useRef(phoneState);
  phoneStateRef.current = phoneState;

  const [agentStatus, setAgentStatus] = useState<AgentStatus>('idle');
  const [statusMessage, setStatusMessage] = useState('Ready for voice or text command');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [amplitude, setAmplitude] = useState(0);
  const [showInspector, setShowInspector] = useState(false);
  const [visionEnabled, setVisionEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VISION_KEY);
      if (saved === 'false') return false;
    } catch {}
    return true;
  });
  const [scanKey, setScanKey] = useState(0);
  const [lastFrame, setLastFrame] = useState<CapturedFrame | null>(null);

  const [cursor, setCursor] = useState({ x: 540, y: 980, rippleKey: 0 });
  const [actionLog, setActionLog] = useState<ActionLogEntry[]>([]);

  const [cursorConfig, setCursorConfig] = useState<CursorConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CURSOR_KEY);
      if (saved) return JSON.parse(saved) as CursorConfig;
    } catch {}
    return { sizePx: 28, color: '#00F0FF', speedMs: 420 };
  });

  const [safetyConfig, setSafetyConfig] = useState<SafetyConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SAFETY_KEY);
      if (saved) return JSON.parse(saved) as SafetyConfig;
    } catch {}
    return { maxSteps: 15, confirmSensitiveTaps: true, ttsEnabled: true };
  });

  const [history, setHistory] = useState<CommandHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (saved) return JSON.parse(saved) as CommandHistoryItem[];
    } catch {}
    return [];
  });

  const [providerPreference, setProviderPreference] = useState<AiProviderPreference>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROVIDER_KEY);
      if (saved === 'gemini' || saved === 'openrouter' || saved === 'auto') return saved;
    } catch {}
    return 'auto';
  });

  const [permissions, setPermissions] = useState<WebPermissionsState>({
    accessibility: true,
    overlay: true,
    microphone: false,
    aiReady: null,
    activeProvider: null,
    providers: { gemini: false, openrouter: false },
    openRouterModel: 'google/gemini-2.5-flash',
  });

  const [pendingConfirm, setPendingConfirm] = useState<{
    action: AgentAction;
    reason: string;
  } | null>(null);
  const confirmResolverRef = useRef<((approved: boolean) => void) | null>(null);

  const [androidFiles, setAndroidFiles] = useState<AndroidSourceFile[]>([]);
  const [androidLoading, setAndroidLoading] = useState(false);
  const [androidError, setAndroidError] = useState<string | null>(null);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

  const runTokenRef = useRef(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDownloadMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [downloadMenuOpen]);

  useEffect(() => {
    localStorage.setItem(STORAGE_CURSOR_KEY, JSON.stringify(cursorConfig));
  }, [cursorConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SAFETY_KEY, JSON.stringify(safetyConfig));
  }, [safetyConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PROVIDER_KEY, providerPreference);
  }, [providerPreference]);

  useEffect(() => {
    localStorage.setItem(STORAGE_VISION_KEY, String(visionEnabled));
  }, [visionEnabled]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data: {
        aiConfigured?: boolean;
        activeProvider?: 'gemini' | 'openrouter' | null;
        providers?: { gemini: boolean; openrouter: boolean };
        openRouterModel?: string;
      }) => {
        setPermissions((prev) => ({
          ...prev,
          aiReady: Boolean(data.aiConfigured),
          activeProvider: data.activeProvider ?? null,
          providers: data.providers ?? { gemini: false, openrouter: false },
          openRouterModel: data.openRouterModel || prev.openRouterModel,
        }));
      })
      .catch(() => {
        setPermissions((prev) => ({ ...prev, aiReady: false }));
      });
  }, []);

  const loadAndroidFiles = useCallback(async (): Promise<AndroidSourceFile[]> => {
    if (androidFiles.length > 0) return androidFiles;
    setAndroidLoading(true);
    setAndroidError(null);
    try {
      const res = await fetch('/api/android/files');
      if (!res.ok) throw new Error('Unable to load native Android project files.');
      const data = (await res.json()) as { files: AndroidSourceFile[] };
      setAndroidFiles(data.files);
      return data.files;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load source tree.';
      setAndroidError(msg);
      return [];
    } finally {
      setAndroidLoading(false);
    }
  }, [androidFiles]);

  useEffect(() => {
    if (activeTab === 'android' && androidFiles.length === 0 && !androidLoading) {
      void loadAndroidFiles();
    }
  }, [activeTab, androidFiles.length, androidLoading, loadAndroidFiles]);

  const speakMessage = useCallback(
    (text: string) => {
      if (!safetyConfig.ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.04;
      window.speechSynthesis.speak(utterance);
    },
    [safetyConfig.ttsEnabled]
  );

  const stopAgent = useCallback(() => {
    runTokenRef.current += 1;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
      confirmResolverRef.current = null;
    }
    setPendingConfirm(null);
    setAmplitude(0);
    setAgentStatus('idle');
    setStatusMessage('Stopped · ready for next command');
  }, []);

  const appendLog = useCallback((entry: Omit<ActionLogEntry, 'id' | 'timestamp'>) => {
    setActionLog((prev) => [
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowTimeLabel(),
      },
      ...prev,
    ]);
  }, []);

  const pushHistory = useCallback((goal: string, steps: number, outcome: string) => {
    setHistory((prev) => [
      {
        id: `${Date.now()}`,
        goal,
        steps,
        outcome,
        timestamp: nowTimeLabel(),
      },
      ...prev,
    ].slice(0, 25));
  }, []);

  const runCommand = useCallback(
    async (rawGoal: string) => {
      const goal = rawGoal.trim();
      if (!goal) return;

      if (!permissions.accessibility) {
        setAgentStatus('error');
        setErrorMessage('Accessibility Service is disabled. Enable it in Permissions before running tasks.');
        setStatusMessage('Accessibility disconnected');
        return;
      }

      const token = runTokenRef.current + 1;
      runTokenRef.current = token;
      setActiveTab('command');
      setErrorMessage(null);
      setActionLog([]);
      setPromptInput('');
      setAgentStatus('thinking');
      setStatusMessage(`Reading screen for "${goal}"`);

      const recentHistory: string[] = [];
      let completedSteps = 0;

      try {
        for (let step = 1; step <= safetyConfig.maxSteps; step++) {
          if (runTokenRef.current !== token) return;

          const currentPhone = phoneStateRef.current;
          const nodes = getUiNodes(currentPhone);

          setAgentStatus('thinking');
          let frame: CapturedFrame | null = null;
          if (visionEnabled) {
            frame = captureVirtualScreen(currentPhone);
            if (frame) {
              setLastFrame(frame);
              setScanKey((k) => k + 1);
            }
            setStatusMessage(`Step ${step} · capturing & reading screen...`);
          } else {
            setStatusMessage(`Step ${step} · planning next action...`);
          }

          const res = await fetch('/api/agent/step', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              goal,
              foregroundPackage: currentPhone.foregroundPackage,
              nodes,
              history: recentHistory,
              provider: providerPreference,
              screenshotBase64: frame?.dataUrl,
            }),
          });

          if (runTokenRef.current !== token) return;

          const payload = (await res.json()) as {
            action?: AgentAction;
            usedVision?: boolean;
            error?: string;
          };
          if (!res.ok || !payload.action) {
            throw new Error(payload.error || 'Agent planner returned an invalid response.');
          }

          const action = payload.action;
          const usedVision = Boolean(payload.usedVision);
          completedSteps = step;

          if (safetyConfig.confirmSensitiveTaps) {
            const check = isSensitiveAction(action, nodes);
            if (check.sensitive) {
              setAgentStatus('awaiting_confirmation');
              setStatusMessage('Waiting for your confirmation');
              const approved = await new Promise<boolean>((resolve) => {
                confirmResolverRef.current = resolve;
                setPendingConfirm({ action, reason: check.reason });
              });
              setPendingConfirm(null);
              confirmResolverRef.current = null;
              if (runTokenRef.current !== token) return;
              if (!approved) {
                appendLog({
                  step,
                  action: action.action,
                  title: 'Sensitive tap cancelled',
                  thought: check.reason,
                  screenSummary: action.screen_summary,
                  onTrack: action.on_track,
                  verificationNote: action.verification_note,
                  usedVision,
                  coordinates:
                    action.x !== undefined && action.y !== undefined ? `(${action.x}, ${action.y})` : undefined,
                  status: 'cancelled',
                });
                setAgentStatus('done');
                setStatusMessage('Cancelled sensitive tap');
                pushHistory(goal, step, 'Cancelled sensitive action');
                return;
              }
            }
          }

          if (action.action === 'DONE') {
            const finalMsg = action.message || 'Task completed.';
            appendLog({
              step,
              action: 'DONE',
              title: finalMsg,
              thought: action.thought,
              screenSummary: action.screen_summary,
              onTrack: action.on_track,
              verificationNote: action.verification_note,
              usedVision,
              status: 'ok',
            });
            setAgentStatus('done');
            setStatusMessage(finalMsg);
            pushHistory(goal, step, finalMsg);
            speakMessage(finalMsg);
            return;
          }

          setAgentStatus('acting');
          const coordsLabel =
            action.x !== undefined && action.y !== undefined ? `(${action.x}, ${action.y})` : undefined;

          if ((action.action === 'CLICK' || action.action === 'TYPE') && action.x !== undefined && action.y !== undefined) {
            setStatusMessage(`Moving cursor to ${coordsLabel}...`);
            setCursor((prev) => ({ x: action.x!, y: action.y!, rippleKey: prev.rippleKey + 1 }));
            await sleep(cursorConfig.speedMs + 90);
            if (runTokenRef.current !== token) return;
          }

          const title =
            action.action === 'OPEN_APP'
              ? `Opening ${action.package_or_name}`
              : action.action === 'CLICK'
                ? 'Tapping screen control'
                : action.action === 'TYPE'
                  ? `Typing "${action.text}"`
                  : action.action === 'SCROLL'
                    ? `Scrolling ${action.direction?.toLowerCase()}`
                    : `Global key: ${action.key}`;

          setPhoneState((prev) => applyAgentAction(prev, action));
          appendLog({
            step,
            action: action.action,
            title,
            thought: action.thought,
            screenSummary: action.screen_summary,
            onTrack: action.on_track,
            verificationNote: action.verification_note,
            usedVision,
            coordinates: coordsLabel,
            status: 'ok',
          });

          recentHistory.push(
            `${action.action} ${action.package_or_name || action.text || action.key || action.direction || coordsLabel || ''}`.trim()
          );

          await sleep(420);
        }

        const limitMsg = `Reached max step limit (${safetyConfig.maxSteps}).`;
        setAgentStatus('done');
        setStatusMessage(limitMsg);
        pushHistory(goal, completedSteps, limitMsg);
      } catch (err) {
        if (runTokenRef.current !== token) return;
        const message = err instanceof Error ? err.message : 'Unexpected agent error.';
        setErrorMessage(message);
        setAgentStatus('error');
        setStatusMessage(message);
        appendLog({
          step: Math.max(1, completedSteps),
          action: 'DONE',
          title: 'Task halted',
          thought: message,
          status: 'error',
        });
      }
    },
    [
      appendLog,
      cursorConfig.speedMs,
      permissions.accessibility,
      providerPreference,
      pushHistory,
      safetyConfig.confirmSensitiveTaps,
      safetyConfig.maxSteps,
      speakMessage,
      visionEnabled,
    ]
  );

  const toggleVoiceInput = () => {
    if (agentStatus === 'listening') {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setAmplitude(0);
      setAgentStatus('idle');
      setStatusMessage('Ready for voice or text command');
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setPermissions((prev) => ({ ...prev, microphone: false }));
      setErrorMessage('Speech recognition is not supported in this browser. Type a command below instead.');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    recognitionRef.current = rec;
    setPermissions((prev) => ({ ...prev, microphone: true }));
    setAgentStatus('listening');
    setStatusMessage('Listening for voice command...');
    setAmplitude(0.65);

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      setAmplitude(0);
      recognitionRef.current = null;
      if (transcript) {
        void runCommand(transcript);
      } else {
        setAgentStatus('idle');
        setStatusMessage('Ready for voice or text command');
      }
    };
    rec.onerror = () => {
      setAmplitude(0);
      recognitionRef.current = null;
      setAgentStatus('idle');
      setStatusMessage('Microphone capture cancelled');
    };
    rec.onend = () => {
      setAmplitude(0);
      recognitionRef.current = null;
    };
    rec.start();
  };

  const requestMicrophonePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setPermissions((prev) => ({ ...prev, microphone: true }));
    } catch {
      setPermissions((prev) => ({ ...prev, microphone: false }));
      setErrorMessage('Microphone permission was denied by the browser.');
    }
  };

  const triggerServerDownload = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setDownloadMenuOpen(false);
  };

  const handleDownloadAndroidZip = () => {
    triggerServerDownload('/api/download/android.zip', 'OTIVOAgent-android.zip');
  };

  const handleDownloadWebZip = () => {
    triggerServerDownload('/api/download/web.zip', 'OTIVOAgent-web.zip');
  };

  const handleManualClick = (x: number, y: number) => {
    setCursor((prev) => ({ x, y, rippleKey: prev.rippleKey + 1 }));
    setPhoneState((prev) =>
      applyAgentAction(prev, { action: 'CLICK', x, y, thought: 'Manual touch' })
    );
  };

  const handleManualType = (x: number, y: number, text: string, pressEnter: boolean) => {
    setCursor((prev) => ({ x, y, rippleKey: prev.rippleKey + 1 }));
    setPhoneState((prev) =>
      applyAgentAction(prev, { action: 'TYPE', x, y, text, press_enter: pressEnter, thought: 'Manual input' })
    );
  };

  const handleGlobalKey = (key: 'HOME' | 'BACK' | 'RECENTS' | 'NOTIFICATIONS') => {
    setPhoneState((prev) => applyAgentAction(prev, { action: 'GLOBAL', key, thought: `Global ${key}` }));
  };

  const isRunning = agentStatus === 'thinking' || agentStatus === 'acting' || agentStatus === 'awaiting_confirmation';

  return (
    <div className="min-h-screen bg-[#090B10] text-[#E5E9F0]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#1F2937] bg-[#090B10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('command')}
            className="font-display text-lg font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]/60 rounded"
          >
            OTIVO Agent
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {([
              { key: 'command', label: 'Command' },
              { key: 'permissions', label: 'Permissions' },
              { key: 'settings', label: 'Settings' },
              { key: 'android', label: 'Android Code' },
            ] as const).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`whitespace-nowrap shrink-0 pb-0.5 text-sm transition-colors ${
                  activeTab === item.key
                    ? 'text-[#00F0FF] border-b border-[#00F0FF]'
                    : 'text-[#8B95A5] hover:text-[#E5E9F0] border-b border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div ref={downloadMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setDownloadMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={downloadMenuOpen}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#00F0FF] px-3.5 py-2 text-xs font-semibold text-[#090B10] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {downloadMenuOpen && (
              <div
                role="menu"
                aria-label="Download project archives"
                className="absolute right-0 mt-2 w-72 rounded-xl border border-[#1F2937] bg-[#121620] p-1.5 shadow-2xl z-50"
              >
                <a
                  role="menuitem"
                  href="/api/download/web.zip"
                  download="OTIVOAgent-web.zip"
                  onClick={() => setDownloadMenuOpen(false)}
                  className="flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
                >
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#00F0FF]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[#F1F5F9]">
                      Web App ZIP
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[#8B95A5]">
                      Includes index.html &amp; package.json for APK builders like OTIVOStudioBench
                    </span>
                  </span>
                </a>
                <a
                  role="menuitem"
                  href="/api/download/android.zip"
                  download="OTIVOAgent-android.zip"
                  onClick={() => setDownloadMenuOpen(false)}
                  className="mt-0.5 flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
                >
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-[#F1F5F9]">
                      Android Studio ZIP
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-[#8B95A5]">
                      Native Kotlin + Jetpack Compose project for real AccessibilityService &amp; cursor overlay
                    </span>
                  </span>
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center justify-around border-t border-[#1F2937]/70 px-2 py-1.5 text-xs font-medium"
        >
          {([
            { key: 'command', label: 'Command' },
            { key: 'permissions', label: 'Setup' },
            { key: 'settings', label: 'Settings' },
            { key: 'android', label: 'Code' },
          ] as const).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 ${
                activeTab === item.key
                  ? 'bg-[#00F0FF]/12 text-[#00F0FF]'
                  : 'text-[#8B95A5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {activeTab === 'command' && (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            {/* Left column: Command Center */}
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F2937] pb-4">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
                    Command Center
                  </h1>
                  <p className="mt-1 text-xs text-[#8B95A5]">
                    {permissions.accessibility ? 'Accessibility connected' : 'Accessibility disconnected'}
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="capitalize">{agentStatus.replace('_', ' ')}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-medium text-[#CBD5E1] whitespace-nowrap shrink-0">
                  <label htmlFor="floating-overlay-switch" className="cursor-pointer">
                    Floating Overlay
                  </label>
                  <button
                    id="floating-overlay-switch"
                    type="button"
                    role="switch"
                    aria-checked={permissions.overlay}
                    onClick={() => setPermissions((prev) => ({ ...prev, overlay: !prev.overlay }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
                      permissions.overlay
                        ? 'border-[#00F0FF] bg-[#00F0FF]'
                        : 'border-[#334155] bg-[#181D2B]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full transition-transform ${
                        permissions.overlay
                          ? 'translate-x-5 bg-[#090B10]'
                          : 'translate-x-1 bg-[#8B95A5]'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Central Orb stage */}
              <div className="flex flex-col items-center justify-center rounded-3xl border border-[#1F2937] bg-[#121620]/70 px-6 py-8">
                <AiCoreOrb
                  status={agentStatus}
                  amplitude={amplitude}
                  onClick={toggleVoiceInput}
                  size={208}
                />
                <p className="mt-3 max-w-md text-center text-sm text-[#CBD5E1]">
                  {statusMessage}
                </p>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mt-4 w-full max-w-lg rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]"
                  >
                    {errorMessage}
                  </div>
                )}

                {isRunning && (
                  <button
                    type="button"
                    onClick={stopAgent}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Task</span>
                  </button>
                )}

                {/* Docked Command Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runCommand(promptInput);
                  }}
                  className="mt-6 flex w-full max-w-xl items-center gap-2"
                >
                  <label htmlFor="command-input" className="sr-only">
                    Command for OTIVO Agent
                  </label>
                  <input
                    id="command-input"
                    type="text"
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="Ask OTIVO to run a task..."
                    className="min-w-0 flex-1 rounded-xl border border-[#1F2937] bg-[#0D111A] px-4 py-3 text-sm text-[#E5E9F0] placeholder:text-[#6B7688] focus:border-[#00F0FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    aria-label={agentStatus === 'listening' ? 'Stop microphone' : 'Start voice command'}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                      agentStatus === 'listening'
                        ? 'border-[#10B981] bg-[#10B981] text-[#090B10]'
                        : 'border-[#1F2937] bg-[#181D2B] text-[#00F0FF] hover:border-[#00F0FF]/50'
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  <button
                    type="submit"
                    aria-label="Run command"
                    disabled={!promptInput.trim() || isRunning}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00F0FF] text-[#090B10] transition-opacity hover:opacity-90 disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>

                {/* Quick suggestion buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {QUICK_SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={isRunning}
                      onClick={() => void runCommand(suggestion)}
                      className="rounded-xl border border-[#1F2937] bg-[#0D111A] px-3 py-1.5 text-xs text-[#CBD5E1] transition-colors hover:border-[#00F0FF]/50 hover:text-[#00F0FF] disabled:opacity-40 whitespace-nowrap"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <ActionTimeline entries={actionLog} />
            </div>

            {/* Right column: Live Android Device Stage */}
            <PhoneStage
              phoneState={phoneState}
              agentStatus={agentStatus}
              overlayEnabled={permissions.overlay}
              cursor={cursor}
              cursorConfig={cursorConfig}
              showInspector={showInspector}
              visionEnabled={visionEnabled}
              scanKey={scanKey}
              lastFrame={lastFrame}
              onToggleInspector={() => setShowInspector((s) => !s)}
              onToggleVision={() => setVisionEnabled((v) => !v)}
              onManualNodeClick={handleManualClick}
              onManualType={handleManualType}
              onGlobalKey={handleGlobalKey}
              onStopAgent={stopAgent}
              onResetPhone={() => setPhoneState(createInitialPhoneState())}
            />
          </div>
        )}

        {activeTab === 'permissions' && (
          <PermissionsView
            permissions={permissions}
            providerPreference={providerPreference}
            onChangeProviderPreference={setProviderPreference}
            onToggleAccessibility={() =>
              setPermissions((prev) => ({ ...prev, accessibility: !prev.accessibility }))
            }
            onToggleOverlay={() =>
              setPermissions((prev) => ({ ...prev, overlay: !prev.overlay }))
            }
            onRequestMicrophone={() => void requestMicrophonePermission()}
            onOpenAndroidCode={() => setActiveTab('android')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            cursorConfig={cursorConfig}
            safetyConfig={safetyConfig}
            history={history}
            onChangeCursor={setCursorConfig}
            onChangeSafety={setSafetyConfig}
            onClearHistory={() => setHistory([])}
          />
        )}

        {activeTab === 'android' && (
          <AndroidCodeView
            files={androidFiles}
            loading={androidLoading}
            error={androidError}
            onDownloadAndroidZip={handleDownloadAndroidZip}
            onDownloadWebZip={handleDownloadWebZip}
          />
        )}
      </main>

      {/* Sensitive Action Confirmation Modal */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#1F2937] bg-[#121620] p-6 shadow-2xl">
            <h2 id="confirm-title" className="text-lg font-semibold text-[#F1F5F9]">
              Confirm Sensitive Tap
            </h2>
            <p className="mt-2 text-sm text-[#CBD5E1]">{pendingConfirm.reason}</p>
            {pendingConfirm.action.thought && (
              <p className="mt-2 text-xs text-[#8B95A5]">{pendingConfirm.action.thought}</p>
            )}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => confirmResolverRef.current?.(false)}
                className="rounded-xl border border-[#1F2937] bg-[#181D2B] px-4 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => confirmResolverRef.current?.(true)}
                className="rounded-xl bg-[#00F0FF] px-4 py-2 text-xs font-semibold text-[#090B10] hover:opacity-90"
              >
                Proceed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
