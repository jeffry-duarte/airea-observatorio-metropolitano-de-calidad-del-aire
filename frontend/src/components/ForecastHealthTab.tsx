import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../api';
import { AlertTriangle, ArrowRight, Baby, CheckCircle, HeartPulse, Info, ShieldAlert, TrendingUp, Wind } from 'lucide-react';
import { HEALTH_GUIDELINES, Station } from '../data/airQualityData';
import { getUsAqiCategory } from '../data/liveAirQuality';
import type { AirDataStatus, LiveAirReadings } from '../data/liveAirQuality';

interface ForecastHealthTabProps {
  citizenMode: boolean;
  colorBlindGlyphs: boolean;
  onOpenAlerts: () => void;
  selectedStationId: string;
  liveReadings: LiveAirReadings;
  airDataStatus: AirDataStatus;
  onRefreshAir: () => void;
  stations: readonly Station[];
}

interface ForecastHour {
  time: string;
  pm2_5: number | null;
  us_aqi: number | null;
}

interface ForecastResponse {
  hourly?: {
    time?: unknown;
    pm2_5?: unknown;
    us_aqi?: unknown;
  };
}

type ForecastRange = '24h' | '48h' | '5d';

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const getAqiLevel = (value: number): string => {
  if (value <= 50) return 'good';
  if (value <= 100) return 'moderate';
  if (value <= 150) return 'sensitive';
  if (value <= 200) return 'unhealthy';
  if (value <= 300) return 'very-unhealthy';
  return 'hazardous';
};

const formatShortTime = (value: string, range: ForecastRange): string => {
  const [date = '', time = ''] = value.split('T');
  return range === '5d' ? date.slice(5) : time.slice(0, 5);
};

const toChartPath = (points: Array<{ x: number; y: number }>): string =>
  points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');

const ForecastChart: React.FC<{
  hours: ForecastHour[];
  range: ForecastRange;
}> = ({ hours, range }) => {
  const metricPoints = hours
    .map((hour, index) => ({
      hour,
      index,
      value: hour.pm2_5
    }))
    .filter((point): point is { hour: ForecastHour; index: number; value: number } =>
      point.value !== null
    );

  if (!metricPoints.length) {
    return (
      <div className="forecast-empty" role="status">
        El pronóstico está disponible, pero no llegaron valores horarios de PM2.5.
      </div>
    );
  }

  const width = 1000;
  const height = 340;
  const left = 74;
  const right = 984;
  const top = 30;
  const bottom = 274;
  const maxValue = Math.max(15, ...metricPoints.map((point) => point.value));
  const yMax = Math.ceil(maxValue / 10) * 10;
  const x = (index: number) => left + (index / Math.max(hours.length - 1, 1)) * (right - left);
  const y = (value: number) => bottom - (value / yMax) * (bottom - top);
  const points = metricPoints.map((point) => ({ x: x(point.index), y: y(point.value), ...point }));
  const path = toChartPath(points);
  const areaPath = `${path} L ${points.at(-1)?.x ?? right} ${bottom} L ${points[0]?.x ?? left} ${bottom} Z`;
  const tickCount = 4;
  const yTicks = Array.from({ length: tickCount + 1 }, (_, index) => (yMax / tickCount) * index);
  const labelStep = range === '24h' ? 4 : range === '48h' ? 8 : 24;
  const xTicks = hours.filter((hour, index) => {
    if (range !== '5d') return index % labelStep === 0 || index === hours.length - 1;
    return index === 0 || hour.time.slice(0, 10) !== hours[index - 1]?.time.slice(0, 10);
  });
  const averageFirstDay = metricPoints
    .filter((point) => point.index < 24)
    .map((point) => point.value)
    .reduce((sum, value, _index, values) => sum + value / values.length, 0);
  const highlightedPoints = points.filter((point) =>
    point.index % labelStep === 0 || point.index === points.at(-1)?.index
  );
  const labelWidth = (right - left) / Math.max(xTicks.length - 1, 1);

  return (
    <figure className="forecast-chart" aria-labelledby="forecast-chart-title">
      <div className="forecast-chart-summary">
        <div>
          <span className="forecast-summary-label">Promedio estimado primeras 24 h</span>
          <strong>{averageFirstDay.toFixed(1)} <small>µg/m³</small></strong>
        </div>
        <div>
          <span className="forecast-summary-label">Máximo del periodo</span>
          <strong>{Math.max(...metricPoints.map((point) => point.value)).toFixed(1)} <small>µg/m³</small></strong>
        </div>
        <div>
          <span className="forecast-summary-label">Horas con dato</span>
          <strong>{metricPoints.length} <small>h</small></strong>
        </div>
      </div>

      <div className="forecast-svg-scroll">
        <svg
          className="forecast-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-labelledby="forecast-svg-title forecast-svg-description"
        >
          <title id="forecast-svg-title">Pronóstico horario de PM2.5</title>
          <desc id="forecast-svg-description">
            Concentración de PM2.5 estimada por hora con {metricPoints.length} valores disponibles. El promedio previsto en las primeras 24 horas es {averageFirstDay.toFixed(1)} microgramos por metro cúbico.
          </desc>
          {yTicks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="forecast-gridline" />
              <text x={left - 12} y={y(tick) + 4} textAnchor="end" className="forecast-axis-label">
                {tick.toFixed(0)}
              </text>
            </g>
          ))}
          <text x="16" y="20" className="forecast-unit-label">µg/m³</text>
          <path d={areaPath} className="forecast-area" />
          <path d={path} className="forecast-line" />
          {highlightedPoints.map((point) => (
            <g key={point.hour.time}>
              <circle cx={point.x} cy={point.y} r="5" className="forecast-point" />
              <text
                x={point.x}
                y={point.y - 12}
                textAnchor="middle"
                className="forecast-point-label"
              >
                {point.value.toFixed(0)}
              </text>
            </g>
          ))}
          {xTicks.map((hour, index) => {
            const hourIndex = hours.indexOf(hour);
            const tickX = x(hourIndex);
            const anchor = index === 0 ? 'start' : index === xTicks.length - 1 ? 'end' : 'middle';
            const adjustedX = index === 0
              ? tickX
              : index === xTicks.length - 1
                ? tickX
                : Math.max(left + labelWidth / 2, Math.min(right - labelWidth / 2, tickX));
            return (
              <text
                key={hour.time}
                x={adjustedX}
                y={bottom + 25}
                textAnchor={anchor}
                className="forecast-axis-label"
              >
                {formatShortTime(hour.time, range)}
              </text>
            );
          })}
        </svg>
      </div>
      <figcaption className="forecast-chart-note">
        Serie horaria estimada; la guía OMS de 15 µg/m³ corresponde a una media de 24 horas y se compara con el promedio mostrado, no con cada hora aislada.
      </figcaption>
    </figure>
  );
};

export const ForecastHealthTab: React.FC<ForecastHealthTabProps> = ({
  citizenMode,
  colorBlindGlyphs,
  onOpenAlerts,
  selectedStationId,
  liveReadings,
  airDataStatus,
  onRefreshAir,
  stations
}) => {
  const [range, setRange] = useState<ForecastRange>('48h');
  const [forecast, setForecast] = useState<ForecastHour[]>([]);
  const [forecastStatus, setForecastStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [forecastRetry, setForecastRetry] = useState(0);
  const selectedStation = stations.find((station) => station.id === selectedStationId) ?? stations[0];

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      latitude: String(selectedStation.lat),
      longitude: String(selectedStation.lon)
    });

    setForecastStatus('loading');
    void apiFetch(`/api/air-quality/forecast?${params}`, {
      signal: controller.signal,
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Forecast request failed with status ${response.status}.`);
        return await response.json() as ForecastResponse;
      })
      .then((payload) => {
        const times = payload.hourly?.time;
        const pm25 = payload.hourly?.pm2_5;
        const aqi = payload.hourly?.us_aqi;
        if (!Array.isArray(times) || !Array.isArray(pm25) || !Array.isArray(aqi) || !times.length) {
          throw new Error('Forecast response did not contain hourly air-quality data.');
        }
        const nextForecast = times.flatMap((time, index) => {
          if (typeof time !== 'string') return [];
          return [{
            time,
            pm2_5: isNumber(pm25[index]) ? pm25[index] : null,
            us_aqi: isNumber(aqi[index]) ? aqi[index] : null
          }];
        });
        if (!nextForecast.length) throw new Error('Forecast response contained no usable hourly data.');
        setForecast(nextForecast);
        setForecastStatus('ready');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('No se pudo cargar el pronóstico de calidad del aire.', error);
        setForecastStatus('error');
      });

    return () => controller.abort();
  }, [forecastRetry, selectedStation.lat, selectedStation.lon]);

  const visibleHours = useMemo(() => {
    const count = range === '24h' ? 24 : range === '48h' ? 48 : 120;
    return forecast.slice(0, count);
  }, [forecast, range]);

  const healthReadings = useMemo(() =>
    stations.flatMap((station) => {
      const aqi = liveReadings[station.id]?.us_aqi;
      return isNumber(aqi) ? [{ station, aqi }] : [];
    }).sort((a, b) => b.aqi - a.aqi),
  [liveReadings]);

  const highestReading = healthReadings[0];
  const healthStatusCopy = airDataStatus === 'error'
    ? 'No se pudieron actualizar las estimaciones actuales. Intenta actualizar los datos.'
    : airDataStatus === 'loading' || airDataStatus === 'refreshing'
      ? 'Consultando estimaciones actuales por estación…'
      : 'No hay estimaciones de AQI disponibles para graficar.';

  return (
    <div className="forecast-health-page">
      <header className="forecast-page-header">
        <div>
          <span className="forecast-eyebrow">BOGOTÁ Y CUNDINAMARCA · DATOS MODELADOS</span>
          <h1>Pronóstico y salud</h1>
          <p>
            Consulta la tendencia prevista de PM2.5 y las estimaciones actuales de AQI por estación.
            Son datos de modelos atmosféricos, no mediciones directas de la red RMCAB.
          </p>
        </div>
        <div className="forecast-source-badge">
          <span aria-hidden="true" />
          Open-Meteo · CAMS
        </div>
      </header>

      <section className="forecast-panel" aria-labelledby="forecast-chart-title">
        <div className="forecast-panel-header">
          <div className="forecast-panel-title">
            <span className="forecast-icon forecast-icon-blue"><TrendingUp aria-hidden="true" /></span>
            <div>
              <h2 id="forecast-chart-title">Pronóstico horario de PM2.5</h2>
              <p>Para {selectedStation.name} · hora local de Bogotá</p>
            </div>
          </div>
          <div className="forecast-range-control" role="group" aria-label="Periodo del pronóstico">
            {([
              ['24h', '24 horas'],
              ['48h', '48 horas'],
              ['5d', '5 días']
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={range === value ? 'is-selected' : ''}
                aria-pressed={range === value}
                onClick={() => setRange(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {forecastStatus === 'loading' && (
          <div className="forecast-empty" role="status">Cargando pronóstico horario…</div>
        )}
        {forecastStatus === 'error' && (
          <div className="forecast-error" role="alert">
            <AlertTriangle aria-hidden="true" />
            <span>No se pudo obtener el pronóstico. Comprueba tu conexión e inténtalo de nuevo.</span>
            <button type="button" onClick={() => setForecastRetry((retry) => retry + 1)}>Reintentar</button>
          </div>
        )}
        {forecastStatus === 'ready' && (
          <ForecastChart hours={visibleHours} range={range} />
        )}
        <div className="forecast-panel-footer">
          <span>Fuente: <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">Open-Meteo Air Quality · CAMS</a></span>
          <span>El pronóstico puede cambiar con nuevas ejecuciones del modelo.</span>
        </div>
      </section>

      <section className="forecast-panel health-panel" aria-labelledby="health-chart-title">
        <div className="forecast-panel-header">
          <div className="forecast-panel-title">
            <span className="forecast-icon forecast-icon-amber"><HeartPulse aria-hidden="true" /></span>
            <div>
              <h2 id="health-chart-title">Calidad del aire y orientación de salud</h2>
              <p>Estimación actual del AQI por estación · escala US AQI</p>
            </div>
          </div>
          <button type="button" className="forecast-refresh-button" onClick={onRefreshAir}>
            Actualizar datos
          </button>
        </div>

        {healthReadings.length ? (
          <>
            <div className="health-chart" role="list" aria-label="Estimaciones actuales de AQI por estación">
              {healthReadings.map(({ station, aqi }) => {
                const level = getAqiLevel(aqi);
                const width = Math.max(2, Math.min(100, (aqi / 300) * 100));
                return (
                  <div
                    className="health-chart-row"
                    data-aqi-category={level}
                    role="listitem"
                    key={station.id}
                  >
                    <div className="health-station-name">
                      <span>{station.name}</span>
                      <small>{station.zone}</small>
                    </div>
                    <div className="health-bar-cell">
                      <div
                        className="health-bar-track"
                        role="img"
                        aria-label={`${station.name}: AQI ${Math.round(aqi)}, ${getUsAqiCategory(aqi)}`}
                      >
                        <div className="health-bar" style={{ width: `${width}%` }} />
                      </div>
                    </div>
                    <strong className="health-aqi-value">
                      {Math.round(aqi)}
                      {colorBlindGlyphs && <span aria-hidden="true"> {aqi > 100 ? '▲' : aqi > 50 ? '◆' : '●'}</span>}
                    </strong>
                    <span className="health-category">{getUsAqiCategory(aqi)}</span>
                  </div>
                );
              })}
            </div>
            <div className="health-chart-scale" aria-hidden="true">
              <span className="health-scale-spacer" />
              <div className="health-scale-labels">
                <span>0</span><span>50</span><span>100</span><span>150</span><span>200</span><span>300</span>
              </div>
              <span className="health-scale-spacer" />
              <span className="health-scale-spacer" />
            </div>
            <div className="health-reading-note" role="status">
              <Info aria-hidden="true" />
              {highestReading ? (
                <span>
                  Mayor estimación: <strong>{highestReading.station.name}, AQI {Math.round(highestReading.aqi)} ({getUsAqiCategory(highestReading.aqi)}).</strong>
                  {' '}La categoría describe la calidad del aire; no es un diagnóstico médico.
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <div className="forecast-empty" role="status">
            <span>{healthStatusCopy}</span>
            {airDataStatus === 'error' && (
              <button type="button" onClick={onRefreshAir}>Reintentar</button>
            )}
          </div>
        )}
        <div className="forecast-panel-footer">
          <span>Fuente: estimaciones horarias Open-Meteo · actualización automática</span>
          <span>El AQI es un indicador ambiental, no una valoración clínica.</span>
        </div>
      </section>

      {highestReading && highestReading.aqi > 100 && (
        <aside className="health-alert" aria-label="Orientación de salud por calidad del aire">
          <span className="forecast-icon forecast-icon-red"><ShieldAlert aria-hidden="true" /></span>
          <div>
            <strong>Atención a grupos sensibles</strong>
            <p>
              La estación con mayor AQI está en categoría {getUsAqiCategory(highestReading.aqi)}.
              Niños, personas mayores y personas con afecciones respiratorias o cardiacas pueden reducir
              la actividad física intensa al aire libre y consultar las recomendaciones de su autoridad de salud.
            </p>
          </div>
          <button type="button" onClick={onOpenAlerts}>Ver protocolo <ArrowRight aria-hidden="true" /></button>
        </aside>
      )}

      <section className="forecast-guidelines" aria-labelledby="health-guidelines-title">
        <div className="forecast-guidelines-heading">
          <span className="forecast-eyebrow">ORIENTACIÓN GENERAL · NO SUSTITUYE CONSEJO MÉDICO</span>
          <h2 id="health-guidelines-title">Recomendaciones para grupos sensibles</h2>
        </div>
        <div className="forecast-guideline-grid">
          {HEALTH_GUIDELINES.map((guide) => (
            <article className="forecast-guideline-card" key={guide.id}>
              <div className="forecast-guideline-top">
                <span className="forecast-icon forecast-icon-teal">
                  {guide.id === 'children' && <Baby aria-hidden="true" />}
                  {guide.id === 'elderly' && <HeartPulse aria-hidden="true" />}
                  {guide.id === 'cardio' && <Wind aria-hidden="true" />}
                </span>
                <span className="forecast-guideline-tag">{guide.tag}</span>
              </div>
              <h3>{guide.group}</h3>
              <p>{guide.summary}</p>
              <ul>
                {guide.rules.map((rule) => (
                  <li key={rule}><CheckCircle aria-hidden="true" /><span>{rule}</span></li>
                ))}
              </ul>
              {citizenMode && <p className="forecast-citizen-note"><Info aria-hidden="true" />{guide.citizenNote}</p>}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
