import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  extractDriveFileId,
  getGoogleAccessToken,
  grantDriveFolderReader,
  hardenDriveFolderTree,
  normalizeDriveFolderId,
  revokeDriveFolderReader,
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
    if (!authHeader) return jsonResponse({ error: "No autenticado." }, 401);

    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) return jsonResponse({ error: "Sesión inválida o expirada." }, 401);

    const { data: callerProfile } = await supabaseAdmin
      .from("users_profile")
      .select("role")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (callerProfile?.role !== "admin") {
      return jsonResponse({ error: "Solo administradores pueden sincronizar permisos en Drive." }, 403);
    }

    const body = await req.json();
    const action = String(body.action || "").trim().toLowerCase();
    const userId = body.user_id ? String(body.user_id).trim() : null;
    const programId = body.program_id ? String(body.program_id).trim() : null;
    const hardenExistingFiles = Boolean(body.harden_existing_files);

    const accessToken = await getGoogleAccessToken();

    // ── GRANT (un usuario, un programa) ──────────────────────────────
    if (action === "grant") {
      if (!userId || !programId) {
        return jsonResponse({ error: "user_id y program_id son obligatorios." }, 400);
      }

      const [{ data: targetUser }, { data: program }] = await Promise.all([
        supabaseAdmin.from("users_profile").select("id, email, is_active").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("diploma_programs").select("id, title, drive_folder_id").eq("id", programId).maybeSingle(),
      ]);

      if (!targetUser?.email) return jsonResponse({ ok: false, warning: "Usuario sin correo válido." });
      if (targetUser.is_active === false) return jsonResponse({ ok: false, warning: "El usuario está inactivo." });

      const folderId = normalizeDriveFolderId(program?.drive_folder_id);
      if (!folderId) {
        return jsonResponse({ ok: false, warning: "El programa no tiene carpeta de Google Drive configurada." });
      }

      const permRes = await grantDriveFolderReader(accessToken, folderId, targetUser.email);
      if (!permRes.ok || !permRes.permissionId) {
        return jsonResponse({ ok: false, warning: permRes.error || "No se pudo otorgar permiso en Drive." });
      }

      await supabaseAdmin
        .from("drive_folder_permissions")
        .upsert(
          {
            program_id: programId,
            user_id: userId,
            email: targetUser.email.trim().toLowerCase(),
            drive_folder_id: folderId,
            permission_id: permRes.permissionId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "program_id,user_id,drive_folder_id" },
        );

      return jsonResponse({ ok: true, permissionId: permRes.permissionId });
    }

    // ── REVOKE (un usuario, un programa) ─────────────────────────────
    if (action === "revoke") {
      if (!userId || !programId) {
        return jsonResponse({ error: "user_id y program_id son obligatorios." }, 400);
      }

      const [{ data: targetUser }, { data: program }, { data: tracked }] = await Promise.all([
        supabaseAdmin.from("users_profile").select("id, email").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("diploma_programs").select("id, drive_folder_id").eq("id", programId).maybeSingle(),
        supabaseAdmin
          .from("drive_folder_permissions")
          .select("*")
          .eq("user_id", userId)
          .eq("program_id", programId),
      ]);

      const folderIds = new Map<string, string | null>();
      (tracked || []).forEach((row: any) => folderIds.set(row.drive_folder_id, row.permission_id));
      const currentFolderId = normalizeDriveFolderId(program?.drive_folder_id);
      if (currentFolderId && !folderIds.has(currentFolderId)) {
        folderIds.set(currentFolderId, null);
      }

      let revoked = 0;
      for (const [fId, pId] of folderIds.entries()) {
        const res = await revokeDriveFolderReader(accessToken, fId, pId, targetUser?.email);
        revoked += res.deleted;
      }

      await supabaseAdmin
        .from("drive_folder_permissions")
        .delete()
        .eq("user_id", userId)
        .eq("program_id", programId);

      return jsonResponse({ ok: true, revoked });
    }

    // ── REVOKE_ALL_USER (al desactivar cuenta) ───────────────────────
    if (action === "revoke_all_user") {
      if (!userId) return jsonResponse({ error: "user_id es obligatorio." }, 400);

      const [{ data: targetUser }, { data: tracked }, { data: enrollments }] = await Promise.all([
        supabaseAdmin.from("users_profile").select("id, email").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("drive_folder_permissions").select("*").eq("user_id", userId),
        supabaseAdmin
          .from("enrollments")
          .select("program_id, diploma_programs(drive_folder_id)")
          .eq("student_id", userId),
      ]);

      const folderMap = new Map<string, string | null>();
      (tracked || []).forEach((row: any) => folderMap.set(row.drive_folder_id, row.permission_id));
      (enrollments || []).forEach((enr: any) => {
        const fId = normalizeDriveFolderId(enr.diploma_programs?.drive_folder_id);
        if (fId && !folderMap.has(fId)) folderMap.set(fId, null);
      });

      let revoked = 0;
      for (const [fId, pId] of folderMap.entries()) {
        const res = await revokeDriveFolderReader(accessToken, fId, pId, targetUser?.email);
        revoked += res.deleted;
      }

      await supabaseAdmin.from("drive_folder_permissions").delete().eq("user_id", userId);
      return jsonResponse({ ok: true, revoked });
    }

    // ── GRANT_ALL_USER (al reactivar cuenta) ─────────────────────────
    if (action === "grant_all_user") {
      if (!userId) return jsonResponse({ error: "user_id es obligatorio." }, 400);

      const [{ data: targetUser }, { data: enrollments }] = await Promise.all([
        supabaseAdmin.from("users_profile").select("id, email, is_active").eq("id", userId).maybeSingle(),
        supabaseAdmin
          .from("enrollments")
          .select("program_id, diploma_programs(id, title, drive_folder_id)")
          .eq("student_id", userId),
      ]);

      if (!targetUser?.email || targetUser.is_active === false) {
        return jsonResponse({ ok: false, warning: "Usuario no activo o sin correo." });
      }

      let granted = 0;
      const warnings: string[] = [];
      for (const enr of (enrollments || []) as any[]) {
        const prog = enr.diploma_programs;
        const folderId = normalizeDriveFolderId(prog?.drive_folder_id);
        if (!folderId) continue;
        const res = await grantDriveFolderReader(accessToken, folderId, targetUser.email);
        if (res.ok && res.permissionId) {
          await supabaseAdmin
            .from("drive_folder_permissions")
            .upsert(
              {
                program_id: prog.id,
                user_id: userId,
                email: targetUser.email.trim().toLowerCase(),
                drive_folder_id: folderId,
                permission_id: res.permissionId,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "program_id,user_id,drive_folder_id" },
            );
          granted++;
        } else {
          warnings.push(`"${prog.title}": ${res.error}`);
        }
      }

      return jsonResponse({ ok: true, granted, warnings });
    }

    // ── SYNC_PROGRAM (sincroniza inscritos + blindaje opcional) ──────
    if (action === "sync_program") {
      if (!programId) return jsonResponse({ error: "program_id es obligatorio." }, 400);

      const { data: program } = await supabaseAdmin
        .from("diploma_programs")
        .select("id, title, drive_folder_id")
        .eq("id", programId)
        .maybeSingle();

      const folderId = normalizeDriveFolderId(program?.drive_folder_id);
      if (!folderId) {
        return jsonResponse({ ok: false, error: "Este programa no tiene carpeta de Google Drive configurada." }, 400);
      }

      const [{ data: enrollments }, { data: trackedRows }] = await Promise.all([
        supabaseAdmin
          .from("enrollments")
          .select("student_id, users_profile!student_id(id, email, is_active)")
          .eq("program_id", programId),
        supabaseAdmin
          .from("drive_folder_permissions")
          .select("*")
          .eq("program_id", programId),
      ]);

      const activeUsers = new Map<string, string>();
      (enrollments || []).forEach((enr: any) => {
        const up = enr.users_profile;
        if (up?.id && up?.email && up.is_active !== false) {
          activeUsers.set(String(up.id), String(up.email).trim().toLowerCase());
        }
      });

      const trackedByUser = new Map<string, any>();
      (trackedRows || []).forEach((row: any) => trackedByUser.set(String(row.user_id), row));

      let granted = 0;
      let revoked = 0;
      const warnings: string[] = [];

      // Otorgar permisos a los inscritos activos
      for (const [uId, email] of activeUsers.entries()) {
        const res = await grantDriveFolderReader(accessToken, folderId, email);
        if (res.ok && res.permissionId) {
          await supabaseAdmin
            .from("drive_folder_permissions")
            .upsert(
              {
                program_id: programId,
                user_id: uId,
                email,
                drive_folder_id: folderId,
                permission_id: res.permissionId,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "program_id,user_id,drive_folder_id" },
            );
          granted++;
        } else {
          warnings.push(`${email}: ${res.error}`);
        }
      }

      // Revocar permisos tracked de usuarios ya no inscritos o desactivados
      for (const [uId, row] of trackedByUser.entries()) {
        if (!activeUsers.has(uId)) {
          const rev = await revokeDriveFolderReader(accessToken, row.drive_folder_id, row.permission_id, row.email);
          revoked += rev.deleted;
          await supabaseAdmin.from("drive_folder_permissions").delete().eq("id", row.id);
        }
      }

      let hardened = null;
      if (hardenExistingFiles) {
        const { data: downloadableRes } = await supabaseAdmin
          .from("resources")
          .select("url")
          .eq("program_id", programId)
          .eq("allow_download", true);

        const downloadableIds = new Set<string>();
        (downloadableRes || []).forEach((r: any) => {
          const fId = extractDriveFileId(r.url);
          if (fId) downloadableIds.add(fId);
        });

        hardened = await hardenDriveFolderTree(accessToken, folderId, downloadableIds);
      }

      return jsonResponse({ ok: true, granted, revoked, hardened, warnings });
    }

    return jsonResponse({ error: `Acción no válida: ${action}` }, 400);
  } catch (err) {
    console.error("[sync-drive-permissions] Error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
