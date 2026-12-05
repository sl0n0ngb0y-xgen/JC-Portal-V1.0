/**
 * ============================================================================
 * CLOUDFLARE PAGES FUNCTION — /api/onboarding
 * Endpoint Onboarding Karyawan Baru (Jalur A: Pengajuan Mandiri + ACC HRD):
 *   - action: 'submit'  -> Publik (dari layar login). Validasi anti-bot,
 *                          anti-spam, anti-duplikat -> simpan status PENDING.
 *   - action: 'approve' -> Khusus HRD & WEBMASTER. Buat akun Supabase Auth
 *                          (pw default 12345678) + users_role + status APPROVED.
 *   - action: 'reject'  -> Khusus HRD & WEBMASTER. Tandai pengajuan REJECTED.
 * ============================================================================
 */

const DEFAULT_PASSWORD = '12345678';
const ALLOWED_ROLES = new Set([
  'WEBMASTER', 'WEB_ADMIN', 'HRD', 'KAPTEN_TIM',
  'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG',
  'DESIGNER', 'ADMIN_MP', 'ADMIN_GUDANG',
  'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER',
  'STAFF_ADMIN', 'TIM_KONTEN_HARVYMX', 'TIM_KONTEN_FREEDAY', 'TIM_KONTEN_TOKO'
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

function getTodayWibISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

async function verifyHrdOrWebmaster(supabaseUrl, secretKey, authHeader) {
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

async function readOnboardingToggle(supabaseUrl, adminHeaders) {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/portal_settings?key=eq.onboarding_self_request&select=value_json,updated_by,updated_at&limit=1`,
      { headers: adminHeaders }
    );
    if (!res.ok) return { enabled: false, updatedBy: '', updatedAt: '' };
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    return {
      enabled: Boolean(row?.value_json?.enabled === true),
      updatedBy: String(row?.updated_by || ''),
      updatedAt: String(row?.updated_at || '')
    };
  } catch {
    return { enabled: false, updatedBy: '', updatedAt: '' };
  }
}

export async function onRequestGet(context) {
  const { env } = context;
  const supabaseUrl = String(env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const secretKey = String(env.SUPABASE_SECRET_KEY || '').trim();
  if (!supabaseUrl || !secretKey) {
    return jsonRes({ success: true, enabled: false, updatedBy: '', updatedAt: '' });
  }
  const adminHeaders = {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/json'
  };
  const status = await readOnboardingToggle(supabaseUrl, adminHeaders);
  return jsonRes({ success: true, ...status });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const supabaseUrl = String(env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const secretKey = String(env.SUPABASE_SECRET_KEY || '').trim();

  if (!supabaseUrl || !secretKey) {
    return jsonRes({ success: false, message: 'Server belum dikonfigurasi (SUPABASE_URL / SUPABASE_SECRET_KEY).' }, 500);
  }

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

  // 1. PUBLIC SUBMIT (Karyawan Baru Ajukan Akses dari Halaman Login)
  if (action === 'submit') {
    const toggleStatus = await readOnboardingToggle(supabaseUrl, adminHeaders);
    if (!toggleStatus.enabled) {
      return jsonRes({
        success: false,
        message: 'Pendaftaran akses mandiri sedang ditutup oleh HRD. Silakan hubungi HRD secara langsung.'
      }, 403);
    }

    const p = body.payload || body;
    // Honeypot anti-bot
    if (String(p.website || '').trim()) {
      return jsonRes({ success: true, message: 'Pengajuan berhasil dikirim.' });
    }

    const fullName = String(p.fullName || p.full_name || '').trim().slice(0, 120);
    const email = String(p.email || '').trim().toLowerCase().slice(0, 160);
    const wa = normalizeWa(p.wa);
    const division = String(p.division || '').trim().slice(0, 100);
    const joinDate = sanitizeJoinDate(p.joinDate || p.join_date);
    const notes = String(p.notes || '').trim().slice(0, 400);

    if (fullName.length < 2) {
      return jsonRes({ success: false, message: 'Nama lengkap minimal 2 karakter.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonRes({ success: false, message: 'Format alamat email tidak valid.' }, 400);
    }
    if (wa.length < 9 || wa.length > 16) {
      return jsonRes({ success: false, message: 'Nomor WhatsApp wajib diisi (contoh: 0812... atau 62812...).' }, 400);
    }

    // Anti-spam: batasi max 12 pengajuan PENDING dalam 10 menit terakhir
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const rateRes = await fetch(
      `${supabaseUrl}/rest/v1/onboarding_requests?status=eq.PENDING&created_at=gte.${encodeURIComponent(tenMinsAgo)}&select=id`,
      { headers: adminHeaders }
    );
    const recentPending = rateRes.ok ? await rateRes.json() : [];
    if (Array.isArray(recentPending) && recentPending.length >= 12) {
      return jsonRes({ success: false, message: 'Antrean pengajuan sedang penuh. Silakan coba beberapa menit lagi atau hubungi HRD.' }, 429);
    }

    // Cek apakah email sudah aktif di users_role
    const existingUserRes = await fetch(
      `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(email)}&select=email`,
      { headers: adminHeaders }
    );
    const existingUsers = existingUserRes.ok ? await existingUserRes.json() : [];
    if (Array.isArray(existingUsers) && existingUsers.length > 0) {
      return jsonRes({
        success: false,
        message: 'Email ini sudah terdaftar sebagai akun aktif di JC PORTAL. Silakan langsung login atau hubungi HRD untuk reset password.'
      }, 409);
    }

    // Cek apakah email sudah ada di antrean PENDING
    const existingReqRes = await fetch(
      `${supabaseUrl}/rest/v1/onboarding_requests?email=ilike.${encodeURIComponent(email)}&status=eq.PENDING&select=id`,
      { headers: adminHeaders }
    );
    const existingReqs = existingReqRes.ok ? await existingReqRes.json() : [];
    if (Array.isArray(existingReqs) && existingReqs.length > 0) {
      return jsonRes({
        success: false,
        message: 'Pengajuan akses untuk email ini sudah masuk dan sedang menunggu verifikasi HRD.'
      }, 409);
    }

    const insRes = await fetch(`${supabaseUrl}/rest/v1/onboarding_requests`, {
      method: 'POST',
      headers: { ...adminHeaders, Prefer: 'return=representation' },
      body: JSON.stringify({
        full_name: fullName,
        email,
        wa,
        division,
        join_date: joinDate,
        notes,
        status: 'PENDING'
      })
    });
    if (!insRes.ok) {
      return jsonRes({ success: false, message: 'Gagal mengirim pengajuan: ' + (await insRes.text()) }, 500);
    }
    const createdRows = await insRes.json();
    return jsonRes({
      success: true,
      requestId: createdRows?.[0]?.id || null,
      message: 'Pengajuan akses berhasil dikirim! Tunggu konfirmasi & info login dari HRD via WhatsApp.'
    });
  }

  // 2. PROTECTED ACTIONS (SET_TOGGLE / APPROVE / REJECT — KHUSUS HRD & WEBMASTER)
  const actor = await verifyHrdOrWebmaster(supabaseUrl, secretKey, request.headers.get('Authorization'));
  if (!actor) {
    return jsonRes({ success: false, message: 'Akses ditolak: Khusus HRD atau Webmaster.' }, 403);
  }
  const isActorWebmaster = actor.role === 'WEBMASTER';

  if (action === 'set_toggle') {
    const enabled = Boolean(body.enabled);
    const nowIso = new Date().toISOString();
    const upsertRes = await fetch(`${supabaseUrl}/rest/v1/portal_settings?on_conflict=key`, {
      method: 'POST',
      headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        key: 'onboarding_self_request',
        value_json: { enabled },
        updated_by: actor.name,
        updated_at: nowIso
      })
    });
    if (!upsertRes.ok) {
      return jsonRes({ success: false, message: 'Gagal menyimpan status pendaftaran mandiri: ' + (await upsertRes.text()) }, 500);
    }
    return jsonRes({
      success: true,
      enabled,
      updatedBy: actor.name,
      updatedAt: nowIso
    });
  }

  const requestId = String(body.requestId || body.request_id || '').trim();
  if (!requestId) {
    return jsonRes({ success: false, message: 'ID pengajuan wajib disertakan.' }, 400);
  }

  const reqRes = await fetch(
    `${supabaseUrl}/rest/v1/onboarding_requests?id=eq.${encodeURIComponent(requestId)}&select=*&limit=1`,
    { headers: adminHeaders }
  );
  const reqRows = reqRes.ok ? await reqRes.json() : [];
  const target = Array.isArray(reqRows) ? reqRows[0] : null;
  if (!target) {
    return jsonRes({ success: false, message: 'Data pengajuan tidak ditemukan.' }, 404);
  }
  if (target.status !== 'PENDING') {
    return jsonRes({ success: false, message: `Pengajuan ini sudah berstatus ${target.status}.` }, 409);
  }

  if (action === 'approve') {
    const assignedRole = String(body.role || 'ADMIN_MP').trim().toUpperCase();
    if (!ALLOWED_ROLES.has(assignedRole)) {
      return jsonRes({ success: false, message: 'Role tidak valid.' }, 400);
    }
    if (!isActorWebmaster && assignedRole === 'WEBMASTER') {
      return jsonRes({ success: false, message: 'HRD tidak berwenang memberikan role Webmaster.' }, 403);
    }

    const finalName = String(body.fullName || target.full_name || '').trim();
    const finalEmail = String(target.email || '').trim().toLowerCase();
    const finalWa = normalizeWa(body.wa !== undefined ? body.wa : target.wa);
    const finalDivision = String(body.division !== undefined ? body.division : (target.division || '')).trim().slice(0, 100);
    // Tanggal mulai kerja otomatis terisi tanggal hari ACC (WIB) jika belum ditentukan manual
    const finalJoinDate = sanitizeJoinDate(body.joinDate !== undefined ? body.joinDate : target.join_date) || getTodayWibISO();

    // Pastikan belum ada di users_role
    const dupUserRes = await fetch(
      `${supabaseUrl}/rest/v1/users_role?email=eq.${encodeURIComponent(finalEmail)}&select=email`,
      { headers: adminHeaders }
    );
    const dupUsers = dupUserRes.ok ? await dupUserRes.json() : [];
    if (Array.isArray(dupUsers) && dupUsers.length > 0) {
      return jsonRes({ success: false, message: `Email ${finalEmail} sudah terdaftar aktif di users_role.` }, 409);
    }

    // Buat akun Supabase Auth (password default 12345678, langsung confirmed)
    const createAuth = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        email: finalEmail,
        password: DEFAULT_PASSWORD,
        email_confirm: true,
        user_metadata: { name: finalName, role: assignedRole }
      })
    });
    if (!createAuth.ok) {
      const errData = await createAuth.json().catch(() => ({}));
      return jsonRes({ success: false, message: errData.msg || errData.message || 'Gagal membuat akun Auth Supabase.' }, 400);
    }
    const createdAuth = await createAuth.json();
    const authUserId = createdAuth.id || createdAuth.user?.id || null;

    const userRow = {
      email: finalEmail,
      auth_user_id: authUserId,
      name: finalName,
      role: assignedRole,
      wa: finalWa,
      is_default_password: true,
      join_date: finalJoinDate
    };
    const upsertRes = await fetch(`${supabaseUrl}/rest/v1/users_role?on_conflict=email`, {
      method: 'POST',
      headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(userRow)
    });
    if (!upsertRes.ok) {
      return jsonRes({ success: false, message: 'Gagal menyimpan ke users_role: ' + (await upsertRes.text()) }, 500);
    }

    const nowIso = new Date().toISOString();
    await fetch(`${supabaseUrl}/rest/v1/onboarding_requests?id=eq.${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({
        status: 'APPROVED',
        assigned_role: assignedRole,
        full_name: finalName,
        wa: finalWa,
        division: finalDivision,
        join_date: finalJoinDate,
        reviewed_by: actor.name,
        reviewed_at: nowIso,
        updated_at: nowIso
      })
    });

    return jsonRes({
      success: true,
      user: {
        email: finalEmail,
        name: finalName,
        role: assignedRole,
        wa: finalWa,
        joinDate: finalJoinDate || '',
        isDefaultPassword: true
      }
    });
  }

  if (action === 'reject') {
    const nowIso = new Date().toISOString();
    const rejectNote = String(body.notes || '').trim().slice(0, 300);
    const patchBody = {
      status: 'REJECTED',
      reviewed_by: actor.name,
      reviewed_at: nowIso,
      updated_at: nowIso
    };
    if (rejectNote) patchBody.notes = rejectNote;

    const updRes = await fetch(`${supabaseUrl}/rest/v1/onboarding_requests?id=eq.${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify(patchBody)
    });
    if (!updRes.ok) {
      return jsonRes({ success: false, message: 'Gagal menolak pengajuan: ' + (await updRes.text()) }, 500);
    }
    return jsonRes({ success: true });
  }

  return jsonRes({ success: false, message: 'Aksi tidak dikenal: ' + action }, 400);
}
