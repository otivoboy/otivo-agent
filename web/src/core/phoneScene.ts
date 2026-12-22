import { AgentAction, findClosestNode, resolveAppPackage, UiNode } from './agentProtocol';

export type PhoneScreenRoute =
  | 'launcher'
  | 'youtube'
  | 'settings'
  | 'settings_battery'
  | 'chrome'
  | 'messages'
  | 'notes'
  | 'weather';

export interface PhoneState {
  route: PhoneScreenRoute;
  foregroundPackage: string;
  shadeOpen: boolean;
  scrollOffset: number;
  wifiEnabled: boolean;
  bluetoothEnabled: boolean;
  notificationsEnabled: boolean;
  powerSaverEnabled: boolean;
  youtubeQuery: string;
  youtubeSubmitted: boolean;
  youtubePlaying: string | null;
  chromeQuery: string;
  chromeUrl: string;
  messageDraft: string;
  sentMessages: Array<{ id: string; text: string; time: string }>;
  notes: Array<{ id: string; title: string; body: string }>;
  noteDraft: string;
  weatherCity: string;
  toast: string | null;
}

export function createInitialPhoneState(): PhoneState {
  return {
    route: 'launcher',
    foregroundPackage: 'com.android.launcher',
    shadeOpen: false,
    scrollOffset: 0,
    wifiEnabled: true,
    bluetoothEnabled: false,
    notificationsEnabled: false,
    powerSaverEnabled: false,
    youtubeQuery: '',
    youtubeSubmitted: false,
    youtubePlaying: null,
    chromeQuery: '',
    chromeUrl: 'https://news.otivo.dev',
    messageDraft: '',
    sentMessages: [
      { id: 'm1', text: 'Dinner at 7 tonight?', time: '18:14' },
    ],
    notes: [
      { id: 'n1', title: 'Groceries', body: 'Coffee beans, oat milk, blueberries' },
      { id: 'n2', title: 'Flight check-in', body: 'Confirm gate and carry-on weight' },
    ],
    noteDraft: '',
    weatherCity: 'San Francisco',
    toast: null,
  };
}

function makeNode(
  index: number,
  id: string,
  text: string,
  contentDescription: string,
  className: string,
  left: number,
  top: number,
  right: number,
  bottom: number,
  opts: { isClickable?: boolean; isEditable?: boolean; isScrollable?: boolean; sensitive?: boolean } = {}
): UiNode {
  return {
    index,
    id,
    text,
    contentDescription,
    className,
    boundsInScreen: { left, top, right, bottom },
    centerX: Math.round((left + right) / 2),
    centerY: Math.round((top + bottom) / 2),
    isClickable: opts.isClickable ?? true,
    isEditable: opts.isEditable ?? false,
    isScrollable: opts.isScrollable ?? false,
    sensitive: opts.sensitive ?? false,
  };
}

export function getUiNodes(state: PhoneState): UiNode[] {
  const nodes: UiNode[] = [];
  let idx = 0;

  if (state.shadeOpen) {
    nodes.push(
      makeNode(idx++, 'qs_wifi', `Wi-Fi: ${state.wifiEnabled ? 'On' : 'Off'}`, 'Toggle Wi-Fi', 'Switch', 80, 220, 510, 390),
      makeNode(idx++, 'qs_bt', `Bluetooth: ${state.bluetoothEnabled ? 'On' : 'Off'}`, 'Toggle Bluetooth', 'Switch', 570, 220, 1000, 390),
      makeNode(idx++, 'qs_notif', `Notifications: ${state.notificationsEnabled ? 'On' : 'Off'}`, 'Toggle notifications', 'Switch', 80, 440, 510, 610),
      makeNode(idx++, 'qs_saver', `Battery Saver: ${state.powerSaverEnabled ? 'On' : 'Off'}`, 'Toggle battery saver', 'Switch', 570, 440, 1000, 610),
      makeNode(idx++, 'shade_close', 'Close Shade', 'Dismiss quick settings', 'Button', 320, 1650, 760, 1800)
    );
    return nodes;
  }

  switch (state.route) {
    case 'launcher':
      nodes.push(
        makeNode(idx++, 'app_youtube', 'YouTube', 'Open YouTube', 'AppIcon', 90, 640, 360, 940),
        makeNode(idx++, 'app_settings', 'Settings', 'Open Settings', 'AppIcon', 405, 640, 675, 940),
        makeNode(idx++, 'app_chrome', 'Chrome', 'Open Chrome browser', 'AppIcon', 720, 640, 990, 940),
        makeNode(idx++, 'app_messages', 'Messages', 'Open Messages', 'AppIcon', 90, 1040, 360, 1340),
        makeNode(idx++, 'app_notes', 'Notes', 'Open Notes', 'AppIcon', 405, 1040, 675, 1340),
        makeNode(idx++, 'app_weather', 'Weather', 'Open Weather', 'AppIcon', 720, 1040, 990, 1340),
        makeNode(idx++, 'dock_search', 'Search apps or web', 'Search bar', 'EditText', 90, 1860, 990, 2020, { isEditable: true })
      );
      break;

    case 'youtube':
      nodes.push(
        makeNode(idx++, 'yt_search', state.youtubeQuery || 'Search YouTube', 'YouTube search bar', 'EditText', 60, 210, 860, 350, { isEditable: true }),
        makeNode(idx++, 'yt_search_btn', 'Search', 'Submit search', 'Button', 880, 210, 1020, 350),
        makeNode(
          idx++,
          'yt_video_1',
          state.youtubeSubmitted && state.youtubeQuery
            ? `${state.youtubeQuery} — Live Mix`
            : 'Ambient Lo-Fi Focus Session',
          'Play first video',
          'Card',
          60,
          500,
          1020,
          1040
        ),
        makeNode(
          idx++,
          'yt_video_2',
          state.youtubeSubmitted && state.youtubeQuery
            ? `Top ${state.youtubeQuery} Playlist`
            : 'Kotlin Compose Animations Guide',
          'Play second video',
          'Card',
          60,
          1100,
          1020,
          1640
        ),
        makeNode(idx++, 'yt_video_3', 'Android Accessibility Architecture', 'Play third video', 'Card', 60, 1700, 1020, 2120)
      );
      break;

    case 'settings':
      nodes.push(
        makeNode(idx++, 'set_wifi', `Wi-Fi (${state.wifiEnabled ? 'On' : 'Off'})`, 'Toggle Wi-Fi', 'Switch', 60, 360, 1020, 560),
        makeNode(idx++, 'set_bt', `Bluetooth (${state.bluetoothEnabled ? 'On' : 'Off'})`, 'Toggle Bluetooth', 'Switch', 60, 600, 1020, 800),
        makeNode(idx++, 'set_notif', `Notifications (${state.notificationsEnabled ? 'On' : 'Off'})`, 'Toggle Notifications', 'Switch', 60, 840, 1020, 1040),
        makeNode(idx++, 'set_battery', 'Battery (82%)', 'Open Battery settings', 'ListItem', 60, 1080, 1020, 1280)
      );
      break;

    case 'settings_battery':
      nodes.push(
        makeNode(idx++, 'bat_back', 'Back', 'Return to Settings', 'Button', 40, 180, 220, 310),
        makeNode(idx++, 'bat_saver', `Battery Saver (${state.powerSaverEnabled ? 'On' : 'Off'})`, 'Toggle Battery Saver', 'Switch', 60, 880, 1020, 1100),
        makeNode(idx++, 'bat_health', 'Battery Health: Good (82%)', 'Battery status summary', 'Text', 60, 420, 1020, 760, { isClickable: false })
      );
      break;

    case 'chrome':
      nodes.push(
        makeNode(idx++, 'chrome_url', state.chromeQuery || state.chromeUrl, 'Address and search bar', 'EditText', 60, 210, 860, 350, { isEditable: true }),
        makeNode(idx++, 'chrome_go', 'Go', 'Navigate to URL', 'Button', 880, 210, 1020, 350),
        makeNode(idx++, 'chrome_bm_1', 'Android Developers', 'Open Android Developers bookmark', 'Link', 60, 500, 520, 760),
        makeNode(idx++, 'chrome_bm_2', 'Kotlin Docs', 'Open Kotlin Docs bookmark', 'Link', 560, 500, 1020, 760)
      );
      break;

    case 'messages':
      nodes.push(
        makeNode(idx++, 'msg_input', state.messageDraft || 'Type a message', 'Message input field', 'EditText', 60, 1820, 820, 1980, { isEditable: true }),
        makeNode(idx++, 'msg_send', 'Send', 'Send message', 'Button', 840, 1820, 1020, 1980, { sensitive: true })
      );
      break;

    case 'notes':
      nodes.push(
        makeNode(idx++, 'note_input', state.noteDraft || 'New note title', 'New note input', 'EditText', 60, 340, 800, 480, { isEditable: true }),
        makeNode(idx++, 'note_add', 'Add Note', 'Save new note', 'Button', 820, 340, 1020, 480)
      );
      state.notes.slice(0, 4).forEach((note, i) => {
        const top = 560 + i * 260;
        nodes.push(
          makeNode(idx++, `note_del_${note.id}`, `Delete ${note.title}`, `Delete note ${note.title}`, 'Button', 820, top + 40, 1010, top + 160, { sensitive: true })
        );
      });
      break;

    case 'weather':
      nodes.push(
        makeNode(idx++, 'weather_city_input', state.weatherCity, 'Search city weather', 'EditText', 60, 210, 840, 350, { isEditable: true }),
        makeNode(idx++, 'weather_search_btn', 'Update', 'Update forecast city', 'Button', 860, 210, 1020, 350)
      );
      break;
  }

  // Soft navigation bar nodes at bottom
  nodes.push(
    makeNode(idx++, 'nav_back', 'Back', 'System back', 'NavButton', 140, 2180, 360, 2340),
    makeNode(idx++, 'nav_home', 'Home', 'System home', 'NavButton', 430, 2180, 650, 2340),
    makeNode(idx++, 'nav_recents', 'Recents', 'Recent apps', 'NavButton', 720, 2180, 940, 2340)
  );

  return nodes;
}

export function routeForPackage(pkg: string): PhoneScreenRoute | null {
  switch (pkg) {
    case 'com.google.android.youtube':
      return 'youtube';
    case 'com.android.settings':
      return 'settings';
    case 'com.android.chrome':
      return 'chrome';
    case 'com.google.android.apps.messaging':
      return 'messages';
    case 'com.otivo.notes':
      return 'notes';
    case 'com.otivo.weather':
      return 'weather';
    case 'com.android.launcher':
      return 'launcher';
    default:
      return null;
  }
}

export function packageForRoute(route: PhoneScreenRoute): string {
  switch (route) {
    case 'youtube':
      return 'com.google.android.youtube';
    case 'settings':
    case 'settings_battery':
      return 'com.android.settings';
    case 'chrome':
      return 'com.android.chrome';
    case 'messages':
      return 'com.google.android.apps.messaging';
    case 'notes':
      return 'com.otivo.notes';
    case 'weather':
      return 'com.otivo.weather';
    case 'launcher':
      return 'com.android.launcher';
  }
}

export function applyAgentAction(state: PhoneState, action: AgentAction): PhoneState {
  const next: PhoneState = {
    ...state,
    sentMessages: [...state.sentMessages],
    notes: [...state.notes],
    toast: null,
  };

  switch (action.action) {
    case 'GLOBAL':
      if (action.key === 'HOME') {
        next.route = 'launcher';
        next.foregroundPackage = 'com.android.launcher';
        next.shadeOpen = false;
        next.scrollOffset = 0;
      } else if (action.key === 'BACK') {
        if (next.shadeOpen) {
          next.shadeOpen = false;
        } else if (next.route === 'settings_battery') {
          next.route = 'settings';
        } else {
          next.route = 'launcher';
          next.foregroundPackage = 'com.android.launcher';
        }
      } else if (action.key === 'NOTIFICATIONS') {
        next.shadeOpen = !next.shadeOpen;
      } else if (action.key === 'RECENTS') {
        next.toast = 'Showing recent tasks';
      }
      return next;

    case 'SCROLL':
      next.scrollOffset =
        action.direction === 'DOWN'
          ? Math.min(280, next.scrollOffset + 140)
          : Math.max(0, next.scrollOffset - 140);
      next.toast = `Scrolled ${action.direction?.toLowerCase() || 'down'}`;
      return next;

    case 'OPEN_APP': {
      const pkg = resolveAppPackage(action.package_or_name || '');
      const route = pkg ? routeForPackage(pkg) : null;
      if (pkg && route) {
        next.route = route;
        next.foregroundPackage = pkg;
        next.shadeOpen = false;
        next.scrollOffset = 0;
        next.toast = `Opened ${action.package_or_name}`;
      } else {
        next.toast = `App not found: ${action.package_or_name}`;
      }
      return next;
    }

    case 'TYPE': {
      const nodes = getUiNodes(state);
      const target =
        action.x !== undefined && action.y !== undefined
          ? findClosestNode(action.x, action.y, nodes, 180)
          : null;
      const typed = (action.text || '').trim();
      if (!target) {
        next.toast = 'No input field found at target';
        return next;
      }
      if (target.id === 'yt_search') {
        next.youtubeQuery = typed;
        next.youtubeSubmitted = Boolean(action.press_enter);
        next.toast = `Searched YouTube for "${typed}"`;
      } else if (target.id === 'chrome_url') {
        next.chromeQuery = typed;
        next.chromeUrl = typed.startsWith('http') ? typed : `https://search.local/?q=${encodeURIComponent(typed)}`;
        next.toast = `Navigated Chrome to "${typed}"`;
      } else if (target.id === 'msg_input') {
        next.messageDraft = typed;
        next.toast = 'Drafted message';
      } else if (target.id === 'note_input') {
        next.noteDraft = typed;
        if (action.press_enter && typed) {
          next.notes = [{ id: `n${Date.now()}`, title: typed, body: 'Saved by OTIVO Agent' }, ...next.notes];
          next.noteDraft = '';
          next.toast = `Added note "${typed}"`;
        }
      } else if (target.id === 'weather_city_input') {
        next.weatherCity = typed || next.weatherCity;
        next.toast = `Forecast updated for ${next.weatherCity}`;
      } else if (target.id === 'dock_search') {
        const pkg = resolveAppPackage(typed);
        const route = pkg ? routeForPackage(pkg) : null;
        if (pkg && route) {
          next.route = route;
          next.foregroundPackage = pkg;
          next.toast = `Launched ${typed}`;
        }
      }
      return next;
    }

    case 'CLICK': {
      if (action.x === undefined || action.y === undefined) return next;
      const nodes = getUiNodes(state);
      const target = findClosestNode(action.x, action.y, nodes, 150);
      if (!target) return next;

      switch (target.id) {
        case 'app_youtube':
        case 'app_settings':
        case 'app_chrome':
        case 'app_messages':
        case 'app_notes':
        case 'app_weather': {
          const route = target.id.replace('app_', '') as PhoneScreenRoute;
          next.route = route;
          next.foregroundPackage = packageForRoute(route);
          next.shadeOpen = false;
          next.scrollOffset = 0;
          break;
        }
        case 'qs_wifi':
        case 'set_wifi':
          next.wifiEnabled = !next.wifiEnabled;
          next.toast = `Wi-Fi ${next.wifiEnabled ? 'enabled' : 'disabled'}`;
          break;
        case 'qs_bt':
        case 'set_bt':
          next.bluetoothEnabled = !next.bluetoothEnabled;
          next.toast = `Bluetooth ${next.bluetoothEnabled ? 'enabled' : 'disabled'}`;
          break;
        case 'qs_notif':
        case 'set_notif':
          next.notificationsEnabled = !next.notificationsEnabled;
          next.toast = `Notifications ${next.notificationsEnabled ? 'enabled' : 'disabled'}`;
          break;
        case 'qs_saver':
        case 'bat_saver':
          next.powerSaverEnabled = !next.powerSaverEnabled;
          next.toast = `Battery Saver ${next.powerSaverEnabled ? 'enabled' : 'disabled'}`;
          break;
        case 'set_battery':
          next.route = 'settings_battery';
          next.foregroundPackage = 'com.android.settings';
          break;
        case 'bat_back':
          next.route = 'settings';
          break;
        case 'shade_close':
          next.shadeOpen = false;
          break;
        case 'yt_search_btn':
          next.youtubeSubmitted = true;
          next.toast = next.youtubeQuery ? `Showing results for "${next.youtubeQuery}"` : 'Showing top videos';
          break;
        case 'yt_video_1':
        case 'yt_video_2':
        case 'yt_video_3':
          next.youtubePlaying = target.text;
          next.toast = `Playing: ${target.text}`;
          break;
        case 'chrome_go':
          if (next.chromeQuery) {
            next.chromeUrl = next.chromeQuery.startsWith('http')
              ? next.chromeQuery
              : `https://search.local/?q=${encodeURIComponent(next.chromeQuery)}`;
          }
          break;
        case 'chrome_bm_1':
          next.chromeUrl = 'https://developer.android.com/compose';
          next.chromeQuery = 'Android Developers';
          break;
        case 'chrome_bm_2':
          next.chromeUrl = 'https://kotlinlang.org/docs/home.html';
          next.chromeQuery = 'Kotlin Docs';
          break;
        case 'msg_send':
          if (next.messageDraft.trim()) {
            next.sentMessages.push({
              id: `m${Date.now()}`,
              text: next.messageDraft.trim(),
              time: 'Now',
            });
            next.messageDraft = '';
            next.toast = 'Message sent';
          }
          break;
        case 'note_add':
          if (next.noteDraft.trim()) {
            next.notes.unshift({
              id: `n${Date.now()}`,
              title: next.noteDraft.trim(),
              body: 'Created on device',
            });
            next.noteDraft = '';
            next.toast = 'Note saved';
          }
          break;
        case 'weather_search_btn':
          next.toast = `Updated weather for ${next.weatherCity}`;
          break;
        case 'nav_home':
          next.route = 'launcher';
          next.foregroundPackage = 'com.android.launcher';
          next.shadeOpen = false;
          break;
        case 'nav_back':
          if (next.shadeOpen) next.shadeOpen = false;
          else if (next.route === 'settings_battery') next.route = 'settings';
          else {
            next.route = 'launcher';
            next.foregroundPackage = 'com.android.launcher';
          }
          break;
        case 'nav_recents':
          next.toast = 'Recents overview';
          break;
        default:
          if (target.id.startsWith('note_del_')) {
            const noteId = target.id.replace('note_del_', '');
            next.notes = next.notes.filter((n) => n.id !== noteId);
            next.toast = 'Note deleted';
          }
      }
      return next;
    }

    case 'DONE':
      return next;
  }
}
