import React, { useRef, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Bluetooth,
  Camera,
  ChevronLeft,
  Circle,
  CloudSun,
  FileText,
  Globe,
  MessageSquare,
  Play,
  RotateCcw,
  ScanEye,
  Search,
  Send,
  Settings,
  Square,
  Trash2,
  Triangle,
  Wifi,
} from 'lucide-react';
import {
  AgentStatus,
  ANDROID_HEIGHT,
  ANDROID_WIDTH,
  CursorConfig,
  toPercentCoords,
} from '../core/agentProtocol';
import { getUiNodes, PhoneState } from '../core/phoneScene';
import { CapturedFrame } from '../core/screenCapture';

interface PhoneStageProps {
  phoneState: PhoneState;
  agentStatus: AgentStatus;
  overlayEnabled: boolean;
  cursor: { x: number; y: number; rippleKey: number };
  cursorConfig: CursorConfig;
  showInspector: boolean;
  visionEnabled: boolean;
  scanKey: number;
  lastFrame: CapturedFrame | null;
  onToggleInspector: () => void;
  onToggleVision: () => void;
  onManualNodeClick: (x: number, y: number) => void;
  onManualType: (x: number, y: number, text: string, pressEnter: boolean) => void;
  onGlobalKey: (key: 'HOME' | 'BACK' | 'RECENTS' | 'NOTIFICATIONS') => void;
  onStopAgent: () => void;
  onResetPhone: () => void;
}

export function PhoneStage({
  phoneState,
  agentStatus,
  overlayEnabled,
  cursor,
  cursorConfig,
  showInspector,
  visionEnabled,
  scanKey,
  lastFrame,
  onToggleInspector,
  onToggleVision,
  onManualNodeClick,
  onManualType,
  onGlobalKey,
  onStopAgent,
  onResetPhone,
}: PhoneStageProps) {
  const nodes = getUiNodes(phoneState);
  const cursorPct = toPercentCoords(cursor.x, cursor.y);
  const [pillPos, setPillPos] = useState({ right: 12, top: 478 });
  const [pillCollapsed, setPillCollapsed] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origRight: number; origTop: number } | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);

  const [localDraft, setLocalDraft] = useState('');
  const [ytDraft, setYtDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [cityDraft, setCityDraft] = useState('');

  const handlePillPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origRight: pillPos.right,
      origTop: pillPos.top,
    };
  };

  const handlePillPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPillPos({
      right: Math.max(6, Math.min(200, dragRef.current.origRight - dx)),
      top: Math.max(38, Math.min(540, dragRef.current.origTop + dy)),
    });
  };

  const handlePillPointerUp = () => {
    dragRef.current = null;
  };

  const pillLabel =
    agentStatus === 'idle'
      ? 'Idle'
      : agentStatus === 'listening'
        ? 'Listening'
        : agentStatus === 'thinking'
          ? 'Thinking'
          : agentStatus === 'acting'
            ? 'Acting'
            : agentStatus === 'awaiting_confirmation'
              ? 'Confirm'
              : agentStatus === 'done'
                ? 'Done'
                : 'Error';

  const pillAccent =
    agentStatus === 'error'
      ? '#EF4444'
      : agentStatus === 'thinking' || agentStatus === 'awaiting_confirmation'
        ? '#F59E0B'
        : agentStatus === 'done' || agentStatus === 'listening'
          ? '#10B981'
          : '#00F0FF';

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Compact stage utility row */}
      <div className="flex w-full max-w-[332px] items-center justify-between gap-2 text-xs text-[#8B95A5]">
        <span className="truncate font-mono text-[11px]">{phoneState.foregroundPackage}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleVision}
            aria-pressed={visionEnabled}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              visionEnabled
                ? 'border-[#10B981]/60 bg-[#10B981]/10 text-[#10B981]'
                : 'border-[#1F2937] bg-[#121620] text-[#8B95A5] hover:text-[#E5E9F0]'
            }`}
          >
            <Camera className="h-3 w-3" />
            <span>Vision</span>
          </button>
          <button
            type="button"
            onClick={onToggleInspector}
            aria-pressed={showInspector}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showInspector
                ? 'border-[#00F0FF]/60 bg-[#00F0FF]/10 text-[#00F0FF]'
                : 'border-[#1F2937] bg-[#121620] text-[#8B95A5] hover:text-[#E5E9F0]'
            }`}
          >
            <ScanEye className="h-3 w-3" />
            <span>Tree</span>
          </button>
          <button
            type="button"
            onClick={onResetPhone}
            aria-label="Reset virtual phone"
            className="inline-flex items-center gap-1 rounded-lg border border-[#1F2937] bg-[#121620] px-2 py-1 text-[11px] font-medium text-[#8B95A5] transition-colors hover:text-[#E5E9F0] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Android Device Bezel */}
      <div
        className="relative w-full max-w-[332px] rounded-[40px] border border-[#2B3445] bg-[#0B0E15] p-2.5 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
        data-testid="phone-stage"
      >
        <div
          ref={screenRef}
          className="relative w-full overflow-hidden rounded-[31px] border border-[#1F2937] bg-[#0D111A] select-none"
          style={{ aspectRatio: `${ANDROID_WIDTH} / ${ANDROID_HEIGHT}` }}
        >
          {/* Status bar */}
          <div className="relative z-20 flex h-8 items-center justify-between px-5 text-[11px] font-medium text-[#CBD5E1] tabular-nums">
            <span>09:41</span>
            <button
              type="button"
              onClick={() => onGlobalKey('NOTIFICATIONS')}
              aria-label="Pull down notification shade"
              className="h-2.5 w-16 rounded-full bg-[#1E2534] hover:bg-[#2C364A] transition-colors"
            />
            <span className="flex items-center gap-1.5">
              {phoneState.wifiEnabled && <Wifi className="h-3 w-3" />}
              {phoneState.bluetoothEnabled && <Bluetooth className="h-3 w-3" />}
              <span>82%</span>
            </span>
          </div>

          {/* Screen Body */}
          <div
            className="relative h-[calc(100%-64px)] overflow-hidden px-3.5 pb-2 pt-2 transition-transform duration-300"
            style={{ transform: `translateY(-${phoneState.scrollOffset * 0.14}px)` }}
          >
            {phoneState.route === 'launcher' && (
              <div className="flex h-full flex-col justify-between py-4">
                <div className="pt-4 text-center">
                  <div className="font-display text-4xl font-semibold tracking-tight text-[#F1F5F9] tabular-nums">
                    09:41
                  </div>
                  <div className="mt-1 text-xs text-[#8B95A5]">Tue, Dec 22 · San Francisco</div>
                </div>

                <div className="grid grid-cols-3 gap-x-3 gap-y-6 px-1">
                  <LauncherTile label="YouTube" color="#EF4444" icon={<Play className="h-5 w-5" />} onClick={() => onManualNodeClick(225, 790)} />
                  <LauncherTile label="Settings" color="#64748B" icon={<Settings className="h-5 w-5" />} onClick={() => onManualNodeClick(540, 790)} />
                  <LauncherTile label="Chrome" color="#0EA5E9" icon={<Globe className="h-5 w-5" />} onClick={() => onManualNodeClick(855, 790)} />
                  <LauncherTile label="Messages" color="#10B981" icon={<MessageSquare className="h-5 w-5" />} onClick={() => onManualNodeClick(225, 1190)} />
                  <LauncherTile label="Notes" color="#F59E0B" icon={<FileText className="h-5 w-5" />} onClick={() => onManualNodeClick(540, 1190)} />
                  <LauncherTile label="Weather" color="#7C3AED" icon={<CloudSun className="h-5 w-5" />} onClick={() => onManualNodeClick(855, 1190)} />
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-[#1F2937] bg-[#141925] px-3.5 py-2.5 text-xs text-[#8B95A5]">
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Search apps or web</span>
                </div>
              </div>
            )}

            {phoneState.route === 'youtube' && (
              <div className="flex h-full flex-col gap-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onManualType(460, 280, ytDraft, true);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    value={ytDraft || phoneState.youtubeQuery}
                    onChange={(e) => setYtDraft(e.target.value)}
                    placeholder="Search YouTube"
                    className="min-w-0 flex-1 rounded-xl border border-[#1F2937] bg-[#151A27] px-3 py-2 text-xs text-[#E5E9F0] placeholder:text-[#6B7688] focus:border-[#00F0FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Search YouTube"
                    className="rounded-xl bg-[#EF4444] px-2.5 py-2 text-white"
                  >
                    <Search className="h-3.5 w-3.5" />
                  </button>
                </form>

                {phoneState.youtubePlaying && (
                  <div className="rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-3 py-2 text-[11px] text-[#00F0FF]">
                    Now playing: {phoneState.youtubePlaying}
                  </div>
                )}

                {[
                  {
                    title: phoneState.youtubeSubmitted && phoneState.youtubeQuery
                      ? `${phoneState.youtubeQuery} — Live Mix`
                      : 'Ambient Lo-Fi Focus Session',
                    meta: '42K views · 1:18:04',
                    y: 770,
                  },
                  {
                    title: phoneState.youtubeSubmitted && phoneState.youtubeQuery
                      ? `Top ${phoneState.youtubeQuery} Playlist`
                      : 'Kotlin Compose Animations Guide',
                    meta: '19K views · 24:12',
                    y: 1370,
                  },
                  {
                    title: 'Android Accessibility Architecture',
                    meta: '11K views · 16:40',
                    y: 1910,
                  },
                ].map((video) => (
                  <button
                    key={video.title}
                    type="button"
                    onClick={() => onManualNodeClick(540, video.y)}
                    className="overflow-hidden rounded-xl border border-[#1F2937] bg-[#131824] text-left transition-colors hover:border-[#334155]"
                  >
                    <div className="flex h-24 items-center justify-center bg-gradient-to-br from-[#1C2333] via-[#131824] to-[#23193E]">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white">
                        <Play className="h-4 w-4 ml-0.5" />
                      </div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-xs font-medium text-[#E5E9F0] truncate">{video.title}</div>
                      <div className="mt-0.5 text-[10px] text-[#8B95A5]">{video.meta}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {phoneState.route === 'settings' && (
              <div className="flex h-full flex-col gap-2.5">
                <h3 className="px-1 pt-2 pb-1 text-lg font-semibold text-[#F1F5F9]">Settings</h3>
                <SettingRow
                  icon={<Wifi className="h-4 w-4" />}
                  label="Wi-Fi"
                  value={phoneState.wifiEnabled ? 'On' : 'Off'}
                  active={phoneState.wifiEnabled}
                  onClick={() => onManualNodeClick(540, 460)}
                />
                <SettingRow
                  icon={<Bluetooth className="h-4 w-4" />}
                  label="Bluetooth"
                  value={phoneState.bluetoothEnabled ? 'On' : 'Off'}
                  active={phoneState.bluetoothEnabled}
                  onClick={() => onManualNodeClick(540, 700)}
                />
                <SettingRow
                  icon={<Bell className="h-4 w-4" />}
                  label="Notifications"
                  value={phoneState.notificationsEnabled ? 'On' : 'Off'}
                  active={phoneState.notificationsEnabled}
                  onClick={() => onManualNodeClick(540, 940)}
                />
                <SettingRow
                  icon={<BatteryCharging className="h-4 w-4" />}
                  label="Battery"
                  value="82% · View"
                  active={phoneState.powerSaverEnabled}
                  onClick={() => onManualNodeClick(540, 1180)}
                />
              </div>
            )}

            {phoneState.route === 'settings_battery' && (
              <div className="flex h-full flex-col gap-3">
                <button
                  type="button"
                  onClick={() => onManualNodeClick(130, 245)}
                  className="inline-flex w-fit items-center gap-1 text-xs text-[#00F0FF]"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Settings</span>
                </button>
                <div className="rounded-2xl border border-[#1F2937] bg-[#141925] p-4">
                  <div className="text-3xl font-semibold text-[#10B981] tabular-nums">82%</div>
                  <div className="mt-1 text-xs text-[#8B95A5]">Estimated ~14 hr remaining · Health Good</div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#1F2937]">
                    <div className="h-full w-[82%] rounded-full bg-[#10B981]" />
                  </div>
                </div>
                <SettingRow
                  icon={<BatteryCharging className="h-4 w-4" />}
                  label="Battery Saver"
                  value={phoneState.powerSaverEnabled ? 'On' : 'Off'}
                  active={phoneState.powerSaverEnabled}
                  onClick={() => onManualNodeClick(540, 990)}
                />
              </div>
            )}

            {phoneState.route === 'chrome' && (
              <div className="flex h-full flex-col gap-3">
                <div className="rounded-xl border border-[#1F2937] bg-[#151A27] px-3 py-2 text-[11px] font-mono text-[#00F0FF] truncate">
                  {phoneState.chromeUrl}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onManualNodeClick(290, 630)}
                    className="rounded-xl border border-[#1F2937] bg-[#141925] p-3 text-left text-xs font-medium text-[#E5E9F0]"
                  >
                    Android Developers
                  </button>
                  <button
                    type="button"
                    onClick={() => onManualNodeClick(790, 630)}
                    className="rounded-xl border border-[#1F2937] bg-[#141925] p-3 text-left text-xs font-medium text-[#E5E9F0]"
                  >
                    Kotlin Docs
                  </button>
                </div>
                <div className="rounded-xl border border-[#1F2937] bg-[#121620] p-3.5 text-xs leading-relaxed text-[#8B95A5]">
                  Browser viewport ready for autonomous search, link clicks, and reading.
                </div>
              </div>
            )}

            {phoneState.route === 'messages' && (
              <div className="flex h-full flex-col justify-between">
                <div className="space-y-2 pt-1">
                  <h3 className="text-sm font-semibold text-[#F1F5F9]">Alex Chen</h3>
                  {phoneState.sentMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-2xl bg-[#1A2133] px-3 py-2 text-xs text-[#E5E9F0]"
                    >
                      <div>{msg.text}</div>
                      <div className="mt-1 text-[10px] text-[#6B7688]">{msg.time}</div>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (localDraft.trim()) {
                      onManualType(440, 1900, localDraft, false);
                      setLocalDraft('');
                    }
                    onManualNodeClick(930, 1900);
                  }}
                  className="flex items-center gap-1.5 pt-2"
                >
                  <input
                    value={localDraft || phoneState.messageDraft}
                    onChange={(e) => setLocalDraft(e.target.value)}
                    placeholder="Type a message"
                    className="min-w-0 flex-1 rounded-xl border border-[#1F2937] bg-[#151A27] px-3 py-2 text-xs text-[#E5E9F0] focus:border-[#00F0FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="rounded-xl bg-[#10B981] p-2 text-[#090B10]"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}

            {phoneState.route === 'notes' && (
              <div className="flex h-full flex-col gap-2.5">
                <h3 className="pt-1 text-base font-semibold text-[#F1F5F9]">Notes</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (noteDraft.trim()) {
                      onManualType(430, 410, noteDraft, true);
                      setNoteDraft('');
                    }
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    value={noteDraft || phoneState.noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="New note title"
                    className="min-w-0 flex-1 rounded-xl border border-[#1F2937] bg-[#151A27] px-3 py-2 text-xs text-[#E5E9F0] focus:border-[#00F0FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#00F0FF] px-3 py-2 text-xs font-semibold text-[#090B10]"
                  >
                    Add
                  </button>
                </form>
                <div className="space-y-2 overflow-y-auto">
                  {phoneState.notes.map((n, i) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#1F2937] bg-[#141925] p-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#E5E9F0] truncate">{n.title}</div>
                        <div className="mt-0.5 text-[11px] text-[#8B95A5] truncate">{n.body}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onManualNodeClick(915, 660 + i * 260)}
                        aria-label={`Delete ${n.title}`}
                        className="shrink-0 rounded-lg p-1.5 text-[#EF4444] hover:bg-[#EF4444]/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {phoneState.route === 'weather' && (
              <div className="flex h-full flex-col gap-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (cityDraft.trim()) {
                      onManualType(450, 280, cityDraft, true);
                      setCityDraft('');
                    }
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    value={cityDraft}
                    onChange={(e) => setCityDraft(e.target.value)}
                    placeholder={phoneState.weatherCity}
                    className="min-w-0 flex-1 rounded-xl border border-[#1F2937] bg-[#151A27] px-3 py-2 text-xs text-[#E5E9F0]"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#7C3AED] px-3 py-2 text-xs font-medium text-white"
                  >
                    Go
                  </button>
                </form>
                <div className="rounded-2xl border border-[#1F2937] bg-gradient-to-br from-[#162038] to-[#121620] p-4 text-center">
                  <div className="text-xs text-[#8B95A5]">{phoneState.weatherCity}</div>
                  <div className="mt-1 text-4xl font-semibold text-[#F1F5F9] tabular-nums">18°C</div>
                  <div className="mt-1 text-xs text-[#00F0FF]">Partly cloudy · Wind 12 km/h</div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Settings Shade Overlay */}
          {phoneState.shadeOpen && (
            <div className="absolute inset-0 z-25 flex flex-col justify-between bg-[#090B10]/95 p-4 pt-10 backdrop-blur-md">
              <div className="grid grid-cols-2 gap-2.5">
                <ShadeTile label="Wi-Fi" active={phoneState.wifiEnabled} onClick={() => onManualNodeClick(295, 305)} />
                <ShadeTile label="Bluetooth" active={phoneState.bluetoothEnabled} onClick={() => onManualNodeClick(785, 305)} />
                <ShadeTile label="Notifications" active={phoneState.notificationsEnabled} onClick={() => onManualNodeClick(295, 525)} />
                <ShadeTile label="Battery Saver" active={phoneState.powerSaverEnabled} onClick={() => onManualNodeClick(785, 525)} />
              </div>
              <button
                type="button"
                onClick={() => onManualNodeClick(540, 1725)}
                className="mx-auto mb-10 rounded-xl border border-[#1F2937] bg-[#151A27] px-5 py-2 text-xs font-medium text-[#E5E9F0]"
              >
                Close Shade
              </button>
            </div>
          )}

          {/* Accessibility Node Tree Inspector Overlay */}
          {showInspector && (
            <div className="pointer-events-none absolute inset-0 z-20">
              {nodes.map((node) => {
                const left = (node.boundsInScreen.left / ANDROID_WIDTH) * 100;
                const top = (node.boundsInScreen.top / ANDROID_HEIGHT) * 100;
                const width = ((node.boundsInScreen.right - node.boundsInScreen.left) / ANDROID_WIDTH) * 100;
                const height = ((node.boundsInScreen.bottom - node.boundsInScreen.top) / ANDROID_HEIGHT) * 100;
                return (
                  <div
                    key={node.id}
                    className="absolute border border-[#00F0FF]/70 bg-[#00F0FF]/[0.07]"
                    style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
                  >
                    <span className="absolute -top-3.5 left-0 bg-[#090B10]/90 px-1 font-mono text-[8px] text-[#00F0FF] whitespace-nowrap">
                      {node.index}:{node.centerX},{node.centerY}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Android Toast */}
          {phoneState.toast && (
            <div className="pointer-events-none absolute inset-x-4 bottom-12 z-30 rounded-xl border border-[#1F2937] bg-[#141925]/95 px-3 py-1.5 text-center text-[11px] text-[#E5E9F0] shadow-lg">
              {phoneState.toast}
            </div>
          )}

          {/* Virtual Mouse Cursor Overlay */}
          {overlayEnabled && (
            <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
              {cursor.rippleKey > 0 && (
                <div
                  key={cursor.rippleKey}
                  className="otivo-ripple absolute rounded-full border-2"
                  style={{
                    left: `${cursorPct.leftPct}%`,
                    top: `${cursorPct.topPct}%`,
                    width: cursorConfig.sizePx * 1.4,
                    height: cursorConfig.sizePx * 1.4,
                    borderColor: cursorConfig.color,
                  }}
                />
              )}
              <div
                className="absolute"
                style={{
                  left: `${cursorPct.leftPct}%`,
                  top: `${cursorPct.topPct}%`,
                  transition: `left ${cursorConfig.speedMs}ms cubic-bezier(0.16, 1, 0.3, 1), top ${cursorConfig.speedMs}ms cubic-bezier(0.16, 1, 0.3, 1)`,
                }}
              >
                <svg
                  width={cursorConfig.sizePx}
                  height={cursorConfig.sizePx}
                  viewBox="0 0 28 28"
                  fill="none"
                  style={{
                    filter: `drop-shadow(0 0 8px ${cursorConfig.color})`,
                  }}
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
            </div>
          )}

          {/* Draggable Floating Assistant Pill */}
          {overlayEnabled && (
            <div
              onPointerDown={handlePillPointerDown}
              onPointerMove={handlePillPointerMove}
              onPointerUp={handlePillPointerUp}
              style={{ right: pillPos.right, top: pillPos.top }}
              className="absolute z-50 flex cursor-grab items-center gap-2 rounded-full border border-[#2B3445] bg-[#121620]/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md active:cursor-grabbing"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPillCollapsed((c) => !c);
                }}
                aria-label="Toggle floating assistant pill"
                className="flex items-center gap-1.5"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: pillAccent }}
                />
                {!pillCollapsed && (
                  <span className="text-[11px] font-medium text-[#E5E9F0] whitespace-nowrap">
                    {pillLabel}
                  </span>
                )}
              </button>
              {!pillCollapsed && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStopAgent();
                  }}
                  aria-label="Emergency stop agent"
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EF4444]/20 text-[#EF4444] hover:bg-[#EF4444]/35"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                </button>
              )}
            </div>
          )}

          {/* Fast screenshot scan flash */}
          {scanKey > 0 && (
            <div
              key={scanKey}
              className="otivo-scan-flash pointer-events-none absolute inset-0 z-50 rounded-[31px] border-2 border-[#00F0FF] shadow-[inset_0_0_24px_rgba(0,240,255,0.35)]"
            />
          )}

          {/* Soft Navigation Bar */}
          <div className="absolute inset-x-0 bottom-0 z-20 flex h-8 items-center justify-around border-t border-[#1F2937]/70 bg-[#0B0E15]/95 text-[#8B95A5]">
            <button type="button" onClick={() => onGlobalKey('BACK')} aria-label="Android back" className="p-1.5 hover:text-white">
              <Triangle className="h-3 w-3 -rotate-90" />
            </button>
            <button type="button" onClick={() => onGlobalKey('HOME')} aria-label="Android home" className="p-1.5 hover:text-white">
              <Circle className="h-3 w-3" />
            </button>
            <button type="button" onClick={() => onGlobalKey('RECENTS')} aria-label="Android recents" className="p-1.5 hover:text-white">
              <Square className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Compact thumbnail of the last frame analyzed by the AI */}
      {visionEnabled && lastFrame && (
        <div className="flex w-full max-w-[332px] items-center gap-3 rounded-xl border border-[#1F2937] bg-[#121620] px-3 py-2">
          <img
            src={lastFrame.dataUrl}
            alt="Latest screen capture analyzed by AI"
            className="h-14 w-7 shrink-0 rounded border border-[#2B3445] object-cover"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[#E5E9F0]">Last AI screenshot</div>
            <div className="mt-0.5 font-mono text-[11px] text-[#8B95A5] tabular-nums">
              {lastFrame.width}×{lastFrame.height} · {(lastFrame.bytes / 1024).toFixed(1)} KB · {lastFrame.captureMs}ms
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LauncherTile({
  label,
  color,
  icon,
  onClick,
}: {
  label: string;
  color: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1.5 focus-visible:outline-none"
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl text-white transition-transform duration-150 group-hover:scale-105 group-active:scale-95"
        style={{ backgroundColor: `${color}22`, border: `1px solid ${color}55`, color }}
      >
        {icon}
      </span>
      <span className="text-[11px] font-medium text-[#CBD5E1]">{label}</span>
    </button>
  );
}

function SettingRow({
  icon,
  label,
  value,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-xl border border-[#1F2937] bg-[#141925] px-3.5 py-3 text-left transition-colors hover:border-[#334155]"
    >
      <span className="flex items-center gap-2.5 text-xs font-medium text-[#E5E9F0]">
        <span className="text-[#8B95A5]">{icon}</span>
        <span>{label}</span>
      </span>
      <span className={`text-[11px] font-medium ${active ? 'text-[#00F0FF]' : 'text-[#8B95A5]'}`}>
        {value}
      </span>
    </button>
  );
}

function ShadeTile({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border px-3 py-3.5 text-left text-xs font-medium transition-colors ${
        active
          ? 'border-[#00F0FF]/60 bg-[#00F0FF]/15 text-[#00F0FF]'
          : 'border-[#1F2937] bg-[#141925] text-[#CBD5E1]'
      }`}
    >
      <div>{label}</div>
      <div className="mt-1 text-[10px] opacity-80">{active ? 'On' : 'Off'}</div>
    </button>
  );
}
