import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import liaterLogo from '@/assets/liater-logo.png';
import unalPillLogo from '@/assets/unal-pill-logo.png';
import coreniusLogoWhite from '@/assets/Corenius_Logo_Blanco.svg';

const DEV_ROLE_OPTIONS = [
  { id: 'student', label: 'Estudiante' },
  { id: 'teacher', label: 'Profesor' },
  { id: 'admin', label: 'Admin' },
];

function DevQuickLoginPanel({ onAuthenticated }) {
  const { loginWithSession } = useAuth();
  const [configured, setConfigured] = useState({ student: false, teacher: false, admin: false });
  const [busyRole, setBusyRole] = useState(null);
  const [showConfig, setShowConfig] = useState(false);
  const [selectedRole, setSelectedRole] = useState('student');
  const [devEmail, setDevEmail] = useState('');
  const [devPassword, setDevPassword] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [devMsg, setDevMsg] = useState({ type: '', text: '' });

  const loadConfiguredStatus = async () => {
    try {
      const res = await fetch('/__dev/test-accounts');
      const data = await res.json();
      if (res.ok && data?.ok && data.configured) {
        setConfigured(data.configured);
      }
    } catch {
      // Silenciar si el endpoint local no está disponible
    }
  };

  useEffect(() => {
    loadConfiguredStatus();
  }, []);

  const handleQuickLogin = async (roleId) => {
    setDevMsg({ type: '', text: '' });

    if (!configured[roleId]) {
      setSelectedRole(roleId);
      setShowConfig(true);
      setDevMsg({
        type: 'info',
        text: `Ingresa las credenciales locales para ${DEV_ROLE_OPTIONS.find(r => r.id === roleId)?.label}.`,
      });
      return;
    }

    setBusyRole(roleId);
    try {
      const res = await fetch('/__dev/test-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: roleId }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok || !data?.access_token || !data?.refresh_token) {
        setDevMsg({ type: 'error', text: data?.error || 'No se pudo iniciar sesión en este perfil.' });
        return;
      }

      const result = await loginWithSession(data.access_token, data.refresh_token);
      if (result.success) {
        onAuthenticated();
      } else {
        setDevMsg({ type: 'error', text: result.message || 'Error al establecer la sesión.' });
      }
    } catch {
      setDevMsg({ type: 'error', text: 'Error de conexión con el servidor local.' });
    } finally {
      setBusyRole(null);
    }
  };

  const handleSaveDevCredentials = async (e) => {
    e.preventDefault();
    setDevMsg({ type: '', text: '' });
    if (!devEmail.trim() || !devPassword) {
      setDevMsg({ type: 'error', text: 'Completa correo y contraseña antes de guardar.' });
      return;
    }

    setSavingConfig(true);
    try {
      const res = await fetch('/__dev/test-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: selectedRole,
          email: devEmail.trim(),
          password: devPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.ok) {
        setDevMsg({ type: 'error', text: data?.error || 'No se pudieron guardar las credenciales.' });
        return;
      }

      if (data.configured) setConfigured(data.configured);
      setDevEmail('');
      setDevPassword('');
      const roleLabel = DEV_ROLE_OPTIONS.find(r => r.id === selectedRole)?.label || selectedRole;
      setDevMsg({ type: 'success', text: `Credenciales locales guardadas para ${roleLabel}.` });
    } catch {
      setDevMsg({ type: 'error', text: 'No se pudo comunicar con el servidor local.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleClearRole = async () => {
    setDevMsg({ type: '', text: '' });
    setSavingConfig(true);
    try {
      const res = await fetch('/__dev/test-accounts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selectedRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && data.configured) {
        setConfigured(data.configured);
        const roleLabel = DEV_ROLE_OPTIONS.find(r => r.id === selectedRole)?.label || selectedRole;
        setDevMsg({ type: 'info', text: `Se limpiaron las credenciales locales de ${roleLabel}.` });
      }
    } catch {
      setDevMsg({ type: 'error', text: 'Error al limpiar credenciales locales.' });
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div style={{
      marginTop: '0.95rem',
      paddingTop: '0.85rem',
      borderTop: '1px dashed #e2e8f0',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '0.5rem',
      }}>
        <span style={{
          fontSize: '0.68rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          color: '#64748b',
        }}>
          Entorno Local (Solo DEV)
        </span>
        <button
          type="button"
          onClick={() => {
            setShowConfig((prev) => !prev);
            setDevMsg({ type: '', text: '' });
          }}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#14213D',
            fontSize: '0.68rem',
            fontWeight: 600,
            cursor: 'pointer',
            textDecoration: 'underline',
          }}
        >
          {showConfig ? 'Ocultar configuración' : 'Configurar credenciales locales'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
        {DEV_ROLE_OPTIONS.map((role) => {
          const isReady = configured[role.id];
          const isLoadingRole = busyRole === role.id;
          return (
            <button
              key={role.id}
              type="button"
              disabled={Boolean(busyRole)}
              onClick={() => handleQuickLogin(role.id)}
              title={isReady ? `Entrar como ${role.label}` : `Configurar credenciales de ${role.label}`}
              style={{
                padding: '0.42rem 0.35rem',
                borderRadius: '0.45rem',
                border: isReady ? '1px solid #14213D' : '1px dashed #cbd5e1',
                background: isReady ? '#14213D' : '#f8fafc',
                color: isReady ? '#FFFFFF' : '#64748b',
                fontSize: '0.73rem',
                fontWeight: 700,
                cursor: busyRole ? 'not-allowed' : 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '1px',
                opacity: busyRole && !isLoadingRole ? 0.6 : 1,
                transition: 'all 0.15s ease',
              }}
            >
              <span>{isLoadingRole ? '...' : role.label}</span>
              <span style={{
                fontSize: '0.58rem',
                fontWeight: 500,
                color: isReady ? 'rgba(252,163,17,0.95)' : '#94a3b8',
              }}>
                {isReady ? 'Listo' : 'Sin configurar'}
              </span>
            </button>
          );
        })}
      </div>

      {devMsg.text && (
        <div style={{
          marginTop: '0.5rem',
          padding: '0.4rem 0.6rem',
          borderRadius: '0.4rem',
          fontSize: '0.71rem',
          fontWeight: 500,
          background: devMsg.type === 'error' ? '#fef2f2' : devMsg.type === 'success' ? '#f0fdf4' : '#f8fafc',
          color: devMsg.type === 'error' ? '#dc2626' : devMsg.type === 'success' ? '#15803d' : '#475569',
          border: `1px solid ${devMsg.type === 'error' ? '#fecaca' : devMsg.type === 'success' ? '#bbf7d0' : '#e2e8f0'}`,
        }}>
          {devMsg.text}
        </div>
      )}

      {showConfig && (
        <form
          onSubmit={handleSaveDevCredentials}
          autoComplete="off"
          style={{
            marginTop: '0.6rem',
            padding: '0.65rem',
            borderRadius: '0.5rem',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            aria-label="Seleccionar rol local"
            style={{
              width: '100%',
              padding: '0.4rem 0.55rem',
              borderRadius: '0.4rem',
              border: '1px solid #cbd5e1',
              fontSize: '0.76rem',
              background: '#fff',
              color: '#14213D',
              fontWeight: 600,
            }}
          >
            {DEV_ROLE_OPTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} {configured[r.id] ? '(configurado)' : '(pendiente)'}
              </option>
            ))}
          </select>

          <input
            type="email"
            placeholder="Correo de prueba"
            value={devEmail}
            onChange={(e) => setDevEmail(e.target.value)}
            autoComplete="off"
            style={{
              width: '100%',
              padding: '0.42rem 0.6rem',
              borderRadius: '0.4rem',
              border: '1px solid #cbd5e1',
              fontSize: '0.76rem',
              background: '#fff',
              color: '#000',
            }}
          />

          <input
            type="password"
            placeholder="Contraseña de prueba"
            value={devPassword}
            onChange={(e) => setDevPassword(e.target.value)}
            autoComplete="new-password"
            style={{
              width: '100%',
              padding: '0.42rem 0.6rem',
              borderRadius: '0.4rem',
              border: '1px solid #cbd5e1',
              fontSize: '0.76rem',
              background: '#fff',
              color: '#000',
            }}
          />

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="submit"
              disabled={savingConfig}
              style={{
                flex: 1,
                padding: '0.42rem 0.6rem',
                borderRadius: '0.4rem',
                border: 'none',
                background: '#14213D',
                color: '#FFFFFF',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: savingConfig ? 'not-allowed' : 'pointer',
              }}
            >
              {savingConfig ? 'Guardando...' : 'Guardar en local (.env.test.local)'}
            </button>
            {configured[selectedRole] && (
              <button
                type="button"
                disabled={savingConfig}
                onClick={handleClearRole}
                title="Borrar credenciales guardadas para este rol"
                style={{
                  padding: '0.42rem 0.55rem',
                  borderRadius: '0.4rem',
                  border: '1px solid #fca5a5',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: savingConfig ? 'not-allowed' : 'pointer',
                }}
              >
                Limpiar
              </button>
            )}
          </div>

          <p style={{ margin: 0, fontSize: '0.62rem', color: '#64748b', lineHeight: 1.35 }}>
            Se guarda solo en <code>.env.test.local</code> (ignorado por Git y excluido de producción).
          </p>
        </form>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
      <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.02 21.14 7.19 24 12 24z"/>
      <path fill="#FBBC05" d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31 0-.8.14-1.58.39-2.31V6.25H1.01A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.76 1.01 5.45l4.01-3.14z"/>
      <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.02 2.86 1.01 6.25l4.01 3.14C6 6.94 8.75 4.75 12 4.75z"/>
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const { currentUser, accessRequest, authError, clearAuthError, login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);

  // Redirección automática si ya hay sesión o solicitud pendiente
  useEffect(() => {
    if (currentUser) {
      navigate('/portal', { replace: true });
    } else if (accessRequest) {
      navigate('/solicitud-acceso', { replace: true });
    }
  }, [currentUser, accessRequest, navigate]);

  // Leer posibles errores devueltos por OAuth (ej. cancelación o configuración pendiente)
  useEffect(() => {
    const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search || '');
    const oauthErrDesc = hashParams.get('error_description') || searchParams.get('error_description');
    const oauthErr = hashParams.get('error') || searchParams.get('error');

    if (oauthErrDesc || oauthErr) {
      const cleanDesc = oauthErrDesc ? decodeURIComponent(oauthErrDesc.replace(/\+/g, ' ')) : '';
      if (oauthErr === 'access_denied' || cleanDesc.toLowerCase().includes('denied')) {
        setError('Cancelaste el inicio de sesión con Google.');
      } else {
        setError(cleanDesc || 'No se pudo completar el inicio de sesión con Google.');
      }
      window.history.replaceState({}, document.title, '/login');
    }
  }, []);

  const displayedError = error || authError;

  const handleGoogleLogin = async () => {
    setError('');
    if (clearAuthError) clearAuthError();
    setGoogleLoading(true);
    const result = await loginWithGoogle();
    if (!result.success) {
      setGoogleLoading(false);
      setError(result.message || 'No se pudo iniciar la autenticación con Google.');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (clearAuthError) clearAuthError();
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.success) {
      navigate('/portal');
    } else if (result.pending) {
      navigate('/solicitud-acceso');
    } else {
      setShowPasswordLogin(true);
      setError(result.message);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      boxSizing: 'border-box',
      background: 'linear-gradient(135deg, #14213D 0%, #000000 100%)',
    }}>
      {/* Card Blanca Independiente de Login */}
      <div style={{
        width: '100%',
        maxWidth: '410px',
        background: 'rgba(255, 255, 255, 0.98)',
        borderRadius: '1.25rem',
        boxShadow: '0 24px 64px rgba(0, 0, 0, 0.40)',
        padding: '1.5rem 2rem 1.25rem',
        position: 'relative',
        zIndex: 1,
        animation: 'fadeSlideUp 0.45s cubic-bezier(0.4, 0, 0.2, 1) both',
        border: '1px solid rgba(252, 163, 17, 0.15)',
        display: 'flex',
        flexDirection: 'column',
      }}>

        {/* Logo LIATER */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '0.85rem' }}>
          <img
            src={liaterLogo}
            alt="LIATER"
            style={{
              height: '92px',
              objectFit: 'contain',
            }}
          />
          <p style={{ color: '#6b7280', fontSize: '0.78rem', fontWeight: 600, marginTop: '0.2rem' }}>
            Portal Educativo
          </p>
        </div>

        {/* Línea dorada decorativa */}
        <div style={{ height: '2px', background: 'linear-gradient(90deg, transparent, #FCA311, transparent)', marginBottom: '1.15rem', borderRadius: '9999px' }} />

        {displayedError && (
          <div style={{
            backgroundColor: '#fef2f2', color: '#dc2626',
            padding: '0.6rem 0.85rem', borderRadius: '0.5rem',
            marginBottom: '0.95rem', fontSize: '0.81rem',
            textAlign: 'center', border: '1px solid #fca5a5', fontWeight: 500,
          }}>
            {displayedError}
          </div>
        )}

        {/* ACCESO PRINCIPAL: GOOGLE OAUTH */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={handleGoogleLogin}
            style={{
              width: '100%',
              padding: '0.78rem 1rem',
              borderRadius: '0.6rem',
              background: '#FFFFFF',
              color: '#14213D',
              border: '1.5px solid #cbd5e1',
              fontWeight: 700,
              fontSize: '0.92rem',
              cursor: googleLoading || loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.65rem',
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
              transition: 'all 0.2s ease',
            }}
            onMouseOver={(e) => {
              if (!googleLoading && !loading) {
                e.currentTarget.style.borderColor = '#14213D';
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = '#cbd5e1';
              e.currentTarget.style.background = '#FFFFFF';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <GoogleIcon />
            <span>{googleLoading ? 'Redirigiendo a Google...' : 'Continuar con Google'}</span>
          </button>

          <p style={{
            margin: 0,
            textAlign: 'center',
            fontSize: '0.73rem',
            color: '#64748b',
            lineHeight: 1.4,
          }}>
            Ingresa o solicita acceso con tu cuenta de Google. Si eres nuevo, tu solicitud quedará en revisión hasta que un administrador te apruebe.
          </p>
        </div>

        {/* SEPARADOR + OPCIÓN SECUNDARIA CORREO Y CONTRASEÑA */}
        <div style={{
          marginTop: '1.1rem',
          paddingTop: '0.9rem',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}>
          <button
            type="button"
            onClick={() => {
              setShowPasswordLogin((prev) => !prev);
              setError('');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#14213D',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
              padding: '0.2rem 0.4rem',
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
            }}
          >
            {showPasswordLogin
              ? 'Ocultar acceso con correo y contraseña'
              : '¿Tienes acceso con correo y contraseña?'}
          </button>

          {showPasswordLogin && (
            <form
              onSubmit={handleLogin}
              style={{
                width: '100%',
                marginTop: '0.85rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                padding: '0.9rem',
                borderRadius: '0.65rem',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 600, fontSize: '0.79rem', color: '#14213D' }}>
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  placeholder="usuario@unal.edu.co"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                  style={{
                    width: '100%', padding: '0.58rem 0.8rem',
                    borderRadius: '0.5rem', border: '1.5px solid #e0e0e0',
                    fontSize: '0.86rem', background: '#fff', color: '#000',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 600, fontSize: '0.79rem', color: '#14213D' }}>
                  Contraseña
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  style={{
                    width: '100%', padding: '0.58rem 0.8rem',
                    borderRadius: '0.5rem', border: '1.5px solid #e0e0e0',
                    fontSize: '0.86rem', background: '#fff', color: '#000',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  marginTop: '0.15rem', width: '100%', padding: '0.68rem',
                  borderRadius: '0.5rem',
                  background: loading ? '#e0e0e0' : '#FCA311',
                  color: loading ? '#9ca3af' : '#14213D',
                  fontWeight: 800, fontSize: '0.86rem',
                  border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: loading ? 'none' : '0 4px 14px rgba(252,163,17,0.35)',
                }}
              >
                {loading ? 'Verificando...' : 'Iniciar Sesión →'}
              </button>
            </form>
          )}
        </div>

        <div style={{ textAlign: 'center', marginTop: '0.9rem' }}>
          <Link to="/"
            style={{ color: '#9ca3af', fontSize: '0.78rem', fontWeight: 500, transition: 'color 0.2s' }}
            onMouseOver={(e) => e.currentTarget.style.color = '#FCA311'}
            onMouseOut={(e) => e.currentTarget.style.color = '#9ca3af'}
          >
            ← Volver al Inicio
          </Link>
        </div>

        {import.meta.env.DEV && (
          <DevQuickLoginPanel onAuthenticated={() => navigate('/portal')} />
        )}
      </div>

      {/* Institucional UNAL Independiente Fuera de la Tarjeta */}
      <div style={{
        marginTop: '0.85rem',
        zIndex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.25rem',
        animation: 'fadeIn 0.5s ease both',
      }}>
        <img
          src={unalPillLogo}
          alt="UNAL - Universidad Nacional de Colombia"
          style={{
            height: '92px',
            maxWidth: '310px',
            objectFit: 'contain',
            filter: 'drop-shadow(0 4px 18px rgba(0,0,0,0.5))',
          }}
        />
        <span style={{ color: 'rgba(255, 255, 255, 0.70)', fontSize: '0.78rem', fontWeight: 600, letterSpacing: '0.05em' }}>
          UNIVERSIDAD NACIONAL DE COLOMBIA
        </span>
        <span style={{ color: 'rgba(255, 255, 255, 0.40)', fontSize: '0.68rem', fontWeight: 400 }}>
          © {new Date().getFullYear()} Laboratorio LIATER
        </span>
      </div>

      {/* Firma de Corenius discreta y elegante en la esquina inferior derecha con enlace */}
      <a 
        href="https://www.corenius.com/"
        target="_blank"
        rel="noopener noreferrer"
        title="Corenius | Transformación Digital"
        style={{
          position: 'absolute',
          bottom: '1.25rem',
          right: '1.75rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          zIndex: 10,
          opacity: 0.75,
          textDecoration: 'none',
          cursor: 'pointer',
          transition: 'all 0.2s ease'
        }}
        onMouseOver={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
        onMouseOut={(e) => { e.currentTarget.style.opacity = '0.75'; e.currentTarget.style.transform = 'translateY(0)'; }}
      >
        <span style={{ color: 'rgba(255, 255, 255, 0.45)', fontSize: '0.68rem', fontWeight: 500 }}>
          Desarrollo por
        </span>
        <img
          src={coreniusLogoWhite}
          alt="Corenius - Transformación Digital"
          style={{ height: '18px', objectFit: 'contain' }}
        />
      </a>
    </div>
  );
}
