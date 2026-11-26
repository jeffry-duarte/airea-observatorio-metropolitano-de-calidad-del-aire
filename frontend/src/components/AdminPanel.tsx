import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing, Check, Copy, LoaderCircle, RefreshCw, Save, Shield, Trash2, Users
} from 'lucide-react';
import type { Station } from '../data/airQualityData';
import {
  AdminDashboardData, AirQualityThresholds, DEFAULT_SITE_THRESHOLDS,
  requestAdminJson, SiteNotice, StationOverride
} from '../data/siteConfig';
import type { UserProfile } from '../types/auth';

type AdminSection = 'users' | 'invites' | 'notices' | 'stations' | 'thresholds';
type EditableUser = AdminDashboardData['users'][number];

interface AdminPanelProps {
  stations: readonly Station[];
  currentUser: UserProfile;
  onSiteConfigChange: () => Promise<void>;
}

const EMPTY_NOTICE: Omit<SiteNotice, 'id' | 'createdAt' | 'updatedAt'> = {
  title: '',
  body: '',
  severity: 'info',
  published: false
};

const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';
const cardClass = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900';
const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-cyan-700 dark:hover:bg-cyan-600';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  stations,
  currentUser,
  onSiteConfigChange
}) => {
  const [section, setSection] = useState<AdminSection>('users');
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [userEdits, setUserEdits] = useState<Record<string, EditableUser>>({});
  const [stationEdits, setStationEdits] = useState<Record<string, StationOverride>>({});
  const [thresholds, setThresholds] = useState<AirQualityThresholds>(DEFAULT_SITE_THRESHOLDS);
  const [inviteEmail, setInviteEmail] = useState('');
  const [createdInvite, setCreatedInvite] = useState('');
  const [noticeDraft, setNoticeDraft] = useState(EMPTY_NOTICE);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const adminCount = useMemo(
    () => dashboard?.users.filter((user) => user.role === 'admin').length ?? 0,
    [dashboard]
  );

  const loadDashboard = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await requestAdminJson<AdminDashboardData>('/api/admin/dashboard');
      setDashboard(data);
      setUserEdits(Object.fromEntries(data.users.map((user) => [user.id, { ...user }])));
      const overrides = Object.fromEntries(data.stationOverrides.map((item) => [item.stationId, item]));
      setStationEdits(Object.fromEntries(stations.map((station) => [
        station.id,
        overrides[station.id] ?? {
          stationId: station.id,
          name: station.name,
          zone: station.zone,
          active: true
        }
      ])));
      setThresholds(data.thresholds);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar el panel.');
    } finally {
      setLoading(false);
    }
  }, [stations]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const updateUser = (userId: string, values: Partial<EditableUser>) => {
    setUserEdits((current) => ({
      ...current,
      [userId]: { ...current[userId], ...values }
    }));
  };

  const saveUser = async (userId: string) => {
    const user = userEdits[userId];
    if (!user) return;
    setSavingKey(`user:${userId}`);
    setError('');
    setSuccess('');
    try {
      await requestAdminJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: user.name,
          locality: user.locality,
          favoriteStationId: user.favoriteStationId,
          healthProfile: user.healthProfile,
          notificationsEnabled: user.notificationsEnabled,
          role: user.role
        })
      });
      setSuccess(`Se guardaron los cambios de ${user.email}.`);
      await loadDashboard();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la cuenta.');
    } finally {
      setSavingKey('');
    }
  };

  const deleteUser = async (user: EditableUser) => {
    if (!window.confirm(`¿Eliminar definitivamente la cuenta ${user.email}? Esta acción también cerrará sus sesiones activas.`)) return;
    setSavingKey(`delete-user:${user.id}`);
    setError('');
    setSuccess('');
    try {
      await requestAdminJson(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
        body: JSON.stringify({})
      });
      setSuccess(`Se eliminó la cuenta ${user.email}.`);
      await loadDashboard();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'No se pudo eliminar la cuenta.');
    } finally {
      setSavingKey('');
    }
  };

  const createInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingKey('invite');
    setError('');
    setSuccess('');
    try {
      const result = await requestAdminJson<{ inviteCode: string; email: string }>(
        '/api/admin/invites',
        { method: 'POST', body: JSON.stringify({ email: inviteEmail }) }
      );
      setCreatedInvite(result.inviteCode);
      setInviteEmail('');
      setSuccess(`Invitación creada para ${result.email}. Comparte el código de forma privada.`);
      await loadDashboard();
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : 'No se pudo crear la invitación.');
    } finally {
      setSavingKey('');
    }
  };

  const revokeInvite = async (email: string) => {
    if (!window.confirm(`¿Revocar la invitación pendiente de ${email}?`)) return;
    setSavingKey(`invite:${email}`);
    setError('');
    try {
      await requestAdminJson(`/api/admin/invites?email=${encodeURIComponent(email)}`, {
        method: 'DELETE',
        body: JSON.stringify({})
      });
      setSuccess(`Se revocó la invitación de ${email}.`);
      await loadDashboard();
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : 'No se pudo revocar la invitación.');
    } finally {
      setSavingKey('');
    }
  };

  const editNotice = (notice: SiteNotice) => {
    setEditingNoticeId(notice.id);
    setNoticeDraft({
      title: notice.title,
      body: notice.body,
      severity: notice.severity,
      published: notice.published
    });
    setSection('notices');
  };

  const saveNotice = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingKey('notice');
    setError('');
    setSuccess('');
    try {
      const path = editingNoticeId
        ? `/api/admin/notices/${encodeURIComponent(editingNoticeId)}`
        : '/api/admin/notices';
      await requestAdminJson(path, {
        method: editingNoticeId ? 'PATCH' : 'POST',
        body: JSON.stringify(noticeDraft)
      });
      setNoticeDraft(EMPTY_NOTICE);
      setEditingNoticeId(null);
      setSuccess('El aviso se guardó correctamente.');
      await loadDashboard();
      await onSiteConfigChange();
    } catch (noticeError) {
      setError(noticeError instanceof Error ? noticeError.message : 'No se pudo guardar el aviso.');
    } finally {
      setSavingKey('');
    }
  };

  const deleteNotice = async (notice: SiteNotice) => {
    if (!window.confirm(`¿Eliminar el aviso “${notice.title}”?`)) return;
    setSavingKey(`notice:${notice.id}`);
    setError('');
    try {
      await requestAdminJson(`/api/admin/notices/${encodeURIComponent(notice.id)}`, {
        method: 'DELETE',
        body: JSON.stringify({})
      });
      setSuccess('Aviso eliminado.');
      if (editingNoticeId === notice.id) {
        setEditingNoticeId(null);
        setNoticeDraft(EMPTY_NOTICE);
      }
      await loadDashboard();
      await onSiteConfigChange();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'No se pudo eliminar el aviso.');
    } finally {
      setSavingKey('');
    }
  };

  const saveStation = async (stationId: string) => {
    const station = stationEdits[stationId];
    if (!station) return;
    setSavingKey(`station:${stationId}`);
    setError('');
    setSuccess('');
    try {
      await requestAdminJson(`/api/admin/stations/${encodeURIComponent(stationId)}`, {
        method: 'PUT',
        body: JSON.stringify({ name: station.name, zone: station.zone, active: station.active })
      });
      setSuccess(`Se actualizó ${station.name}.`);
      await loadDashboard();
      await onSiteConfigChange();
    } catch (stationError) {
      setError(stationError instanceof Error ? stationError.message : 'No se pudo actualizar la estación.');
    } finally {
      setSavingKey('');
    }
  };

  const resetStation = async (station: Station) => {
    if (!window.confirm(`¿Restablecer los datos originales de ${station.name}?`)) return;
    setSavingKey(`station:${station.id}`);
    setError('');
    try {
      await requestAdminJson(`/api/admin/stations/${encodeURIComponent(station.id)}`, {
        method: 'DELETE',
        body: JSON.stringify({})
      });
      setSuccess(`Se restablecieron los datos originales de ${station.name}.`);
      await loadDashboard();
      await onSiteConfigChange();
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'No se pudo restablecer la estación.');
    } finally {
      setSavingKey('');
    }
  };

  const saveThresholds = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingKey('thresholds');
    setError('');
    setSuccess('');
    try {
      await requestAdminJson('/api/admin/thresholds', {
        method: 'PUT',
        body: JSON.stringify(thresholds)
      });
      setSuccess('Se guardaron los umbrales de alerta.');
      await loadDashboard();
      await onSiteConfigChange();
    } catch (thresholdError) {
      setError(thresholdError instanceof Error ? thresholdError.message : 'No se pudieron guardar los umbrales.');
    } finally {
      setSavingKey('');
    }
  };

  const sections = useMemo(() => [
    { id: 'users' as const, label: 'Usuarios', icon: Users },
    { id: 'invites' as const, label: 'Invitaciones', icon: Shield },
    { id: 'notices' as const, label: 'Avisos', icon: BellRing },
    { id: 'stations' as const, label: 'Estaciones', icon: RefreshCw },
    { id: 'thresholds' as const, label: 'Umbrales', icon: Check }
  ], []);

  return (
    <section className="space-y-5" aria-labelledby="admin-title">
      <header className="rounded-2xl bg-slate-950 p-5 text-white dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">AIREA · Administración</p>
            <h1 id="admin-title" className="mt-1 text-2xl font-bold">Panel administrativo</h1>
            <p className="mt-1 text-sm text-slate-300">Sesión de {currentUser.name}. Los cambios se guardan en Supabase.</p>
          </div>
          <button type="button" className="rounded-lg border border-slate-600 p-2 text-slate-100 hover:bg-slate-800" onClick={() => void loadDashboard()} aria-label="Actualizar datos administrativos">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Secciones administrativas">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            aria-pressed={section === id}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
              section === id
                ? 'border-cyan-700 bg-cyan-800 text-white dark:border-cyan-500 dark:bg-cyan-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </nav>

      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
      {success && <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{success}</p>}
      {loading && !dashboard && <div className="flex items-center gap-2 p-8 text-slate-600 dark:text-slate-300"><LoaderCircle className="h-5 w-5 animate-spin" />Cargando información administrativa…</div>}

      {dashboard && section === 'users' && (
        <div className="space-y-3">
          <div className={cardClass}>
            <h2 className="font-bold text-slate-900 dark:text-white">Cuentas ({dashboard.users.length})</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Edita perfiles y roles. No se muestran contraseñas ni datos de sesión.</p>
          </div>
          {dashboard.users.map((user) => {
            const edit = userEdits[user.id] ?? user;
            return (
              <article key={user.id} className={`${cardClass} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h3 className="font-semibold text-slate-900 dark:text-white">{user.email}</h3><p className="text-xs text-slate-500">Cuenta creada: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</p></div>
                  {user.id === currentUser.id && <span className="rounded-full bg-cyan-100 px-2 py-1 text-xs font-semibold text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200">Tu cuenta</span>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Nombre<input className={inputClass} value={edit.name} onChange={(event) => updateUser(user.id, { name: event.target.value })} /></label>
                  <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Localidad<input className={inputClass} value={edit.locality} onChange={(event) => updateUser(user.id, { locality: event.target.value })} /></label>
                  <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Estación favorita<select className={inputClass} value={edit.favoriteStationId} onChange={(event) => updateUser(user.id, { favoriteStationId: event.target.value })}>{stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}</select></label>
                  <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Perfil de salud<select className={inputClass} value={edit.healthProfile} onChange={(event) => updateUser(user.id, { healthProfile: event.target.value as EditableUser['healthProfile'] })}><option value="general">Población general</option><option value="cyclist">Ciclista</option><option value="respiratory">Sensibilidad respiratoria</option><option value="elderly">Adulto mayor / niños</option></select></label>
                  <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Rol<select className={inputClass} value={edit.role} disabled={user.id === currentUser.id} onChange={(event) => updateUser(user.id, { role: event.target.value as EditableUser['role'] })}><option value="citizen">Ciudadano</option><option value="admin">Administrador</option></select></label>
                  <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" checked={edit.notificationsEnabled} onChange={(event) => updateUser(user.id, { notificationsEnabled: event.target.checked })} />Notificaciones habilitadas</label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={buttonClass} disabled={savingKey === `user:${user.id}`} onClick={() => void saveUser(user.id)}><Save className="h-4 w-4" />Guardar cambios</button>
                  {user.id !== currentUser.id && (
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200 dark:hover:bg-red-950"
                      disabled={
                        savingKey === `delete-user:${user.id}`
                        || (user.role === 'admin' && adminCount <= 1)
                      }
                      onClick={() => void deleteUser(user)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Eliminar cuenta
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {dashboard && section === 'invites' && (
        <div className="space-y-4">
          <form onSubmit={(event) => void createInvite(event)} className={`${cardClass} flex flex-col gap-3 sm:flex-row sm:items-end`}>
            <label className="flex-1 space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Correo de la persona administradora<input required type="email" className={inputClass} value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} /></label>
            <button type="submit" className={buttonClass} disabled={savingKey === 'invite'}><Shield className="h-4 w-4" />Crear invitación</button>
          </form>
          {createdInvite && <div className={cardClass}><p className="text-sm font-semibold text-slate-900 dark:text-white">Código de un solo uso</p><p className="my-2 break-all rounded bg-slate-100 p-3 font-mono text-sm dark:bg-slate-800">{createdInvite}</p><div className="flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => void navigator.clipboard.writeText(createdInvite).then(() => setSuccess('Código copiado.')).catch(() => setError('No se pudo copiar; selecciona el código manualmente.'))}><Copy className="h-4 w-4" />Copiar código</button><button type="button" className="text-sm text-slate-600 underline dark:text-slate-300" onClick={() => setCreatedInvite('')}>Ocultar código</button></div><p className="mt-2 text-xs text-slate-500">El sistema no envía correos: comparte el código de forma privada. Vence en 7 días.</p></div>}
          <div className={cardClass}><h2 className="font-bold text-slate-900 dark:text-white">Invitaciones pendientes</h2>{dashboard.invites.length === 0 ? <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">No hay invitaciones pendientes.</p> : <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">{dashboard.invites.map((invite) => <li key={invite.email} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="text-sm text-slate-800 dark:text-slate-200">{invite.email} · vence {new Date(invite.expiresAt).toLocaleDateString()}</span><button type="button" className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300" disabled={savingKey === `invite:${invite.email}`} onClick={() => void revokeInvite(invite.email)}><Trash2 className="h-3.5 w-3.5" />Revocar</button></li>)}</ul>}</div>
        </div>
      )}

      {dashboard && section === 'notices' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <form onSubmit={(event) => void saveNotice(event)} className={`${cardClass} space-y-3`}>
            <h2 className="font-bold text-slate-900 dark:text-white">{editingNoticeId ? 'Editar aviso' : 'Crear aviso público'}</h2>
            <label className="block space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Título<input required maxLength={120} className={inputClass} value={noticeDraft.title} onChange={(event) => setNoticeDraft((draft) => ({ ...draft, title: event.target.value }))} /></label>
            <label className="block space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Mensaje<textarea required maxLength={1000} rows={5} className={inputClass} value={noticeDraft.body} onChange={(event) => setNoticeDraft((draft) => ({ ...draft, body: event.target.value }))} /></label>
            <label className="block space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Tipo<select className={inputClass} value={noticeDraft.severity} onChange={(event) => setNoticeDraft((draft) => ({ ...draft, severity: event.target.value as SiteNotice['severity'] }))}><option value="info">Informativo</option><option value="warning">Preventivo</option><option value="critical">Crítico</option></select></label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" checked={noticeDraft.published} onChange={(event) => setNoticeDraft((draft) => ({ ...draft, published: event.target.checked }))} />Publicar inmediatamente</label>
            <div className="flex flex-wrap gap-2"><button type="submit" className={buttonClass} disabled={savingKey === 'notice'}><Save className="h-4 w-4" />Guardar aviso</button>{editingNoticeId && <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600" onClick={() => { setEditingNoticeId(null); setNoticeDraft(EMPTY_NOTICE); }}>Cancelar edición</button>}</div>
            <p className="text-xs text-slate-500">Los avisos publicados aparecen en Alertas del sitio. No son diagnósticos ni sustituyen comunicados oficiales.</p>
          </form>
          <div className="space-y-3">{dashboard.notices.length === 0 ? <div className={cardClass}><p className="text-sm text-slate-600 dark:text-slate-300">Todavía no hay avisos.</p></div> : dashboard.notices.map((notice) => <article key={notice.id} className={`${cardClass} space-y-2`}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-slate-900 dark:text-white">{notice.title}</h3><span className={`rounded-full px-2 py-1 text-xs font-bold ${notice.published ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>{notice.published ? 'Publicado' : 'Borrador'} · {notice.severity}</span></div><p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{notice.body}</p><div className="flex gap-2"><button type="button" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold dark:border-slate-600" onClick={() => editNotice(notice)}>Editar</button><button type="button" className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold text-red-700 dark:border-red-900 dark:text-red-300" disabled={savingKey === `notice:${notice.id}`} onClick={() => void deleteNotice(notice)}><Trash2 className="h-4 w-4" />Eliminar</button></div></article>)}</div>
        </div>
      )}

      {dashboard && section === 'stations' && (
        <div className="space-y-3">
          <div className={cardClass}><h2 className="font-bold text-slate-900 dark:text-white">Metadatos de estaciones</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Estos cambios solo editan nombre, zona y visibilidad. Nunca alteran las mediciones ni coordenadas de las fuentes.</p></div>
          {stations.map((station) => {
            const edit = stationEdits[station.id] ?? { stationId: station.id, name: station.name, zone: station.zone, active: true };
            const activeCount = Object.values(stationEdits).filter((item) => item.active).length;
            return <article key={station.id} className={`${cardClass} grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_auto_auto] lg:items-end`}>
              <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Nombre<input className={inputClass} value={edit.name} onChange={(event) => setStationEdits((current) => ({ ...current, [station.id]: { ...edit, name: event.target.value } }))} /></label>
              <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Zona/localidad<input className={inputClass} value={edit.zone} onChange={(event) => setStationEdits((current) => ({ ...current, [station.id]: { ...edit, zone: event.target.value } }))} /></label>
              <label className="flex items-center gap-2 pb-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" checked={edit.active} disabled={edit.active && activeCount <= 1} onChange={(event) => setStationEdits((current) => ({ ...current, [station.id]: { ...edit, active: event.target.checked } }))} />Visible</label>
              <div className="flex gap-2"><button type="button" className={buttonClass} disabled={savingKey === `station:${station.id}`} onClick={() => void saveStation(station.id)}><Save className="h-4 w-4" />Guardar</button><button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600" disabled={savingKey === `station:${station.id}`} onClick={() => void resetStation(station)}>Restablecer</button></div>
            </article>;
          })}
        </div>
      )}

      {dashboard && section === 'thresholds' && (
        <form onSubmit={(event) => void saveThresholds(event)} className={`${cardClass} max-w-2xl space-y-4`}>
          <div><h2 className="font-bold text-slate-900 dark:text-white">Umbrales de avisos de calidad del aire</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Se usan en las opciones de aviso de la interfaz. No modifican el índice de las fuentes ni representan una norma sanitaria oficial.</p></div>
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              ['moderate', 'Moderado'],
              ['sensitive', 'Grupos sensibles'],
              ['high', 'Alto']
            ] as const).map(([key, label]) => <label key={key} className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{label}<input type="number" min={1} max={500} required className={inputClass} value={thresholds[key]} onChange={(event) => setThresholds((current) => ({ ...current, [key]: Number(event.target.value) }))} /></label>)}
          </div>
          <p className="text-xs text-slate-500">Deben estar en orden ascendente (moderado &lt; grupos sensibles &lt; alto).</p>
          <div className="flex flex-wrap gap-2"><button type="submit" className={buttonClass} disabled={savingKey === 'thresholds'}><Save className="h-4 w-4" />Guardar umbrales</button><button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600" onClick={() => setThresholds(DEFAULT_SITE_THRESHOLDS)}>Restaurar valores iniciales</button></div>
        </form>
      )}
    </section>
  );
};
