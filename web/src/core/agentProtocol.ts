export type AgentStatus =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'acting'
  | 'awaiting_confirmation'
  | 'done'
  | 'error';

export type ActionType = 'OPEN_APP' | 'CLICK' | 'TYPE' | 'SCROLL' | 'GLOBAL' | 'DONE';

export interface AgentAction {
  action: ActionType;
  package_or_name?: string;
  x?: number;
  y?: number;
  text?: string;
  press_enter?: boolean;
  direction?: 'DOWN' | 'UP' | 'LEFT' | 'RIGHT';
  key?: 'HOME' | 'BACK' | 'RECENTS' | 'NOTIFICATIONS';
  message?: string;
  thought: string;
  screen_summary?: string;
  on_track?: boolean;
  verification_note?: string;
}

export interface UiNode {
  index: number;
  id: string;
  text: string;
  contentDescription: string;
  className: string;
  boundsInScreen: { left: number; top: number; right: number; bottom: number };
  centerX: number;
  centerY: number;
  isClickable: boolean;
  isEditable: boolean;
  isScrollable?: boolean;
  sensitive?: boolean;
}

export interface ActionLogEntry {
  id: string;
  step: number;
  action: ActionType;
  title: string;
  thought: string;
  coordinates?: string;
  timestamp: string;
  status: 'ok' | 'pending' | 'cancelled' | 'error';
  screenSummary?: string;
  onTrack?: boolean;
  verificationNote?: string;
  usedVision?: boolean;
}

export interface CommandHistoryItem {
  id: string;
  goal: string;
  steps: number;
  outcome: string;
  timestamp: string;
}

export interface CursorConfig {
  sizePx: number;
  color: string;
  speedMs: number;
}

export interface SafetyConfig {
  maxSteps: number;
  confirmSensitiveTaps: boolean;
  ttsEnabled: boolean;
}

export const ANDROID_WIDTH = 1080;
export const ANDROID_HEIGHT = 2400;

export const APP_REGISTRY: Array<{ name: string; packageName: string; aliases: string[] }> = [
  { name: 'YouTube', packageName: 'com.google.android.youtube', aliases: ['yt', 'video', 'music'] },
  { name: 'Settings', packageName: 'com.android.settings', aliases: ['prefs', 'system', 'battery', 'wifi'] },
  { name: 'Chrome', packageName: 'com.android.chrome', aliases: ['browser', 'web', 'internet'] },
  { name: 'Messages', packageName: 'com.google.android.apps.messaging', aliases: ['sms', 'chat', 'texts'] },
  { name: 'Notes', packageName: 'com.otivo.notes', aliases: ['memo', 'notepad'] },
  { name: 'Weather', packageName: 'com.otivo.weather', aliases: ['forecast', 'climate'] },
];

export function resolveAppPackage(packageOrName: string): string | null {
  const needle = packageOrName.trim().toLowerCase();
  if (!needle) return null;

  for (const app of APP_REGISTRY) {
    if (
      app.packageName.toLowerCase() === needle ||
      app.name.toLowerCase() === needle ||
      app.aliases.some((alias) => alias === needle)
    ) {
      return app.packageName;
    }
  }
  for (const app of APP_REGISTRY) {
    if (
      app.name.toLowerCase().includes(needle) ||
      app.packageName.toLowerCase().includes(needle) ||
      app.aliases.some((alias) => needle.includes(alias))
    ) {
      return app.packageName;
    }
  }
  return null;
}

export function parseAgentAction(raw: string): AgentAction {
  const trimmed = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(trimmed) as Partial<AgentAction>;
  if (!parsed || typeof parsed !== 'object' || typeof parsed.action !== 'string') {
    throw new Error('Model response missing valid "action" field.');
  }

  const action = parsed.action.toUpperCase() as ActionType;
  const validActions: ActionType[] = ['OPEN_APP', 'CLICK', 'TYPE', 'SCROLL', 'GLOBAL', 'DONE'];
  if (!validActions.includes(action)) {
    throw new Error(`Unsupported agent action: ${parsed.action}`);
  }

  const thought = typeof parsed.thought === 'string' ? parsed.thought : '';
  const visionMeta = {
    ...(typeof parsed.screen_summary === 'string' ? { screen_summary: parsed.screen_summary.trim() } : {}),
    ...(typeof parsed.on_track === 'boolean' ? { on_track: parsed.on_track } : {}),
    ...(typeof parsed.verification_note === 'string' ? { verification_note: parsed.verification_note.trim() } : {}),
  };

  switch (action) {
    case 'OPEN_APP':
      if (!parsed.package_or_name || typeof parsed.package_or_name !== 'string') {
        throw new Error('OPEN_APP requires package_or_name.');
      }
      return { action, package_or_name: parsed.package_or_name, thought, ...visionMeta };
    case 'CLICK':
      if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number') {
        throw new Error('CLICK requires numeric x and y coordinates.');
      }
      return {
        action,
        x: Math.round(clamp(parsed.x, 0, ANDROID_WIDTH)),
        y: Math.round(clamp(parsed.y, 0, ANDROID_HEIGHT)),
        thought,
        ...visionMeta,
      };
    case 'TYPE':
      if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number' || typeof parsed.text !== 'string') {
        throw new Error('TYPE requires x, y, and text.');
      }
      return {
        action,
        x: Math.round(clamp(parsed.x, 0, ANDROID_WIDTH)),
        y: Math.round(clamp(parsed.y, 0, ANDROID_HEIGHT)),
        text: parsed.text,
        press_enter: Boolean(parsed.press_enter),
        thought,
        ...visionMeta,
      };
    case 'SCROLL': {
      const dir = (parsed.direction || 'DOWN').toUpperCase();
      if (dir !== 'DOWN' && dir !== 'UP' && dir !== 'LEFT' && dir !== 'RIGHT') {
        throw new Error(`Invalid SCROLL direction: ${parsed.direction}`);
      }
      return { action, direction: dir, thought, ...visionMeta };
    }
    case 'GLOBAL': {
      const key = (parsed.key || 'HOME').toUpperCase();
      if (key !== 'HOME' && key !== 'BACK' && key !== 'RECENTS' && key !== 'NOTIFICATIONS') {
        throw new Error(`Invalid GLOBAL key: ${parsed.key}`);
      }
      return { action, key, thought, ...visionMeta };
    }
    case 'DONE':
      return {
        action,
        message: typeof parsed.message === 'string' ? parsed.message : 'Task complete.',
        thought,
        ...visionMeta,
      };
  }
}

export function isSensitiveAction(action: AgentAction, nodes: UiNode[]): { sensitive: boolean; reason: string } {
  if (action.action !== 'CLICK' || action.x === undefined || action.y === undefined) {
    return { sensitive: false, reason: '' };
  }
  const target = findClosestNode(action.x, action.y, nodes, 140);
  if (!target) return { sensitive: false, reason: '' };

  if (target.sensitive) {
    return { sensitive: true, reason: `Potentially irreversible tap on "${target.text || target.contentDescription}"` };
  }
  const label = `${target.text} ${target.contentDescription}`.toLowerCase();
  const keywords = ['send', 'delete', 'pay', 'purchase', 'erase', 'transfer', 'uninstall'];
  const hit = keywords.find((kw) => label.includes(kw));
  if (hit) {
    return { sensitive: true, reason: `Sensitive action ("${hit}") on "${target.text || target.contentDescription}"` };
  }
  return { sensitive: false, reason: '' };
}

export function findClosestNode(x: number, y: number, nodes: UiNode[], maxDistance = 120): UiNode | null {
  let best: UiNode | null = null;
  let bestDist = Infinity;

  for (const node of nodes) {
    const inside =
      x >= node.boundsInScreen.left &&
      x <= node.boundsInScreen.right &&
      y >= node.boundsInScreen.top &&
      y <= node.boundsInScreen.bottom;

    if (inside) {
      const dist = Math.hypot(node.centerX - x, node.centerY - y);
      if (dist < bestDist) {
        best = node;
        bestDist = dist;
      }
    }
  }

  if (best) return best;

  for (const node of nodes) {
    const dist = Math.hypot(node.centerX - x, node.centerY - y);
    if (dist <= maxDistance && dist < bestDist) {
      best = node;
      bestDist = dist;
    }
  }
  return best;
}

export function toPercentCoords(x: number, y: number): { leftPct: number; topPct: number } {
  return {
    leftPct: clamp((x / ANDROID_WIDTH) * 100, 0, 100),
    topPct: clamp((y / ANDROID_HEIGHT) * 100, 0, 100),
  };
}

export function buildObservePrompt(params: {
  goal: string;
  foregroundPackage: string;
  nodes: UiNode[];
  history: string[];
  hasScreenshot?: boolean;
}): string {
  const nodeLines = params.nodes.map((n) => {
    const label = n.text || n.contentDescription || n.id;
    const flags = [
      n.isClickable ? 'click' : '',
      n.isEditable ? 'edit' : '',
      n.isScrollable ? 'scroll' : '',
      n.sensitive ? 'sensitive' : '',
    ]
      .filter(Boolean)
      .join(',');
    return `[${n.index}] "${label}" (${n.className}) @(${n.centerX},${n.centerY}) [${flags}]`;
  });

  const visionNote = params.hasScreenshot
    ? 'A live JPEG screenshot of the current phone screen is attached. Read the visible page text and verify visually whether the previous action put you on the correct screen in the right order for the user goal.'
    : 'No screenshot attached for this step; rely on the interactive UI node list.';

  return [
    `User goal: ${params.goal}`,
    visionNote,
    `Screen resolution: ${ANDROID_WIDTH}x${ANDROID_HEIGHT}`,
    `Foreground package: ${params.foregroundPackage}`,
    `Available apps: ${APP_REGISTRY.map((a) => `${a.name} (${a.packageName})`).join(', ')}`,
    `Recent actions: ${params.history.length ? params.history.slice(-8).join(' -> ') : 'None'}`,
    `Interactive UI nodes:\n${nodeLines.join('\n')}`,
  ].join('\n\n');
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
