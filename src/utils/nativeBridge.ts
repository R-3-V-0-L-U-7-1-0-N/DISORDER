/**
 * DISORDER — Web, PWA & Native Android Platform Bridge
 *
 * Bridges Capacitor native Android plugins (OAuthBrowser, FileExport, App/Back, StatusBar/SplashScreen)
 * alongside browser/PWA download, Web Share, Clipboard, and HTTPS Service Worker registration.
 */

export type RuntimePlatform = 'android' | 'ios' | 'web';

export type SaveExportMethod =
  | 'native_share'
  | 'native_file'
  | 'web_share'
  | 'browser_download'
  | 'clipboard'
  | 'cancelled'
  | 'error';

export interface SaveExportResult {
  ok: boolean;
  method: SaveExportMethod;
  savedPath?: string;
  detail?: string;
}

export const ANDROID_BACK_EVENT = 'bl:android-back';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    App?: {
      addListener?: (
        eventName: 'backButton' | 'appUrlOpen',
        listenerFunc: (data: { canGoBack?: boolean; url?: string }) => void
      ) => Promise<{ remove: () => Promise<void> | void }> | { remove: () => void };
      getLaunchUrl?: () => Promise<{ url?: string } | null | undefined>;
      exitApp?: () => Promise<void> | void;
    };
    OAuthBrowser?: {
      openUrl?: (opts: { url: string }) => Promise<{ ok?: boolean; error?: string }>;
    };
    FileExport?: CapacitorFileExportPlugin;
    StatusBar?: {
      setStyle?: (opts: { style: string }) => Promise<void>;
      setBackgroundColor?: (opts: { color: string }) => Promise<void>;
    };
    SplashScreen?: {
      hide?: (opts?: { fadeOutDuration?: number }) => Promise<void> | void;
    };
    Haptics?: {
      impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
    };
  };
}

function getCapacitorGlobal(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap && typeof cap === 'object' ? cap : null;
}

export function getRuntimePlatform(): RuntimePlatform {
  const cap = getCapacitorGlobal();
  if (cap?.isNativePlatform?.()) {
    const plat = cap.getPlatform?.();
    if (plat === 'android') return 'android';
    if (plat === 'ios') return 'ios';
  }
  return 'web';
}

export function isNativeApp(): boolean {
  const cap = getCapacitorGlobal();
  return Boolean(cap?.isNativePlatform?.());
}

export function isNativeAndroid(): boolean {
  return getRuntimePlatform() === 'android';
}

export async function hideNativeSplash(fadeOutDuration: number = 0): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration });
    return;
  } catch {
    // Fallback to global Capacitor plugin proxy if direct module unavailable
  }
  try {
    await getCapacitorGlobal()?.Plugins?.SplashScreen?.hide?.({ fadeOutDuration });
  } catch {
    // Ignore splash hide errors
  }
}

export async function initNativeChrome(options?: { deferSplashHide?: boolean }): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#000000' });
  } catch {
    const plugins = getCapacitorGlobal()?.Plugins;
    try {
      await plugins?.StatusBar?.setStyle?.({ style: 'DARK' });
      await plugins?.StatusBar?.setBackgroundColor?.({ color: '#000000' });
    } catch {
      // Ignore unsupported platform status bar calls
    }
  }
  if (!options?.deferSplashHide) {
    await hideNativeSplash(0);
  }
  void import('./monetizationBridge')
    .then((m) => m.initNativeAdMob())
    .catch(() => {});
  void import('./playGamesBridge')
    .then((m) => m.initPlayGamesSession())
    .catch(() => {});
}

export function triggerNativeHaptic(style: 'LIGHT' | 'MEDIUM' | 'HEAVY' = 'LIGHT'): void {
  if (!isNativeApp()) return;
  try {
    void getCapacitorGlobal()?.Plugins?.Haptics?.impact?.({ style });
  } catch {
    // Ignore haptics errors
  }
}

const nestedBackStack: Array<() => void> = [];

export function dispatchNestedBackEvent(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  if (nestedBackStack.length > 0) {
    const top = nestedBackStack[nestedBackStack.length - 1];
    top();
    return true;
  }
  if (typeof CustomEvent === 'undefined') {
    return false;
  }
  const ev = new CustomEvent(ANDROID_BACK_EVENT, { cancelable: true });
  window.dispatchEvent(ev);
  return ev.defaultPrevented;
}

export function subscribeNestedBack(onClose: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  nestedBackStack.push(onClose);
  return () => {
    const idx = nestedBackStack.lastIndexOf(onClose);
    if (idx >= 0) nestedBackStack.splice(idx, 1);
  };
}

export function registerNativeBackHandler(handler: () => boolean): () => void {
  if (!isNativeApp()) return () => {};
  const appPlugin = getCapacitorGlobal()?.Plugins?.App;
  if (!appPlugin?.addListener) return () => {};

  let disposed = false;
  let removeHandle: { remove: () => Promise<void> | void } | null = null;

  const maybePromise = appPlugin.addListener('backButton', () => {
    if (disposed) return;
    const consumed = handler();
    if (!consumed) {
      try {
        void appPlugin.exitApp?.();
      } catch {
        // Ignore exit errors
      }
    }
  });

  if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
    void (maybePromise as Promise<{ remove: () => Promise<void> | void }>)
      .then((h) => {
        if (disposed) {
          void h?.remove?.();
        } else {
          removeHandle = h;
        }
      })
      .catch(() => {});
  } else if (maybePromise && typeof (maybePromise as { remove?: unknown }).remove === 'function') {
    removeHandle = maybePromise as { remove: () => void };
  }

  return () => {
    disposed = true;
    try {
      void removeHandle?.remove?.();
    } catch {
      // Ignore listener removal errors
    }
  };
}

export type NativeFileExportMode = 'prompt' | 'save' | 'share';

export interface SaveExportOptions {
  mode?: NativeFileExportMode;
  lang?: 'ar' | 'en';
}

interface CapacitorFileExportPlugin {
  exportFile: (opts: {
    filename: string;
    content: string;
    title?: string;
    mode?: NativeFileExportMode;
    labelSave?: string;
    labelShare?: string;
    labelCancel?: string;
  }) => Promise<{
    ok?: boolean;
    method?: SaveExportMethod;
    savedPath?: string;
    detail?: string;
  }>;
}

let cachedFileExportPlugin: CapacitorFileExportPlugin | null = null;

async function getNativeFileExportHandle(): Promise<{ plugin: CapacitorFileExportPlugin } | null> {
  if (!isNativeAndroid()) return null;
  if (cachedFileExportPlugin) return { plugin: cachedFileExportPlugin };
  try {
    const direct = getCapacitorGlobal()?.Plugins?.FileExport;
    if (direct && typeof direct.exportFile === 'function') {
      cachedFileExportPlugin = direct;
      return { plugin: cachedFileExportPlugin };
    }
    const { registerPlugin } = await import('@capacitor/core');
    cachedFileExportPlugin = registerPlugin<CapacitorFileExportPlugin>('FileExport');
    return { plugin: cachedFileExportPlugin };
  } catch {
    return null;
  }
}

export async function exportSaveFileSmart(
  filename: string,
  content: string,
  shareTitle: string = 'DISORDER Save Backup',
  opts?: SaveExportOptions
): Promise<SaveExportResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ok: false, method: 'error', detail: 'DOM unavailable' };
  }

  // Native Android (Capacitor WebView): <a download> on blob: URLs is silently ignored by Android WebView.
  // Always route through our native FileExportPlugin (Save to Device via SAF OR Android Share Sheet via FileProvider).
  if (isNativeAndroid()) {
    const nativeHandle = await getNativeFileExportHandle();
    if (nativeHandle) {
      const isAr = opts?.lang === 'ar';
      try {
        const res = await nativeHandle.plugin.exportFile({
          filename,
          content,
          title: shareTitle,
          mode: opts?.mode ?? 'prompt',
          labelSave: isAr ? 'حفظ في الجهاز (Downloads / الملفات)' : 'Save to Device (Downloads / Files)',
          labelShare: isAr ? 'مشاركة الملف (واتساب / Drive...)' : 'Share File (WhatsApp / Drive...)',
          labelCancel: isAr ? 'إلغاء' : 'Cancel',
        });
        const method: SaveExportMethod = res?.method ?? (res?.ok ? 'native_file' : 'error');
        return {
          ok: Boolean(res?.ok),
          method,
          savedPath: res?.savedPath,
          detail: res?.detail,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('cancel')) {
          return { ok: false, method: 'cancelled' };
        }
      }
    }
  } else {
    try {
      const mimeType = filename.toLowerCase().endsWith('.csv')
        ? 'text/csv;charset=utf-8'
        : 'application/json;charset=utf-8';
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { ok: true, method: 'browser_download', savedPath: filename };
    } catch {
      // Fall through
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: shareTitle, text: content });
      return { ok: true, method: 'web_share' };
    }
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return { ok: false, method: 'cancelled' };
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
      return { ok: true, method: 'clipboard' };
    }
  } catch {
    // Fall through
  }

  return { ok: false, method: 'error', detail: 'Export failed on web runtime' };
}

export function registerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:') return;
  if (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  ) {
    return;
  }

  const doRegister = () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Silent fail
    });
  };
  if (typeof document !== 'undefined' && document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

interface CapacitorOAuthBrowserPlugin {
  openUrl: (opts: { url: string }) => Promise<{ ok?: boolean; error?: string }>;
}

let cachedOAuthBrowserPlugin: CapacitorOAuthBrowserPlugin | null = null;

async function getNativeOAuthBrowserHandle(): Promise<{ plugin: CapacitorOAuthBrowserPlugin } | null> {
  if (!isNativeAndroid()) return null;
  if (cachedOAuthBrowserPlugin) return { plugin: cachedOAuthBrowserPlugin };
  try {
    const direct = getCapacitorGlobal()?.Plugins?.OAuthBrowser;
    if (direct && typeof direct.openUrl === 'function') {
      cachedOAuthBrowserPlugin = direct as CapacitorOAuthBrowserPlugin;
      return { plugin: cachedOAuthBrowserPlugin };
    }
    const { registerPlugin } = await import('@capacitor/core');
    cachedOAuthBrowserPlugin = registerPlugin<CapacitorOAuthBrowserPlugin>('OAuthBrowser');
    return { plugin: cachedOAuthBrowserPlugin };
  } catch {
    return null;
  }
}

export async function openNativeAuthBrowser(
  url: string
): Promise<{ ok: boolean; error?: string }> {
  const handle = await getNativeOAuthBrowserHandle();
  if (!handle) {
    return { ok: false, error: 'Native OAuth browser plugin unavailable.' };
  }
  try {
    const res = await handle.plugin.openUrl({ url });
    return { ok: Boolean(res?.ok), error: res?.error };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not launch external browser.';
    return { ok: false, error: msg };
  }
}

export function registerNativeUrlOpenHandler(handler: (url: string) => void): () => void {
  if (!isNativeApp()) return () => {};

  let disposed = false;
  let removeHandle: { remove: () => Promise<void> | void } | null = null;

  const dispatchUrl = (url: unknown) => {
    if (disposed || typeof url !== 'string' || !url.trim()) return;
    handler(url.trim());
  };

  void import('@capacitor/app')
    .then(async ({ App }) => {
      if (disposed) return;
      try {
        const launch = await App.getLaunchUrl();
        if (launch?.url) dispatchUrl(launch.url);
      } catch {
        // Ignore launch URL lookup failures
      }
      if (disposed) return;
      const listener = await App.addListener('appUrlOpen', (event) => {
        dispatchUrl(event?.url);
      });
      if (disposed) {
        void listener.remove();
      } else {
        removeHandle = listener;
      }
    })
    .catch(() => {
      const appPlugin = getCapacitorGlobal()?.Plugins?.App;
      if (!appPlugin?.addListener || disposed) return;
      void appPlugin.getLaunchUrl?.().then((launch) => {
        if (launch?.url) dispatchUrl(launch.url);
      }).catch(() => {});
      const maybePromise = appPlugin.addListener('appUrlOpen', (event) => {
        dispatchUrl(event?.url);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        void (maybePromise as Promise<{ remove: () => Promise<void> | void }>)
          .then((h) => {
            if (disposed) void h?.remove?.();
            else removeHandle = h;
          })
          .catch(() => {});
      } else if (maybePromise && typeof (maybePromise as { remove?: unknown }).remove === 'function') {
        removeHandle = maybePromise as { remove: () => void };
      }
    });

  return () => {
    disposed = true;
    try {
      void removeHandle?.remove?.();
    } catch {
      // Ignore cleanup errors
    }
  };
}
