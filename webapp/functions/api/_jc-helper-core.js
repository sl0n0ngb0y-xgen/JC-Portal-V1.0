/**
 * ============================================================================
 * JC HELPER — CORE AI & APPROVAL ENGINE (FASE 4)
 * Digunakan bersama oleh:
 *   1. /api/jc-helper        (Chat & Simulator di JC PORTAL Web App)
 *   2. /api/whatsapp-webhook (WhatsApp Business Cloud API & Gateway Lokal)
 *
 * Fitur Fase 4:
 *   - Identifikasi otomatis pengirim via Nomor WA / Email (public.users_role)
 *   - Approval Cepat Peminjaman Produk (YA/ACC/CANCEL -> update Supabase Real-Time)
 *   - Tanya-Jawab Instan berbasis Product Knowledge, SOP/FAQ (jc_helper_docs),
 *     dan data operasional live sesuai hak akses RBAC pengirim
 *   - Otak AI: Gemini Interactions API v1 (gemini-4-hydrogen)
 * ============================================================================
 */

const LEADER_ROLES = new Set([
  'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING',
  'KEPALA_DESAIN', 'KEPALA_KONTEN', 'WEBMASTER'
]);

const STUDIO_BOOK_ROLES = new Set([
  'WEBMASTER', 'WEB_ADMIN', 'KEPALA_BRANDING',
  'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KAPTEN_TIM', 'DESIGNER'
]);

const MEETING_BOOK_ROLES = new Set([
  'WEBMASTER', 'WEB_ADMIN', 'KEPALA_MP', 'HRD', 'KEPALA_DM',
  'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KAPTEN_TIM'
]);

const HRD_ROLES = new Set(['HRD', 'WEBMASTER']);

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function buildNext7DaysCalendar(todayIso) {
  const base = new Date(`${todayIso}T00:00:00Z`);
  if (isNaN(base.getTime())) return todayIso;
  const rows = [];
  for (let i = 0; i < 8; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const dayName = DAY_NAMES_ID[d.getUTCDay()];
    const tag = i === 0 ? ' (HARI INI)' : (i === 1 ? ' (BESOK)' : (i === 2 ? ' (LUSA)' : ''));
    rows.push(`${dayName}, ${iso}${tag}`);
  }
  return rows.join(' | ');
}

function normalizeTimeHHMM(raw) {
  const s = String(raw || '').trim().replace('.', ':');
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return '';
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function addHoursHHMM(hhmm, hoursToAdd = 2) {
  const [h, m] = hhmm.split(':').map(Number);
  const nh = Math.min(22, h + hoursToAdd);
  return `${String(nh).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parsePgErrorMsg(rawText) {
  try {
    const j = JSON.parse(rawText);
    return j.message || j.error || j.details || rawText;
  } catch {
    return String(rawText || '').slice(0, 220);
  }
}

export function normalizePhone(raw) {
  let digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  return digits;
}

export function getSupabaseConfig(env) {
  const url = String(env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const secretKey = String(env.SUPABASE_SECRET_KEY || '').trim();
  return { url, secretKey };
}

async function sbFetch(env, path, opts = {}) {
  const { url, secretKey } = getSupabaseConfig(env);
  if (!url || !secretKey) throw new Error('SUPABASE_URL / SUPABASE_SECRET_KEY belum dikonfigurasi.');
  const res = await fetch(`${url}${path}`, {
    ...opts,
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {})
    }
  });
  return res;
}

export async function resolveSender(env, { phone, email }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = normalizePhone(phone);

  if (cleanEmail) {
    const r = await sbFetch(env, `/rest/v1/users_role?email=eq.${encodeURIComponent(cleanEmail)}&select=email,name,role,wa&limit=1`);
    if (r.ok) {
      const rows = await r.json();
      if (Array.isArray(rows) && rows[0]) return rows[0];
    }
  }

  if (cleanPhone) {
    const r = await sbFetch(env, `/rest/v1/users_role?select=email,name,role,wa`);
    if (r.ok) {
      const rows = await r.json();
      const matched = (rows || []).find(u => {
        const uPhone = normalizePhone(u.wa);
        return uPhone && (uPhone === cleanPhone || uPhone.endsWith(cleanPhone.slice(-9)) || cleanPhone.endsWith(uPhone.slice(-9)));
      });
      if (matched) return matched;
    }
  }

  return null;
}

export async function logWaChat(env, { phone, email, role, direction, intent, message, payload }) {
  try {
    await sbFetch(env, '/rest/v1/wa_chat_logs', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        wa_phone: normalizePhone(phone) || email || 'portal-simulator',
        user_email: String(email || '').toLowerCase(),
        user_role: String(role || 'UNKNOWN').toUpperCase(),
        direction,
        intent: intent || '',
        message_text: String(message || '').slice(0, 4000),
        action_payload: payload || {}
      })
    });
  } catch (err) {
    console.warn('logWaChat warning:', err.message);
  }
}

// --- 1. FAST-PATH: APPROVAL CEPAT PEMINJAMAN PRODUK ---
function parseApprovalIntent(text) {
  const clean = String(text || '').trim();
  if (!clean) return null;

  // Format tombol interaktif: "ACC:PJM-0001" atau "CANCEL:PJM-0001"
  const btnMatch = clean.match(/^(ACC|YA|CANCEL|TOLAK)\s*:\s*([A-Za-z0-9_-]+)$/i);
  if (btnMatch) {
    const decision = /^(ACC|YA)$/i.test(btnMatch[1]) ? 'Ya' : 'Cancel';
    return { decision, loanId: btnMatch[2].toUpperCase() };
  }

  // Format chat natural ringkas: "ACC", "YA", "SETUJU", "ACC PJM-0002", "CANCEL PJM-0003", "TOLAK PJM-0002"
  const approveMatch = clean.match(/^(?:acc|ya|setuju|approve|ok\s*acc)(?:\s+(?:pinjaman\s+)?#?([A-Za-z0-9_-]+))?$/i);
  if (approveMatch) {
    return { decision: 'Ya', loanId: approveMatch[1] ? approveMatch[1].toUpperCase() : null };
  }

  const cancelMatch = clean.match(/^(?:cancel|tolak|batal|batalkan)(?:\s+(?:pinjaman\s+)?#?([A-Za-z0-9_-]+))?$/i);
  if (cancelMatch) {
    return { decision: 'Cancel', loanId: cancelMatch[1] ? cancelMatch[1].toUpperCase() : null };
  }

  return null;
}

async function executeQuickLeaveApproval(env, sender, approvalIntent) {
  const role = String(sender.role || '').toUpperCase();
  const isLeader = LEADER_ROLES.has(role);
  const isHrd = HRD_ROLES.has(role);
  if (!isLeader && !isHrd) {
    return {
      intent: 'leave_approval_denied',
      actionExecuted: false,
      reply: `Maaf ${sender.name}, peran Anda (*${role}*) tidak memiliki wewenang ACC Pengajuan Cuti. Persetujuan hanya untuk *Kapten Tim / Kepala Divisi* dan *HRD*.`
    };
  }

  const targetId = approvalIntent.loanId;
  const r = await sbFetch(
    env,
    `/rest/v1/leave_requests?id=eq.${encodeURIComponent(targetId)}&select=id,employee_name,division,start_date,end_date,days_count,reason,leader_acc,hrd_acc&limit=1`
  );
  const rows = r.ok ? await r.json() : [];
  const target = Array.isArray(rows) ? rows[0] : null;
  if (!target) {
    return {
      intent: 'leave_approval_not_found',
      actionExecuted: false,
      reply: `ID pengajuan cuti *${targetId}* tidak ditemukan di database.`
    };
  }

  const patch = {};
  const tierLabels = [];
  if (role === 'HRD') {
    patch.hrd_acc = approvalIntent.decision;
    patch.hrd_acc_by = sender.name;
    tierLabels.push('ACC HRD Final');
  } else if (role === 'WEBMASTER') {
    if (target.leader_acc === 'Menunggu') {
      patch.leader_acc = approvalIntent.decision;
      patch.leader_acc_by = sender.name;
      tierLabels.push('ACC Pimpinan');
    } else {
      patch.hrd_acc = approvalIntent.decision;
      patch.hrd_acc_by = sender.name;
      tierLabels.push('ACC HRD Final');
    }
  } else {
    patch.leader_acc = approvalIntent.decision;
    patch.leader_acc_by = sender.name;
    tierLabels.push('ACC Pimpinan');
  }

  const updRes = await sbFetch(env, `/rest/v1/leave_requests?id=eq.${encodeURIComponent(target.id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
  if (!updRes.ok) {
    return {
      intent: 'leave_approval_error',
      actionExecuted: false,
      reply: `Gagal memperbarui ACC cuti *${target.id}*: ${parsePgErrorMsg(await updRes.text())}`
    };
  }

  const icon = approvalIntent.decision === 'Ya' ? '✅' : '❌';
  const decLabel = approvalIntent.decision === 'Ya' ? 'DISETUJUI (Ya)' : 'DITOLAK / CANCEL';
  const rangeTxt = target.start_date === target.end_date
    ? target.start_date
    : `${target.start_date} s/d ${target.end_date}`;
  const quotaNote = patch.hrd_acc === 'Ya'
    ? 'Kuota cuti 12 hari/tahun karyawan otomatis terpotong di JC PORTAL.'
    : (patch.leader_acc === 'Ya' ? 'Menunggu ACC HRD Final agar kuota terpotong resmi.' : 'Pengajuan cuti telah dibatalkan.');

  return {
    intent: approvalIntent.decision === 'Ya' ? 'leave_approved' : 'leave_cancelled',
    actionExecuted: true,
    actionPayload: { table: 'leave_requests', id: target.id, ...patch },
    reply: `${icon} *Cuti ${target.id} — ${tierLabels.join(' & ')}: ${decLabel}*\n\n• Karyawan: ${target.employee_name} (${target.division || '-'})\n• Tanggal: ${rangeTxt} (${target.days_count} hari)\n• Alasan: ${target.reason || '-'}\n• Diputuskan oleh: ${sender.name}\n\n${quotaNote}`
  };
}

async function executeQuickLoanApproval(env, sender, approvalIntent) {
  if (approvalIntent.loanId && approvalIntent.loanId.startsWith('CTI-')) {
    return executeQuickLeaveApproval(env, sender, approvalIntent);
  }
  const role = String(sender.role || '').toUpperCase();
  if (!LEADER_ROLES.has(role)) {
    return {
      intent: 'approval_denied',
      actionExecuted: false,
      reply: `Maaf ${sender.name}, peran Anda (*${role}*) tidak memiliki wewenang ACC Peminjaman Produk. Persetujuan hanya dapat dilakukan oleh *Kapten Tim* atau *Kepala Divisi*.`
    };
  }

  // Ambil daftar peminjaman yang masih Menunggu ACC
  const res = await sbFetch(
    env,
    `/rest/v1/product_loans?leader_acc=eq.Menunggu&warehouse_acc=eq.false&order=borrow_time.desc&select=id,product_name,borrower,division,purpose,borrow_time`
  );
  const pending = res.ok ? await res.json() : [];

  if (!Array.isArray(pending) || pending.length === 0) {
    return {
      intent: 'approval_empty',
      actionExecuted: false,
      reply: `Halo ${sender.name}, saat ini tidak ada pengajuan Peminjaman Produk yang berstatus *Menunggu ACC*. ✅`
    };
  }

  let target = null;
  if (approvalIntent.loanId) {
    target = pending.find(p => String(p.id).toUpperCase() === approvalIntent.loanId);
    if (!target) {
      const listTxt = pending.slice(0, 5).map(p => `• *${p.id}* — ${p.product_name} (${p.borrower})`).join('\n');
      return {
        intent: 'approval_not_found',
        actionExecuted: false,
        reply: `ID *${approvalIntent.loanId}* tidak ditemukan di daftar Menunggu ACC.\n\nDaftar yang sedang menunggu ACC:\n${listTxt}\n\nBalas contoh: *ACC ${pending[0].id}* atau *CANCEL ${pending[0].id}*.`
      };
    }
  } else if (pending.length === 1) {
    target = pending[0];
  } else {
    const listTxt = pending.slice(0, 6).map(p => `• *${p.id}* — ${p.product_name} (${p.borrower}, ${p.division})`).join('\n');
    return {
      intent: 'approval_ambiguous',
      actionExecuted: false,
      reply: `Ada *${pending.length} pengajuan* yang menunggu ACC Anda:\n${listTxt}\n\nSebutkan ID yang ingin diputuskan, contoh:\n• *ACC ${pending[0].id}*\n• *CANCEL ${pending[0].id}*`
    };
  }

  // Update Supabase product_loans (otomatis real-time < 1 detik di layar Web App!)
  const updRes = await sbFetch(env, `/rest/v1/product_loans?id=eq.${encodeURIComponent(target.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      leader_acc: approvalIntent.decision,
      leader_acc_by: sender.name
    })
  });
  if (!updRes.ok) {
    return {
      intent: 'approval_error',
      actionExecuted: false,
      reply: `Gagal memperbarui status ACC untuk *${target.id}*: ${await updRes.text()}`
    };
  }

  // Resolve wa_pending_approvals jika ada
  await sbFetch(
    env,
    `/rest/v1/wa_pending_approvals?ref_table=eq.product_loans&ref_id=eq.${encodeURIComponent(target.id)}&status=eq.pending`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: approvalIntent.decision === 'Ya' ? 'approved' : 'cancelled',
        resolved_at: new Date().toISOString()
      })
    }
  ).catch(() => {});

  const icon = approvalIntent.decision === 'Ya' ? '✅' : '❌';
  const label = approvalIntent.decision === 'Ya' ? 'DISETUJUI (Ya)' : 'DIBATALKAN (Cancel)';
  const nextNote = approvalIntent.decision === 'Ya'
    ? 'Layar *Admin Gudang* & peminjam di JC PORTAL otomatis ter-update real-time agar barang segera disiapkan.'
    : 'Status peminjaman otomatis dibatalkan di JC PORTAL.';

  return {
    intent: approvalIntent.decision === 'Ya' ? 'loan_approved' : 'loan_cancelled',
    actionExecuted: true,
    actionPayload: { table: 'product_loans', id: target.id, leader_acc: approvalIntent.decision, by: sender.name },
    reply: `${icon} *Peminjaman ${target.id} ${label}*\n\n• Produk: ${target.product_name}\n• Peminjam: ${target.borrower} (${target.division})\n• Keperluan: ${target.purpose || '-'}\n• Keputusan oleh: ${sender.name}\n\n${nextNote}`
  };
}

// --- 2. GATHER LIVE CONTEXT SESUAI ROLE RBAC ---
async function gatherContextForSender(env, sender) {
  const role = String(sender.role || 'GUEST').toUpperCase();
  const isAdminGudang = role === 'ADMIN_GUDANG';
  const isLeader = LEADER_ROLES.has(role);

  const todayWib = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

  const isHrdOrLeader = isLeader || role === 'HRD';
  const curYear = Number(todayWib.slice(0, 4));
  const leavePath = isHrdOrLeader
    ? `/rest/v1/leave_requests?leave_year=eq.${curYear}&order=start_date.desc&limit=30&select=id,employee_name,creator_email,division,start_date,end_date,days_count,reason,leader_acc,leader_acc_by,hrd_acc,hrd_acc_by`
    : `/rest/v1/leave_requests?creator_email=eq.${encodeURIComponent(String(sender.email || '').toLowerCase())}&leave_year=eq.${curYear}&order=start_date.desc&limit=20&select=id,employee_name,division,start_date,end_date,days_count,reason,leader_acc,leader_acc_by,hrd_acc,hrd_acc_by`;

  const [docsRes, pkRes, loansRes, ordersRes, studioRes, meetingRes, annRes, jobsRes, leavesRes] = await Promise.all([
    sbFetch(env, '/rest/v1/jc_helper_docs?is_active=eq.true&order=updated_at.desc&limit=20&select=title,doc_type,division,content'),
    !isAdminGudang
      ? sbFetch(env, '/rest/v1/product_knowledge?order=updated_at.desc&limit=25&select=sku,name,brand,usp,specs,faq,reference_url')
      : Promise.resolve(null),
    sbFetch(env, '/rest/v1/product_loans?order=borrow_time.desc&limit=20&select=id,product_name,borrower,division,purpose,leader_acc,leader_acc_by,status,warehouse_acc,borrow_time,returned_at'),
    !isAdminGudang
      ? sbFetch(env, '/rest/v1/design_orders?status=neq.Selesai&status=neq.Cancel&order=is_urgent.desc,date_iso.desc&limit=25&select=id,date_display,product,stores,deadline,pic,status,is_urgent,creator_name')
      : Promise.resolve(null),
    !isAdminGudang
      ? sbFetch(env, `/rest/v1/studio_bookings?date_iso=gte.${todayWib}&status=neq.Dibatalkan&order=date_iso.asc,start_time.asc&limit=10&select=id,date_iso,start_time,end_time,user_name,purpose,division,status`)
      : Promise.resolve(null),
    !isAdminGudang
      ? sbFetch(env, `/rest/v1/meeting_bookings?date_iso=gte.${todayWib}&status=neq.Dibatalkan&order=date_iso.asc,start_time.asc&limit=10&select=id,date_iso,start_time,end_time,room,user_name,agenda,division,status`)
      : Promise.resolve(null),
    sbFetch(env, '/rest/v1/announcements?order=created_at.desc&limit=5&select=title,category,author,time_label,content'),
    sbFetch(env, '/rest/v1/job_vacancies?status=eq.Dibuka&order=created_at.desc&limit=5&select=title,division,job_type,location,wa_hrd'),
    sbFetch(env, leavePath)
  ]);

  const safeJson = async r => (r && r.ok ? r.json() : []);
  const [docs, products, loans, openOrders, studio, meeting, announcements, jobs, leaves] = await Promise.all([
    safeJson(docsRes), safeJson(pkRes), safeJson(loansRes), safeJson(ordersRes),
    safeJson(studioRes), safeJson(meetingRes), safeJson(annRes), safeJson(jobsRes), safeJson(leavesRes)
  ]);

  const myApprovedLeaveDays = leaves
    .filter(l => (!l.creator_email || l.creator_email.toLowerCase() === String(sender.email || '').toLowerCase()) && l.hrd_acc === 'Ya')
    .reduce((sum, l) => sum + (Number(l.days_count) || 0), 0);

  return {
    todayWib,
    role,
    isAdminGudang,
    isLeader,
    docs,
    products,
    loans,
    openOrders,
    studio,
    meeting,
    announcements,
    jobs,
    leaves,
    myLeaveSummary: {
      year: curYear,
      annual_quota: 12,
      approved_used_days: myApprovedLeaveDays,
      remaining_days: Math.max(0, 12 - myApprovedLeaveDays),
      sop_rule: 'Jatah 12 hari/tahun (terpotong setelah ACC HRD final). Normal maks. 1 hari/bulan; boleh hingga 3 hari dalam 1 bulan khusus 1x saja dalam 1 tahun.'
    }
  };
}

// --- 3. GEMINI INTERACTIONS API v1 + SAFE WRITE TOOLS ---
function buildToolsForRole(role) {
  const r = String(role || 'GUEST').toUpperCase();
  if (r === 'GUEST') return [];
  const tools = [];

  if (STUDIO_BOOK_ROLES.has(r)) {
    tools.push({
      type: 'function',
      name: 'book_studio',
      description: 'Membuat booking Jadwal Studio Foto baru di JC PORTAL. Panggil HANYA jika karyawan secara jelas meminta booking studio dan sudah menyebutkan tanggal, jam mulai, serta keperluan foto.',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Tanggal booking format YYYY-MM-DD (gunakan tabel kalender WIB pada instruksi sistem).' },
          start_time: { type: 'string', description: 'Jam mulai format 24-jam HH:MM, mis. 13:00.' },
          end_time: { type: 'string', description: 'Jam selesai format 24-jam HH:MM, mis. 15:00. Jika karyawan tidak menyebut jam selesai, isi 2 jam setelah jam mulai.' },
          purpose: { type: 'string', description: 'Keperluan sesi foto studio.' },
          division: { type: 'string', description: 'Divisi/tim (opsional).' },
          equipment: { type: 'string', description: 'Peralatan studio yang dibutuhkan (opsional).' }
        },
        required: ['date', 'start_time', 'purpose']
      }
    });
  }

  if (MEETING_BOOK_ROLES.has(r)) {
    tools.push({
      type: 'function',
      name: 'book_meeting',
      description: 'Membuat booking Jadwal Ruang Meeting baru di JC PORTAL. Panggil HANYA jika karyawan jelas meminta booking ruang meeting dengan tanggal, jam mulai, dan agenda.',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Tanggal meeting format YYYY-MM-DD.' },
          start_time: { type: 'string', description: 'Jam mulai format HH:MM, mis. 10:00.' },
          end_time: { type: 'string', description: 'Jam selesai format HH:MM, mis. 11:00. Jika tidak disebut, isi 1 jam setelah jam mulai.' },
          room: { type: 'string', description: 'Nama ruangan: "Ruang Meeting Utama" (default) atau "Ruang Meeting Kecil".' },
          agenda: { type: 'string', description: 'Agenda rapat.' },
          division: { type: 'string', description: 'Divisi/tim (opsional).' }
        },
        required: ['date', 'start_time', 'agenda']
      }
    });
  }

  // Semua staf non-Guest boleh mengajukan peminjaman produk & cuti
  tools.push({
    type: 'function',
    name: 'request_product_loan',
    description: 'Mengajukan Peminjaman Produk gudang baru di JC PORTAL (status awal Booking & Menunggu ACC Pimpinan). Panggil HANYA jika karyawan jelas meminta meminjam barang/produk dan menyebut nama produknya.',
    parameters: {
      type: 'object',
      properties: {
        product_name: { type: 'string', description: 'Nama produk / SKU yang ingin dipinjam.' },
        purpose: { type: 'string', description: 'Keperluan peminjaman (mis. Foto Katalog / Konten TikTok / Review).' },
        division: { type: 'string', description: 'Divisi/tim peminjam (opsional).' }
      },
      required: ['product_name', 'purpose']
    }
  });

  tools.push({
    type: 'function',
    name: 'request_leave',
    description: 'Mengajukan Cuti Karyawan (HRD) di JC PORTAL sesuai SOP terbaru (jatah 12 hari/tahun baru terpotong saat ACC HRD final, maks 3 hari/pengajuan). Panggil HANYA jika karyawan jelas meminta pengajuan cuti beserta tanggal dan alasannya.',
    parameters: {
      type: 'object',
      properties: {
        start_date: { type: 'string', description: 'Tanggal mulai cuti format YYYY-MM-DD.' },
        end_date: { type: 'string', description: 'Tanggal selesai cuti format YYYY-MM-DD (sama dengan start_date jika cuti 1 hari).' },
        reason: { type: 'string', description: 'Alasan atau keperluan cuti.' },
        division: { type: 'string', description: 'Divisi/tim karyawan (opsional).' }
      },
      required: ['start_date', 'reason']
    }
  });

  return tools;
}

async function executeHelperToolCall(env, sender, toolName, rawArgs, todayWib) {
  const args = (rawArgs && typeof rawArgs === 'object') ? rawArgs : {};
  const role = String(sender.role || 'GUEST').toUpperCase();
  const division = String(args.division || role).trim();

  // 1. BOOKING STUDIO FOTO
  if (toolName === 'book_studio') {
    if (!STUDIO_BOOK_ROLES.has(role)) {
      return {
        intent: 'tool_denied',
        actionExecuted: false,
        reply: `Maaf *${sender.name}*, peran Anda (*${role}*) tidak memiliki izin untuk booking *Jadwal Studio Foto*.`
      };
    }
    const dateIso = String(args.date || '').trim();
    const startTime = normalizeTimeHHMM(args.start_time);
    const endTime = normalizeTimeHHMM(args.end_time) || (startTime ? addHoursHHMM(startTime, 2) : '');
    const purpose = String(args.purpose || '').trim();
    const equipment = String(args.equipment || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !startTime || !endTime || !purpose) {
      return {
        intent: 'tool_invalid_args',
        actionExecuted: false,
        reply: 'Untuk booking Studio Foto, mohon lengkapi *tanggal*, *jam mulai–selesai*, dan *keperluan foto* ya. Contoh: _"Booking studio besok jam 13:00-15:00 untuk foto katalog Godwin"_.'
      };
    }
    if (endTime <= startTime) {
      return {
        intent: 'tool_invalid_args',
        actionExecuted: false,
        reply: `Jam selesai (*${endTime}*) harus lebih besar dari jam mulai (*${startTime}*).`
      };
    }

    // Cek bentrok jadwal studio di tanggal yang sama
    const exRes = await sbFetch(
      env,
      `/rest/v1/studio_bookings?date_iso=eq.${encodeURIComponent(dateIso)}&status=neq.Dibatalkan&select=id,start_time,end_time,user_name,purpose`
    );
    const existing = exRes.ok ? await exRes.json() : [];
    const conflict = (existing || []).find(b => startTime < String(b.end_time).slice(0, 5) && endTime > String(b.start_time).slice(0, 5));
    if (conflict) {
      return {
        intent: 'studio_conflict',
        actionExecuted: false,
        reply: `⚠️ *Jadwal Studio Foto Bentrok!*\n\nTanggal *${dateIso}* jam *${startTime}–${endTime}* bertabrakan dengan booking *${conflict.user_name}* (${String(conflict.start_time).slice(0, 5)}–${String(conflict.end_time).slice(0, 5)}: ${conflict.purpose}).\n\nSilakan pilih jam lain yang masih kosong.`
      };
    }

    const id = 'STD-' + String(Date.now()).slice(-6);
    const insRes = await sbFetch(env, '/rest/v1/studio_bookings', {
      method: 'POST',
      body: JSON.stringify({
        id,
        user_name: sender.name,
        creator_email: sender.email,
        date_iso: dateIso,
        start_time: startTime,
        end_time: endTime,
        purpose,
        division,
        equipment,
        status: 'Terbooking'
      })
    });
    if (!insRes.ok) {
      return {
        intent: 'studio_error',
        actionExecuted: false,
        reply: `Gagal menyimpan booking studio: ${parsePgErrorMsg(await insRes.text())}`
      };
    }
    return {
      intent: 'studio_booked',
      actionExecuted: true,
      actionPayload: { table: 'studio_bookings', id, date_iso: dateIso, start_time: startTime, end_time: endTime },
      reply: `✅ *Booking Studio Foto Berhasil!*\n\n• ID: *${id}*\n• Tanggal: *${dateIso}*\n• Jam: *${startTime} – ${endTime} WIB*\n• Keperluan: ${purpose}\n• PIC: ${sender.name}${equipment ? `\n• Peralatan: ${equipment}` : ''}\n\nJadwal otomatis muncul real-time di menu *Jadwal Studio Foto* JC PORTAL.`
    };
  }

  // 2. BOOKING RUANG MEETING
  if (toolName === 'book_meeting') {
    if (!MEETING_BOOK_ROLES.has(role)) {
      return {
        intent: 'tool_denied',
        actionExecuted: false,
        reply: `Maaf *${sender.name}*, peran Anda (*${role}*) tidak memiliki izin untuk booking *Jadwal Ruang Meeting*.`
      };
    }
    const dateIso = String(args.date || '').trim();
    const startTime = normalizeTimeHHMM(args.start_time);
    const endTime = normalizeTimeHHMM(args.end_time) || (startTime ? addHoursHHMM(startTime, 1) : '');
    const room = /kecil/i.test(String(args.room || '')) ? 'Ruang Meeting Kecil' : 'Ruang Meeting Utama';
    const agenda = String(args.agenda || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !startTime || !endTime || !agenda) {
      return {
        intent: 'tool_invalid_args',
        actionExecuted: false,
        reply: 'Untuk booking Ruang Meeting, mohon sebutkan *tanggal*, *jam*, dan *agenda rapat*. Contoh: _"Booking ruang meeting utama besok jam 10:00-11:00 agenda evaluasi mingguan"_.'
      };
    }
    if (endTime <= startTime) {
      return {
        intent: 'tool_invalid_args',
        actionExecuted: false,
        reply: `Jam selesai (*${endTime}*) harus lebih besar dari jam mulai (*${startTime}*).`
      };
    }

    const exRes = await sbFetch(
      env,
      `/rest/v1/meeting_bookings?date_iso=eq.${encodeURIComponent(dateIso)}&room=eq.${encodeURIComponent(room)}&status=neq.Dibatalkan&select=id,start_time,end_time,user_name,agenda`
    );
    const existing = exRes.ok ? await exRes.json() : [];
    const conflict = (existing || []).find(m => startTime < String(m.end_time).slice(0, 5) && endTime > String(m.start_time).slice(0, 5));
    if (conflict) {
      return {
        intent: 'meeting_conflict',
        actionExecuted: false,
        reply: `⚠️ *${room} Bentrok!*\n\nTanggal *${dateIso}* jam *${startTime}–${endTime}* sudah terisi oleh *${conflict.user_name}* (${String(conflict.start_time).slice(0, 5)}–${String(conflict.end_time).slice(0, 5)}: ${conflict.agenda}).`
      };
    }

    const id = 'MTG-' + String(Date.now()).slice(-6);
    const insRes = await sbFetch(env, '/rest/v1/meeting_bookings', {
      method: 'POST',
      body: JSON.stringify({
        id,
        user_name: sender.name,
        creator_email: sender.email,
        room,
        date_iso: dateIso,
        start_time: startTime,
        end_time: endTime,
        agenda,
        division,
        status: 'Terjadwal'
      })
    });
    if (!insRes.ok) {
      return {
        intent: 'meeting_error',
        actionExecuted: false,
        reply: `Gagal menyimpan booking meeting: ${parsePgErrorMsg(await insRes.text())}`
      };
    }
    return {
      intent: 'meeting_booked',
      actionExecuted: true,
      actionPayload: { table: 'meeting_bookings', id, room, date_iso: dateIso, start_time: startTime, end_time: endTime },
      reply: `✅ *Booking Ruang Meeting Berhasil!*\n\n• ID: *${id}*\n• Ruangan: *${room}*\n• Tanggal: *${dateIso}*\n• Jam: *${startTime} – ${endTime} WIB*\n• Agenda: ${agenda}\n• PIC: ${sender.name}\n\nJadwal otomatis tampil real-time di menu *Jadwal Ruang Meeting* JC PORTAL.`
    };
  }

  // 3. AJUKAN PEMINJAMAN PRODUK
  if (toolName === 'request_product_loan') {
    const productName = String(args.product_name || '').trim();
    const purpose = String(args.purpose || '').trim();
    if (!productName || !purpose) {
      return {
        intent: 'tool_invalid_args',
        actionExecuted: false,
        reply: 'Untuk mengajukan Peminjaman Produk, mohon sebutkan *nama produk* dan *keperluannya*. Contoh: _"Pinjam barang Helm Trail X untuk konten TikTok"_.'
      };
    }
    const id = 'PJM-' + String(Date.now()).slice(-6);
    const insRes = await sbFetch(env, '/rest/v1/product_loans', {
      method: 'POST',
      body: JSON.stringify({
        id,
        date_iso: todayWib,
        borrow_time: new Date().toISOString(),
        product_name: productName,
        borrower: sender.name,
        creator_email: sender.email,
        purpose,
        division,
        leader_acc: 'Menunggu',
        leader_acc_by: '',
        status: 'Booking',
        warehouse_acc: false,
        warehouse_acc_by: '',
        returned_at: null
      })
    });
    if (!insRes.ok) {
      return {
        intent: 'loan_error',
        actionExecuted: false,
        reply: `Gagal menyimpan pengajuan peminjaman: ${parsePgErrorMsg(await insRes.text())}`
      };
    }
    return {
      intent: 'loan_requested',
      actionExecuted: true,
      actionPayload: { table: 'product_loans', id, product_name: productName },
      reply: `✅ *Pengajuan Peminjaman Produk Terkirim!*\n\n• ID: *${id}*\n• Produk: *${productName}*\n• Peminjam: ${sender.name} (${division})\n• Keperluan: ${purpose}\n• Status: *Booking* (Menunggu ACC Pimpinan)\n\nKapten Tim / Kepala Divisi bisa langsung balas *ACC ${id}* atau menyetujui di Dashboard JC PORTAL.`
    };
  }

  // 4. AJUKAN CUTI KARYAWAN (HRD — SOP TERBARU)
  if (toolName === 'request_leave') {
    const startDate = String(args.start_date || '').trim();
    const endDate = String(args.end_date || startDate).trim();
    const reason = String(args.reason || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || !reason) {
      return {
        intent: 'tool_invalid_args',
        actionExecuted: false,
        reply: 'Untuk mengajukan cuti, mohon sebutkan *tanggal cuti* dan *alasannya*. Contoh: _"Ajukan cuti besok untuk keperluan keluarga"_.'
      };
    }

    const days = Math.round((new Date(`${endDate}T00:00:00Z`) - new Date(`${startDate}T00:00:00Z`)) / 86400000) + 1;
    if (days < 1 || days > 3) {
      return {
        intent: 'leave_sop_rejected',
        actionExecuted: false,
        reply: `⚠️ Durasi cuti dipilih *${days} hari*. Sesuai SOP terbaru, durasi maksimal 1 pengajuan cuti adalah *3 hari* (dan hak >1 hari/bulan hanya berlaku 1x dalam 1 tahun).`
      };
    }

    const id = 'CTI-' + String(Date.now()).slice(-6);
    const insRes = await sbFetch(env, '/rest/v1/leave_requests', {
      method: 'POST',
      body: JSON.stringify({
        id,
        date_iso: todayWib,
        employee_name: sender.name,
        creator_email: sender.email,
        division,
        start_date: startDate,
        end_date: endDate,
        days_count: days,
        leave_year: Number(startDate.slice(0, 4)),
        reason,
        leader_acc: 'Menunggu',
        leader_acc_by: '',
        hrd_acc: 'Menunggu',
        hrd_acc_by: '',
        hrd_notes: ''
      })
    });
    if (!insRes.ok) {
      return {
        intent: 'leave_sop_rejected',
        actionExecuted: false,
        reply: `⚠️ *Pengajuan Cuti Tidak Dapat Diproses:*\n${parsePgErrorMsg(await insRes.text())}`
      };
    }
    const rangeTxt = startDate === endDate ? startDate : `${startDate} s/d ${endDate}`;
    return {
      intent: 'leave_requested',
      actionExecuted: true,
      actionPayload: { table: 'leave_requests', id, start_date: startDate, end_date: endDate, days_count: days },
      reply: `✅ *Pengajuan Cuti Terkirim!*\n\n• ID: *${id}*\n• Karyawan: ${sender.name} (${division})\n• Tanggal: *${rangeTxt}* (*${days} hari*)\n• Alasan: ${reason}\n• Status: Menunggu *ACC Pimpinan* & *ACC HRD Final*\n\n_(Kuota 12 hari/tahun baru terpotong setelah ACC HRD Final. Pimpinan/HRD dapat membalas *ACC ${id}* atau menyetujui di JC PORTAL.)_`
    };
  }

  return {
    intent: 'tool_unknown',
    actionExecuted: false,
    reply: `Perintah aksi tidak dikenal: ${toolName}`
  };
}

function extractInteractionText(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  const texts = [];
  for (const step of steps) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part.type === 'text' && part.text) texts.push(part.text);
      }
    }
  }
  return texts.join('\n').trim();
}

function extractInteractionFunctionCalls(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  return steps
    .filter(s => s && s.type === 'function_call' && s.name)
    .map(s => ({ id: s.id || '', name: s.name, arguments: s.arguments || {} }));
}

async function callGeminiInteractions(env, systemInstruction, userPrompt, tools = []) {
  const apiKey = String(env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey.includes('PASTE_')) {
    return { usedAi: false, text: null, functionCall: null, reason: 'GEMINI_API_KEY belum diisi.' };
  }
  const primaryModel = String(env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();
  const candidates = Array.from(new Set([
    primaryModel,
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite'
  ].filter(Boolean)));

  let lastReason = 'Gemini tidak merespons.';

  for (const model of candidates) {
    const bodyObj = {
      model,
      store: false,
      system_instruction: systemInstruction,
      input: userPrompt
    };
    if (Array.isArray(tools) && tools.length > 0) {
      bodyObj.tools = tools;
    }
    if (/^gemini-4-/i.test(model)) {
      bodyObj.generation_config = { thinking_level: 'low' };
    }

    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'Api-Revision': '2026-05-20'
        },
        body: JSON.stringify(bodyObj)
      });

      if (!res.ok) {
        const errText = await res.text();
        let detail = '';
        try {
          const parsed = JSON.parse(errText);
          detail = parsed?.error?.message || parsed?.message || '';
        } catch {}
        if (!detail) detail = errText.replace(/\s+/g, ' ').slice(0, 160);
        lastReason = `${model} HTTP ${res.status}${detail ? ': ' + detail.slice(0, 140) : ''}`;
        console.error('Gemini API error:', lastReason);
        if (res.status === 401 || res.status === 403) break;
        continue;
      }

      const data = await res.json();
      const fnCalls = extractInteractionFunctionCalls(data);
      const text = extractInteractionText(data);
      if (fnCalls.length > 0) {
        return { usedAi: true, text, functionCall: fnCalls[0], model };
      }
      if (!text) {
        lastReason = `${model}: Respons teks Gemini kosong.`;
        continue;
      }
      return { usedAi: true, text, functionCall: null, model };
    } catch (err) {
      lastReason = `${model}: ${err && err.message ? err.message : 'Network error'}`;
      console.error('Gemini fetch error:', lastReason);
    }
  }

  return { usedAi: false, text: null, functionCall: null, reason: lastReason };
}

// --- 4. FALLBACK TERSTRUKTUR JIKA GEMINI_API_KEY BELUM DIPASANG ---
function buildStructuredFallbackReply(sender, userText, ctx) {
  const q = String(userText || '').toLowerCase();
  const lines = [];

  // Cek SOP / FAQ / Product Knowledge match
  const matchedDocs = ctx.docs.filter(d =>
    `${d.title} ${d.division} ${d.content}`.toLowerCase().split(/\s+/).some(w => w.length > 3 && q.includes(w))
  );
  const matchedPk = ctx.products.filter(p =>
    `${p.sku} ${p.name} ${p.brand} ${p.usp} ${p.specs} ${p.faq}`.toLowerCase().includes(q.replace(/spek|produk|tanya|cek/g, '').trim())
  );

  if (q.includes('acc') || q.includes('pinjam') || q.includes('gudang')) {
    const pending = ctx.loans.filter(l => l.leader_acc === 'Menunggu');
    const active = ctx.loans.filter(l => l.leader_acc !== 'Cancel' && !(l.status === 'Selesai!' && l.warehouse_acc));
    lines.push(`*📦 Ringkasan Peminjaman Produk (${ctx.todayWib}):*`);
    lines.push(`• Menunggu ACC Pimpinan: *${pending.length}*`);
    lines.push(`• Aktif / Sedang Dipinjam: *${active.length}*`);
    if (pending.length > 0) {
      lines.push('\n*Menunggu ACC:*');
      pending.slice(0, 5).forEach(l => lines.push(`- *${l.id}* ${l.product_name} (${l.borrower})`));
      if (ctx.isLeader) lines.push(`\nBalas *ACC ${pending[0].id}* atau *CANCEL ${pending[0].id}* untuk langsung memproses.`);
    } else if (active.length > 0) {
      lines.push('\n*Peminjaman Aktif:*');
      active.slice(0, 5).forEach(l => lines.push(`- *${l.id}* ${l.product_name} — Status: *${l.status}*`));
    }
  } else if (!ctx.isAdminGudang && (q.includes('urgent') || q.includes('order') || q.includes('desain') || q.includes('tracker'))) {
    const urgents = ctx.openOrders.filter(o => o.is_urgent);
    lines.push(`*🎨 Ringkasan Job Tracker Aktif:*`);
    lines.push(`• Total antrean terbuka: *${ctx.openOrders.length}* (Urgent: *${urgents.length}*)`);
    ctx.openOrders.slice(0, 5).forEach(o => {
      lines.push(`- ${o.is_urgent ? '🔥 ' : ''}*${o.id}* ${o.product.slice(0, 60)} — PIC: ${o.pic} (${o.status})`);
    });
  } else if (!ctx.isAdminGudang && (q.includes('studio') || q.includes('meeting') || q.includes('jadwal'))) {
    lines.push(`*📅 Jadwal Terdekat (mulai ${ctx.todayWib}):*`);
    lines.push(`• Studio Foto: *${ctx.studio.length}* sesi`);
    ctx.studio.slice(0, 4).forEach(s => lines.push(`  - ${s.date_iso} ${s.start_time}-${s.end_time}: ${s.purpose} (${s.user_name})`));
    lines.push(`• Ruang Meeting: *${ctx.meeting.length}* jadwal`);
    ctx.meeting.slice(0, 4).forEach(m => lines.push(`  - ${m.date_iso} ${m.start_time}-${m.end_time} [${m.room}]: ${m.agenda}`));
  } else if (matchedDocs.length > 0) {
    const d = matchedDocs[0];
    lines.push(`*📘 ${d.doc_type}: ${d.title}* (${d.division})\n\n${d.content}`);
  } else if (matchedPk.length > 0) {
    const p = matchedPk[0];
    lines.push(`*🏷️ ${p.name}* (SKU: ${p.sku || '-'} | ${p.brand})\n• USP: ${p.usp}\n• Spek: ${p.specs}\n• FAQ: ${p.faq}`);
  } else {
    lines.push(`Halo *${sender.name}* (${ctx.role})! Saya *JC Helper*.`);
    lines.push(`Contoh perintah yang bisa langsung dicoba:`);
    lines.push(`• *"Cek pinjaman menunggu ACC"*`);
    if (ctx.isLeader) lines.push(`• *"ACC PJM-0001"* atau *"CANCEL PJM-0001"*`);
    if (!ctx.isAdminGudang) {
      lines.push(`• *"Order urgent hari ini"*`);
      lines.push(`• *"Jadwal studio hari ini"*`);
    }
    lines.push(`• Tanya isi *SOP / FAQ* atau *Product Knowledge*`);
    lines.push(`\n_(Catatan: Mode AI penuh aktif otomatis setelah GEMINI_API_KEY ditambahkan di Environment Variables Cloudflare.)_`);
  }

  return lines.join('\n');
}

// --- 5. ENTRYPOINT UTAMA: PROSES PESAN MASUK ---
export async function processJcHelperMessage(env, { phone, email, text, channel = 'portal' }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    return { success: false, message: 'Pesan tidak boleh kosong.' };
  }

  const sender = await resolveSender(env, { phone, email });
  if (!sender) {
    await logWaChat(env, {
      phone, email, role: 'UNREGISTERED', direction: 'inbound',
      intent: 'blocked_unknown', message: cleanText, payload: { channel }
    });
    return {
      success: true,
      intent: 'unregistered',
      usedAi: false,
      actionExecuted: false,
      reply: 'Maaf, nomor WhatsApp / email Anda belum terdaftar di sistem internal *JC PORTAL*. Hubungi Webmaster untuk pendaftaran.'
    };
  }

  if (String(sender.role).toUpperCase() === 'GUEST') {
    return {
      success: true,
      intent: 'guest_limited',
      usedAi: false,
      actionExecuted: false,
      sender,
      reply: `Halo ${sender.name}, akun Guest bersifat read-only untuk Pengumuman HRD & Info Lowongan Kerja di JC PORTAL.`
    };
  }

  await logWaChat(env, {
    phone: sender.wa || phone,
    email: sender.email,
    role: sender.role,
    direction: 'inbound',
    intent: 'user_message',
    message: cleanText,
    payload: { channel }
  });

  // Fast-path: Approval Cepat (YA/ACC/CANCEL)
  const approvalIntent = parseApprovalIntent(cleanText);
  if (approvalIntent) {
    const appRes = await executeQuickLoanApproval(env, sender, approvalIntent);
    await logWaChat(env, {
      phone: sender.wa || phone,
      email: sender.email,
      role: sender.role,
      direction: 'outbound',
      intent: appRes.intent,
      message: appRes.reply,
      payload: appRes.actionPayload || { channel }
    });
    return { success: true, sender, usedAi: false, ...appRes };
  }

  // Tanya-Jawab Instan & Aksi Tulis Aman (Tool Calling) via Gemini
  const ctx = await gatherContextForSender(env, sender);
  const availableTools = buildToolsForRole(ctx.role);
  const calendar7Days = buildNext7DaysCalendar(ctx.todayWib);

  const systemInstruction = [
    'Kamu adalah JC Helper, asisten AI operasional internal kantor JC PORTAL untuk tim marketplace (7 toko resmi: Godwin, Sidji, Gudang Trail, JSH, JC, JSH Speedshop, Maxiclub), tim desain, studio foto, gudang, dan HRD.',
    'Gaya bahasa: Bahasa Indonesia yang ringkas, jelas, profesional santai, siap dibaca di WhatsApp (boleh pakai format *tebal* dan bullet singkat).',
    `Pengirim saat ini: ${sender.name} | Role: ${ctx.role} | Tanggal hari ini (WIB): ${ctx.todayWib}.`,
    `Kalender 7 hari ke depan (WAJIB gunakan tanggal tepat ini jika karyawan menyebut besok/lusa/nama hari): ${calendar7Days}.`,
    ctx.isAdminGudang
      ? 'PENTING RBAC: Pengirim adalah ADMIN_GUDANG. Hanya bahas Peminjaman Produk, Cuti pribadi, Pengumuman, Loker, dan SOP/FAQ terkait gudang. Jangan membocorkan data Job Tracker/Studio/Meeting.'
      : 'Patuhi data konteks yang diberikan saja. Jangan mengarang SKU, angka, SOP, atau jadwal yang tidak ada di data.',
    'ATURAN AKSI TULIS (TOOL CALLING): Jika karyawan meminta secara jelas untuk booking studio, booking ruang meeting, meminjam produk, atau mengajukan cuti DAN detail wajib sudah disebut, langsung panggil function tool yang sesuai. Jika informasi penting belum lengkap (misal belum sebut jam/keperluan/alasan), tanyakan singkat dan ramah dulu tanpa memanggil tool.',
    ctx.isLeader || HRD_ROLES.has(ctx.role)
      ? 'Jika ada Peminjaman Produk (PJM-...) atau Cuti (CTI-...) yang berstatus Menunggu ACC, ingatkan pengirim bahwa ia bisa langsung membalas "ACC <ID>" atau "CANCEL <ID>" di chat ini.'
      : 'Pengirim bukan Kapten Tim/Kepala Divisi/HRD sehingga tidak berwenang melakukan ACC.'
  ].join('\n');

  const compactContext = JSON.stringify({
    sop_faq_docs: ctx.docs,
    product_knowledge: ctx.products,
    product_loans: ctx.loans,
    my_leave_quota: ctx.myLeaveSummary,
    leave_requests: ctx.leaves,
    active_design_orders: ctx.openOrders,
    upcoming_studio: ctx.studio,
    upcoming_meeting: ctx.meeting,
    announcements: ctx.announcements,
    open_jobs: ctx.jobs
  });

  const userPrompt = `DATA LIVE JC PORTAL (JSON):\n${compactContext}\n\nPESAN KARYAWAN:\n${cleanText}`;

  const aiResult = await callGeminiInteractions(env, systemInstruction, userPrompt, availableTools);

  // Jika Gemini memanggil Write Tool -> jalankan secara aman & deterministik ke Supabase!
  if (aiResult.usedAi && aiResult.functionCall) {
    const fc = aiResult.functionCall;
    const toolRes = await executeHelperToolCall(env, sender, fc.name, fc.arguments, ctx.todayWib);
    await logWaChat(env, {
      phone: sender.wa || phone,
      email: sender.email,
      role: sender.role,
      direction: 'outbound',
      intent: toolRes.intent,
      message: toolRes.reply,
      payload: {
        channel,
        usedAi: true,
        model: aiResult.model,
        toolName: fc.name,
        toolArgs: fc.arguments,
        actionPayload: toolRes.actionPayload || null
      }
    });
    return {
      success: true,
      sender,
      usedAi: true,
      model: aiResult.model,
      fallbackReason: null,
      ...toolRes
    };
  }

  const finalReply = aiResult.usedAi
    ? aiResult.text
    : buildStructuredFallbackReply(sender, cleanText, ctx);

  const intent = aiResult.usedAi ? 'ai_qa' : 'fallback_qa';
  await logWaChat(env, {
    phone: sender.wa || phone,
    email: sender.email,
    role: sender.role,
    direction: 'outbound',
    intent,
    message: finalReply,
    payload: { channel, usedAi: aiResult.usedAi, model: aiResult.model || null, fallbackReason: aiResult.reason || null }
  });

  return {
    success: true,
    sender,
    intent,
    usedAi: aiResult.usedAi,
    model: aiResult.model || null,
    fallbackReason: aiResult.usedAi ? null : (aiResult.reason || null),
    actionExecuted: false,
    reply: finalReply
  };
}
