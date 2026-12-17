import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useRt, STORE_BUILD } from '../state/context';
import { tu as t, type StringKey } from '../data/content';
import { MainScreen } from './screens/Main';
import { HistoryScreen, HistoryDetail } from './screens/History';
import { SettingsScreen } from './screens/Settings';
import { TipsScreen } from './screens/Tips';
import { AboutScreen } from './screens/About';
import { RecoveryScreen } from './screens/Recovery';
import { Toast } from './components/Toast';
import { AlarmDialog } from './components/Meter';
import { HistoryDepth } from './overlays';

// Developer Inspector: not in a store build (R43).
const Inspector = STORE_BUILD ? null : lazy(() => import('./inspector/Inspector'));

const TITLES: Record<string, StringKey> = {
  '/history': 'title.history',
  '/settings': 'title.settings',
  '/tips': 'title.tips',
  '/about': 'title.about',
};

function Titles() {
  const loc = useLocation();
  useEffect(() => {
    const k = Object.keys(TITLES).find((p) => loc.pathname.startsWith(p));
    document.title = t(k ? TITLES[k] : 'title.main');
  }, [loc.pathname]);
  return null;
}

/** R17, R8: tell the engine whether the main route #/ shows (History, Settings, Tips, About count as leaving Find). */
function RouteSync() {
  const rt = useRt();
  const { pathname } = useLocation();
  const onMain = !/^\/(history|settings|tips|about|inspect)(\/|$)/.test(pathname);
  useEffect(() => {
    rt.setOnMain(onMain);
  }, [rt, onMain]);
  return null;
}

function ThemeSync() {
  const rt = useRt();
  const c = rt.settings.colours;
  useEffect(() => {
    const root = document.documentElement;
    if (c === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', c);
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m, i) => {
      const scheme = c === 'system' ? (i === 0 ? 'light' : 'dark') : c;
      m.setAttribute('content', scheme === 'dark' ? '#0F141A' : '#FAF8F4');
    });
  }, [c]);
  return null;
}

export function App() {
  const rt = useRt();
  if (rt.phase === 'loading') return <div className="h-full bg-paper" />;
  if (rt.phase === 'recovery') return <RecoveryScreen />;
  return (
    <HashRouter>
      <Titles />
      <ThemeSync />
      <RouteSync />
      <HistoryDepth />
      <div className="sr-only" aria-live="polite" role="status">
        {rt.announcement}
      </div>
      <Routes>
        <Route path="/" element={<MainScreen />} />
        <Route path="/history" element={<HistoryScreen />} />
        <Route path="/history/:id" element={<HistoryDetail />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/tips" element={<TipsScreen />} />
        <Route path="/about" element={<AboutScreen />} />
        {Inspector && (
          <Route
            path="/inspect"
            element={
              <Suspense fallback={null}>
                <Inspector />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<MainScreen />} />
      </Routes>
      <Toast />
      <AlarmDialog />
    </HashRouter>
  );
}
