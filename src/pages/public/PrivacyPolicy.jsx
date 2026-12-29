import { Link } from 'react-router-dom';
import PublicNavbar from '@/components/layout/PublicNavbar';
import PublicFooter from '@/components/layout/PublicFooter';

export default function PrivacyPolicy() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC' }}>
      <PublicNavbar />

      <section style={{
        padding: '7.5rem 1.5rem 3.5rem',
        background: 'linear-gradient(135deg, var(--navy, #14213D) 0%, #0a1122 100%)',
        color: '#FFFFFF',
      }}>
        <div className="container" style={{ maxWidth: '880px' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: '#FCA311',
              fontSize: '0.85rem',
              fontWeight: 600,
              textDecoration: 'none',
              marginBottom: '1rem',
            }}
          >
            ← Volver al inicio
          </Link>
          <h1 style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.5rem)', fontWeight: 800, margin: '0 0 0.5rem' }}>
            Política de Privacidad
          </h1>
          <p style={{ margin: 0, color: 'rgba(255,255,255,0.78)', fontSize: '0.95rem' }}>
            Portal Educativo del Laboratorio LIATER — Universidad Nacional de Colombia
          </p>
        </div>
      </section>

      <main style={{ flex: 1, padding: '2.5rem 1.5rem 4rem' }}>
        <article style={{
          maxWidth: '880px',
          margin: '0 auto',
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E2E8F0',
          boxShadow: '0 4px 20px rgba(20, 33, 61, 0.05)',
          padding: '2.25rem 2.5rem',
          color: '#334155',
          fontSize: '0.95rem',
          lineHeight: 1.7,
        }}>
          <p style={{ marginTop: 0, fontSize: '0.84rem', color: '#64748B' }}>
            Última actualización: diciembre de 2026
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            1. Responsable del tratamiento
          </h2>
          <p>
            El <strong>Laboratorio de Investigación en Alta Tensión y Energías Renovables (LIATER)</strong> de la
            Universidad Nacional de Colombia opera esta plataforma educativa en{' '}
            <a href="https://www.latier-unal.com" style={{ color: '#14213D', fontWeight: 600 }}>www.latier-unal.com</a>{' '}
            para la gestión académica de diplomados, cursos y talleres.
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            2. Datos que recopilamos al iniciar sesión con Google
          </h2>
          <p>
            Cuando eliges <strong>Continuar con Google</strong>, únicamente solicitamos los datos básicos de identidad
            proporcionados por Google:
          </p>
          <ul style={{ paddingLeft: '1.35rem' }}>
            <li>Nombre completo.</li>
            <li>Correo electrónico de Google.</li>
            <li>Foto de perfil (opcional, para identificación dentro de la plataforma).</li>
          </ul>
          <p>
            No accedemos a tu contraseña de Google, a tu correo personal, a tus contactos ni a archivos de tu Google Drive.
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            3. Finalidad del uso de los datos
          </h2>
          <p>Utilizamos tu información exclusivamente para fines académicos y de seguridad de la plataforma:</p>
          <ul style={{ paddingLeft: '1.35rem' }}>
            <li>Autenticar tu acceso y gestionar tu solicitud de ingreso en lista de espera hasta su revisión por un administrador.</li>
            <li>Asociar tu cuenta a los diplomados, cursos, actividades y grupos de trabajo en los que estés inscrito.</li>
            <li>Enviarte notificaciones académicas e informarte por correo cuando tu acceso sea aprobado.</li>
            <li>Otorgar o revocar permisos privados de solo lectura en Google Drive para visualizar las grabaciones y materiales de los programas habilitados para tu cuenta.</li>
          </ul>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            4. Protección y no divulgación
          </h2>
          <p>
            No vendemos, alquilamos ni compartimos tus datos personales con terceros con fines comerciales. La información
            se almacena con controles de acceso por rol y solo los administradores y docentes autorizados de tus programas
            pueden consultar la información estrictamente necesaria para el desarrollo académico.
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            5. Tus derechos y contacto
          </h2>
          <p style={{ marginBottom: 0 }}>
            Puedes solicitar la actualización, corrección o eliminación de tu cuenta y datos personales en cualquier momento
            escribiendo a{' '}
            <a href="mailto:diplomado_fibog@unal.edu.co" style={{ color: '#14213D', fontWeight: 700 }}>
              diplomado_fibog@unal.edu.co
            </a>.
          </p>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
