/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { apiFetch } from './api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AccessibilityModal, AccessibilitySettings } from './components/AccessibilityModal';
import { AtmosphericBackdrop } from './components/AtmosphericBackdrop';
import { LandingHeroGate } from './components/LandingHeroGate';
import { UserProfile } from './types/auth';
import { STATIONS_DATA } from './data/airQualityData';
import { AIR_POLL_INTERVAL_MS, fetchCurrentAirReadings } from './data/liveAirQuality';
import type { AirDataStatus, AirQualityMeasurement, LiveAirReadings } from './data/liveAirQuality';
import {
  requestBrowserLocation,
  stopWatchingBrowserLocation,
  USER_LOCATION_ID,
  watchBrowserLocation
} from './data/userLocation';
import type { UserLocation } from './data/userLocation';
import { applyStationOverrides, EMPTY_SITE_CONFIG, fetchSiteConfig, SiteConfig } from './data/siteConfig';
import type { AssistantMapSelection, MapPlace } from './data/mapPlace';
import { useLanguage } from './i18n';

const OverviewTab = lazy(
  () => import('./components/OverviewTab').then((module) => ({ default: module.OverviewTab }))
);
const StationsTab = lazy(
  () => import('./components/StationsTab').then((module) => ({ default: module.StationsTab }))
);
const ForecastHealthTab = lazy(
  () => import('./components/ForecastHealthTab').then((module) => ({ default: module.ForecastHealthTab }))
);
const AlertsDataModal = lazy(
  () => import('./components/AlertsDataModal').then((module) => ({ default: module.AlertsDataModal }))
);
const AuthModal = lazy(
  () => import('./components/AuthModal').then((module) => ({ default: module.AuthModal }))
);
const CitizenDashboard = lazy(
  () => import('./components/CitizenDashboard').then((module) => ({ default: module.CitizenDashboard }))
);
const AdminPanel = lazy(
  () => import('./components/AdminPanel').then((module) => ({ default: module.AdminPanel }))
);
const AssistantWidget = lazy(
  () => import('./components/AssistantWidget').then((module) => ({ default: module.AssistantWidget }))
);

type AppTab = 'inicio' | 'red-de-estaciones' | 'pronostico-y-salud';

const tabRoutes: Record<AppTab, string> = {
  inicio: '/inicio',
  'red-de-estaciones': '/red-de-estaciones',
  'pronostico-y-salud': '/pronostico-y-salud'
};

const getLastRouteKey = (userId: string) => `airea_last_route:${userId}`;
const getLastModeKey = (userId: string) => `airea_last_mode:${userId}`;

const getStoredTab = (userId: string): AppTab | null => {
  const savedPath = localStorage.getItem(getLastRouteKey(userId));
  const savedRoute = Object.entries(tabRoutes).find(([, path]) => path === savedPath);
  return (savedRoute?.[0] as AppTab | undefined) ?? null;
};

const getStoredCitizenMode = (userId: string): boolean => (
  localStorage.getItem(getLastModeKey(userId)) !== 'technical'
);

const getPasswordRecoveryToken = (): string | null => {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  return fragment.get('type') === 'recovery' ? fragment.get('access_token') : null;
};

const getTabFromPath = (): AppTab => {
  const route = Object.entries(tabRoutes).find(([, path]) => path === window.location.pathname);
  return (route?.[0] as AppTab | undefined) ?? 'inicio';
};

export default function App() {
  const { language, t } = useLanguage();
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(() => window.location.pathname === '/administracion');

  const [activeTab, setActiveTab] = useState<AppTab>(getTabFromPath);
  const [selectedStationId, setSelectedStationId] = useState<string>('RMCAB-BOG-16');
  const [liveReadings, setLiveReadings] = useState<LiveAirReadings>({});
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [userLocationReading, setUserLocationReading] = useState<AirQualityMeasurement | null>(null);
  const [userLocationError, setUserLocationError] = useState<string | null>(null);
  const [userLocationGpsError, setUserLocationGpsError] = useState<string | null>(null);
  const [isRequestingUserLocation, setIsRequestingUserLocation] = useState(false);
  const [assistantMapSelection, setAssistantMapSelection] = useState<AssistantMapSelection | null>(null);
  const assistantMapRequestIdRef = useRef(0);
  const userLocationRef = useRef<UserLocation | null>(null);
  const userLocationWatchIdRef = useRef<number | null>(null);
  const userLocationRequestIdRef = useRef(0);
  const lastLocationAirQueryRef = useRef<{ latitude: number; longitude: number; requestedAt: number } | null>(null);
  const locationAirRequestIdRef = useRef(0);
  const [airDataStatus, setAirDataStatus] = useState<AirDataStatus>('loading');
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(EMPTY_SITE_CONFIG);
  const [authResolved, setAuthResolved] = useState(false);
  const [hasEnteredPublicApp, setHasEnteredPublicApp] = useState(false);
  const stations = useMemo(
    () => applyStationOverrides(STATIONS_DATA, siteConfig.stationOverrides),
    [siteConfig.stationOverrides]
  );

  useEffect(() => {
    const syncRoute = () => {
      setActiveTab(getTabFromPath());
      setShowAdminPanel(window.location.pathname === '/administracion');
      setHasEnteredPublicApp(window.location.pathname !== '/');
    };

    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  const refreshSiteConfig = useCallback(async () => {
    try {
      setSiteConfig(await fetchSiteConfig());
    } catch (error) {
      console.error('No se pudo cargar la configuración pública de AIREA.', error);
    }
  }, []);

  useEffect(() => {
    void refreshSiteConfig();
  }, [refreshSiteConfig]);

  useEffect(() => {
    if (!stations.some((station) => station.id === selectedStationId) && stations.length) {
      setSelectedStationId(stations[0].id);
    }
  }, [selectedStationId, stations]);

  const refreshAirReadings = useCallback(async () => {
    setAirDataStatus('refreshing');
    try {
      setLiveReadings(await fetchCurrentAirReadings(stations));
      setAirDataStatus('ready');
    } catch (error) {
      console.error('No se pudieron actualizar las estimaciones de calidad del aire.', error);
      setAirDataStatus('error');
    }
  }, [stations]);

  useEffect(() => {
    void refreshAirReadings();
    const intervalId = window.setInterval(() => void refreshAirReadings(), AIR_POLL_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [refreshAirReadings]);

  const refreshUserLocationReading = useCallback(async (location: UserLocation, force = false) => {
    const now = Date.now();
    const previous = lastLocationAirQueryRef.current;
    const movedMeters = previous
      ? (() => {
          const toRadians = (degrees: number) => degrees * Math.PI / 180;
          const latitudeDelta = toRadians(location.latitude - previous.latitude);
          const longitudeDelta = toRadians(location.longitude - previous.longitude);
          const haversine = Math.sin(latitudeDelta / 2) ** 2
            + Math.cos(toRadians(previous.latitude))
            * Math.cos(toRadians(location.latitude))
            * Math.sin(longitudeDelta / 2) ** 2;
          return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
        })()
      : Number.POSITIVE_INFINITY;
    if (
      !force
      && previous
      && movedMeters < 3000
      && now - previous.requestedAt < AIR_POLL_INTERVAL_MS
    ) {
      return;
    }

    lastLocationAirQueryRef.current = {
      latitude: location.latitude,
      longitude: location.longitude,
      requestedAt: now
    };
    const requestId = ++locationAirRequestIdRef.current;
    try {
      const readings = await fetchCurrentAirReadings([{
        id: USER_LOCATION_ID,
        lat: location.latitude,
        lon: location.longitude
      }]);
      if (requestId !== locationAirRequestIdRef.current) return;
      setUserLocationReading(readings[USER_LOCATION_ID] ?? null);
      setUserLocationError(
        readings[USER_LOCATION_ID]
          ? null
          : 'El modelo no devolvió una lectura para esta ubicación.'
      );
    } catch (error) {
      if (requestId !== locationAirRequestIdRef.current) return;
      console.error('No se pudo consultar la estimación de aire para la ubicación del usuario.', error);
      setUserLocationReading(null);
      setUserLocationError('No se pudo consultar una estimación para esta ubicación. Puedes intentarlo de nuevo más tarde.');
    }
  }, []);

  useEffect(() => {
    if (!userLocation) {
      lastLocationAirQueryRef.current = null;
      setUserLocationReading(null);
      setUserLocationError(null);
      return;
    }
    void refreshUserLocationReading(userLocation);
  }, [refreshUserLocationReading, userLocation]);

  useEffect(() => {
    if (!userLocation) return;
    const intervalId = window.setInterval(() => {
      const latestLocation = userLocationRef.current;
      if (latestLocation) void refreshUserLocationReading(latestLocation);
    }, AIR_POLL_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [refreshUserLocationReading, userLocation !== null]);

  const refreshAllAirReadings = useCallback(() => {
    void refreshAirReadings();
    const latestLocation = userLocationRef.current;
    if (latestLocation) void refreshUserLocationReading(latestLocation, true);
  }, [refreshAirReadings, refreshUserLocationReading]);

  const navigateToTab = (tab: AppTab) => {
    const path = tabRoutes[tab];
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setActiveTab(tab);
    setShowAdminPanel(false);
    setHasEnteredPublicApp(true);
    if (currentUser) {
      localStorage.setItem(getLastRouteKey(currentUser.id), path);
    }
  };

  const navigateToCover = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setHasEnteredPublicApp(false);
    setShowAdminPanel(false);
  };

  const handleAssistantLocatePlace = (place: MapPlace) => {
    assistantMapRequestIdRef.current += 1;
    setAssistantMapSelection({ place, requestId: assistantMapRequestIdRef.current });
    navigateToTab('inicio');
    window.scrollTo({ top: 0, behavior: accessibilitySettings.reducedMotion ? 'auto' : 'smooth' });
    return assistantMapRequestIdRef.current;
  };

  const handleAssistantMapModelTime = (requestId: number, modelTime: string) => {
    setAssistantMapSelection((current) => (
      current?.requestId === requestId
        ? { ...current, modelTime }
        : current
    ));
  };

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/administracion');
    setShowAdminPanel(true);
    updateAccessibility({ citizenMode: false });
  };

  // Theme state (Light / Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('airea_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (
      !showAdminPanel
      || !authResolved
      || currentUser?.role === 'admin'
      || currentUser?.role === 'superadmin'
    ) return;
    window.history.replaceState({}, '', '/inicio');
    setShowAdminPanel(false);
  }, [authResolved, currentUser, showAdminPanel]);

  useEffect(() => {
    if (!authResolved || !currentUser) return;
    const saveCurrentTab = () => {
      const currentTab = Object.entries(tabRoutes).find(([, path]) => path === window.location.pathname);
      if (currentTab) {
        localStorage.setItem(getLastRouteKey(currentUser.id), currentTab[1]);
      }
    };
    window.addEventListener('popstate', saveCurrentTab);
    return () => window.removeEventListener('popstate', saveCurrentTab);
  }, [authResolved, currentUser]);

  const [passwordRecoveryToken, setPasswordRecoveryToken] = useState(getPasswordRecoveryToken);
  const [isAuthOpen, setIsAuthOpen] = useState(() => Boolean(passwordRecoveryToken));
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'admin'>('login');

  useEffect(() => {
    if (!passwordRecoveryToken) return;
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}`
    );
  }, [passwordRecoveryToken]);

  const closeAuthModal = () => {
    setIsAuthOpen(false);
    setPasswordRecoveryToken(null);
  };

  useEffect(() => {
    localStorage.removeItem('airea_current_user');
    localStorage.removeItem('airea_registered_users');
    let active = true;
    void apiFetch('/api/auth/me', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Session check failed with status ${response.status}.`);
        return await response.json() as { user: UserProfile | null };
      })
      .then(({ user }) => {
        if (active) {
          setCurrentUser(user);
          setAuthResolved(true);
          if (user) {
            setHasEnteredPublicApp(true);
            setAccessibilitySettings((previous) => ({
              ...previous,
              citizenMode: getStoredCitizenMode(user.id)
            }));
            if (window.location.pathname === '/') {
              setHasEnteredPublicApp(false);
              setShowAdminPanel(false);
            } else if (
              window.location.pathname === '/administracion'
              && user.role !== 'admin'
              && user.role !== 'superadmin'
            ) {
              window.history.replaceState({}, '', '/inicio');
              setActiveTab('inicio');
              setShowAdminPanel(false);
              setHasEnteredPublicApp(true);
            } else {
              const currentTab = Object.entries(tabRoutes).find(([, path]) => path === window.location.pathname);
              if (currentTab) {
                setActiveTab(currentTab[0] as AppTab);
                localStorage.setItem(getLastRouteKey(user.id), currentTab[1]);
              }
              setHasEnteredPublicApp(true);
            }
          } else {
            if (window.location.pathname === '/administracion') {
              window.history.replaceState({}, '', '/inicio');
              setActiveTab('inicio');
            }
            setHasEnteredPublicApp(window.location.pathname !== '/');
            setShowAdminPanel(false);
          }
        }
      })
      .catch((error: unknown) => {
        console.error('Could not restore the secure user session.', error);
        if (active) {
          setAuthResolved(true);
          setHasEnteredPublicApp(window.location.pathname !== '/');
          if (window.location.pathname === '/administracion') {
            window.history.replaceState({}, '', '/inicio');
            setActiveTab('inicio');
            setShowAdminPanel(false);
          }
        }
      });
    return () => { active = false; };
  }, []);

  // Accessibility state
  const [accessibilitySettings, setAccessibilitySettings] = useState<AccessibilitySettings>({
    textSize: 'normal',
    highContrast: false,
    colorBlindGlyphs: false,
    reducedMotion: false,
    citizenMode: true
  });

  useEffect(() => {
    if (!authResolved || !currentUser) return;
    localStorage.setItem(
      getLastModeKey(currentUser.id),
      accessibilitySettings.citizenMode ? 'citizen' : 'technical'
    );
  }, [accessibilitySettings.citizenMode, authResolved, currentUser]);

  const [isAccessibilityOpen, setIsAccessibilityOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Sync theme with document class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('airea_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  // Auth actions
  const handleLogin = (user: UserProfile) => {
    setCurrentUser(user);
    setHasEnteredPublicApp(true);
    if (user.favoriteStationId) setSelectedStationId(user.favoriteStationId);
    const tab = getStoredTab(user.id) ?? 'inicio';
    navigateToTab(tab);
    localStorage.setItem(getLastRouteKey(user.id), tabRoutes[tab]);
    updateAccessibility({ citizenMode: getStoredCitizenMode(user.id) });
  };

  const handleUserLocation = useCallback((location: UserLocation) => {
    const previousLocation = userLocationRef.current;
    userLocationRef.current = location;
    setUserLocation(location);
    if (
      previousLocation
      && (
        Math.abs(location.latitude - previousLocation.latitude) > 0.03
        || Math.abs(location.longitude - previousLocation.longitude) > 0.03
      )
    ) {
      setUserLocationReading(null);
    }
    setUserLocationGpsError(null);
  }, []);

  const startUserLocationWatch = useCallback((initialLocation: UserLocation) => {
    if (userLocationWatchIdRef.current !== null) {
      stopWatchingBrowserLocation(userLocationWatchIdRef.current);
    }
    handleUserLocation(initialLocation);
    try {
      userLocationWatchIdRef.current = watchBrowserLocation(handleUserLocation, (error) => {
        setUserLocationGpsError(error.message);
        if (error.message === 'No se concedió permiso de ubicación.' && userLocationWatchIdRef.current !== null) {
          stopWatchingBrowserLocation(userLocationWatchIdRef.current);
          userLocationWatchIdRef.current = null;
          userLocationRef.current = null;
          setUserLocation(null);
          setUserLocationReading(null);
          lastLocationAirQueryRef.current = null;
          locationAirRequestIdRef.current += 1;
        }
      });
    } catch (error) {
      setUserLocationGpsError(error instanceof Error ? error.message : 'No se pudo mantener actualizada tu ubicación.');
    }
  }, [handleUserLocation]);

  const handleRequestUserLocation = useCallback(async () => {
    if (!currentUser) {
      setUserLocationGpsError('Inicia sesión con una cuenta para usar la ubicación GPS.');
      return;
    }

    const requestId = ++userLocationRequestIdRef.current;
    setIsRequestingUserLocation(true);
    setUserLocationGpsError(null);
    try {
      const location = await requestBrowserLocation();
      if (requestId !== userLocationRequestIdRef.current) return;
      startUserLocationWatch(location);
    } catch (error) {
      if (requestId !== userLocationRequestIdRef.current) return;
      setUserLocationGpsError(
        error instanceof Error
          ? error.message
          : 'No se pudo determinar tu ubicación. Comprueba los permisos del navegador.'
      );
    } finally {
      if (requestId === userLocationRequestIdRef.current) {
        setIsRequestingUserLocation(false);
      }
    }
  }, [currentUser, startUserLocationWatch]);

  const handleLogout = async () => {
    const response = await apiFetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{}'
    });
    if (!response.ok) {
      const result = await response.json() as { error?: string };
      throw new Error(result.error || 'No se pudo cerrar la sesión.');
    }
    if (userLocationWatchIdRef.current !== null) {
      stopWatchingBrowserLocation(userLocationWatchIdRef.current);
      userLocationWatchIdRef.current = null;
    }
    userLocationRequestIdRef.current += 1;
    setIsRequestingUserLocation(false);
    setCurrentUser(null);
    setHasEnteredPublicApp(false);
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    setActiveTab('inicio');
    setShowAdminPanel(false);
    userLocationRef.current = null;
    setUserLocation(null);
    setUserLocationReading(null);
    setUserLocationError(null);
    setUserLocationGpsError(null);
    lastLocationAirQueryRef.current = null;
    locationAirRequestIdRef.current += 1;
  };

  useEffect(() => () => {
    if (userLocationWatchIdRef.current !== null) {
      stopWatchingBrowserLocation(userLocationWatchIdRef.current);
    }
  }, []);

  const handleUpdateUser = (user: UserProfile) => {
    setCurrentUser(user);
    if (user.favoriteStationId) setSelectedStationId(user.favoriteStationId);
  };

  const handleOpenAuth = (mode: 'login' | 'register' | 'admin' = 'login') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  // Apply accessibility classes to root document
  useEffect(() => {
    const root = document.documentElement;

    // Font size scaling
    root.classList.remove('text-scale-lg', 'text-scale-xl');
    if (accessibilitySettings.textSize === 'large') {
      root.classList.add('text-scale-lg');
    } else if (accessibilitySettings.textSize === 'xlarge') {
      root.classList.add('text-scale-xl');
    }

    // High contrast
    if (accessibilitySettings.highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }

    // Reduced motion
    if (accessibilitySettings.reducedMotion) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
  }, [accessibilitySettings]);

  // Voice Readout for Accessibility (Web Speech API)
  const handleSpeakSummary = useCallback(() => {
    if (!('speechSynthesis' in window)) {
      alert(t('Tu navegador no soporta síntesis de voz.'));
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();

    const textToSpeak = t(
      'Resumen de las estimaciones de calidad del aire disponibles para Bogotá y Cundinamarca. Consulta el mapa y las estaciones para revisar los datos por ubicación. Los valores de Open-Meteo/CAMS son estimaciones del modelo y no lecturas directas de sensores.'
    );

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = language === 'en' ? 'en-US' : 'es-CO';
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith(language));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }, [isSpeaking, language, t]);

  const updateAccessibility = (newSettings: Partial<AccessibilitySettings>) => {
    if (
      newSettings.citizenMode !== undefined
      && newSettings.citizenMode !== accessibilitySettings.citizenMode
    ) {
      setIsAccessibilityOpen(false);
    }
    setAccessibilitySettings(prev => ({ ...prev, ...newSettings }));
  };

  const resetAccessibility = () => {
    if (accessibilitySettings.citizenMode) {
      setIsAccessibilityOpen(false);
    }
    setAccessibilitySettings({
      textSize: 'normal',
      highContrast: false,
      colorBlindGlyphs: false,
      reducedMotion: false,
      citizenMode: true
    });
  };

  const handleSelectStation = (stationId: string) => {
    setSelectedStationId(stationId);
    navigateToTab('red-de-estaciones');
    window.scrollTo({ top: 0, behavior: accessibilitySettings.reducedMotion ? 'auto' : 'smooth' });
  };

  if (!authResolved) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        {t('Verificando la sesión…')}
      </main>
    );
  }

  if (!hasEnteredPublicApp) {
    return (
      <>
        <LandingHeroGate
          onEnterApp={() => {
            if (currentUser) {
              const tab = getStoredTab(currentUser.id) ?? 'inicio';
              navigateToTab(tab);
              updateAccessibility({ citizenMode: getStoredCitizenMode(currentUser.id) });
            } else {
              navigateToTab('inicio');
              updateAccessibility({ citizenMode: true });
            }
          }}
          onOpenAuth={handleOpenAuth}
          currentUser={currentUser}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenAccessibility={() => setIsAccessibilityOpen(true)}
          onSpeakSummary={handleSpeakSummary}
          isSpeaking={isSpeaking}
          liveReadings={liveReadings}
          airDataStatus={airDataStatus}
        />
        <AccessibilityModal
          isOpen={isAccessibilityOpen}
          onClose={() => setIsAccessibilityOpen(false)}
          settings={accessibilitySettings}
          updateSettings={updateAccessibility}
          resetSettings={resetAccessibility}
          onSpeakSummary={handleSpeakSummary}
          isSpeaking={isSpeaking}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        <Suspense fallback={null}>
          {isAuthOpen && (
            <AuthModal
              isOpen={isAuthOpen}
              onClose={closeAuthModal}
              currentUser={currentUser}
              onLogin={handleLogin}
              onLogout={handleLogout}
              onUpdateUser={handleUpdateUser}
              passwordRecoveryToken={passwordRecoveryToken}
              onPasswordResetComplete={() => setPasswordRecoveryToken(null)}
              initialMode={authMode}
              stations={stations}
            />
          )}
        </Suspense>
      </>
    );
  }

  if (accessibilitySettings.citizenMode) {
    return (
      <>
        <Suspense fallback={null}>
          <CitizenDashboard
            liveReadings={liveReadings}
            airDataStatus={airDataStatus}
            currentUser={currentUser}
            onOpenAuth={() => handleOpenAuth('login')}
            onOpenAlerts={() => setIsAlertsOpen(true)}
            onOpenAdmin={navigateToAdmin}
            onSpeakSummary={handleSpeakSummary}
            isSpeaking={isSpeaking}
            onRefreshAir={refreshAllAirReadings}
            onGoToCover={navigateToCover}
            setCitizenMode={(val) => updateAccessibility({ citizenMode: val })}
            onOpenAccessibility={() => setIsAccessibilityOpen(true)}
            theme={theme}
            onToggleTheme={toggleTheme}
            stations={stations}
            canUseUserLocation={Boolean(currentUser)}
            userLocation={userLocation}
            userLocationReading={userLocationReading}
            userLocationError={userLocationGpsError ?? userLocationError}
            userLocationGpsError={userLocationGpsError}
            isRequestingUserLocation={isRequestingUserLocation}
            onRequestUserLocation={() => void handleRequestUserLocation()}
            assistantMapSelection={assistantMapSelection}
          />
        </Suspense>
        <AccessibilityModal
          isOpen={isAccessibilityOpen}
          onClose={() => setIsAccessibilityOpen(false)}
          settings={accessibilitySettings}
          updateSettings={updateAccessibility}
          resetSettings={resetAccessibility}
          onSpeakSummary={handleSpeakSummary}
          isSpeaking={isSpeaking}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        <Suspense fallback={null}>
          {isAuthOpen && (
            <AuthModal
              isOpen={isAuthOpen}
              onClose={closeAuthModal}
              currentUser={currentUser}
              onLogin={handleLogin}
              onLogout={handleLogout}
              onUpdateUser={handleUpdateUser}
              passwordRecoveryToken={passwordRecoveryToken}
              onPasswordResetComplete={() => setPasswordRecoveryToken(null)}
              initialMode={authMode}
              stations={stations}
            />
          )}
        </Suspense>
        <Suspense fallback={null}>
          <AlertsDataModal
            key={currentUser?.id ?? 'guest'}
            isOpen={isAlertsOpen}
            onClose={() => setIsAlertsOpen(false)}
            userId={currentUser?.id ?? null}
            stations={stations}
            liveReadings={liveReadings}
            thresholds={siteConfig.thresholds}
            notices={siteConfig.notices}
          />
          <AssistantWidget
            canUseUserLocation={Boolean(currentUser)}
            onLocatePlace={handleAssistantLocatePlace}
            onUpdateMapModelTime={handleAssistantMapModelTime}
            theme={theme}
          />
        </Suspense>
      </>
    );
  }

  // Observatory Main Dashboard View
  return (
    <div className={`airea-technical-background min-h-screen flex flex-col text-[#191C1D] dark:text-[#F1F5F9] transition-colors duration-300 ${accessibilitySettings.highContrast ? 'high-contrast' : ''}`}>
      <AtmosphericBackdrop />
      {/* Accessible skip link for keyboard screen-reader navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-black focus:text-white focus:rounded focus:outline-none"
      >
        {t('Saltar al contenido principal')}
      </a>

      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        onGoToCover={navigateToCover}
        onOpenAccessibility={() => setIsAccessibilityOpen(true)}
        onOpenAlerts={() => setIsAlertsOpen(true)}
        citizenMode={accessibilitySettings.citizenMode}
        setCitizenMode={(val) => updateAccessibility({ citizenMode: val })}
        onSpeakSummary={handleSpeakSummary}
        isSpeaking={isSpeaking}
        theme={theme}
        onToggleTheme={toggleTheme}
        currentUser={currentUser}
        onOpenAuth={() => handleOpenAuth('login')}
        onOpenAdmin={navigateToAdmin}
      />

      {/* Main Content Area */}
      <main id="main-content" className="flex-1 w-full pt-2 pb-24 md:pb-8" tabIndex={-1}>
        <div
          key={showAdminPanel ? 'administracion' : activeTab}
          className="page-transition max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6"
        >
          {showAdminPanel && !authResolved && (
            <p role="status" className="py-12 text-center text-slate-600 dark:text-slate-300">{t('Verificando permisos administrativos…')}</p>
          )}
          <Suspense
            fallback={
              <p role="status" className="py-12 text-center text-slate-600 dark:text-slate-300">
                {t('Cargando vista…')}
              </p>
            }
          >
            {showAdminPanel
              && authResolved
              && (currentUser?.role === 'admin' || currentUser?.role === 'superadmin') && (
              <AdminPanel
                stations={STATIONS_DATA}
                currentUser={currentUser}
                onSiteConfigChange={refreshSiteConfig}
              />
            )}
            {!showAdminPanel && activeTab === 'inicio' && (
              <OverviewTab
                onSelectStation={handleSelectStation}
                onNavigateTab={(tab) => {
                  navigateToTab(tab);
                  window.scrollTo({ top: 0, behavior: accessibilitySettings.reducedMotion ? 'auto' : 'smooth' });
                }}
                citizenMode={accessibilitySettings.citizenMode}
                colorBlindGlyphs={accessibilitySettings.colorBlindGlyphs}
                currentUser={currentUser}
                onOpenAuth={handleOpenAuth}
                onLogout={handleLogout}
                liveReadings={liveReadings}
                airDataStatus={airDataStatus}
                onRefreshAir={refreshAirReadings}
                stations={stations}
                userLocation={userLocation}
                userLocationReading={userLocationReading}
                userLocationGpsError={userLocationGpsError}
                isRequestingUserLocation={isRequestingUserLocation}
                onRequestUserLocation={() => void handleRequestUserLocation()}
                assistantMapSelection={assistantMapSelection}
              />
            )}

            {!showAdminPanel && activeTab === 'red-de-estaciones' && (
              <StationsTab
                selectedStationId={selectedStationId}
                onSelectStation={(id) => setSelectedStationId(id)}
                citizenMode={accessibilitySettings.citizenMode}
                colorBlindGlyphs={accessibilitySettings.colorBlindGlyphs}
                liveReadings={liveReadings}
                airDataStatus={airDataStatus}
                onRefreshAir={refreshAirReadings}
                stations={stations}
              />
            )}

            {!showAdminPanel && activeTab === 'pronostico-y-salud' && (
              <ForecastHealthTab
                citizenMode={accessibilitySettings.citizenMode}
                colorBlindGlyphs={accessibilitySettings.colorBlindGlyphs}
                onOpenAlerts={() => setIsAlertsOpen(true)}
                selectedStationId={selectedStationId}
                liveReadings={liveReadings}
                airDataStatus={airDataStatus}
                onRefreshAir={refreshAirReadings}
                stations={stations}
              />
            )}
          </Suspense>
        </div>
      </main>

      {/* Footer */}
      <Footer
        onNavigateTab={(tab) => {
          navigateToTab(tab);
          window.scrollTo({ top: 0, behavior: accessibilitySettings.reducedMotion ? 'auto' : 'smooth' });
        }}
        onOpenAlerts={() => setIsAlertsOpen(true)}
        onOpenAccessibility={() => setIsAccessibilityOpen(true)}
      />

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        onOpenAccessibility={() => setIsAccessibilityOpen(true)}
        onOpenAlerts={() => setIsAlertsOpen(true)}
      />

      {/* Accessibility Modal Dialog */}
      <AccessibilityModal
        isOpen={isAccessibilityOpen}
        onClose={() => setIsAccessibilityOpen(false)}
        settings={accessibilitySettings}
        updateSettings={updateAccessibility}
        resetSettings={resetAccessibility}
        onSpeakSummary={handleSpeakSummary}
        isSpeaking={isSpeaking}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <Suspense fallback={null}>
        {isAuthOpen && (
          <AuthModal
            isOpen={isAuthOpen}
            onClose={closeAuthModal}
            currentUser={currentUser}
            onLogin={handleLogin}
            onLogout={handleLogout}
            onUpdateUser={handleUpdateUser}
            passwordRecoveryToken={passwordRecoveryToken}
            onPasswordResetComplete={() => setPasswordRecoveryToken(null)}
            initialMode={authMode}
            stations={stations}
          />
        )}

        {/* Alerts and Open Data Modal Dialog */}
        <AlertsDataModal
          key={currentUser?.id ?? 'guest'}
          isOpen={isAlertsOpen}
          onClose={() => setIsAlertsOpen(false)}
          userId={currentUser?.id ?? null}
          stations={stations}
          liveReadings={liveReadings}
          thresholds={siteConfig.thresholds}
          notices={siteConfig.notices}
        />
        <AssistantWidget
          canUseUserLocation={Boolean(currentUser)}
          onLocatePlace={handleAssistantLocatePlace}
          onUpdateMapModelTime={handleAssistantMapModelTime}
          theme={theme}
          avoidMobileNavigation
        />
      </Suspense>
    </div>
  );
}
