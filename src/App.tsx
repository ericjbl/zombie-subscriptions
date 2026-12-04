import { useEffect, useRef } from 'react';
import { Fog } from './components/Fog';
import { AppProvider } from './context/AppContext';
import GraveyardDashboard from './features/graveyard/GraveyardDashboard';
import SlayFlowScreen from './features/slay/SlayFlowScreen';
import SummaryScreen from './features/summary/SummaryScreen';
import UploadScreen from './features/upload/UploadScreen';
import { useApp } from './hooks/useApp';

function Screens(): JSX.Element {
  const { state } = useApp();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  // Move focus to the new screen's heading (or <main>) so keyboard and screen-reader users land at the top.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const heading = main.current?.querySelector<HTMLElement>('h1[tabindex="-1"]');
    (heading ?? main.current)?.focus();
    window.scrollTo?.(0, 0);
  }, [state.currentScreen]);

  return (
    <main id="top" ref={main} tabIndex={-1} className="min-h-screen outline-none">
      {state.currentScreen === 'upload' && <UploadScreen />}
      {state.currentScreen === 'graveyard' && <GraveyardDashboard />}
      {state.currentScreen === 'slay' && <SlayFlowScreen />}
      {state.currentScreen === 'summary' && <SummaryScreen />}
    </main>
  );
}

export default function App(): JSX.Element {
  return (
    <AppProvider>
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-bone focus:px-3 focus:py-2 focus:text-night"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <Fog />
      <Screens />
    </AppProvider>
  );
}
