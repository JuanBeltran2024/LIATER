import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

function mapUserProfile(authUser, profile) {
  return {
    id: profile.id,                        // users_profile.id (usado en teacher_profiles, etc.)
    auth_user_id: authUser.id,             // auth.users.id
    name: profile.full_name,               // alias para compatibilidad con Header.jsx
    full_name: profile.full_name,
    email: profile.email || authUser.email,
    role: profile.role,
    is_active: profile.is_active,
    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.full_name)}&background=14213D&color=FCA311&size=150`
  };
}

/**
 * Resuelve la sesión actual de Supabase Auth:
 * - Si existe perfil activo en users_profile → inicia sesión normal.
 * - Si no existe perfil → registra o consulta la solicitud en access_requests (lista de espera).
 */
async function resolveAuthSession(authUser) {
  if (!authUser) {
    return { user: null, accessRequest: null, error: null };
  }

  // 1. Buscar perfil por auth_user_id
  const { data: profile, error: profErr } = await supabase
    .from('users_profile')
    .select('id, full_name, role, email, is_active')
    .eq('auth_user_id', authUser.id)
    .maybeSingle();

  if (profile && !profErr) {
    if (profile.is_active === false) {
      await supabase.auth.signOut();
      return {
        user: null,
        accessRequest: null,
        error: 'Tu cuenta está desactivada. Contacta al administrador.',
      };
    }
    return { user: mapUserProfile(authUser, profile), accessRequest: null, error: null };
  }

  // 2. No tiene perfil vinculado todavía → registrar o consultar solicitud vía RPC segura
  const { data: rpcRes, error: rpcErr } = await supabase.rpc('register_or_get_access_request');

  if (rpcErr || !rpcRes) {
    console.warn('[AuthContext] register_or_get_access_request falló:', rpcErr?.message);
    await supabase.auth.signOut();
    return {
      user: null,
      accessRequest: null,
      error: 'No se encontró tu perfil en la plataforma. Contacta al administrador.',
    };
  }

  if (rpcRes.kind === 'linked_profile' || rpcRes.kind === 'active_profile') {
    const { data: refreshedProfile } = await supabase
      .from('users_profile')
      .select('id, full_name, role, email, is_active')
      .eq('auth_user_id', authUser.id)
      .maybeSingle();

    if (refreshedProfile) {
      if (refreshedProfile.is_active === false) {
        await supabase.auth.signOut();
        return {
          user: null,
          accessRequest: null,
          error: 'Tu cuenta está desactivada. Contacta al administrador.',
        };
      }
      return { user: mapUserProfile(authUser, refreshedProfile), accessRequest: null, error: null };
    }
  }

  if (rpcRes.kind === 'access_request' && rpcRes.request) {
    return { user: null, accessRequest: rpcRes.request, error: null };
  }

  if (rpcRes.kind === 'email_conflict') {
    await supabase.auth.signOut();
    return {
      user: null,
      accessRequest: null,
      error: 'Este correo ya está vinculado a otro método de acceso. Contacta al administrador.',
    };
  }

  await supabase.auth.signOut();
  return {
    user: null,
    accessRequest: null,
    error: 'No fue posible validar tu cuenta de Google. Contacta al administrador.',
  };
}

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [accessRequest, setAccessRequest] = useState(null);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);

  const applyResolved = useCallback((resolved) => {
    setCurrentUser(resolved.user);
    setAccessRequest(resolved.accessRequest);
    if (resolved.error) {
      setAuthError(resolved.error);
    } else if (resolved.user || resolved.accessRequest) {
      setAuthError('');
    }
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!active) return;
      if (session?.user) {
        const resolved = await resolveAuthSession(session.user);
        if (active) applyResolved(resolved);
      }
      if (active) setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!active) return;
        if (session?.user) {
          const resolved = await resolveAuthSession(session.user);
          if (active) applyResolved(resolved);
        } else {
          setCurrentUser(null);
          setAccessRequest(null);
        }
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applyResolved]);

  /**
   * Inicia flujo OAuth con Google (solicita selector de cuenta para evitar sesiones cruzadas en Drive).
   */
  const loginWithGoogle = async () => {
    setAuthError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true };
  };

  /**
   * Re-verifica si el administrador ya aprobó la solicitud actual.
   */
  const refreshAuthStatus = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      setCurrentUser(null);
      setAccessRequest(null);
      return { status: 'signed_out' };
    }
    const resolved = await resolveAuthSession(session.user);
    applyResolved(resolved);
    if (resolved.user) return { status: 'approved', user: resolved.user };
    if (resolved.accessRequest) return { status: resolved.accessRequest.status, request: resolved.accessRequest };
    return { status: 'error', error: resolved.error };
  };

  /**
   * Login clásico correo y contraseña (opción secundaria).
   */
  const login = async (email, password) => {
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        return { success: false, message: 'Correo o contraseña incorrectos.' };
      }
      if (error.message.includes('Email not confirmed')) {
        return { success: false, message: 'Debes confirmar tu correo antes de iniciar sesión.' };
      }
      return { success: false, message: error.message };
    }

    const resolved = await resolveAuthSession(data.user);
    applyResolved(resolved);

    if (resolved.user) {
      return { success: true, role: resolved.user.role };
    }
    if (resolved.accessRequest) {
      return { success: false, pending: true, request: resolved.accessRequest };
    }
    return { success: false, message: resolved.error || 'No se pudo iniciar sesión.' };
  };

  /**
   * Inicia sesión a partir de tokens de Supabase Auth (usado solo por acceso rápido en desarrollo local).
   */
  const loginWithSession = async (accessToken, refreshToken) => {
    setAuthError('');
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (error || !data?.user) {
      return { success: false, message: error?.message || 'No se pudo iniciar la sesión.' };
    }

    const resolved = await resolveAuthSession(data.user);
    applyResolved(resolved);

    if (!resolved.user) {
      return { success: false, message: resolved.error || 'No se encontró tu perfil en la plataforma.' };
    }

    return { success: true, role: resolved.user.role };
  };

  /**
   * Cierra la sesión en Supabase y limpia el estado local.
   */
  const logout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setAccessRequest(null);
    setAuthError('');
  };

  const clearAuthError = () => setAuthError('');

  return (
    <AuthContext.Provider value={{
      currentUser,
      accessRequest,
      authError,
      clearAuthError,
      login,
      loginWithGoogle,
      loginWithSession,
      refreshAuthStatus,
      logout,
      loading,
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
