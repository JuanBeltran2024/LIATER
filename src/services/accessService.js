import { supabase } from '@/lib/supabaseClient';

export function isMissingAccessTableError(err) {
  if (!err) return false;
  const msg = String(err.message || err.details || err || '').toLowerCase();
  const code = String(err.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('access_requests') && (msg.includes('does not exist') || msg.includes('schema cache'))
  );
}

export async function fetchAccessRequests() {
  try {
    const { data, error } = await supabase
      .from('access_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingAccessTableError(error)) {
        return { requests: [], missingTable: true };
      }
      throw error;
    }

    return { requests: data || [], missingTable: false };
  } catch (err) {
    if (isMissingAccessTableError(err)) {
      return { requests: [], missingTable: true };
    }
    throw err;
  }
}

export async function approveAccessRequest({ requestId, role, programIds = [], area = '', bio = '' }) {
  const { data, error } = await supabase.functions.invoke('manage-access-request', {
    body: {
      action: 'approve',
      request_id: requestId,
      role,
      program_ids: programIds,
      area,
      bio,
    },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function rejectAccessRequest({ requestId, rejectionReason = '' }) {
  const { data, error } = await supabase.functions.invoke('manage-access-request', {
    body: {
      action: 'reject',
      request_id: requestId,
      rejection_reason: rejectionReason,
    },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function deleteAccessRequest(requestId) {
  const { data, error } = await supabase.functions.invoke('manage-access-request', {
    body: {
      action: 'delete',
      request_id: requestId,
    },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

/**
 * Sincroniza permisos de solo lectura en Google Drive de forma no bloqueante.
 * Si la Edge Function o los secretos de Google no están listos aún, devuelve warning sin romper la acción principal.
 */
export async function syncDrivePermission({ action, userId, programId, hardenExistingFiles = false }) {
  try {
    const { data, error } = await supabase.functions.invoke('sync-drive-permissions', {
      body: {
        action,
        user_id: userId,
        program_id: programId,
        harden_existing_files: hardenExistingFiles,
      },
    });

    if (error) {
      return { ok: false, warning: error.message || 'No se pudo sincronizar con Google Drive.' };
    }
    if (data?.error) {
      return { ok: false, warning: data.error };
    }
    return { ok: data?.ok !== false, data, warning: data?.warning || null };
  } catch (err) {
    return {
      ok: false,
      warning: err?.message || 'Error de conexión con sincronización de Google Drive.',
    };
  }
}
