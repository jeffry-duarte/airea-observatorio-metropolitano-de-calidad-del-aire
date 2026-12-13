/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Eye, Bell, RefreshCw, Sun, Moon, User, Shield, Menu, X, LogIn, LogOut } from 'lucide-react';
import { UserProfile } from '../types/auth';
import { useLanguage } from '../i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

interface HeaderProps {
  activeTab: 'inicio' | 'red-de-estaciones' | 'pronostico-y-salud';
  setActiveTab: (tab: 'inicio' | 'red-de-estaciones' | 'pronostico-y-salud') => void;
  onGoToCover: () => void;
  onOpenAccessibility: () => void;
  onOpenAlerts: () => void;
  citizenMode: boolean;
  setCitizenMode: (val: boolean) => void;
  onSpeakSummary: () => void;
  isSpeaking: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  showNavigation?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onGoToCover,
  onOpenAccessibility,
  onOpenAlerts,
  citizenMode,
  setCitizenMode,
  onSpeakSummary,
  isSpeaking,
  theme,
  onToggleTheme,
  currentUser,
  onOpenAuth,
  onOpenAdmin,
  showNavigation = true
}) => {
  const { t, language } = useLanguage();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [isOptionsClosing, setIsOptionsClosing] = useState(false);
  const optionsDrawerRef = useRef<HTMLElement | null>(null);
  const optionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);

  const closeOptions = useCallback(() => {
    if (isClosingRef.current) return;

    isClosingRef.current = true;
    setIsOptionsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setIsOptionsOpen(false);
      setIsOptionsClosing(false);
      isClosingRef.current = false;
      closeTimerRef.current = null;
    }, 240);
  }, []);

  const openOptions = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    isClosingRef.current = false;
    setIsOptionsClosing(false);
    setIsOptionsOpen(true);
  }, []);

  useEffect(() => {
    if (!isOptionsOpen) return;

    const closeOnOutside = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (optionsDrawerRef.current?.contains(target)) return;
      if (optionsButtonRef.current?.contains(target)) return;
      closeOptions();
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeOptions();
    };

    document.addEventListener('pointerdown', closeOnOutside, true);
    document.addEventListener('click', closeOnOutside, true);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside, true);
      document.removeEventListener('click', closeOnOutside, true);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [closeOptions, isOptionsOpen]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
  }, []);

  const handleSimulateSync = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 800);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#DEE2E6] bg-white/95 shadow-[0_1px_12px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto grid min-h-16 w-full max-w-[96rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-8">
        {/* Brand / Logo */}
        <div className="flex min-w-0 justify-start">
          <button
            onClick={onGoToCover}
            className="flex min-w-0 items-center gap-3 rounded p-0.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
            aria-label={t('Volver a la portada de AIREA')}
            title={t('Volver a la portada')}
          >
            <img
              src={theme === 'light' ? '/airea-logo-light.svg' : '/airea-logo.svg'}
              alt="AIREA"
              width="44"
              height="44"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="airea-brand-image h-11 w-11 shrink-0 rounded-lg shadow-sm"
            />
            <span className="hidden whitespace-nowrap font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-[#515F74] min-[360px]:inline-block sm:text-[10px] sm:tracking-wider">
              {t('BOGOTÁ Y CUNDINAMARCA')}
            </span>
          </button>

        </div>

        {/* Desktop Navigation */}
        {showNavigation && <nav
            className="hidden items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/90 p-1 shadow-sm lg:flex dark:border-slate-700 dark:bg-slate-900/90"
            aria-label={t('Navegación principal')}
          >
            <button
              onClick={() => setActiveTab('inicio')}
              className={`rounded-full px-3 py-2 text-sm font-semibold tracking-[0.02em] transition-all duration-200 ${
                activeTab === 'inicio'
                  ? 'bg-white text-black shadow-sm ring-1 ring-[#D8DEE7] dark:bg-slate-800 dark:text-slate-50 dark:ring-slate-600'
                  : 'text-[#515F74] hover:bg-white/70 hover:text-black dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50'
              }`}
              aria-current={activeTab === 'inicio' ? 'page' : undefined}
            >
              {t('Inicio')}
            </button>
            <button
              onClick={() => setActiveTab('red-de-estaciones')}
              className={`rounded-full px-3 py-2 text-sm font-semibold tracking-[0.02em] transition-all duration-200 ${
                activeTab === 'red-de-estaciones'
                  ? 'bg-white text-black shadow-sm ring-1 ring-[#D8DEE7] dark:bg-slate-800 dark:text-slate-50 dark:ring-slate-600'
                  : 'text-[#515F74] hover:bg-white/70 hover:text-black dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50'
              }`}
              aria-current={activeTab === 'red-de-estaciones' ? 'page' : undefined}
            >
              {t('Red de estaciones')}
            </button>
            <button
              onClick={() => setActiveTab('pronostico-y-salud')}
              className={`rounded-full px-3 py-2 text-sm font-semibold tracking-[0.02em] transition-all duration-200 ${
                activeTab === 'pronostico-y-salud'
                  ? 'bg-white text-black shadow-sm ring-1 ring-[#D8DEE7] dark:bg-slate-800 dark:text-slate-50 dark:ring-slate-600'
                  : 'text-[#515F74] hover:bg-white/70 hover:text-black dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50'
              }`}
              aria-current={activeTab === 'pronostico-y-salud' ? 'page' : undefined}
            >
              {t('Pronóstico & salud')}
            </button>
          </nav>}

        <div className="ml-auto justify-self-end shrink-0 lg:col-start-3">
          <button
            type="button"
            ref={optionsButtonRef}
            onClick={openOptions}
            aria-label={t('Abrir menú de opciones')}
            aria-expanded={isOptionsOpen}
            aria-controls="header-options-drawer"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:border-slate-500 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>
      {isOptionsOpen && (
        <div className="airea-overlay-enter fixed inset-0 z-[60]">
          <button
            type="button"
            className={`header-options-backdrop absolute inset-0 h-full w-full cursor-default bg-slate-950/45${isOptionsClosing ? ' airea-backdrop-exit' : ''}`}
            aria-label={t('Cerrar menú de opciones')}
            onClick={closeOptions}
          />
          <aside
            ref={optionsDrawerRef}
            id="header-options-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="header-options-title"
            className={`header-options-panel absolute right-0 top-0 flex h-[100dvh] w-[min(88vw,24rem)] flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100${isOptionsClosing ? ' airea-drawer-exit' : ''}`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-700">
              <h2 id="header-options-title" className="text-base font-bold">{t('Opciones')}</h2>
              <button
                type="button"
                onClick={closeOptions}
                aria-label={t('Cerrar menú de opciones')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:ring-slate-200"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {showNavigation && <nav className="space-y-1 border-b border-slate-200 pb-4 dark:border-slate-700 lg:hidden" aria-label={t('Navegación principal')}>
                {([
                  ['inicio', 'Inicio'],
                  ['red-de-estaciones', 'Red de estaciones'],
                  ['pronostico-y-salud', 'Pronóstico y salud']
                ] as const).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab);
                      closeOptions();
                    }}
                    aria-current={activeTab === tab ? 'page' : undefined}
                    className={`block w-full rounded-lg px-3 py-3 text-left text-sm font-semibold ${
                      activeTab === tab
                        ? 'bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-white'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {t(label)}
                  </button>
                ))}
              </nav>}

              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
                <span className="text-sm font-semibold">{language === 'en' ? 'Language' : 'Idioma'}</span>
                <LanguageSwitcher compact />
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setCitizenMode(!citizenMode)}
                  aria-pressed={citizenMode}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:ring-slate-200"
                >
                  {citizenMode
                    ? <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
                    : <LogIn className="h-5 w-5 shrink-0" aria-hidden="true" />}
                  {t(citizenMode ? 'Entrar al modo técnico' : 'Entrar al modo ciudadano')}
                </button>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:ring-slate-200"
                >
                  {theme === 'dark'
                    ? <Sun className="h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
                    : <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />}
                  {t(theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro')}
                </button>
                <button
                  type="button"
                  onClick={onSpeakSummary}
                  aria-label={t(isSpeaking ? 'Detener lectura en voz alta' : 'Escuchar reporte de calidad del aire')}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:ring-slate-200"
                >
                  {isSpeaking
                    ? <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                    : <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />}
                  {t(isSpeaking ? 'Detener lectura en voz alta' : 'Escuchar reporte')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeOptions();
                    onOpenAccessibility();
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:ring-slate-200"
                >
                  <Eye className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {t('Opciones de accesibilidad')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeOptions();
                    onOpenAlerts();
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg bg-slate-900 px-3 py-2 text-left text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                >
                  <Bell className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {t('Alertas y datos')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeOptions();
                    onOpenAuth();
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm font-semibold hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:ring-slate-200"
                >
                  {currentUser ? (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
                      {currentUser.name.charAt(0).toUpperCase()}
                    </span>
                  ) : (
                    <User className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  {currentUser ? `${t('Mi perfil')} (${currentUser.name.split(' ')[0]})` : t('Iniciar sesión o crear cuenta')}
                </button>
                {(currentUser?.role === 'admin' || currentUser?.role === 'superadmin') && (
                  <button
                    type="button"
                    onClick={() => {
                      closeOptions();
                      onOpenAdmin();
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-cyan-700 bg-cyan-800 px-3 py-2 text-left text-sm font-semibold text-white hover:bg-cyan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                  >
                    <Shield className="h-5 w-5 shrink-0" aria-hidden="true" />
                    {t('Panel administrativo')}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-3 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full bg-emerald-600 ${isRefreshing ? 'animate-ping' : 'animate-pulse'}`} />
                  {language === 'en' ? 'CAMS • Estimates' : 'CAMS • Estimaciones'}
                </span>
                <button
                  type="button"
                  onClick={handleSimulateSync}
                  title={t('Sincronizar telemetría')}
                  aria-label={t('Sincronizar telemetría ahora')}
                  className="rounded p-2 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:hover:bg-slate-700 dark:focus-visible:ring-slate-200"
                >
                  <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};
