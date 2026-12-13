/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Home, Radio, TrendingUp, Bell, HeartHandshake } from 'lucide-react';
import { useLanguage } from '../i18n';

interface MobileBottomNavProps {
  activeTab: 'inicio' | 'red-de-estaciones' | 'pronostico-y-salud';
  setActiveTab: (tab: 'inicio' | 'red-de-estaciones' | 'pronostico-y-salud') => void;
  onOpenAccessibility: () => void;
  onOpenAlerts: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  onOpenAccessibility,
  onOpenAlerts
}) => {
  const { t } = useLanguage();
  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DEE2E6] shadow-[0_-2px_10px_rgba(0,0,0,0.05)] pb-[env(safe-area-inset-bottom)]"
      aria-label={t('Navegación móvil')}
    >
      <div className="grid grid-cols-5 h-16 items-center px-1">
        {/* Inicio */}
        <button
          onClick={() => setActiveTab('inicio')}
          className={`flex flex-col items-center justify-center h-full transition-colors ${
            activeTab === 'inicio'
              ? 'text-black font-semibold'
              : 'text-[#515F74] hover:text-black'
          }`}
          aria-label={t('Ir a Inicio')}
          aria-current={activeTab === 'inicio' ? 'page' : undefined}
        >
          <Home className="w-5 h-5 mb-1" />
          <span className="text-[10px] tracking-tight">{t('Inicio')}</span>
          {activeTab === 'inicio' && (
            <span className="mobile-nav-indicator w-4 h-0.5 bg-black rounded-full mt-0.5"></span>
          )}
        </button>

        {/* Estaciones */}
        <button
          onClick={() => setActiveTab('red-de-estaciones')}
          className={`flex flex-col items-center justify-center h-full transition-colors ${
            activeTab === 'red-de-estaciones'
              ? 'text-black font-semibold'
              : 'text-[#515F74] hover:text-black'
          }`}
          aria-label={t('Ver Red de Estaciones')}
          aria-current={activeTab === 'red-de-estaciones' ? 'page' : undefined}
        >
          <Radio className="w-5 h-5 mb-1" />
          <span className="text-[10px] tracking-tight">{t('Estaciones')}</span>
          {activeTab === 'red-de-estaciones' && (
            <span className="mobile-nav-indicator w-4 h-0.5 bg-black rounded-full mt-0.5"></span>
          )}
        </button>

        {/* Pronóstico */}
        <button
          onClick={() => setActiveTab('pronostico-y-salud')}
          className={`flex flex-col items-center justify-center h-full transition-colors ${
            activeTab === 'pronostico-y-salud'
              ? 'text-black font-semibold'
              : 'text-[#515F74] hover:text-black'
          }`}
          aria-label={t('Pronóstico Atmosférico y Salud')}
          aria-current={activeTab === 'pronostico-y-salud' ? 'page' : undefined}
        >
          <TrendingUp className="w-5 h-5 mb-1" />
          <span className="text-[10px] tracking-tight">{t('Pronóstico')}</span>
          {activeTab === 'pronostico-y-salud' && (
            <span className="mobile-nav-indicator w-4 h-0.5 bg-black rounded-full mt-0.5"></span>
          )}
        </button>

        {/* Alertas */}
        <button
          onClick={onOpenAlerts}
          className="flex flex-col items-center justify-center h-full text-[#515F74] hover:text-black transition-colors"
          aria-label={t('Ver Alertas y Datos')}
        >
          <Bell className="w-5 h-5 mb-1" />
          <span className="text-[10px] tracking-tight">{t('Alertas')}</span>
        </button>

        {/* Accesibilidad */}
        <button
          onClick={onOpenAccessibility}
          className="flex flex-col items-center justify-center h-full text-[#515F74] hover:text-black transition-colors"
          aria-label={t('Abrir opciones de accesibilidad')}
        >
          <HeartHandshake className="w-5 h-5 mb-1 text-black" />
          <span className="text-[10px] tracking-tight font-medium">{t('Ayuda')}</span>
        </button>
      </div>
    </nav>
  );
};
