// Back and overlays (PROTOCOL_SPEC section 2, revision 2):
// - every overlay owns one history entry; only the topmost reacts to Back or Escape;
// - closing an inner overlay returns to the one beneath and never closes it;
// - overlays take focus, keep Tab inside and give focus back when they close; lower overlays are inert;
// - in-app Back buttons go back in history when there is in-app history, else replace with the parent.
// Each history entry carries btcDepth: how many in-app entries lie before it.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

interface Entry {
  close: () => void;
  el: () => HTMLElement | null;
  restore: Element | null;
  popped: boolean;
  released: boolean;
}

const stack: Entry[] = [];
let ignorePops = 0;
let depth = 0;
let installed = false;

const stateDepth = () => {
  const d = (history.state as { btcDepth?: unknown } | null)?.btcDepth;
  return typeof d === 'number' ? d : 0;
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
function focusables(el: HTMLElement): HTMLElement[] {
  return [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
}

/** Only the topmost overlay can be reached: lower overlays are made inert (no focus, no clicks, hidden from screen readers). */
function refreshInert(): void {
  const top = stack[stack.length - 1];
  const topEl = top?.el() ?? null;
  for (const e of stack) {
    const el = e.el();
    if (!el) continue;
    const lower = e !== top && !(topEl && el.contains(topEl));
    if (lower) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }
}

function install(): void {
  if (installed) return;
  installed = true;
  window.addEventListener('popstate', () => {
    depth = stateDepth();
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    // Back closes only the topmost overlay.
    const top = stack.pop();
    if (top) {
      top.popped = true;
      top.close();
    }
  });
  document.addEventListener('keydown', (e) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      top.close();
    } else if (e.key === 'Tab') {
      const el = top.el();
      if (!el) return;
      const f = focusables(el);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

/** Register an overlay while `open`. Attach the returned ref to the overlay's panel. */
export function useOverlay<T extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const cb = useRef(onClose);
  cb.current = onClose;
  // What had the focus before opening. Read while rendering: an autoFocus field takes the focus before
  // the effect below runs, and then the focus could not go back (revision 4, G9).
  const before = useRef<Element | null>(null);
  if (!open) before.current = null;
  else before.current ??= document.activeElement;
  useEffect(() => {
    if (!open) return;
    install();
    const entry: Entry = { close: () => cb.current(), el: () => ref.current, restore: before.current, popped: false, released: false };
    stack.push(entry);
    depth += 1;
    history.pushState({ overlay: true, btcDepth: depth }, '', location.href);
    refreshInert();
    const id = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el || el.contains(document.activeElement)) return;
      (el.querySelector<HTMLElement>('[autofocus]') ?? focusables(el)[0] ?? el).focus();
    });
    return () => {
      cancelAnimationFrame(id);
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      ref.current?.removeAttribute('inert');
      refreshInert();
      // Closed by the app (button, Escape): remove its own history entry. Not when Back already did,
      // or when a menu link replaced the entry with a page.
      if (!entry.popped && !entry.released) {
        ignorePops++;
        history.back();
      }
      if (entry.restore instanceof HTMLElement && document.contains(entry.restore)) entry.restore.focus();
    };
  }, [open]);
  return ref;
}

/** A menu link replaces the menu's own history entry: call this, close the menu, then navigate with replace. */
export function releaseTopOverlay(): void {
  const top = stack[stack.length - 1];
  if (top) top.released = true;
}

/** Keeps btcDepth on every route entry (inside the router). */
export function HistoryDepth() {
  const loc = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type === 'POP') depth = stateDepth();
    else if (type === 'PUSH') depth += 1;
    // REPLACE keeps the depth of the entry it replaces (a menu overlay's, for menu links).
    history.replaceState({ ...(history.state ?? {}), btcDepth: depth }, '');
  }, [loc.key, type]);
  return null;
}

/** In-app Back: go back in history if there is in-app history, else replace with the parent route. */
export function useBack(parent: string): () => void {
  const nav = useNavigate();
  return () => {
    if (stateDepth() > 0) nav(-1);
    else nav(parent, { replace: true });
  };
}
