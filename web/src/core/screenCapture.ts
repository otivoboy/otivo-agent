import { ANDROID_HEIGHT, ANDROID_WIDTH } from './agentProtocol';
import { getUiNodes, PhoneState } from './phoneScene';

export interface CapturedFrame {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  bytes: number;
  captureMs: number;
}

const MAX_BASE64_LENGTH = 2_800_000;

export function sanitizeScreenshotInput(input: unknown): { base64: string; mimeType: 'image/jpeg' | 'image/png' } | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_BASE64_LENGTH) return null;

  const dataUrlMatch = /^data:(image\/(?:jpeg|jpg|png));base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (dataUrlMatch) {
    const rawMime = dataUrlMatch[1].toLowerCase();
    const mimeType = rawMime === 'image/png' ? 'image/png' : 'image/jpeg';
    const base64 = dataUrlMatch[2].replace(/\s+/g, '');
    return base64.length > 0 ? { base64, mimeType } : null;
  }

  const cleaned = trimmed.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(cleaned)) return null;
  return { base64: cleaned, mimeType: 'image/jpeg' };
}

export function estimateBase64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

/**
 * Renders the current virtual Android screen directly onto a compact JPEG canvas
 * in a few milliseconds so the AI can visually read the page and verify step order.
 */
export function captureVirtualScreen(
  state: PhoneState,
  options: { width?: number; quality?: number } = {}
): CapturedFrame | null {
  if (typeof document === 'undefined') return null;
  const start = performance.now();

  const width = options.width ?? 360;
  const height = Math.round((width * ANDROID_HEIGHT) / ANDROID_WIDTH);
  const scale = width / ANDROID_WIDTH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base background
  ctx.fillStyle = '#0D111A';
  ctx.fillRect(0, 0, width, height);

  // Status bar
  ctx.fillStyle = '#0B0E15';
  ctx.fillRect(0, 0, width, 120 * scale);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `600 ${Math.round(32 * scale)}px sans-serif`;
  ctx.fillText('09:41', 50 * scale, 72 * scale);
  ctx.textAlign = 'right';
  ctx.fillText(
    `${state.wifiEnabled ? 'WiFi ' : ''}${state.bluetoothEnabled ? 'BT ' : ''}82%`,
    (ANDROID_WIDTH - 50) * scale,
    72 * scale
  );
  ctx.textAlign = 'left';

  // Route header label
  const routeTitle =
    state.shadeOpen
      ? 'Quick Settings Shade'
      : state.route === 'launcher'
        ? 'Android Home'
        : state.route === 'settings_battery'
          ? 'Settings > Battery'
          : state.route.charAt(0).toUpperCase() + state.route.slice(1);

  ctx.fillStyle = '#00F0FF';
  ctx.font = `600 ${Math.round(34 * scale)}px sans-serif`;
  ctx.fillText(routeTitle, 60 * scale, 168 * scale);

  // Active state summary strip for clear visual OCR
  const summaryLine =
    state.route === 'youtube'
      ? `Query: ${state.youtubeQuery || '(none)'}${state.youtubeSubmitted ? ' [results shown]' : ''}${state.youtubePlaying ? ` | Playing: ${state.youtubePlaying}` : ''}`
      : state.route === 'settings' || state.route === 'settings_battery'
        ? `Wi-Fi: ${state.wifiEnabled ? 'ON' : 'OFF'} | BT: ${state.bluetoothEnabled ? 'ON' : 'OFF'} | Notif: ${state.notificationsEnabled ? 'ON' : 'OFF'} | Saver: ${state.powerSaverEnabled ? 'ON' : 'OFF'}`
        : state.route === 'messages'
          ? `Messages: ${state.sentMessages.length} | Draft: ${state.messageDraft || '(empty)'}`
          : state.route === 'notes'
            ? `Notes: ${state.notes.map((n) => n.title).join(', ')}`
            : state.route === 'weather'
              ? `City: ${state.weatherCity} | 18C Partly cloudy`
              : state.route === 'chrome'
                ? `URL: ${state.chromeUrl}`
                : state.foregroundPackage;

  ctx.fillStyle = '#94A3B8';
  ctx.font = `400 ${Math.round(24 * scale)}px sans-serif`;
  ctx.fillText(summaryLine.slice(0, 62), 60 * scale, 206 * scale);

  // Draw all interactive UI nodes with clear high-contrast boxes and labels
  const nodes = getUiNodes(state);
  for (const node of nodes) {
    const x = node.boundsInScreen.left * scale;
    const y = node.boundsInScreen.top * scale;
    const w = (node.boundsInScreen.right - node.boundsInScreen.left) * scale;
    const h = (node.boundsInScreen.bottom - node.boundsInScreen.top) * scale;

    ctx.fillStyle = node.sensitive
      ? '#2E1419'
      : node.isEditable
        ? '#141D2E'
        : node.className === 'NavButton'
          ? '#0B0E15'
          : '#161C2B';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = node.sensitive
      ? '#EF4444'
      : node.isEditable
        ? '#00F0FF'
        : '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#E5E9F0';
    ctx.font = `600 ${Math.max(9, Math.round(30 * scale))}px sans-serif`;
    const label = (node.text || node.contentDescription || node.id).slice(0, 34);
    ctx.fillText(label, x + 10 * scale, y + Math.min(h / 2 + 4, 62 * scale));

    ctx.fillStyle = '#64748B';
    ctx.font = `400 ${Math.max(8, Math.round(20 * scale))}px monospace`;
    ctx.fillText(`${node.centerX},${node.centerY}`, x + 10 * scale, y + h - 8 * scale);
  }

  // Toast overlay if present
  if (state.toast) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(80 * scale, 2020 * scale, (ANDROID_WIDTH - 160) * scale, 100 * scale);
    ctx.fillStyle = '#00F0FF';
    ctx.font = `500 ${Math.round(26 * scale)}px sans-serif`;
    ctx.fillText(state.toast.slice(0, 48), 110 * scale, 2080 * scale);
  }

  const quality = options.quality ?? 0.72;
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return {
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
    width,
    height,
    bytes: estimateBase64Bytes(base64),
    captureMs: Math.max(1, Math.round(performance.now() - start)),
  };
}
