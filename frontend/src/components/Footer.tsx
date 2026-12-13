/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useLanguage } from '../i18n';

interface FooterProps {
  onNavigateTab: (tab: 'inicio' | 'red-de-estaciones' | 'pronostico-y-salud') => void;
  onOpenAlerts: () => void;
  onOpenAccessibility: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigateTab,
  onOpenAlerts,
  onOpenAccessibility
}) => {
  const { t } = useLanguage();
  return (
    <footer className="w-full bg-[#F1F5F9] border-t border-[#DEE2E6] mt-12 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        {/* Brand & Description */}
        <div className="flex flex-col gap-1.5 max-w-xl">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg tracking-wider text-black font-sans">
              AIREA
            </span>
            <span className="font-mono text-[10px] uppercase text-[#515F74] font-bold">
              • {t('OBSERVATORIO METROPOLITANO DE CALIDAD DEL AIRE')}
            </span>
          </div>
          <p className="text-xs text-[#515F74] leading-relaxed font-sans">
            {t('Información y estimaciones de calidad del aire para Bogotá y Cundinamarca. La disponibilidad de estaciones y datos observados varía según el municipio; las estimaciones de modelo no sustituyen mediciones oficiales.')}
          </p>
        </div>

        {/* Links & Attribution */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 font-mono text-xs text-[#515F74]">
          <nav className="hidden flex-wrap items-center gap-4 md:flex" aria-label={t('Enlaces de pie de página')}>
            <button
              onClick={() => onNavigateTab('pronostico-y-salud')}
              className="hover:text-black transition-colors"
            >
              {t('Protocolos OMS')}
            </button>
            <button
              onClick={() => onNavigateTab('red-de-estaciones')}
              className="hover:text-black transition-colors"
            >
              {t('Metodología ICA')}
            </button>
            <button
              onClick={onOpenAlerts}
              className="hover:text-black transition-colors"
            >
              {t('API Abierta')}
            </button>
            <button
              onClick={onOpenAccessibility}
              className="hover:text-black transition-colors text-black font-bold"
            >
              {t('Accesibilidad')}
            </button>
          </nav>
          <span className="text-[11px] text-[#515F74]">
            © {new Date().getFullYear()} AIREA BASIN IQ. BOGOTÁ D.C.
          </span>
        </div>
      </div>
    </footer>
  );
};
