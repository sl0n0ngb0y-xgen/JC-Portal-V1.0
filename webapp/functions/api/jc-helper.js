/**
 * ============================================================================
 * CLOUDFLARE PAGES FUNCTION — /api/jc-helper
 * Endpoint terautentikasi (JWT Supabase) untuk:
 *   - action: 'chat'      -> Chat langsung / Simulator WA JC Helper di Portal
 *   - action: 'status'    -> Cek kesiapan Gemini AI & WhatsApp Webhook
 *   - action: 'list_logs' -> Audit trail chat & approval (Khusus Webmaster)
 * ============================================================================
 */
import { getSupabaseConfig, processJcHelperMessage } from './_jc-helper-core.js';

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function verifyAuthenticatedUser(env, authHeader) {
  const { url, secretKey } = getSupabaseConfig(env);
  if (!url || !secretKey) return { error: 'Server Cloudflare belum dikonfigurasi (SUPABASE_URL / SUPABASE_SECRET_KEY).', status: 500 };

  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { error: 'Sesi login diperlukan untuk mengakses JC Helper.', status: 401 };

  const userRes = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: secretKey, Authorization: `Bearer ${token}` }
  });
  if (!userRes.ok) return { error: 'Token sesi tidak valid atau kedaluwarsa.', status: 401 };

  const authUser = await userRes.json();
  const emailLower = String(authUser.email || '').trim().toLowerCase();
  if (!emailLower) return { error: 'Email akun tidak ditemukan.', status: 401 };

  const roleRes = await fetch(
    `${url}/rest/v1/users_role?email=eq.${encodeURIComponent(emailLower)}&select=email,name,role,wa&limit=1`,
    { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` } }
  );
  const rows = roleRes.ok ? await roleRes.json() : [];
  const profile = Array.isArray(rows) ? rows[0] : null;
  if (!profile) return { error: 'Akun tidak terdaftar di users_role.', status: 403 };
  return { profile };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const auth = await verifyAuthenticatedUser(env, request.headers.get('Authorization'));
  if (auth.error) return jsonRes({ success: false, message: auth.error }, auth.status);

  const me = auth.profile;
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ success: false, message: 'Format JSON tidak valid.' }, 400);
  }

  const action = String(body.action || 'chat').trim();

  // 1. STATUS KESIAPAN JC HELPER
  if (action === 'status') {
    const hasGemini = Boolean(env.GEMINI_API_KEY && !String(env.GEMINI_API_KEY).includes('PASTE_'));
    const hasMetaWa = Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
    const hasVerifyToken = Boolean(env.WHATSAPP_VERIFY_TOKEN);
    return jsonRes({
      success: true,
      geminiReady: hasGemini,
      geminiModel: env.GEMINI_MODEL || 'gemini-4-hydrogen',
      whatsappReady: hasMetaWa && hasVerifyToken,
      webhookUrl: new URL('/api/whatsapp-webhook', request.url).toString()
    });
  }

  // 2. LIST AUDIT LOGS (KHUSUS WEBMASTER)
  if (action === 'list_logs') {
    if (String(me.role).toUpperCase() !== 'WEBMASTER') {
      return jsonRes({ success: false, message: 'Akses ditolak: Log chat hanya untuk Webmaster.' }, 403);
    }
    const { url, secretKey } = getSupabaseConfig(env);
    const r = await fetch(`${url}/rest/v1/wa_chat_logs?order=created_at.desc&limit=50`, {
      headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` }
    });
    const logs = r.ok ? await r.json() : [];
    return jsonRes({ success: true, logs });
  }

  // 3. CHAT / SIMULATOR JC HELPER
  if (action === 'chat') {
    const message = String(body.message || '').trim();
    if (!message) return jsonRes({ success: false, message: 'Ketik pesan untuk JC Helper.' }, 400);

    // Webmaster boleh menyimulasikan pesan atas nama akun/WA karyawan lain untuk uji RBAC & Approval
    const isWebmaster = String(me.role).toUpperCase() === 'WEBMASTER';
    const targetEmail = (isWebmaster && body.simulateEmail) ? String(body.simulateEmail).trim().toLowerCase() : me.email;
    const targetPhone = (isWebmaster && body.simulatePhone) ? String(body.simulatePhone).trim() : me.wa;

    const result = await processJcHelperMessage(env, {
      email: targetEmail,
      phone: targetPhone,
      text: message,
      channel: isWebmaster && body.simulateEmail ? 'webmaster-simulator' : 'portal-chat'
    });
    return jsonRes(result);
  }

  return jsonRes({ success: false, message: 'Aksi tidak dikenal: ' + action }, 400);
}
