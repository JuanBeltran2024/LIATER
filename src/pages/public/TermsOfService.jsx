import { Link } from 'react-router-dom';
import PublicNavbar from '@/components/layout/PublicNavbar';
import PublicFooter from '@/components/layout/PublicFooter';

export default function TermsOfService() {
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
            Condiciones del Servicio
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
            1. Acceso y aprobación de cuentas
          </h2>
          <p>
            El ingreso a la plataforma educativa LIATER se realiza mediante autenticación con cuenta de Google. La creación
            de una solicitud de acceso no garantiza el ingreso automático: un administrador revisará y aprobará cada cuenta
            de acuerdo con las inscripciones vigentes en diplomados, cursos o talleres.
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            2. Uso personal e intransferible
          </h2>
          <p>
            El acceso otorgado a tu cuenta de Google es estrictamente personal, académico e intransferible. No está permitido
            compartir credenciales, ceder tu cuenta a terceros ni intentar acceder a contenidos de programas en los que no
            estés inscrito.
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            3. Propiedad intelectual y materiales protegidos
          </h2>
          <p>
            Las grabaciones de clase, presentaciones, documentos, cuestionarios y demás recursos disponibles en la plataforma
            pertenecen al Laboratorio LIATER, a la Universidad Nacional de Colombia y a sus respectivos docentes. Salvo
            aquellos archivos habilitados expresamente para descarga, queda prohibido:
          </p>
          <ul style={{ paddingLeft: '1.35rem' }}>
            <li>Descargar, copiar, grabar o extraer sin autorización los videos y materiales de solo lectura.</li>
            <li>Publicar, distribuir o compartir enlaces o contenidos fuera de la plataforma académica.</li>
            <li>Utilizar los recursos del curso con fines comerciales o ajenos al proceso formativo.</li>
          </ul>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            4. Suspensión o revocación de acceso
          </h2>
          <p>
            La administración podrá suspender o revocar el acceso a la plataforma y a las carpetas protegidas en Google Drive
            cuando finalice la vigencia del programa, cuando el usuario incumpla estas condiciones o cuando así lo solicite
            el propio titular de la cuenta.
          </p>

          <h2 style={{ color: '#14213D', fontSize: '1.2rem', fontWeight: 700, marginTop: '1.75rem' }}>
            5. Contacto
          </h2>
          <p style={{ marginBottom: 0 }}>
            Para inquietudes relacionadas con el uso de la plataforma o estas condiciones, contáctanos en{' '}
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
