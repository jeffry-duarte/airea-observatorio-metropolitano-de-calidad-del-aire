/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { X, Bell, Download, ShieldCheck, AlertTriangle, FileSpreadsheet, Check, Send } from 'lucide-react';
import type { Station } from '../data/airQualityData';
import type { AirQualityThresholds, SiteNotice } from '../data/siteConfig';
import type { LiveAirReadings } from '../data/liveAirQuality';
import { useLanguage } from '../i18n';

interface AlertSubscription {
  stationId: string;
  threshold: number;
}

const ALERT_SUBSCRIPTION_KEY = 'airea_alert_subscription';

interface AlertsDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | null;
  stations: readonly Station[];
  liveReadings: LiveAirReadings;
  thresholds: AirQualityThresholds;
  notices: readonly SiteNotice[];
}

export const AlertsDataModal: React.FC<AlertsDataModalProps> = ({
  isOpen,
  onClose,
  userId,
  stations,
  liveReadings,
  thresholds,
  notices
}) => {
  const { t } = useLanguage();
  const subscriptionStorageKey = `${ALERT_SUBSCRIPTION_KEY}:${userId ?? 'guest'}`;
  const [selectedStation, setSelectedStation] = useState(stations[0]?.id ?? '');
  const [threshold, setThreshold] = useState(String(thresholds.sensitive));
  const [subscription, setSubscription] = useState<AlertSubscription | null>(null);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const [testAlertSent, setTestAlertSent] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(
    () => 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [alertMessage, setAlertMessage] = useState('');
  const [alertError, setAlertError] = useState('');
  const lastNotifiedAlertRef = useRef<string | null>(null);

  useEffect(() => {
    setSubscription(null);
    setLoadedStorageKey(null);
    setSelectedStation(stations[0]?.id ?? '');
    setThreshold(String(thresholds.sensitive));
    lastNotifiedAlertRef.current = null;
    try {
      const saved = localStorage.getItem(subscriptionStorageKey)
        ?? localStorage.getItem(ALERT_SUBSCRIPTION_KEY);
      if (!saved) {
        setLoadedStorageKey(subscriptionStorageKey);
        return;
      }
      const parsed = JSON.parse(saved) as { stationId?: unknown; threshold?: unknown };
      if (
        typeof parsed.stationId !== 'string'
        || !stations.some((station) => station.id === parsed.stationId)
        || typeof parsed.threshold !== 'number'
        || !Number.isFinite(parsed.threshold)
        || parsed.threshold < 0
        || parsed.threshold > 500
      ) {
        throw new Error('La configuración de alertas guardada no es válida.');
      }
      setSubscription({ stationId: parsed.stationId, threshold: parsed.threshold });
      setSelectedStation(parsed.stationId);
      setThreshold(String(parsed.threshold));
      if (!localStorage.getItem(subscriptionStorageKey)) {
        localStorage.setItem(subscriptionStorageKey, saved);
        localStorage.removeItem(ALERT_SUBSCRIPTION_KEY);
      }
      setLoadedStorageKey(subscriptionStorageKey);
    } catch (error) {
      console.error('No se pudo cargar la configuración de alertas.', error);
      setAlertError('No se pudo cargar tu configuración de alertas guardada.');
      setLoadedStorageKey(subscriptionStorageKey);
    }
  }, [subscriptionStorageKey, stations, thresholds.sensitive]);

  useEffect(() => {
    if (!stations.some((station) => station.id === selectedStation)) {
      setSelectedStation(stations[0]?.id ?? '');
    }
  }, [selectedStation, stations]);

  useEffect(() => {
    if (loadedStorageKey !== subscriptionStorageKey || subscription) return;
    setThreshold(String(thresholds.sensitive));
  }, [loadedStorageKey, subscription, subscriptionStorageKey, thresholds.sensitive]);

  useEffect(() => {
    if (loadedStorageKey !== subscriptionStorageKey) return;
    if (!subscription || !('Notification' in window) || Notification.permission !== 'granted') return;
    const reading = liveReadings[subscription.stationId]?.us_aqi;
    if (reading === null || reading === undefined) return;

    const alertKey = `${subscription.stationId}:${subscription.threshold}`;
    if (reading <= subscription.threshold) {
      if (lastNotifiedAlertRef.current === alertKey) lastNotifiedAlertRef.current = null;
      return;
    }
    if (lastNotifiedAlertRef.current === alertKey) return;

    const station = stations.find((item) => item.id === subscription.stationId);
    try {
      new Notification(t('AIREA • Alerta de calidad del aire'), {
        body: `${station?.zone ? `${station.zone} • ` : ''}${station?.name ?? subscription.stationId}: ${t('US AQI estimado')} ${Math.round(reading)}, ${t('por encima del umbral')} ${subscription.threshold}.`
      });
      lastNotifiedAlertRef.current = alertKey;
      setAlertMessage(t('Se envió una notificación porque la estimación superó el umbral.'));
    } catch (error) {
      console.error('No se pudo enviar la alerta de calidad del aire.', error);
      setAlertError('No se pudo enviar la notificación. Revisa los permisos del navegador.');
    }
  }, [liveReadings, loadedStorageKey, stations, subscription, subscriptionStorageKey, t]);

  if (!isOpen) return null;

  const requestNotificationPermission = async (): Promise<boolean> => {
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported');
      setAlertError('Este navegador no admite notificaciones del sistema.');
      return false;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch (error) {
        console.error('No se pudo solicitar permiso para notificaciones.', error);
        setAlertError('No se pudo solicitar el permiso de notificaciones.');
        return false;
      }
    }
    setNotificationPermission(permission);
    if (permission !== 'granted') {
      setAlertError(
        permission === 'denied'
          ? 'Las notificaciones están bloqueadas. Actívalas en los permisos del sitio desde el navegador.'
          : 'Concede permiso para activar las notificaciones.'
      );
      return false;
    }
    return true;
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertError('');
    setAlertMessage('');
    if (!await requestNotificationPermission()) return;

    const nextSubscription = { stationId: selectedStation, threshold: Number(threshold) };
    try {
      localStorage.setItem(subscriptionStorageKey, JSON.stringify(nextSubscription));
      setSubscription(nextSubscription);
      setLoadedStorageKey(subscriptionStorageKey);
      setAlertMessage('Alertas activas. Recibirás avisos mientras AIREA esté abierta si la estimación supera el umbral.');
    } catch (error) {
      console.error('No se pudo guardar la configuración de alertas.', error);
      setAlertError('No se pudo guardar la configuración de alertas en este navegador.');
    }
  };

  const handleUnsubscribe = () => {
    setAlertError('');
    setAlertMessage('');
    try {
      localStorage.removeItem(subscriptionStorageKey);
      setSubscription(null);
      lastNotifiedAlertRef.current = null;
      setAlertMessage('Alertas desactivadas.');
    } catch (error) {
      console.error('No se pudo desactivar la configuración de alertas.', error);
      setAlertError('No se pudo desactivar la configuración de alertas.');
    }
  };

  const handleTriggerTestAlert = async () => {
    setAlertError('');
    setAlertMessage('');
    if (!await requestNotificationPermission()) return;

    const station = stations.find((item) => item.id === selectedStation);
    try {
      new Notification('AIREA • Notificación de prueba', {
        body: `${t('Las notificaciones están activas para')} ${station?.name ?? t('la estación seleccionada')} ${t('con umbral')} ${threshold}.`
      });
      setTestAlertSent(true);
      setAlertMessage('Notificación de prueba enviada al navegador.');
      window.setTimeout(() => setTestAlertSent(false), 3000);
    } catch (error) {
      console.error('No se pudo enviar la notificación de prueba.', error);
      setAlertError('No se pudo enviar la notificación de prueba. Revisa los permisos del navegador.');
    }
  };

  return (
    <div
      className="airea-overlay-enter fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-modal-title"
    >
      <div className="airea-panel-enter w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-[#DEE2E6] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#DEE2E6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-black" />
            <div>
              <h2 id="alerts-modal-title" className="text-base font-bold text-black font-sans">
                  {t('Alertas Activas & Datos Abiertos')}
              </h2>
              <p className="text-xs text-[#515F74] font-mono">
                {t('Red Metropolitana RMCAB • Protocolos MinAmbiente & OMS')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#515F74] hover:text-black hover:bg-[#E2E8F0] transition-colors"
            aria-label={t('Cerrar modal')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto">
            {/* Published notices managed by administrators */}
            <div className="space-y-3" aria-live="polite">
              {notices.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  {t('No hay avisos publicados actualmente.')}
                </p>
              ) : notices.map((notice) => {
                const style = notice.severity === 'critical'
                  ? 'border-red-300 bg-red-50 text-red-900'
                  : notice.severity === 'warning'
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : 'border-sky-300 bg-sky-50 text-sky-950';
                return (
                  <article key={notice.id} className={`rounded-xl border p-4 ${style}`}>
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                      <div>
                        <h3 className="font-bold text-sm">{notice.title}</h3>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed">{notice.body}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

          {/* Browser notification subscription */}
          <div className="bg-white rounded-xl p-5 border border-[#DEE2E6] shadow-sm">
            <h3 className="font-bold text-sm text-black mb-1 font-sans">
              {t('Configurar Alertas Tempranas en tu Zona')}
            </h3>
            <p className="text-xs text-[#515F74] mb-4">
              {t('Selecciona una estación y un umbral. AIREA enviará una notificación del navegador cuando la estimación supere ese valor mientras el sitio esté abierto.')}
            </p>

            <form onSubmit={(event) => void handleSubscribe(event)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-mono text-[#515F74] block mb-1 font-bold">
                    {t('Estación de Monitoreo')}
                  </label>
                  <select
                    value={selectedStation}
                    onChange={(e) => setSelectedStation(e.target.value)}
                    className="w-full bg-[#F8F9FA] p-2 rounded-lg border border-[#DEE2E6] text-xs font-mono text-black focus:outline-none focus:border-black"
                  >
                    {stations.map(st => (
                      <option key={st.id} value={st.id}>
                        {st.zone} • {st.name} ({st.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono text-[#515F74] block mb-1 font-bold">
                    {t('Umbral de Aviso (ICA)')}
                  </label>
                  <select
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="w-full bg-[#F8F9FA] p-2 rounded-lg border border-[#DEE2E6] text-xs font-mono text-black focus:outline-none focus:border-black"
                  >
                    <option value={thresholds.moderate}>{t('Mayor a')} {thresholds.moderate} ({t('Moderado')})</option>
                    <option value={thresholds.sensitive}>{t('Mayor a')} {thresholds.sensitive} ({t('Grupos sensibles')})</option>
                    <option value={thresholds.high}>{t('Mayor a')} {thresholds.high} ({t('Alto')})</option>
                  </select>
                </div>
              </div>

              <p className="text-xs text-slate-600">
                {t('Permiso de notificaciones:')} {
                  notificationPermission === 'unsupported'
                    ? t('no compatible con este navegador')
                    : notificationPermission === 'granted'
                      ? t('concedido')
                      : notificationPermission === 'denied'
                        ? t('bloqueado en el navegador')
                        : t('pendiente')
                }
              </p>
              {alertError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-900">{t(alertError)}</p>}
              {alertMessage && <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">{t(alertMessage)}</p>}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-black text-white hover:bg-[#1E293B] font-mono text-xs uppercase font-bold transition-colors flex items-center gap-1.5"
                >
                  {subscription ? <Check className="w-4 h-4 text-emerald-400" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{t(subscription ? 'Guardar alertas' : 'Activar alertas')}</span>
                </button>
                {subscription && (
                  <button
                    type="button"
                    onClick={handleUnsubscribe}
                    className="px-3.5 py-2 rounded-lg border border-[#DEE2E6] font-mono text-xs uppercase text-black font-semibold transition-colors hover:bg-[#F8F9FA]"
                  >
                    {t('Desactivar alertas')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleTriggerTestAlert()}
                  className="px-3.5 py-2 rounded-lg bg-[#F8F9FA] hover:bg-[#E2E8F0] border border-[#DEE2E6] font-mono text-xs uppercase text-black font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-black" />
                  <span>{t(testAlertSent ? 'Notificación enviada' : 'Probar notificación')}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Official Standards Comparison Table */}
          <div className="bg-[#F8F9FA] rounded-xl p-4 border border-[#DEE2E6]">
            <h3 className="font-bold text-xs uppercase font-mono text-[#515F74] mb-2">
              {t('Límites Máximos Permisibles: Colombia vs OMS')}
            </h3>
            <div className="overflow-x-auto text-xs font-mono">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#DEE2E6] text-[#515F74]">
                    <th className="py-2">{t('Contaminante')}</th>
                    <th className="py-2">{t('Norma Colombia (Res. 2254)')}</th>
                    <th className="py-2">{t('Guía Global OMS (2021)')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DEE2E6] text-black">
                  <tr>
                    <td className="py-2 font-bold">PM2.5 (24h)</td>
                    <td className="py-2">37 µg/m³</td>
                    <td className="py-2 font-semibold text-emerald-700">15 µg/m³</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-bold">PM10 (24h)</td>
                    <td className="py-2">75 µg/m³</td>
                    <td className="py-2 font-semibold text-emerald-700">45 µg/m³</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-bold">O3 (8h)</td>
                    <td className="py-2">100 µg/m³</td>
                    <td className="py-2 font-semibold text-emerald-700">100 µg/m³</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F8F9FA] border-t border-[#DEE2E6] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-black text-white hover:bg-[#1E293B] font-mono text-xs uppercase tracking-wider font-semibold transition-colors"
          >
            {t('Entendido')}
          </button>
        </div>
      </div>
    </div>
  );
};
