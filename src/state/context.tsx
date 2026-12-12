import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { AppRuntime } from './runtime';

const Ctx = createContext<AppRuntime | null>(null);

export function RuntimeProvider({ rt, children }: { rt: AppRuntime; children: ReactNode }) {
  return <Ctx.Provider value={rt}>{children}</Ctx.Provider>;
}

/** The runtime, re-rendering on changes (at most 4 times a second for sensor events). */
export function useRt(): AppRuntime {
  const rt = useContext(Ctx);
  if (!rt) throw new Error('RuntimeProvider missing');
  useSyncExternalStore(rt.subscribe, rt.getVersion);
  return rt;
}

/** The runtime without subscribing (for animation loops). */
export function useRtStatic(): AppRuntime {
  const rt = useContext(Ctx);
  if (!rt) throw new Error('RuntimeProvider missing');
  return rt;
}

export const STORE_BUILD = import.meta.env.VITE_STORE_BUILD === 'true';
