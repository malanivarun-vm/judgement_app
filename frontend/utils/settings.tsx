// frontend/utils/settings.tsx
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS, Settings, loadSettings, saveSettings } from './settingsStorage';

interface SettingsContextValue {
  settings: Settings;
  loaded: boolean;
  update: (partial: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  update: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(settings);
  const loadedRef = useRef(false);
  const pendingBeforeLoad = useRef<Partial<Settings>>({});
  latest.current = settings;

  useEffect(() => {
    let cancelled = false;
    loadSettings(AsyncStorage).then((s) => {
      if (cancelled) return;
      const pending = pendingBeforeLoad.current;
      const next = { ...s, ...pending };
      latest.current = next;
      loadedRef.current = true;
      setSettings(next);
      setLoaded(true);
      if (Object.keys(pending).length > 0) void saveSettings(AsyncStorage, next);
    });
    return () => { cancelled = true; };
  }, []);

  const update = useCallback((partial: Partial<Settings>) => {
    const next = { ...latest.current, ...partial };
    latest.current = next;
    setSettings(next);
    if (!loadedRef.current) {
      pendingBeforeLoad.current = { ...pendingBeforeLoad.current, ...partial };
      return;
    }
    void saveSettings(AsyncStorage, next);
  }, []);

  const value = useMemo(() => ({ settings, loaded, update }), [settings, loaded, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
