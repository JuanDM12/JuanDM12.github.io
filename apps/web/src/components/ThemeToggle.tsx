'use client';
import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

function getStored(): Theme {
  if (typeof window === 'undefined') return 'system';
  const v = window.localStorage.getItem('theme');
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = getStored();
    setTheme(t);
    applyTheme(t);
    setMounted(true);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (getStored() === 'system') applyTheme('system'); };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  function change(next: Theme) {
    setTheme(next);
    window.localStorage.setItem('theme', next);
    applyTheme(next);
  }

  // avoid hydration mismatch
  const value = mounted ? theme : 'system';

  return (
    <label className="theme-toggle" title="Tema">
      <span className="muted" style={{fontSize:12}}>Tema</span>
      <select aria-label="Seleccionar tema" value={value} onChange={(e) => change(e.target.value as Theme)}>
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
      </select>
    </label>
  );
}
