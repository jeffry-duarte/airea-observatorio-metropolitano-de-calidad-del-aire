/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { Lock, LogOut, User, X } from 'lucide-react';
import { UserProfile, HEALTH_PROFILE_LABELS } from '../types/auth';
import { Station } from '../data/airQualityData';
import { LocationSearchSelect } from './LocationSearchSelect';
import { useLanguage } from '../i18n';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onLogin: (user: UserProfile) => void;
  onLogout: () => Promise<void>;
  onUpdateUser: (user: UserProfile) => void;
  passwordRecoveryToken: string | null;
  onPasswordResetComplete: () => void;
  initialMode?: 'login' | 'register' | 'admin';
  stations: readonly Station[];
}

type AuthMode = 'login' | 'register' | 'admin';
type AuthView = 'auth' | 'request-reset' | 'request-confirmation' | 'reset-password';
type AuthFields = Record<AuthMode, { name: string; email: string; password: string }>;
interface AuthResult {
  user: UserProfile;
  sessionCreated: boolean;
  message?: string;
}

const EMPTY_AUTH_FIELDS: AuthFields = {
  login: { name: '', email: '', password: '' },
  register: { name: '', email: '', password: '' },
  admin: { name: '', email: '', password: '' }
};

async function sendAuthRequest(mode: AuthMode, data: Record<string, unknown>): Promise<AuthResult> {
  const endpoint = mode === 'login'
    ? '/api/auth/login'
    : mode === 'register'
      ? '/api/auth/register'
      : '/api/auth/bootstrap-admin';
  const response = await apiFetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await response.json() as {
    user?: UserProfile;
    sessionCreated?: boolean;
    message?: string;
    error?: string;
  };
  if (!response.ok || !result.user) {
    throw new Error(result.error || 'No se pudo completar la solicitud.');
  }
  return {
    user: result.user,
    sessionCreated: result.sessionCreated ?? true,
    message: result.message
  };
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLogin,
  onLogout,
  onUpdateUser,
  passwordRecoveryToken,
  onPasswordResetComplete,
  initialMode = 'login',
  stations
}) => {
  const { t, language } = useLanguage();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [authView, setAuthView] = useState<AuthView>(
    passwordRecoveryToken ? 'reset-password' : 'auth'
  );
  const [authFields, setAuthFields] = useState<AuthFields>(EMPTY_AUTH_FIELDS);
  const { name, email, password } = authFields[mode];
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [createdInvite, setCreatedInvite] = useState('');
  const [createdInviteEmail, setCreatedInviteEmail] = useState('');
  const [locality, setLocality] = useState('Kennedy');
  const [favoriteStationId, setFavoriteStationId] = useState('RMCAB-BOG-16');
  const [healthProfile, setHealthProfile] = useState<UserProfile['healthProfile']>('general');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setAuthFields(EMPTY_AUTH_FIELDS);
    setAuthView(passwordRecoveryToken ? 'reset-password' : 'auth');
    setConfirmPassword('');
    setError('');
    setNotice('');
    setSetupToken('');
    setInviteCode('');
    setCreatedInvite('');
    setCreatedInviteEmail('');
  }, [initialMode, isOpen]);

  const updateAuthField = (field: keyof AuthFields[AuthMode], value: string) => {
    setAuthFields((current) => ({
      ...current,
      [mode]: { ...current[mode], [field]: value }
    }));
  };

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setAuthView('auth');
    setError('');
    setNotice('');
  };

  const changeAuthView = (nextView: AuthView) => {
    setAuthView(nextView);
    setError('');
    setNotice('');
  };

  useEffect(() => {
    if (!currentUser) return;
    setLocality(currentUser.locality);
    setFavoriteStationId(currentUser.favoriteStationId);
    setHealthProfile(currentUser.healthProfile);
    setNotificationsEnabled(currentUser.notificationsEnabled);
  }, [currentUser]);

  if (!isOpen) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      if (authView === 'request-reset') {
        const response = await apiFetch('/api/auth/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ email })
        });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error || 'No se pudo enviar la solicitud.');
        setAuthView('auth');
        setNotice(
          'Si el correo está registrado, recibirás instrucciones para restablecer la contraseña. Si primero recibes un correo de confirmación de cuenta, confírmalo y vuelve a solicitar el restablecimiento.'
        );
        return;
      }

      if (authView === 'request-confirmation') {
        const response = await apiFetch('/api/auth/resend-confirmation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ email })
        });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error || 'No se pudo enviar la solicitud.');
        setAuthView('auth');
        setNotice(
          'Si la cuenta existe y aún no está confirmada, recibirás un nuevo correo de confirmación.'
        );
        return;
      }

      if (authView === 'reset-password') {
        if (password !== confirmPassword) {
          setError('Las contraseñas no coinciden.');
          return;
        }
        if (!passwordRecoveryToken) {
          throw new Error('El enlace para restablecer la contraseña no es válido o venció.');
        }
        const response = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ accessToken: passwordRecoveryToken, password })
        });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error || 'No se pudo actualizar la contraseña.');
        onPasswordResetComplete();
        setMode('login');
        setAuthView('auth');
        setAuthFields((current) => ({
          ...current,
          login: { ...current.login, password: '' }
        }));
        setConfirmPassword('');
        setNotice('Tu contraseña se actualizó. Ya puedes iniciar sesión.');
        return;
      }

      const result = await sendAuthRequest(mode, {
        name,
        email,
        password,
        setupToken,
        inviteCode: mode === 'register' && inviteCode.trim() ? inviteCode.trim() : undefined,
        locality,
        favoriteStationId,
        healthProfile,
        notificationsEnabled
      });
      if (!result.sessionCreated) {
        setAuthFields((current) => ({
          ...current,
          [mode]: { ...current[mode], password: '' }
        }));
        setNotice(result.message || 'Confirma tu correo para poder iniciar sesión.');
        return;
      }
      onLogin(result.user);
      setAuthFields(EMPTY_AUTH_FIELDS);
      setSetupToken('');
      setInviteCode('');
      onClose();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo completar la solicitud.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const logout = async () => {
    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      await onLogout();
      onClose();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo cerrar la sesión.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      const response = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ locality, favoriteStationId, healthProfile, notificationsEnabled })
      });
      const result = await response.json() as { user?: UserProfile; error?: string };
      if (!response.ok || !result.user) throw new Error(result.error || 'No se pudo guardar el perfil.');
      onUpdateUser(result.user);
      setNotice('Cambios guardados correctamente.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo guardar el perfil.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const createAdminInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setCreatedInvite('');
    setIsSubmitting(true);
    try {
      const response = await apiFetch('/api/admin/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: inviteEmail })
      });
      const result = await response.json() as { inviteCode?: string; email?: string; error?: string };
      if (!response.ok || !result.inviteCode) throw new Error(result.error || 'No se pudo crear la invitación.');
      setCreatedInvite(result.inviteCode);
      setCreatedInviteEmail(result.email || inviteEmail);
      setInviteEmail('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo crear la invitación.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const titles: Record<AuthMode, string> = {
    login: t('Iniciar sesión'),
    register: t('Crear cuenta'),
    admin: t('Configurar administrador')
  };

  return (
    <div
      className="airea-overlay-enter fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <section
        className="airea-panel-enter auth-dialog flex max-h-[92vh] min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        style={{ maxHeight: 'min(92vh, calc(100dvh - 1rem))' }}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <User className="h-5 w-5 text-slate-800" />
            <div className="min-w-0">
              <h2 id="auth-modal-title" className="break-words font-bold text-slate-900">
              {authView === 'request-confirmation'
                ? t('Confirmar correo')
                : authView !== 'auth'
                  ? t('Restablecer contraseña')
                : currentUser ? t('Tu perfil') : titles[mode]}
              </h2>
              <p className="break-words text-xs text-slate-700">{t('AIREA • acceso con sesión protegida')}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="rounded p-1 text-slate-600 hover:bg-slate-200">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {authView === 'request-reset' || authView === 'request-confirmation' ? (
            <form onSubmit={(event) => void submit(event)} className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-700">
                {t(authView === 'request-reset'
                  ? 'Ingresa el correo asociado a tu cuenta y te enviaremos instrucciones para restablecer la contraseña.'
                  : 'Ingresa el correo de la cuenta y te enviaremos un nuevo mensaje de confirmación si aún es necesario.')}
              </p>
              <label className="block text-sm font-semibold text-slate-900">
                {t('Correo electrónico')}
                <input
                  required type="email" maxLength={254} autoComplete="email"
                  value={email} onChange={(event) => updateAuthField('email', event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700"
                />
              </label>
              {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900">{t(error)}</p>}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {isSubmitting
                  ? t('Procesando…')
                  : t(authView === 'request-reset' ? 'Enviar instrucciones' : 'Reenviar confirmación')}
              </button>
              <button
                type="button"
                onClick={() => changeAuthView('auth')}
                className="w-full rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-800 hover:bg-slate-100"
              >
                {t('Volver a iniciar sesión')}
              </button>
            </form>
          ) : authView === 'reset-password' ? (
            <form onSubmit={(event) => void submit(event)} className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-700">
                {t('Elige una contraseña nueva de al menos 12 caracteres.')}
              </p>
              <label className="block text-sm font-semibold text-slate-900">
                {t('Nueva contraseña')}
                <input
                  required type="password" minLength={12} maxLength={256}
                  autoComplete="new-password"
                  value={password} onChange={(event) => updateAuthField('password', event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-900">
                {t('Confirmar contraseña nueva')}
                <input
                  required type="password" minLength={12} maxLength={256}
                  autoComplete="new-password"
                  value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700"
                />
              </label>
              {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900">{t(error)}</p>}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {isSubmitting ? t('Procesando…') : t('Guardar nueva contraseña')}
              </button>
              <button
                type="button"
                onClick={() => changeAuthView('auth')}
                className="w-full rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-800 hover:bg-slate-100"
              >
                {t('Volver a iniciar sesión')}
              </button>
            </form>
          ) : currentUser ? (
            <div>
              {notice && <p role="status" className="mb-4 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm font-medium text-sky-950">{t(notice)}</p>}
              <div className="mb-5 rounded-lg bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">{currentUser.name}</p>
                <p className="text-sm text-slate-700">{currentUser.email}</p>
                {(currentUser.role === 'admin' || currentUser.role === 'superadmin') && (
                  <p className="mt-2 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                    {t(currentUser.role === 'superadmin' ? 'Superadministrador' : 'Administrador')}
                  </p>
                )}
              </div>
              <form onSubmit={(event) => void saveProfile(event)} className="mb-5 space-y-4">
                <div>
                  <label htmlFor="profile-reference-location" className="block text-sm font-semibold text-slate-900">
                    {t('Zona de referencia')}
                  </label>
                  <LocationSearchSelect id="profile-reference-location" value={locality} onChange={setLocality} required />
                  <span className="mt-1 block text-xs font-normal text-slate-600">
                    {t('Busca y selecciona una localidad de Bogotá o un municipio de Cundinamarca.')}
                  </span>
                </div>
                <label className="block text-sm font-semibold text-slate-900">
                  {t('Estación de monitoreo favorita')}
                  <select
                    value={favoriteStationId}
                    onChange={(event) => setFavoriteStationId(event.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900"
                  >
                    {stations.map((station) => (
                      <option key={station.id} value={station.id}>{station.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-semibold text-slate-900">
                  {t('Perfil de salud')}
                  <select
                    value={healthProfile}
                    onChange={(event) => setHealthProfile(event.target.value as UserProfile['healthProfile'])}
                    className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900"
                  >
                    {Object.entries(HEALTH_PROFILE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{t(label)}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <input
                    type="checkbox" checked={notificationsEnabled}
                    onChange={(event) => setNotificationsEnabled(event.target.checked)}
                  />
                  {t('Recibir avisos')}
                </label>
                {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900">{error}</p>}
                {notice && <p role="status" className="rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm font-medium text-sky-950">{notice}</p>}
                <button
                  type="submit" disabled={isSubmitting}
                  className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {isSubmitting ? t('Guardando…') : t('Guardar cambios')}
                </button>
              </form>
              {(currentUser.role === 'admin' || currentUser.role === 'superadmin') && (
                <div className="mb-5 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
                  <h3 className="font-bold text-emerald-950">{t('Invitar a una persona administradora')}</h3>
                  <p className="mt-1 text-sm text-emerald-950">
                    {t('La invitación queda vinculada al correo indicado y vence en 7 días. Comparte el código solo con esa persona.')}
                  </p>
                  <form onSubmit={(event) => void createAdminInvite(event)} className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      required type="email" maxLength={254} value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                      placeholder={language === 'en' ? 'name@example.com' : 'correo@ejemplo.com'}
                      aria-label={t('Correo de la persona designada')}
                      className="min-w-0 flex-1 rounded-lg border border-emerald-500 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                    <button
                      type="submit" disabled={isSubmitting}
                      className="rounded-lg bg-emerald-900 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {t('Crear invitación')}
                    </button>
                  </form>
                  {createdInvite && (
                    <div className="mt-3 rounded-lg border border-emerald-400 bg-white p-3">
                      <p className="text-sm text-slate-900">{t('Para:')} <strong>{createdInviteEmail}</strong></p>
                      <p className="text-sm font-semibold text-slate-900">{t('Código de un solo uso:')}</p>
                      <code className="mt-1 block break-all text-sm text-slate-900">{createdInvite}</code>
                    </div>
                  )}
                </div>
              )}
              {error && <p role="alert" className="mb-4 rounded bg-red-50 p-3 text-sm font-medium text-red-900">{error}</p>}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void logout()}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" /> {t('Cerrar sesión')}
              </button>
            </div>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-3 gap-1 sm:mb-5 sm:flex sm:flex-wrap sm:gap-2" role="tablist" aria-label={t('Acceso a cuentas')}>
                {(['login', 'register', 'admin'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={mode === tab}
                    onClick={() => changeMode(tab)}
                    className={`min-h-11 min-w-0 break-words rounded-lg px-1.5 py-2 text-center text-[11px] font-semibold leading-tight sm:px-3 sm:text-sm ${
                      mode === tab ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {tab === 'login' ? t('Iniciar sesión') : tab === 'register' ? t('Crear cuenta') : t('Administrador')}
                  </button>
                ))}
              </div>

              {mode === 'admin' && (
                <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium leading-relaxed text-amber-950">
                  {t('Solo funciona si el administrador configuró previamente una clave secreta en el servidor. La cuenta inicial se puede crear una sola vez.')}
                </p>
              )}

              <form
                id={mode === 'register' ? 'registration-form' : undefined}
                key={mode}
                onSubmit={(event) => void submit(event)}
                className="space-y-4"
                autoComplete={mode === 'login' ? 'on' : 'off'}
              >
                {mode !== 'login' && (
                  <label className="block text-sm font-semibold text-slate-900">
                    {t('Nombre')}
                    <input
                      required minLength={2} maxLength={100} autoComplete="name"
                      name={`${mode}-name`}
                      value={name} onChange={(event) => updateAuthField('name', event.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700"
                    />
                  </label>
                )}
                <label className="block text-sm font-semibold text-slate-900">
                  {t('Correo electrónico')}
                  <input
                    required type="email" maxLength={254}
                    name={`${mode}-email`}
                    autoComplete={mode === 'login' ? 'username' : 'off'}
                    value={email} onChange={(event) => updateAuthField('email', event.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-900">
                  {t('Contraseña')}
                  <span className="relative mt-1 block">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
                    <input
                      required type="password" minLength={mode === 'login' ? undefined : 12} maxLength={256}
                      name={`${mode}-password`}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password} onChange={(event) => updateAuthField('password', event.target.value)}
                      className="block w-full rounded-lg border border-slate-400 py-2 pl-9 pr-3 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700"
                    />
                  </span>
                  {mode !== 'login' && <span className="mt-1 block text-xs font-normal text-slate-700">{t('Usa al menos 12 caracteres.')}</span>}
                </label>
                {mode === 'login' && (
                  <div className="flex flex-col items-start gap-2">
                    <button
                      type="button"
                      onClick={() => changeAuthView('request-reset')}
                      className="text-sm font-semibold text-blue-800 underline underline-offset-2 hover:text-blue-950"
                    >
                      {t('¿Olvidaste tu contraseña?')}
                    </button>
                    <button
                      type="button"
                      onClick={() => changeAuthView('request-confirmation')}
                      className="text-sm font-semibold text-blue-800 underline underline-offset-2 hover:text-blue-950"
                    >
                      {t('¿No recibiste el correo de confirmación?')}
                    </button>
                  </div>
                )}

                {mode !== 'login' && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="registration-reference-location" className="block text-sm font-semibold text-slate-900">
                        {t('Zona de referencia')}
                      </label>
                      <LocationSearchSelect id="registration-reference-location" value={locality} onChange={setLocality} required />
                      <span className="mt-1 block text-xs font-normal text-slate-600">
                        {t('Busca y selecciona una localidad de Bogotá o un municipio de Cundinamarca.')}
                      </span>
                    </div>
                    <label className="block text-sm font-semibold text-slate-900">
                      {t('Estación de monitoreo favorita')}
                      <select
                        value={favoriteStationId}
                        onChange={(event) => setFavoriteStationId(event.target.value)}
                        className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900"
                      >
                        {stations.map((station) => (
                          <option key={station.id} value={station.id}>{station.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold text-slate-900">
                      {t('Perfil de salud')}
                      <select
                        value={healthProfile}
                        onChange={(event) => setHealthProfile(event.target.value as UserProfile['healthProfile'])}
                        className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900"
                      >
                        {Object.entries(HEALTH_PROFILE_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>{t(label)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-900">
                      <input
                        type="checkbox" checked={notificationsEnabled}
                        onChange={(event) => setNotificationsEnabled(event.target.checked)}
                      />
                      {t('Recibir avisos')}
                    </label>
                  </div>
                )}

                {mode === 'register' && (
                  <label className="block text-sm font-semibold text-slate-900">
                    {t('Código de invitación (solo si te designaron administradora)')}
                    <input
                      type="password" autoComplete="off" value={inviteCode}
                      onChange={(event) => setInviteCode(event.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900"
                    />
                  </label>
                )}

                {mode === 'admin' && (
                  <label className="block text-sm font-semibold text-slate-900">
                    {t('Clave de configuración inicial')}
                    <input
                      required type="password" autoComplete="off" value={setupToken}
                      onChange={(event) => setSetupToken(event.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900"
                    />
                  </label>
                )}

                {mode === 'register' && (
                  <p className="rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm text-sky-950">
                    {t('Después de crear tu cuenta, podrás activar tu ubicación desde el mapa. AIREA solo la consultará si presionas esa opción y autorizas el permiso del navegador; no se guarda en tu perfil.')}
                  </p>
                )}

                {mode !== 'register' && error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900">{error}</p>}
                {mode !== 'register' && notice && <p role="status" className="rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm font-medium text-sky-950">{t(notice)}</p>}
                {mode !== 'register' && (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-11 w-full rounded-lg bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-700 disabled:opacity-50"
                  >
                    {isSubmitting ? t('Procesando…') : mode === 'login' ? t('Iniciar sesión') : t('Crear administrador')}
                  </button>
                )}
              </form>
            </>
          )}
        </div>
        {!currentUser && authView === 'auth' && mode === 'register' && (
          <footer className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-5">
            {error && <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-900">{error}</p>}
            {notice && <p role="status" className="mb-3 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm font-medium text-sky-950">{t(notice)}</p>}
            <button
              type="submit"
              form="registration-form"
              disabled={isSubmitting}
              className="min-h-11 w-full rounded-lg bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {isSubmitting ? t('Procesando…') : t('Crear cuenta')}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
};
