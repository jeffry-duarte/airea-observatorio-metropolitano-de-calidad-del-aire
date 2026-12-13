/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Station } from '../data/airQualityData';
import { AirDataStatus, getUsAqiCategory, getUsAqiColor, LiveAirReadings } from '../data/liveAirQuality';
import { Search, X, Download, FileCode, Check, ArrowRight, Activity, Thermometer, Wind, Droplets, Info } from 'lucide-react';
import { useLanguage } from '../i18n';

interface StationsTabProps {
  selectedStationId: string;
  onSelectStation: (id: string) => void;
  citizenMode: boolean;
  colorBlindGlyphs: boolean;
  liveReadings: LiveAirReadings;
  airDataStatus: AirDataStatus;
  onRefreshAir: () => void;
  stations: readonly Station[];
}

export const StationsTab: React.FC<StationsTabProps> = ({
  selectedStationId,
  onSelectStation,
  citizenMode,
  colorBlindGlyphs,
  liveReadings,
  airDataStatus,
  onRefreshAir,
  stations
}) => {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | 'sensitive' | 'dc' | 'sabana'>('all');
  const [downloadSuccess, setDownloadSuccess] = useState<'csv' | 'json' | null>(null);

  // Active selected station
  const currentStation = useMemo(() => {
    return stations.find(s => s.id === selectedStationId) || stations[0];
  }, [selectedStationId, stations]);
  const currentReading = liveReadings[currentStation.id];
  const currentAqi = currentReading?.us_aqi ?? null;
  const severityIcon = currentAqi === null ? 'circle' : currentAqi <= 50 ? 'circle' : currentAqi <= 100 ? 'square' : currentAqi <= 150 ? 'triangle' : 'octagon';
  const availableReadings = Object.values(liveReadings);
  const averagePm25 = availableReadings.length > 0
    ? availableReadings.reduce((total, reading) => total + (reading.pm2_5 ?? 0), 0) / availableReadings.length
    : null;
  const averageUsAqi = availableReadings.length > 0
    ? availableReadings.reduce((total, reading) => total + (reading.us_aqi ?? 0), 0) / availableReadings.length
    : null;

  // Filtered station list
  const filteredStations = useMemo(() => {
    return stations.filter(station => {
      // Category filter
      if (filterCategory === 'sensitive' && (liveReadings[station.id]?.us_aqi ?? 0) <= 100) return false;
      if (filterCategory === 'dc' && station.category !== 'dc') return false;
      if (filterCategory === 'sabana' && station.category !== 'sabana') return false;

      // Text search
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        station.name.toLowerCase().includes(q) ||
        station.zone.toLowerCase().includes(q) ||
        station.id.toLowerCase().includes(q)
      );
    });
  }, [filterCategory, searchQuery, liveReadings, stations]);

  // Counts for pills
  const sensitiveCount = useMemo(() => stations.filter(s => (liveReadings[s.id]?.us_aqi ?? 0) > 100).length, [liveReadings, stations]);
  const dcCount = useMemo(() => stations.filter(s => s.category === 'dc').length, [stations]);
  const sabanaCount = useMemo(() => stations.filter(s => s.category === 'sabana').length, [stations]);

  // Export CSV generator
  const handleExportCSV = () => {
    const headers = `${t('ID')},${t('Nombre')},${t('Zona')},US_AQI_modelado,PM2.5_ug_m3,PM10_ug_m3,CO_ug_m3,NO2_ug_m3,SO2_ug_m3,O3_ug_m3,${t('Hora del modelo')},${t('Fuente')}\n`;
    const row = `${currentStation.id},"${currentStation.name}","${currentStation.zone}",${currentReading?.us_aqi ?? ''},${currentReading?.pm2_5 ?? ''},${currentReading?.pm10 ?? ''},${currentReading?.carbon_monoxide ?? ''},${currentReading?.nitrogen_dioxide ?? ''},${currentReading?.sulphur_dioxide ?? ''},${currentReading?.ozone ?? ''},"${currentReading?.time ?? ''}","Open-Meteo CAMS (estimacion)"\n`;
    const blob = new Blob([headers + row], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `AIREA_TELEMETRIA_${currentStation.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadSuccess('csv');
    setTimeout(() => setDownloadSuccess(null), 2500);
  };

  // Export JSON generator
  const handleExportJSON = () => {
    const jsonStr = JSON.stringify({
      station: { id: currentStation.id, name: currentStation.name, zone: currentStation.zone },
      measurement: currentReading ?? null,
      source: 'Open-Meteo CAMS atmospheric model estimate'
    }, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `AIREA_NODE_${currentStation.id}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadSuccess('json');
    setTimeout(() => setDownloadSuccess(null), 2500);
  };

  return (
    <div className="w-full flex flex-col pt-2 pb-12">
      {/* Status Strip & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#DEE2E6]">
        <div className="flex items-center gap-1.5 text-[#515F74] font-mono text-xs uppercase tracking-wider">
          <span>{t(citizenMode ? 'AIRE EN LA CIUDAD' : 'MODELO ATMOSFÉRICO CAMS')}</span>
          <span>/</span>
          <span className="text-black font-bold">{t(citizenMode ? 'ACTUALIZADO EN TIEMPO REAL' : 'ESTIMACIÓN HORARIA • NO SENSOR DIRECTO')}</span>
          <span className={`inline-block w-2 h-2 rounded-full ml-1 ${airDataStatus === 'ready' ? 'bg-emerald-600' : airDataStatus === 'error' ? 'bg-red-600' : 'bg-amber-500 animate-pulse'}`}></span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 font-mono text-[11px] text-[#515F74]">
          <span>{availableReadings.length}/{stations.length} {t(citizenMode ? 'ZONAS CON DATO' : 'UBICACIONES CON DATO')}</span>
          <span>•</span>
          <span>{t(citizenMode ? 'CALIDAD DEL AIRE' : 'US AQI + CONTAMINANTES')}</span>
          <span>•</span>
          <span>{t(citizenMode ? 'ACTUALIZADO' : 'MODELO: 1 HORA')}</span>
          <button
            type="button"
            onClick={onRefreshAir}
            disabled={airDataStatus === 'loading' || airDataStatus === 'refreshing'}
            aria-label={t('Actualizar lecturas modeladas')}
            title={t('Actualizar ahora')}
            className="p-1 text-black disabled:opacity-50"
          >
            <Activity className={`w-3.5 h-3.5 ${airDataStatus === 'refreshing' ? 'animate-pulse' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Top Filter & Query Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-[#DEE2E6] shadow-sm my-6 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search Input with Clear Button */}
          <div className="relative flex-1 max-w-2xl">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#515F74] w-4 h-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Filtrar por localidad de Bogotá o municipio con estación disponible (Chía, Soacha...)')}
              className="w-full bg-[#F8F9FA] pl-10 pr-9 py-2.5 rounded-lg border border-[#DEE2E6] font-mono text-xs text-black placeholder:text-[#94A3B8] focus:outline-none focus:border-black focus:bg-white transition-colors"
              aria-label={t('Buscar estación por localidad o municipio')}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#515F74] hover:text-black p-1"
                aria-label={t('Borrar búsqueda')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Live Baseline Summary Indicator */}
          <div className="flex items-center gap-3 shrink-0 bg-[#F8F9FA] px-3.5 py-2 rounded-lg border border-[#DEE2E6] self-start lg:self-auto">
            <span className="text-[#515F74] font-mono text-xs uppercase font-medium">
              {t(citizenMode ? 'Promedio del día' : 'Promedio del modelo')}
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-xl text-black font-extrabold leading-none">
                {averageUsAqi === null ? '—' : Math.round(averageUsAqi)}
              </span>
              <span className="font-mono text-[10px] text-[#515F74]">{t(citizenMode ? 'puntos' : 'US AQI')}</span>
            </div>
            <span className="w-2 h-2 rounded-full bg-black"></span>
          </div>
        </div>

        {/* Quick Filter Buttons & Standards */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#F1F5F9]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setFilterCategory('all')}
              className={`px-3 py-1.5 rounded-md font-mono text-xs uppercase tracking-wide transition-all ${
                filterCategory === 'all'
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-[#F8F9FA] text-[#45464D] border border-[#DEE2E6] hover:border-black'
              }`}
            >
              {t('Todas las estaciones')} ({stations.length})
            </button>
            <button
              onClick={() => setFilterCategory('sensitive')}
              className={`px-3 py-1.5 rounded-md font-mono text-xs uppercase tracking-wide transition-all ${
                filterCategory === 'sensitive'
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-[#F8F9FA] text-[#45464D] border border-[#DEE2E6] hover:border-black'
              }`}
            >
              {t(citizenMode ? 'Más incómodo' : 'US AQI > 100')} <span className="opacity-75 ml-1">({sensitiveCount})</span>
            </button>
            <button
              onClick={() => setFilterCategory('dc')}
              className={`px-3 py-1.5 rounded-md font-mono text-xs uppercase tracking-wide transition-all ${
                filterCategory === 'dc'
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-[#F8F9FA] text-[#45464D] border border-[#DEE2E6] hover:border-black'
              }`}
            >
              {t('Distrito Capital')} ({dcCount})
            </button>
            <button
              onClick={() => setFilterCategory('sabana')}
              className={`px-3 py-1.5 rounded-md font-mono text-xs uppercase tracking-wide transition-all ${
                filterCategory === 'sabana'
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-[#F8F9FA] text-[#45464D] border border-[#DEE2E6] hover:border-black'
              }`}
            >
              {t('Municipios de Cundinamarca')} ({sabanaCount})
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[#515F74] font-mono text-xs">
            <Activity className="w-3.5 h-3.5 text-black" />
            <span className="font-medium">{t(citizenMode ? 'GUÍA DE SALUD Y CALIDAD DEL AIRE' : 'NORMATIVA OMS 2021 / RES 2254 COL')}</span>
          </div>
        </div>
      </div>

      <p className="mb-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-relaxed text-sky-950">
        {t('AIREA permite buscar lugares en Cundinamarca y consultar estimaciones horarias del modelo. El registro de estaciones de esta sección incluye Bogotá y algunos municipios de Cundinamarca; no representa cobertura de estaciones para todo el departamento.')}
      </p>

      {/* Main Grid: Stations Registry + Precision Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Data Stream (8 Cols) */}
        <div className="xl:col-span-8 flex flex-col bg-white rounded-xl border border-[#DEE2E6] shadow-sm overflow-hidden">
          {/* Table Header Bar */}
          <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-[#DEE2E6] flex items-center justify-between text-[#515F74] font-mono text-xs uppercase">
            <span className="font-semibold text-black">{t('Estimaciones Horarias por Ubicación')}</span>
            <span>{filteredStations.length} {t('estaciones listadas')}</span>
          </div>

          {/* Mobile Card List (< md screens) */}
          <div className="md:hidden divide-y divide-[#DEE2E6]">
            {filteredStations.map((st) => {
              const isSelected = st.id === currentStation.id;
              const reading = liveReadings[st.id];
              const aqi = reading?.us_aqi ?? null;
              const isAlert = aqi !== null && aqi > 100;
              return (
                <div
                  key={st.id}
                  onClick={() => onSelectStation(st.id)}
                  className={`p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8F9FA]'
                  }`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isAlert ? 'bg-black' : 'bg-[#94A3B8]'}`} />
                        <h3 className="font-bold text-sm text-black font-sans">{st.name}</h3>
                      </div>
                      <p className="text-xs text-[#515F74] font-mono mt-0.5">{st.zone}</p>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded font-mono text-xs font-extrabold bg-black text-white">
                        AQI {aqi === null ? '—' : Math.round(aqi)}
                      </span>
                      <span className="text-[10px] text-[#515F74] font-mono mt-0.5">{reading?.time.replace('T', ' ') ?? t('Sin lectura')} COT</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-white p-2.5 rounded-lg border border-[#DEE2E6] text-xs font-mono my-2.5">
                    <div>
                      <span className="text-[10px] text-[#515F74] block">PM2.5</span>
                      <span className="font-bold text-black">{reading?.pm2_5?.toFixed(1) ?? '—'} µg/m³</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#515F74] block">PM10</span>
                      <span className="font-medium text-black">{reading?.pm10?.toFixed(1) ?? '—'} µg/m³</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#515F74] block">{t('Nodo')}</span>
                      <span className="text-[#515F74] truncate block">{st.id}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono pt-1">
                    <span className="text-[#515F74]">{aqi === null ? t('Dato no disponible') : t(getUsAqiCategory(aqi))}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectStation(st.id);
                      }}
                      className="inline-flex items-center gap-1 font-bold text-black uppercase"
                    >
                      <span>{t(isSelected ? 'Seleccionada' : 'Inspeccionar')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (≥ md screens) */}
          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FFFFFF] border-b border-[#DEE2E6] text-[#515F74] font-mono text-xs uppercase">
                  <th className="py-3 px-5">{t('Estación / Cobertura')}</th>
                  <th className="py-3 px-4">{t('Código Nodo')}</th>
                  <th className="py-3 px-4">{t('US AQI modelo')}</th>
                  <th className="py-3 px-4 text-right">PM2.5 <span className="lowercase font-normal">(µg/m³)</span></th>
                  <th className="py-3 px-4 text-right">PM10 <span className="lowercase font-normal">(µg/m³)</span></th>
                  <th className="py-3 px-4">{t('Sincronía')}</th>
                  <th className="py-3 px-5 text-right">{t('Acción')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEE2E6] text-xs font-mono">
                {filteredStations.map((st) => {
                  const isSelected = st.id === currentStation.id;
                  const reading = liveReadings[st.id];
                  const aqi = reading?.us_aqi ?? null;
                  const isAlert = aqi !== null && aqi > 100;
                  return (
                    <tr
                      key={st.id}
                      onClick={() => onSelectStation(st.id)}
                      className={`transition-colors cursor-pointer group ${
                        isSelected ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${isSelected ? 'bg-black' : isAlert ? 'bg-black' : 'bg-[#94A3B8]'}`} />
                          <div className="flex flex-col">
                            <span className="font-sans text-sm font-bold text-black group-hover:underline">
                              {st.name}
                            </span>
                            <span className="text-[11px] text-[#515F74]">
                              {st.zone}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#515F74]">
                        {st.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-extrabold ${
                          isAlert ? 'bg-black text-white' : 'bg-[#E2E8F0] text-black border border-[#CBD5E1]'
                        }`}>
                          <span>{aqi === null ? '—' : Math.round(aqi)}</span>
                          {isAlert && <span className="text-[9px] uppercase font-normal opacity-80">{t('Alerta')}</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-sm text-black">
                        {reading?.pm2_5?.toFixed(1) ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right text-black">
                        {reading?.pm10?.toFixed(1) ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#515F74]">
                        {reading ? `${reading.time.replace('T', ' ')} COT` : t('Sin lectura')}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStation(st.id);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs uppercase font-bold transition-all ${
                            isSelected
                              ? 'bg-black text-white shadow-sm'
                              : 'bg-white border border-[#DEE2E6] text-black hover:bg-black hover:text-white'
                          }`}
                          aria-label={`${t('Inspeccionar datos de')} ${st.name}`}
                        >
                          <span>{t(isSelected ? 'Activa' : 'Ver')}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Footer Metadata */}
          <div className="px-5 py-3 bg-[#F8F9FA] border-t border-[#DEE2E6] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[#515F74] font-mono text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-black"></span>
              <span>{t('Estimaciones CAMS por cuadrícula atmosférica; no son lecturas directas de RMCAB.')}</span>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={handleExportCSV} className="hover:text-black transition-colors uppercase font-semibold">
                {t('Exportar CSV')}
              </button>
              <span>•</span>
              <span className="uppercase">{t('Fuente: Open-Meteo CAMS')}</span>
            </div>
          </div>
        </div>

        {/* Right Precision Telemetry Inspector (4 Cols) */}
        <div className="xl:col-span-4 flex flex-col gap-6">
          {/* Precision Inspector Panel */}
          <div className="bg-white rounded-xl border border-[#DEE2E6] shadow-sm overflow-hidden flex flex-col">
            {/* Header Strip */}
            <div className="bg-[#F8F9FA] px-5 py-3.5 border-b border-[#DEE2E6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-black animate-ping"></span>
                <span className="font-mono text-[10px] uppercase text-[#515F74] font-bold tracking-widest">
                  {t('DIAGNÓSTICO ESPECÍFICO')}
                </span>
              </div>
              <span className="font-mono text-xs text-black font-extrabold bg-[#E2E8F0] px-2 py-0.5 rounded border border-[#CBD5E1]">
                {currentStation.id}
              </span>
            </div>

            <div className="p-5 flex flex-col gap-5">
              {/* Station Identity Header */}
              <div className="flex flex-col gap-1">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-sans text-xl font-extrabold text-black tracking-tight">
                    {currentStation.name}
                  </h2>
                  <div className="px-2.5 py-1 rounded text-white font-mono text-sm font-extrabold shrink-0" style={{ backgroundColor: currentAqi === null ? '#64748b' : getUsAqiColor(currentAqi) }}>
                    US AQI {currentAqi === null ? '—' : Math.round(currentAqi)}
                  </div>
                </div>
                <p className="text-xs text-[#515F74] font-mono">
                  {currentStation.zone}
                </p>
                <div className="inline-flex items-center gap-1.5 mt-1">
                  <span className="font-mono text-xs uppercase font-bold text-black">
                    {currentAqi === null ? t('Sin estimación disponible') : t(getUsAqiCategory(currentAqi))}
                  </span>
                  {colorBlindGlyphs && (
                    <span className="font-mono text-xs font-bold text-black">
                      [{severityIcon === 'circle' ? '●' : severityIcon === 'square' ? '■' : severityIcon === 'triangle' ? '▲' : '⬢'}]
                    </span>
                  )}
                </div>
              </div>

              {/* Citizen Mode Explanation if enabled */}
              {citizenMode && (
                <div className="p-3 bg-[#F1F5F9] rounded-lg border border-[#CBD5E1] text-xs text-[#1E293B] flex items-start gap-2">
                  <Info className="w-4 h-4 text-black shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-black block mb-0.5">
                      {t('Consejo en esta zona:')}
                    </span>
                    {t('La concentración se estima con un modelo atmosférico horario. No equivale a una medición de una estación física.')}
                  </div>
                </div>
              )}

              {/* Current model value; hourly history is not supplied by this endpoint. */}
              <div className="bg-[#F8F9FA] p-3.5 rounded-lg border border-[#DEE2E6] flex flex-col gap-2">
                <div className="flex items-center justify-between text-[#515F74] font-mono text-xs">
                  <span>{t('LECTURA ACTUAL DEL MODELO • PM2.5')}</span>
                  <span className="text-black font-bold">{currentReading?.pm2_5?.toFixed(1) ?? '—'} µg/m³</span>
                </div>
                <span className="font-mono text-[10px] text-[#515F74]">
                  {currentReading ? `${t('Hora del modelo:')} ${currentReading.time.replace('T', ' ')} COT` : t('Esperando datos de la fuente externa')}
                </span>
              </div>

              {/* Current model pollutant estimates */}
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[11px] uppercase text-[#515F74] tracking-wider font-semibold">
                  {t('Contaminantes estimados por CAMS')}
                </span>
                <div className="grid grid-cols-2 gap-2 font-mono">
                  {/* CO */}
                  <div className="bg-[#F8F9FA] p-3 rounded-lg border border-[#DEE2E6]">
                    <div className="text-[10px] text-[#515F74]">{t('Monóxido Carbono (CO)')}</div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-lg text-black font-extrabold">{currentReading?.carbon_monoxide?.toFixed(1) ?? '—'}</span>
                      <span className="text-[10px] text-[#515F74]">µg/m³</span>
                    </div>
                  </div>

                  {/* O3 */}
                  <div className="bg-[#F8F9FA] p-3 rounded-lg border border-[#DEE2E6]">
                    <div className="text-[10px] text-[#515F74]">{t('Ozono Troposf. (O3)')}</div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-lg text-black font-extrabold">{currentReading?.ozone?.toFixed(1) ?? '—'}</span>
                      <span className="text-[10px] text-[#515F74]">µg/m³</span>
                    </div>
                  </div>

                  {/* SO2 */}
                  <div className="bg-[#F8F9FA] p-3 rounded-lg border border-[#DEE2E6]">
                    <div className="text-[10px] text-[#515F74]">{t('Dióxido Azufre (SO2)')}</div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-lg text-black font-extrabold">{currentReading?.sulphur_dioxide?.toFixed(1) ?? '—'}</span>
                      <span className="text-[10px] text-[#515F74]">µg/m³</span>
                    </div>
                  </div>

                  {/* Elevation */}
                  <div className="bg-[#F8F9FA] p-3 rounded-lg border border-[#DEE2E6]">
                    <div className="text-[10px] text-[#515F74]">{t('Dióxido de nitrógeno (NO₂)')}</div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-lg text-black font-extrabold">{currentReading?.nitrogen_dioxide?.toFixed(1) ?? '—'}</span>
                      <span className="text-[10px] text-[#515F74]">µg/m³</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Model source and limitations */}
              <div className="bg-[#F8F9FA] p-3.5 rounded-lg border border-[#DEE2E6] text-[#515F74] font-mono text-xs flex flex-col gap-1.5">
                <div className="flex justify-between">
                  <span>{t('Fuente:')}</span>
                  <span className="text-black font-bold">Open-Meteo / CAMS</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('Resolución:')}</span>
                  <span className="text-black font-bold">{t('Modelo horario por celdas')}</span>
                </div>
                <span>{t('No son mediciones directas de sensores ni valores oficiales IBOCA.')}</span>
              </div>

              {/* Real Export Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  onClick={handleExportCSV}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-black text-white hover:bg-[#1E293B] py-2.5 px-3 rounded-lg font-mono text-xs uppercase font-bold transition-all focus-visible:ring-2 focus-visible:ring-black"
                >
                  {downloadSuccess === 'csv' ? <Check className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4" />}
                  <span>{t(downloadSuccess === 'csv' ? 'CSV Descargado' : 'Exportar .CSV')}</span>
                </button>
                <button
                  onClick={handleExportJSON}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#F8F9FA] hover:bg-[#E2E8F0] border border-[#DEE2E6] text-black py-2.5 px-3 rounded-lg font-mono text-xs uppercase font-bold transition-all focus-visible:ring-2 focus-visible:ring-black"
                >
                  {downloadSuccess === 'json' ? <Check className="w-4 h-4 text-emerald-600" /> : <FileCode className="w-4 h-4" />}
                  <span>{t(downloadSuccess === 'json' ? 'JSON Descargado' : 'Log .JSON')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Geo Context Card */}
          <div className="bg-white p-5 rounded-xl border border-[#DEE2E6] shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase text-[#515F74] font-semibold">
                {t('Topografía de la Cuenca')}
              </span>
              <span className="font-mono text-xs text-black font-bold">
                Altiplano Cundiboyacense
              </span>
            </div>
            <p className="text-xs text-[#45464D] leading-relaxed">
              {t('Las estaciones del suroccidente (Kennedy, Carvajal, Bosa, Soacha) registran acumulación por vientos alisios del sureste bloqueados por los Cerros de Suba y la cota de Madrid-Mosquera.')}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[#515F74] font-mono text-xs pt-1 border-t border-[#F1F5F9]">
              <div className="flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-black" />
                <span>{t('Viento SE • 4.2 km/h')}</span>
              </div>
              <div className="flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-black" />
                <span>15.4 °C</span>
              </div>
              <div className="flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-black" />
                <span>{t('72% HR')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
