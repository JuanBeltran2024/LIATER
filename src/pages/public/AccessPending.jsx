import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, RefreshCw, LogOut, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import liaterLogo from '@/assets/liater-logo.png';
import unalPillLogo from '@/assets/unal-pill-logo.png';

export default function AccessPending() {
  const navigate = useNavigate();
  const { currentUser, accessRequest, refreshAuthStatus, logout } = useAuth();
  const [checking, setChecking] = React.useState(false);
  const [statusNote, setStatusNote] = React.useState('');

  React.useEffect(() => {
    if (currentUser) {
      navigate('/portal', { replace: true });
    } else if (!accessRequest) {
      navigate('/login', { replace: true });
    }
  }, [currentUser, accessRequest, navigate]);

  if (!accessRequest) return null;

  const isRejected = accessRequest.status === 'rejected';

  const handleCheckStatus = async () => {
    setChecking(true);
    setStatusNote('');
    const result = await refreshAuthStatus();
    setChecking(false);
    if (result.status === 'approved') {
      navigate('/portal', { replace: true });
    } else if (result.status === 'pending') {
      setStatusNote('Tu solicitud sigue en revisión. Te avisaremos por correo cuando sea aprobada.');
    } else if (result.status === 'rejected') {
      setStatusNote('Tu solicitud fue marcada como no aprobada por el administrador.');
    } else if (result.status === 'signed_out') {
      navigate('/login', { replace: true });
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.25rem',
      boxSizing: 'border-box',
      background: 'linear-gradient(135deg, #14213D 0%, #000000 100%)',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '460px',
        background: 'rgba(255, 255, 255, 0.98)',
        borderRadius: '1.25rem',
        boxShadow: '0 24px 64px rgba(0, 0, 0, 0.40)',
        padding: '2rem',
        border: '1px solid rgba(252, 163, 17, 0.18)',
        textAlign: 'center',
      }}>
        <img
          src={liaterLogo}
          alt="LIATER"
          style={{ height: '74px', objectFit: 'contain', marginBottom: '0.5rem' }}
        />

        <div style={{
          height: '2px',
          background: 'linear-gradient(90deg, transparent, #FCA311, transparent)',
          margin: '0.75rem 0 1.4rem',
          borderRadius: '9999px',
        }} />

        <div style={{
          width: '60px',
          height: '60px',
          borderRadius: '50%',
          margin: '0 auto 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: isRejected ? '#fef2f2' : '#fffbeb',
          border: `1px solid ${isRejected ? '#fecaca' : '#fde68a'}`,
          color: isRejected ? '#dc2626' : '#d97706',
        }}>
          {isRejected ? <XCircle size={30} /> : <Clock size={30} />}
        </div>

        <h1 style={{
          margin: '0 0 0.5rem',
          fontSize: '1.3rem',
          fontWeight: 800,
          color: '#14213D',
        }}>
          {isRejected ? 'Solicitud no aprobada' : 'Solicitud de acceso en revisión'}
        </h1>

        <p style={{
          margin: '0 0 1.15rem',
          fontSize: '0.88rem',
          color: '#475569',
          lineHeight: 1.55,
        }}>
          {isRejected
            ? 'El administrador no aprobó el ingreso para esta cuenta de Google.'
            : 'Recibimos tu solicitud correctamente. Quedaste en lista de espera hasta que un administrador apruebe tu cuenta y asigne tus programas.'}
        </p>

        {/* Tarjeta de datos de la cuenta de Google */}
        <div style={{
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          borderRadius: '10px',
          padding: '0.9rem 1rem',
          textAlign: 'left',
          marginBottom: '1.15rem',
        }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.35rem' }}>
            Cuenta de Google registrada
          </div>
          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#14213D' }}>
            {accessRequest.full_name}
          </div>
          <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '0.1rem' }}>
            {accessRequest.email}
          </div>
          {isRejected && accessRequest.rejection_reason && (
            <div style={{
              marginTop: '0.65rem',
              paddingTop: '0.6rem',
              borderTop: '1px dashed #cbd5e1',
              fontSize: '0.8rem',
              color: '#991b1b',
            }}>
              <strong>Motivo:</strong> {accessRequest.rejection_reason}
            </div>
          )}
        </div>

        {!isRejected && (
          <p style={{
            margin: '0 0 1.2rem',
            fontSize: '0.78rem',
            color: '#64748B',
            lineHeight: 1.5,
          }}>
            Cuando seas admitido recibirás un correo en <strong>{accessRequest.email}</strong> y esa misma cuenta quedará autorizada para ver los videos y materiales del curso.
          </p>
        )}

        {statusNote && (
          <div style={{
            marginBottom: '1rem',
            padding: '0.6rem 0.85rem',
            borderRadius: '8px',
            fontSize: '0.8rem',
            fontWeight: 600,
            background: '#f1f5f9',
            color: '#14213D',
            border: '1px solid #cbd5e1',
          }}>
            {statusNote}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <button
            type="button"
            disabled={checking}
            onClick={handleCheckStatus}
            style={{
              width: '100%',
              padding: '0.72rem 1rem',
              borderRadius: '0.55rem',
              border: 'none',
              background: '#FCA311',
              color: '#14213D',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: checking ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              boxShadow: '0 4px 14px rgba(252,163,17,0.32)',
            }}
          >
            <RefreshCw size={16} />
            {checking ? 'Verificando...' : 'Verificar estado'}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            style={{
              width: '100%',
              padding: '0.68rem 1rem',
              borderRadius: '0.55rem',
              border: '1px solid #CBD5E1',
              background: '#FFFFFF',
              color: '#14213D',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
            }}
          >
            <LogOut size={15} />
            Cerrar sesión / Usar otra cuenta
          </button>
        </div>

        <div style={{ marginTop: '1rem' }}>
          <Link to="/" style={{ color: '#64748B', fontSize: '0.78rem', fontWeight: 500, textDecoration: 'none' }}>
            ← Volver al inicio
          </Link>
        </div>
      </div>

      <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
        <img
          src={unalPillLogo}
          alt="UNAL - Universidad Nacional de Colombia"
          style={{ height: '72px', objectFit: 'contain', filter: 'drop-shadow(0 4px 18px rgba(0,0,0,0.5))' }}
        />
        <span style={{ color: 'rgba(255, 255, 255, 0.70)', fontSize: '0.74rem', fontWeight: 600, letterSpacing: '0.05em' }}>
          UNIVERSIDAD NACIONAL DE COLOMBIA
        </span>
      </div>
    </div>
  );
}
