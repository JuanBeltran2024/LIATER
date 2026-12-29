// Utilidades compartidas de Google Drive API v3 para Edge Functions de LIATER

export function normalizeDriveFolderId(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];

  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch) return idParamMatch[1];

  const directMatch = trimmed.match(/^([a-zA-Z0-9_-]{10,})/);
  if (directMatch) return directMatch[1];

  return trimmed;
}

export function extractDriveFileId(rawUrlOrId?: string | null): string | null {
  if (!rawUrlOrId || typeof rawUrlOrId !== "string") return null;
  const trimmed = rawUrlOrId.trim();
  const matchFile = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFile) return matchFile[1];
  const matchIdParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchIdParam) return matchIdParam[1];
  const matchDirect = trimmed.match(/^([a-zA-Z0-9_-]{20,})$/);
  if (matchDirect) return matchDirect[1];
  return null;
}

export async function getGoogleAccessToken(): Promise<string> {
  const refreshToken = Deno.env.get("GOOGLE_REFRESH_TOKEN");
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");

  if (!refreshToken || !clientId || !clientSecret) {
    throw new Error(
      "Faltan los secrets de Google en Supabase ('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN').",
    );
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Error canjeando Refresh Token de Google OAuth2: ${errText}`);
  }

  const tokenData = await tokenRes.json();
  return tokenData.access_token as string;
}

export interface DrivePermissionResult {
  ok: boolean;
  permissionId?: string;
  error?: string;
}

export async function grantDriveFolderReader(
  accessToken: string,
  folderId: string,
  email: string,
): Promise<DrivePermissionResult> {
  const normEmail = email.trim().toLowerCase();
  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions?supportsAllDrives=true&sendNotificationEmail=false&fields=id,emailAddress,role,type`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: "reader",
          type: "user",
          emailAddress: normEmail,
        }),
      },
    );

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `HTTP ${res.status}: ${errText}` };
    }

    const data = await res.json();
    return { ok: true, permissionId: data.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function listDrivePermissions(
  accessToken: string,
  fileIdOrFolderId: string,
): Promise<Array<{ id: string; type: string; role: string; emailAddress?: string }>> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileIdOrFolderId)}/permissions?supportsAllDrives=true&fields=permissions(id,type,role,emailAddress)&pageSize=100`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    return [];
  }
  const data = await res.json();
  return Array.isArray(data.permissions) ? data.permissions : [];
}

export async function revokeDriveFolderReader(
  accessToken: string,
  folderId: string,
  permissionId?: string | null,
  email?: string | null,
): Promise<{ ok: boolean; deleted: number; error?: string }> {
  let deleted = 0;
  try {
    if (permissionId) {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions/${encodeURIComponent(permissionId)}?supportsAllDrives=true`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (res.ok) {
        return { ok: true, deleted: 1 };
      }
      if (res.status !== 404) {
        const errText = await res.text();
        console.warn(`[googleDrive] Error revocando permissionId ${permissionId}:`, errText);
      }
    }

    if (email) {
      const targetEmail = email.trim().toLowerCase();
      const permissions = await listDrivePermissions(accessToken, folderId);
      const matches = permissions.filter(
        (p) =>
          p.type === "user" &&
          p.role === "reader" &&
          (p.emailAddress || "").trim().toLowerCase() === targetEmail,
      );

      for (const perm of matches) {
        const delRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions/${encodeURIComponent(perm.id)}?supportsAllDrives=true`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        if (delRes.ok || delRes.status === 404) {
          deleted++;
        }
      }
    }

    return { ok: true, deleted };
  } catch (err) {
    return { ok: false, deleted, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function setDriveFileDownloadRestriction(
  accessToken: string,
  fileId: string,
  allowDownload: boolean,
): Promise<boolean> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,copyRequiresWriterPermission`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          copyRequiresWriterPermission: !allowDownload,
        }),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function removePublicDrivePermissions(
  accessToken: string,
  fileIdOrFolderId: string,
): Promise<number> {
  let removed = 0;
  const permissions = await listDrivePermissions(accessToken, fileIdOrFolderId);
  const publicPerms = permissions.filter((p) => p.type === "anyone");

  for (const perm of publicPerms) {
    try {
      const delRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileIdOrFolderId)}/permissions/${encodeURIComponent(perm.id)}?supportsAllDrives=true`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (delRes.ok || delRes.status === 404) {
        removed++;
      }
    } catch {
      // Continuar con el resto
    }
  }
  return removed;
}

export interface HardenFolderResult {
  foldersProcessed: number;
  filesProcessed: number;
  publicPermissionsRemoved: number;
  downloadBlockedCount: number;
}

export async function hardenDriveFolderTree(
  accessToken: string,
  rootFolderId: string,
  downloadableFileIds: Set<string>,
): Promise<HardenFolderResult> {
  const result: HardenFolderResult = {
    foldersProcessed: 0,
    filesProcessed: 0,
    publicPermissionsRemoved: 0,
    downloadBlockedCount: 0,
  };

  const queue: string[] = [rootFolderId];
  const visited = new Set<string>();

  while (queue.length > 0 && visited.size < 250) {
    const folderId = queue.shift()!;
    if (visited.has(folderId)) continue;
    visited.add(folderId);

    result.foldersProcessed++;
    result.publicPermissionsRemoved += await removePublicDrivePermissions(accessToken, folderId);

    let pageToken: string | undefined;
    do {
      const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const url =
        `https://www.googleapis.com/drive/v3/files?q=${q}&supportsAllDrives=true&includeItemsFromAllDrives=true&pageSize=100&fields=nextPageToken,files(id,name,mimeType)` +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");

      const res = await fetch(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!res.ok) break;
      const data = await res.json();
      const files = Array.isArray(data.files) ? data.files : [];

      for (const item of files) {
        if (item.mimeType === "application/vnd.google-apps.folder") {
          if (!visited.has(item.id)) queue.push(item.id);
        } else {
          result.filesProcessed++;
          result.publicPermissionsRemoved += await removePublicDrivePermissions(accessToken, item.id);
          const allowDownload = downloadableFileIds.has(item.id);
          const ok = await setDriveFileDownloadRestriction(accessToken, item.id, allowDownload);
          if (ok && !allowDownload) {
            result.downloadBlockedCount++;
          }
        }
      }

      pageToken = data.nextPageToken;
    } while (pageToken);
  }

  return result;
}
