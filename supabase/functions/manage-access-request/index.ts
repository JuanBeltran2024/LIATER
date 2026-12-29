import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  getGoogleAccessToken,
  grantDriveFolderReader,
  normalizeDriveFolderId,
} from "../_shared/googleDrive.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendApprovalEmail(params: {
  toEmail: string;
  fullName: string;
  role: string;
  programTitles: string[];
}): Promise<{ sent: boolean; simulated: boolean; error?: string }> {
  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  const SENDER_EMAIL = Deno.env.get("SENDER_EMAIL") ?? "LIATER <notificaciones@liater.edu.co>";
  const SITE_URL = (Deno.env.get("SITE_URL") ?? "https://www.latier-unal.com").replace(/\/+$/, "");

  if (!RESEND_API_KEY) {
    return { sent: false, simulated: true };
  }

  const roleLabel = params.role === "teacher" ? "Profesor" : "Estudiante";
  const programsHtml =
    params.programTitles.length > 0
      ? `<div style="margin: 18px 0; padding: 14px 16px; background: #f8fafc; border-left: 4px solid #FCA311; border-radius: 6px;">
          <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700; color: #14213D;">Programas habilitados:</p>
          <ul style="margin: 0; padding-left: 18px; color: #334155; font-size: 13px; line-height: 1.6;">
            ${params.programTitles.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
          </ul>
        </div>`
      : `<p style="font-size: 13px; color: #475569;">El administrador te asignará tus programas en breve.</p>`;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
      <div style="background: linear-gradient(135deg, #14213D 0%, #1d325e 100%); padding: 28px 24px; text-align: center; border-bottom: 3px solid #FCA311;">
        <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: 0.3px;">Laboratorio LIATER</h1>
        <p style="margin: 6px 0 0; color: rgba(255,255,255,0.8); font-size: 13px;">Universidad Nacional de Colombia</p>
      </div>
      <div style="padding: 28px 26px; color: #1e293b;">
        <h2 style="margin: 0 0 12px; color: #14213D; font-size: 19px; font-weight: 700;">¡Tu acceso fue aprobado!</h2>
        <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.6;">
          Hola <strong>${escapeHtml(params.fullName)}</strong>,
        </p>
        <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6;">
          El equipo administrador ha aprobado tu solicitud en la plataforma LIATER con el perfil de <strong>${roleLabel}</strong>.
        </p>
        ${programsHtml}
        <p style="margin: 14px 0; font-size: 13px; color: #475569; line-height: 1.55;">
          Ingresa usando el botón <strong>"Continuar con Google"</strong> con tu cuenta autorizada:
          <strong style="color: #14213D;">${escapeHtml(params.toEmail)}</strong>.
          Este mismo correo quedó habilitado para visualizar los videos y materiales protegidos del programa.
        </p>
        <div style="text-align: center; margin: 26px 0 12px;">
          <a href="${SITE_URL}/login" style="display: inline-block; background: #FCA311; color: #14213D; text-decoration: none; font-weight: 800; font-size: 14px; padding: 12px 28px; border-radius: 8px;">
            Ingresar con Google
          </a>
        </div>
      </div>
      <div style="background: #f8fafc; padding: 14px 24px; text-align: center; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 11px;">
        Correo automático del Portal Educativo LIATER — UNAL. Por favor no respondas a este mensaje.
      </div>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: SENDER_EMAIL,
        to: [params.toEmail],
        subject: "Tu solicitud de acceso en LIATER ha sido aprobada",
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, simulated: false, error: `Resend HTTP ${res.status}: ${errText}` };
    }
    return { sent: true, simulated: false };
  } catch (err) {
    return {
      sent: false,
      simulated: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Método no permitido. Utiliza POST." }, 405);
  }

  try {
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    if (!serviceRoleKey) {
      return jsonResponse({ error: "Falta SUPABASE_SERVICE_ROLE_KEY en Supabase." }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No autenticado." }, 401);
    }

    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      return jsonResponse({ error: "Sesión inválida o expirada." }, 401);
    }

    const { data: callerProfile } = await supabaseAdmin
      .from("users_profile")
      .select("id, role")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (callerProfile?.role !== "admin") {
      return jsonResponse({ error: "Solo administradores pueden gestionar solicitudes." }, 403);
    }

    const body = await req.json();
    const action = String(body.action || "").trim().toLowerCase();
    const requestId = String(body.request_id || "").trim();

    if (!requestId) {
      return jsonResponse({ error: "El parámetro request_id es obligatorio." }, 400);
    }

    const { data: accessReq, error: reqErr } = await supabaseAdmin
      .from("access_requests")
      .select("*")
      .eq("id", requestId)
      .maybeSingle();

    if (reqErr || !accessReq) {
      return jsonResponse({ error: "Solicitud no encontrada." }, 404);
    }

    // ── RECHAZAR ─────────────────────────────────────────────────────
    if (action === "reject") {
      const rejectionReason = typeof body.rejection_reason === "string"
        ? body.rejection_reason.trim() || null
        : null;

      const { error: updErr } = await supabaseAdmin
        .from("access_requests")
        .update({
          status: "rejected",
          rejection_reason: rejectionReason,
          reviewed_by: callerProfile.id,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId);

      if (updErr) return jsonResponse({ error: updErr.message }, 500);
      return jsonResponse({ ok: true, status: "rejected" });
    }

    // ── ELIMINAR ─────────────────────────────────────────────────────
    if (action === "delete") {
      const { error: delErr } = await supabaseAdmin
        .from("access_requests")
        .delete()
        .eq("id", requestId);

      if (delErr) return jsonResponse({ error: delErr.message }, 500);

      // Si no existe perfil en users_profile, limpiar también auth.users para que pueda volver a solicitar
      if (accessReq.auth_user_id) {
        const { data: existingProf } = await supabaseAdmin
          .from("users_profile")
          .select("id")
          .eq("auth_user_id", accessReq.auth_user_id)
          .maybeSingle();

        if (!existingProf) {
          await supabaseAdmin.auth.admin.deleteUser(accessReq.auth_user_id).catch(() => {});
        }
      }

      return jsonResponse({ ok: true, status: "deleted" });
    }

    // ── APROBAR ──────────────────────────────────────────────────────
    if (action === "approve") {
      const role = String(body.role || "student").trim().toLowerCase();
      if (role !== "student" && role !== "teacher") {
        return jsonResponse({ error: "Rol inválido. Solo se permite 'student' o 'teacher'." }, 400);
      }

      const programIds: string[] = Array.isArray(body.program_ids)
        ? Array.from(new Set(body.program_ids.map((id: unknown) => String(id).trim()).filter(Boolean)))
        : [];
      const area = typeof body.area === "string" ? body.area.trim() : "";
      const bio = typeof body.bio === "string" ? body.bio.trim() : "";

      const normEmail = String(accessReq.email).trim().toLowerCase();
      const fullName = String(accessReq.full_name || normEmail.split("@")[0]).trim();

      // 1. Crear o actualizar perfil en users_profile
      let profile: any = null;
      const { data: existingByAuth } = await supabaseAdmin
        .from("users_profile")
        .select("*")
        .eq("auth_user_id", accessReq.auth_user_id)
        .maybeSingle();

      if (existingByAuth) {
        const { data: updProf, error: updProfErr } = await supabaseAdmin
          .from("users_profile")
          .update({ role, is_active: true, full_name: existingByAuth.full_name || fullName })
          .eq("id", existingByAuth.id)
          .select()
          .single();
        if (updProfErr) return jsonResponse({ error: updProfErr.message }, 500);
        profile = updProf;
      } else {
        const { data: existingByEmail } = await supabaseAdmin
          .from("users_profile")
          .select("*")
          .ilike("email", normEmail)
          .maybeSingle();

        if (existingByEmail) {
          const { data: updProf, error: updProfErr } = await supabaseAdmin
            .from("users_profile")
            .update({
              auth_user_id: accessReq.auth_user_id,
              role,
              is_active: true,
              full_name: existingByEmail.full_name || fullName,
            })
            .eq("id", existingByEmail.id)
            .select()
            .single();
          if (updProfErr) return jsonResponse({ error: updProfErr.message }, 500);
          profile = updProf;
        } else {
          const { data: newProf, error: newProfErr } = await supabaseAdmin
            .from("users_profile")
            .insert([{
              auth_user_id: accessReq.auth_user_id,
              email: normEmail,
              full_name: fullName,
              role,
              is_active: true,
            }])
            .select()
            .single();
          if (newProfErr) return jsonResponse({ error: newProfErr.message }, 500);
          profile = newProf;
        }
      }

      // 2. Si es profesor, asegurar teacher_profiles
      if (role === "teacher") {
        const { data: existingTp } = await supabaseAdmin
          .from("teacher_profiles")
          .select("id")
          .eq("user_id", profile.id)
          .maybeSingle();

        if (!existingTp) {
          await supabaseAdmin.from("teacher_profiles").insert([{
            user_id: profile.id,
            name: fullName,
            area: area || null,
            bio: bio || null,
            photo_url: accessReq.avatar_url || null,
          }]);
        }
      }

      // 3. Registrar inscripciones (enrollments)
      const warnings: string[] = [];
      const programTitles: string[] = [];
      const programsWithDrive: Array<{ id: string; title: string; drive_folder_id: string }> = [];

      if (programIds.length > 0) {
        const { data: progRows } = await supabaseAdmin
          .from("diploma_programs")
          .select("id, title, drive_folder_id")
          .in("id", programIds);

        const { data: existingEnr } = await supabaseAdmin
          .from("enrollments")
          .select("program_id")
          .eq("student_id", profile.id);

        const enrolledSet = new Set((existingEnr || []).map((e: any) => String(e.program_id)));

        for (const p of (progRows || []) as any[]) {
          programTitles.push(p.title);
          if (!enrolledSet.has(String(p.id))) {
            const { error: enrErr } = await supabaseAdmin
              .from("enrollments")
              .insert([{ student_id: profile.id, program_id: p.id }]);
            if (enrErr) warnings.push(`No se pudo inscribir en "${p.title}": ${enrErr.message}`);
          }
          const folderId = normalizeDriveFolderId(p.drive_folder_id);
          if (folderId) {
            programsWithDrive.push({ id: p.id, title: p.title, drive_folder_id: folderId });
          } else {
            warnings.push(`"${p.title}" no tiene carpeta de Google Drive configurada.`);
          }
        }
      }

      // 4. Actualizar estado de la solicitud
      await supabaseAdmin
        .from("access_requests")
        .update({
          status: "approved",
          assigned_role: role,
          reviewed_by: callerProfile.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId);

      // 5. Otorgar permiso 'reader' en Google Drive para cada carpeta asignada
      const driveSync: Array<{ program_id: string; title: string; ok: boolean; error?: string }> = [];
      if (programsWithDrive.length > 0) {
        try {
          const accessToken = await getGoogleAccessToken();
          for (const prog of programsWithDrive) {
            const permRes = await grantDriveFolderReader(accessToken, prog.drive_folder_id, normEmail);
            if (permRes.ok && permRes.permissionId) {
              await supabaseAdmin
                .from("drive_folder_permissions")
                .upsert(
                  {
                    program_id: prog.id,
                    user_id: profile.id,
                    email: normEmail,
                    drive_folder_id: prog.drive_folder_id,
                    permission_id: permRes.permissionId,
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: "program_id,user_id,drive_folder_id" },
                );
              driveSync.push({ program_id: prog.id, title: prog.title, ok: true });
            } else {
              driveSync.push({ program_id: prog.id, title: prog.title, ok: false, error: permRes.error });
              warnings.push(`No se pudo dar acceso en Drive a "${prog.title}": ${permRes.error}`);
            }
          }
        } catch (driveErr) {
          const msg = driveErr instanceof Error ? driveErr.message : String(driveErr);
          warnings.push(`Sincronización con Google Drive omitida: ${msg}`);
        }
      }

      // 6. Enviar correo de aceptación vía Resend
      const emailRes = await sendApprovalEmail({
        toEmail: normEmail,
        fullName,
        role,
        programTitles,
      });
      if (emailRes.error) {
        warnings.push(`No se pudo enviar el correo de bienvenida: ${emailRes.error}`);
      } else if (emailRes.simulated) {
        warnings.push("Falta RESEND_API_KEY en Supabase; no se envió el correo de bienvenida.");
      }

      return jsonResponse({
        ok: true,
        profile,
        driveSync,
        emailSent: emailRes.sent,
        emailSimulated: emailRes.simulated,
        warnings,
      });
    }

    return jsonResponse({ error: `Acción no válida: ${action}` }, 400);
  } catch (err) {
    console.error("[manage-access-request] Error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
