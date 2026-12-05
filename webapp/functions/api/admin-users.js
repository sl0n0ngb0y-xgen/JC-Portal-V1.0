/**
 * ============================================================================
 * CLOUDFLARE PAGES FUNCTION — /api/admin-users
 * Endpoint manajemen akun untuk WEBMASTER & HRD (dengan batasan ketat HRD
 * tidak dapat membuat, mengubah, mereset, atau menghapus akun WEBMASTER).
 *
 * Aksi yang didukung:
 *   - create         : Buat akun Supabase Auth (pw default 12345678) + users_role
 *   - update         : Ubah nama, WA, role, & tanggal masuk (join_date)
 *   - reset_password : Reset password kembali ke default 12345678
 *   - delete         : Offboarding — hapus akses Auth + users_role (histori kerja aman)
 * ============================================================================
 */

const DEFAULT_PASSWORD = '12345678';
const ALLOWED_ROLES = new Set([
  'WEBMASTER', 'WEB_ADMIN', 'HRD', 'KAPTEN_TIM',
  'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG',
  'DESIGNER', 'ADMIN_MP', 'ADMIN_GUDANG',
  'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER',
  'STAFF_ADMIN', 'TIM_KONTEN_HARVYMX', 'TIM_KONTEN_FREEDAY', 'TIM_KONTEN_TOKO',
  'GUEST'
]);

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function normalizeWa(raw) {
  let digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  return digits;
}

function sanitizeJoinDate(raw) {
  const s = String(raw || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

async function verifyUserManager(supabaseUrl, secretKey, authHeader) {
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${token}`
    }
  });
  if (!userRes.ok) return null;
  const authUser = await userRes.json();
  const emailLower = String(authUser.email || '').trim().toLowerCase();
  if (!emailLower) return null;

  const roleRes = await fetch(
    `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(emailLower)}&select=email,name,role`,
    {
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`
      }
    }
  );
  if (!roleRes.ok) return null;
  const rows = await roleRes.json();
  const me = Array.isArray(rows) ? rows[0] : null;
  const roleUpper = String(me?.role || '').toUpperCase();
  if (!me || !['WEBMASTER', 'HRD'].includes(roleUpper)) return null;
  return { ...me, role: roleUpper };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const supabaseUrl = String(env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const secretKey = String(env.SUPABASE_SECRET_KEY || '').trim();

  if (!supabaseUrl || !secretKey) {
    return jsonRes({ success: false, message: 'Server Cloudflare belum dikonfigurasi (SUPABASE_URL / SUPABASE_SECRET_KEY).' }, 500);
  }

  const actor = await verifyUserManager(supabaseUrl, secretKey, request.headers.get('Authorization'));
  if (!actor) {
    return jsonRes({ success: false, message: 'Akses ditolak: Khusus Webmaster atau HRD.' }, 403);
  }
  const isActorWebmaster = actor.role === 'WEBMASTER';

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ success: false, message: 'Format JSON tidak valid.' }, 400);
  }

  const action = String(body.action || '').trim();
  const adminHeaders = {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/json'
  };

  // 1. CREATE USER (Auth + users_role)
  if (action === 'create') {
    const u = body.user || {};
    const email = String(u.email || '').trim().toLowerCase();
    const name = String(u.name || '').trim();
    const role = String(u.role || 'ADMIN_MP').trim().toUpperCase();
    const wa = normalizeWa(u.wa);
    const joinDate = sanitizeJoinDate(u.joinDate || u.join_date);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
      return jsonRes({ success: false, message: 'Email valid dan nama lengkap wajib diisi.' }, 400);
    }
    if (!ALLOWED_ROLES.has(role)) {
      return jsonRes({ success: false, message: 'Role tidak dikenal.' }, 400);
    }
    if (!isActorWebmaster && role === 'WEBMASTER') {
      return jsonRes({ success: false, message: 'HRD tidak berwenang membuat akun Webmaster.' }, 403);
    }

    // Cek duplikat di users_role
    const dupRes = await fetch(
      `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}&select=email`,
      { headers: adminHeaders }
    );
    const dupRows = dupRes.ok ? await dupRes.json() : [];
    if (Array.isArray(dupRows) && dupRows.length > 0) {
      return jsonRes({ success: false, message: `Email ${email} sudah terdaftar di JC PORTAL.` }, 409);
    }

    let authUserId = null;
    if (role !== 'GUEST') {
      const createAuth = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          email,
          password: DEFAULT_PASSWORD,
          email_confirm: true,
          user_metadata: { name, role }
        })
      });
      if (!createAuth.ok) {
        const errData = await createAuth.json().catch(() => ({}));
        return jsonRes({ success: false, message: errData.msg || errData.message || 'Gagal membuat akun Auth.' }, 400);
      }
      const created = await createAuth.json();
      authUserId = created.id || created.user?.id || null;
    }

    const rowPayload = {
      email,
      auth_user_id: authUserId,
      name,
      role,
      wa,
      is_default_password: role !== 'GUEST'
    };
    if (joinDate) rowPayload.join_date = joinDate;

    const upsertRes = await fetch(`${supabaseUrl}/rest/v1/users_role?on_conflict=email`, {
      method: 'POST',
      headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rowPayload)
    });
    if (!upsertRes.ok) {
      return jsonRes({ success: false, message: 'Gagal menyimpan ke users_role: ' + (await upsertRes.text()) }, 500);
    }
    return jsonRes({
      success: true,
      email,
      authUserId,
      user: { email, name, role, wa, joinDate: joinDate || '', isDefaultPassword: role !== 'GUEST' }
    });
  }

  // 2. UPDATE PROFILE / ROLE / JOIN DATE (Aman untuk HRD & Webmaster)
  if (action === 'update') {
    const email = String(body.email || '').trim().toLowerCase();
    const updates = body.updates || {};
    if (!email) return jsonRes({ success: false, message: 'Email wajib diisi.' }, 400);

    const lookupRes = await fetch(
      `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}&select=email,auth_user_id,name,role`,
      { headers: adminHeaders }
    );
    const rows = lookupRes.ok ? await lookupRes.json() : [];
    const target = Array.isArray(rows) ? rows[0] : null;
    if (!target) return jsonRes({ success: false, message: 'User tidak ditemukan.' }, 404);

    if (!isActorWebmaster && String(target.role).toUpperCase() === 'WEBMASTER') {
      return jsonRes({ success: false, message: 'HRD tidak berwenang mengubah akun Webmaster.' }, 403);
    }

    const patch = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) {
      const cleanName = String(updates.name || '').trim();
      if (!cleanName) return jsonRes({ success: false, message: 'Nama tidak boleh kosong.' }, 400);
      patch.name = cleanName;
    }
    if (updates.wa !== undefined) patch.wa = normalizeWa(updates.wa);
    if (updates.role !== undefined) {
      const newRole = String(updates.role || '').trim().toUpperCase();
      if (!ALLOWED_ROLES.has(newRole)) return jsonRes({ success: false, message: 'Role tidak dikenal.' }, 400);
      if (!isActorWebmaster && newRole === 'WEBMASTER') {
        return jsonRes({ success: false, message: 'HRD tidak berwenang menetapkan role Webmaster.' }, 403);
      }
      patch.role = newRole;
    }
    if (updates.joinDate !== undefined || updates.join_date !== undefined) {
      patch.join_date = sanitizeJoinDate(updates.joinDate ?? updates.join_date);
    }

    const updRes = await fetch(`${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify(patch)
    });
    if (!updRes.ok) {
      return jsonRes({ success: false, message: 'Gagal memperbarui profil user: ' + (await updRes.text()) }, 500);
    }
    return jsonRes({ success: true, email, patch });
  }

  // 3. RESET PASSWORD KE 12345678
  if (action === 'reset_password') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return jsonRes({ success: false, message: 'Email wajib diisi.' }, 400);

    const lookupRes = await fetch(
      `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}&select=email,auth_user_id,name,role`,
      { headers: adminHeaders }
    );
    const rows = lookupRes.ok ? await lookupRes.json() : [];
    const target = Array.isArray(rows) ? rows[0] : null;
    if (!target) return jsonRes({ success: false, message: 'User tidak ditemukan.' }, 404);
    if (target.role === 'GUEST') return jsonRes({ success: false, message: 'Akun Guest tidak menggunakan password.' }, 400);
    if (!isActorWebmaster && String(target.role).toUpperCase() === 'WEBMASTER') {
      return jsonRes({ success: false, message: 'HRD tidak berwenang mereset password akun Webmaster.' }, 403);
    }

    let authId = target.auth_user_id;
    if (!authId) {
      const createAuth = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          email,
          password: DEFAULT_PASSWORD,
          email_confirm: true,
          user_metadata: { name: target.name, role: target.role }
        })
      });
      if (createAuth.ok) {
        const created = await createAuth.json();
        authId = created.id || created.user?.id || null;
      }
    } else {
      const updAuth = await fetch(`${supabaseUrl}/auth/v1/admin/users/${authId}`, {
        method: 'PUT',
        headers: adminHeaders,
        body: JSON.stringify({ password: DEFAULT_PASSWORD })
      });
      if (!updAuth.ok) {
        return jsonRes({ success: false, message: 'Gagal mereset password di Auth.' }, 500);
      }
    }

    await fetch(`${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ auth_user_id: authId, is_default_password: true })
    });

    return jsonRes({ success: true, message: `Password ${email} berhasil direset ke 12345678.` });
  }

  // 4. DELETE USER (OFFBOARDING)
  if (action === 'delete') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return jsonRes({ success: false, message: 'Email wajib diisi.' }, 400);
    if (email === actor.email.toLowerCase()) {
      return jsonRes({ success: false, message: 'Tidak dapat menghapus akun sendiri yang sedang aktif.' }, 400);
    }

    const lookupRes = await fetch(
      `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}&select=email,auth_user_id,role`,
      { headers: adminHeaders }
    );
    const rows = lookupRes.ok ? await lookupRes.json() : [];
    const target = Array.isArray(rows) ? rows[0] : null;
    if (!target) return jsonRes({ success: false, message: 'User tidak ditemukan.' }, 404);

    if (!isActorWebmaster && String(target.role).toUpperCase() === 'WEBMASTER') {
      return jsonRes({ success: false, message: 'HRD tidak berwenang menghapus akun Webmaster.' }, 403);
    }

    if (target?.auth_user_id) {
      await fetch(`${supabaseUrl}/auth/v1/admin/users/${target.auth_user_id}`, {
        method: 'DELETE',
        headers: adminHeaders
      });
    }

    await fetch(`${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}`, {
      method: 'DELETE',
      headers: adminHeaders
    });

    return jsonRes({ success: true });
  }

  return jsonRes({ success: false, message: 'Aksi tidak dikenal: ' + action }, 400);
}
