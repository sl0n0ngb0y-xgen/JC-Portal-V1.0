// JC PORTAL V.2.0 — Core Web Application Logic (Externalized for Edge/PWA Caching)
// --- 0. SETUP TANGGAL REAL-TIME ---
const todayObj = new Date();
const formatDateISO = (d) => d.toISOString().split('T')[0];
const formatDateID = (isoStr) => {
    if (!isoStr || !isoStr.includes('-')) return isoStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const [y, m, day] = isoStr.split('-');
    return `${day} ${months[parseInt(m, 10) - 1]} ${y}`;
};

const formatShortDeadlineID = (val, timeOpt = '') => {
    if (!val) return '-';
    const str = String(val).trim();
    if (!str || str === '-') return '-';

    const daysID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const monthsID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthLookup = {
        jan: 0, januari: 0, january: 0,
        feb: 1, februari: 1, february: 1,
        mar: 2, maret: 2, march: 2,
        apr: 3, april: 3,
        mei: 4, may: 4,
        jun: 5, juni: 5, june: 5,
        jul: 6, juli: 6, july: 6,
        agu: 7, ags: 7, agustus: 7, aug: 7, august: 7,
        sep: 8, sept: 8, september: 8,
        okt: 9, oktober: 9, oct: 9, october: 9,
        nov: 10, november: 10,
        des: 11, desember: 11, dec: 11, december: 11
    };

    const fmtDateObj = (dObj, hhmm) => {
        const dayName = daysID[dObj.getDay()];
        const dd = String(dObj.getDate()).padStart(2, '0');
        const mon = monthsID[dObj.getMonth()];
        const yy = String(dObj.getFullYear()).slice(-2);
        const shortStr = `${dayName}, ${dd} ${mon} ${yy}`;
        return (hhmm && hhmm !== '00:00') ? `${shortStr} ${hhmm}` : shortStr;
    };

    // Ekstrak jam sederhana HH:MM (tanpa GMT)
    let hhmm = String(timeOpt || '').trim();
    if (!hhmm) {
        const tm = str.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
        if (tm) hhmm = `${tm[1].padStart(2, '0')}:${tm[2]}`;
    }

    // 1. Jika string mengandung GMT (hasil konversi Date string)
    if (/GMT[+-]\d{4}/i.test(str)) {
        const parsedJs = new Date(str);
        if (!isNaN(parsedJs.getTime())) {
            const jsTime = `${String(parsedJs.getHours()).padStart(2, '0')}:${String(parsedJs.getMinutes()).padStart(2, '0')}`;
            return fmtDateObj(parsedJs, hhmm || jsTime);
        }
    }

    const datePart = str.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b.*$/i, '').replace(/\s*GMT[+-]\d{4}.*$/i, '').trim();

    // 2. ISO YYYY-MM-DD
    const isoM = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoM) {
        const dObj = new Date(Number(isoM[1]), Number(isoM[2]) - 1, Number(isoM[3]));
        return fmtDateObj(dObj, hhmm);
    }

    // 3. Format teks Indonesia ("21 Nov 2026", "Sab, 21 Nov 26", dll.)
    const txtM = datePart.toLowerCase().match(/(\d{1,2})\s+([a-z]+)[\s']*(\d{2,4})/);
    if (txtM && monthLookup[txtM[2]] !== undefined) {
        const yyyy = txtM[3].length === 2 ? Number('20' + txtM[3]) : Number(txtM[3]);
        const dObj = new Date(yyyy, monthLookup[txtM[2]], Number(txtM[1]));
        return fmtDateObj(dObj, hhmm);
    }

    return datePart + (hhmm && hhmm !== '00:00' ? ` ${hhmm}` : '');
};

const renderDeadlineCellHtml = (rawDeadline, isActiveUrgent) => {
    const formatted = formatShortDeadlineID(rawDeadline);
    if (!formatted || formatted === '-') {
        return '<span class="text-xs font-semibold text-slate-500">-</span>';
    }
    const timeM = formatted.match(/\s(\d{2}:\d{2})$/);
    const dateOnly = timeM ? formatted.slice(0, -6) : formatted;
    const timeOnly = timeM ? timeM[1] : '';
    const badgeCls = isActiveUrgent
        ? 'text-rose-700 bg-rose-100/80 border border-rose-200'
        : 'text-slate-700 bg-slate-100 border border-slate-200/80';
    return `
        <div class="inline-flex flex-col items-start gap-1">
            <span class="text-xs font-bold ${badgeCls} px-2.5 py-1 rounded-lg">${escHtml(dateOnly)}</span>
            ${timeOnly ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-md"><i class="fa-regular fa-clock text-[11px]"></i>${escHtml(timeOnly)}</span>` : ''}
        </div>
    `;
};

const getNowTimestampISO = () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const extractHHMM = (ts) => {
    if (!ts) return '';
    const str = String(ts).trim();
    const m = str.match(/(?:T|\s|^)(\d{1,2}):(\d{2})/);
    return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
};

const formatTimestampShortID = (ts) => {
    if (!ts) return '-';
    const str = String(ts).trim();
    if (!str) return '-';
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (m) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return `${m[3]} ${months[Number(m[2]) - 1]} ${m[1].slice(-2)} ${m[4]}:${m[5]}`;
    }
    return formatShortDeadlineID(str);
};

const parseTimestampMs = (ts) => {
    if (!ts) return null;
    const str = String(ts).trim().replace(' ', 'T');
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
        return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)).getTime();
    }
    const parsed = Date.parse(str);
    return isNaN(parsed) ? null : parsed;
};

const formatMinutesID = (totalMinutes) => {
    if (totalMinutes == null || isNaN(totalMinutes) || totalMinutes < 0) return '-';
    const mins = Math.round(totalMinutes);
    if (mins < 60) return `${mins} mnt`;
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours < 24) return remMins > 0 ? `${hours} jam ${remMins} mnt` : `${hours} jam`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days} hr ${remHours} jam` : `${days} hr`;
};

const computeJobDurationInfo = (order) => {
    const startMs = parseTimestampMs(order.startedAt);
    const endMs = parseTimestampMs(order.completedAt);
    if (order.status === 'Selesai') {
        if (startMs && endMs && endMs >= startMs) {
            const mins = (endMs - startMs) / 60000;
            return { minutes: mins, label: formatMinutesID(mins), isMeasured: true };
        }
        return { minutes: null, label: 'Data Impor (tanpa jam)', isMeasured: false };
    }
    if (order.status === 'Cancel') {
        if (startMs && endMs && endMs >= startMs) {
            return { minutes: null, label: 'Dibatalkan', isMeasured: false };
        }
        return { minutes: null, label: 'Dibatalkan', isMeasured: false };
    }
    // Ongoing: Antrean / Pending / Revisi
    if (startMs) {
        const mins = Math.max(0, (Date.now() - startMs) / 60000);
        return { minutes: mins, label: `Berjalan: ${formatMinutesID(mins)}`, isMeasured: false };
    }
    if (order.dateISO && /^\d{4}-\d{2}-\d{2}$/.test(order.dateISO)) {
        const p = order.dateISO.split('-');
        const approxStart = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 9, 0, 0).getTime();
        const mins = Math.max(0, (Date.now() - approxStart) / 60000);
        return { minutes: mins, label: `± ${formatMinutesID(mins)}`, isMeasured: false };
    }
    return { minutes: null, label: '-', isMeasured: false };
};

const formatDayDateTimeShortID = (ts) => {
    if (!ts) return '-';
    const str = String(ts).trim();
    if (!str) return '-';
    const daysID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const monthsID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (m) {
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        const base = `${daysID[d.getDay()]}, ${m[3]} ${monthsID[Number(m[2]) - 1]} ${m[1].slice(-2)}`;
        return (m[4] && m[5]) ? `${base} • ${m[4]}:${m[5]}` : base;
    }
    return formatShortDeadlineID(str);
};

const todayStr = formatDateISO(todayObj);
const tomorrowObj = new Date(todayObj);
tomorrowObj.setDate(todayObj.getDate() + 1);
const tomorrowStr = formatDateISO(tomorrowObj);
const currentYearStr = String(todayObj.getFullYear());
const currentMonthStr = String(todayObj.getMonth() + 1).padStart(2, '0');

// --- 1. KONFIGURASI MATRIKS HAK AKSES (RBAC) ---
const ROLE_PERMISSIONS = {
    WEBMASTER: {
        label: 'Webmaster',
        summary: 'Akses penuh: Manage user/role & hapus item semua modul',
        canCreateAnnouncement: true,
        canCreateJob: true,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: true,
        canCreateOrder: true,
        canEditDesignProgress: true,
        canAccOrder: true,
        canManageUsers: true,
        canViewDesignerEval: true,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: true,
        canAccLoanWarehouse: true
    },
    WEB_ADMIN: {
        label: 'Web Admin',
        summary: 'Akses operasional penuh semua modul (tanpa manajemen role Webmaster)',
        canCreateAnnouncement: true,
        canCreateJob: true,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: true,
        canCreateOrder: true,
        canEditDesignProgress: true,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: true,
        canAccLoanWarehouse: false
    },
    KEPALA_MP: {
        label: 'Kepala Marketplace',
        summary: 'Buat pengumuman, tambah PK, booking meeting, ACC peminjaman produk',
        canCreateAnnouncement: true,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: true,
        canCreatePK: true,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    HRD: {
        label: 'HRD',
        summary: 'Buat pengumuman, isi lowongan kerja, booking meeting, pinjam produk',
        canCreateAnnouncement: true,
        canCreateJob: true,
        canBookStudio: false,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    KEPALA_DM: {
        label: 'Kepala Digital Marketing',
        summary: 'Buat pengumuman, booking meeting, tambah PK, ACC peminjaman produk',
        canCreateAnnouncement: true,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: true,
        canCreatePK: true,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    KEPALA_BRANDING: {
        label: 'Kepala Tim Branding',
        summary: 'Booking meeting, booking studio foto, tambah PK, ACC peminjaman produk',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: true,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    KEPALA_DESAIN: {
        label: 'Kepala Divisi Desain',
        summary: 'Edit Job Tracker (Buat order, revisi, ACC), evaluasi staff desain, ACC peminjaman produk, booking meeting & studio',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canViewDesignerEval: true,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    KEPALA_KONTEN: {
        label: 'Kepala Divisi Konten',
        summary: 'Edit Job Tracker (Buat order, revisi, ACC), ACC peminjaman produk, booking meeting & studio foto',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    KAPTEN_TIM: {
        label: 'Kapten Tim',
        summary: 'ACC peminjaman produk (Ya/Cancel), ajukan peminjaman, booking meeting & studio foto',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    DESIGNER: {
        label: 'Staff Desain',
        summary: 'Edit Job Tracker (PIC/Status/Hasil), booking studio foto, ajukan peminjaman produk',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: true,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    ADMIN_MP: {
        label: 'Admin MP',
        summary: 'Edit Job Tracker (Buat order, ajukan revisi, centang ACC), ajukan peminjaman produk',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    ADMIN_GUDANG: {
        label: 'Admin Gudang',
        summary: 'Kelola status Peminjaman Produk (Booking s/d Selesai!) & ACC pengembalian barang ke gudang',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: true,
        canAccLoanWarehouse: true
    },
    KEPALA_GUDANG: {
        label: 'Kepala Gudang',
        summary: 'Semua modul operasional, buat pengumuman/PK, kelola SOP/FAQ JC Helper, ACC Pimpinan & ACC Gudang',
        canCreateAnnouncement: true,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: true,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: true,
        canManageLoanStatus: true,
        canAccLoanWarehouse: true
    },
    STAFF_ADMIN: {
        label: 'Staff Admin',
        summary: 'Dashboard Utama, Job Tracker, Jadwal Studio Foto, Jadwal Ruang Meeting, Product Knowledge, Pinjam Produk & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    TIM_KONTEN_HARVYMX: {
        label: 'Tim Konten (HarvyMX)',
        summary: 'Dashboard Utama, Job Tracker, Jadwal Studio Foto, Jadwal Ruang Meeting, Product Knowledge, Pinjam Produk & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    TIM_KONTEN_FREEDAY: {
        label: 'Tim Konten (Freeday)',
        summary: 'Dashboard Utama, Job Tracker, Jadwal Studio Foto, Jadwal Ruang Meeting, Product Knowledge, Pinjam Produk & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    TIM_KONTEN_TOKO: {
        label: 'Tim Konten (Toko)',
        summary: 'Dashboard Utama, Job Tracker, Jadwal Studio Foto, Jadwal Ruang Meeting, Product Knowledge, Pinjam Produk & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: true,
        canBookMeeting: true,
        canCreatePK: false,
        canCreateOrder: true,
        canEditDesignProgress: false,
        canAccOrder: true,
        canManageUsers: false,
        canRequestLoan: true,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    STAFF_GUDANG: {
        label: 'Staff Gudang',
        summary: 'Akses terbatas: Dashboard Utama, Product Knowledge & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: false,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    STAFF_PACKING_ONLINE: {
        label: 'Staff Packing Online',
        summary: 'Akses terbatas: Dashboard Utama, Product Knowledge & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: false,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    STAFF_REPACK: {
        label: 'Staff Repack',
        summary: 'Akses terbatas: Dashboard Utama, Product Knowledge & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: false,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    STAFF_RETUR: {
        label: 'Staff Retur',
        summary: 'Akses terbatas: Dashboard Utama, Product Knowledge & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: false,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    DRIVER: {
        label: 'Driver',
        summary: 'Akses terbatas: Dashboard Utama, Product Knowledge & Pengajuan Cuti',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: false,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    },
    GUEST: {
        label: 'Guest (Tamu)',
        summary: 'Read-Only (Hanya Pengumuman HRD & Info Lowongan Kerja)',
        canCreateAnnouncement: false,
        canCreateJob: false,
        canBookStudio: false,
        canBookMeeting: false,
        canCreatePK: false,
        canCreateOrder: false,
        canEditDesignProgress: false,
        canAccOrder: false,
        canManageUsers: false,
        canRequestLoan: false,
        canAccLoanLeader: false,
        canManageLoanStatus: false,
        canAccLoanWarehouse: false
    }
};

const BASIC_STAFF_ROLES = new Set([
    'STAFF_GUDANG',
    'STAFF_PACKING_ONLINE',
    'STAFF_REPACK',
    'STAFF_RETUR',
    'DRIVER'
]);

const HELPER_SIDEBAR_ROLES = new Set([
    'WEBMASTER',
    'HRD',
    'KEPALA_GUDANG'
]);

const HELPER_DOC_MANAGE_ROLES = new Set([
    'WEBMASTER',
    'WEB_ADMIN',
    'HRD',
    'KEPALA_GUDANG'
]);

function getRoleAllowedTabs(role) {
    const r = String(role || 'GUEST').toUpperCase();
    if (r === 'GUEST') return new Set(['dashboard']);
    if (r === 'ADMIN_GUDANG') return new Set(['dashboard', 'loan', 'leave']);
    if (BASIC_STAFF_ROLES.has(r)) return new Set(['dashboard', 'knowledge', 'leave']);
    const allowed = new Set(['dashboard', 'design', 'studio', 'meeting', 'knowledge', 'loan', 'leave']);
    if (HELPER_SIDEBAR_ROLES.has(r)) allowed.add('helper');
    if (r === 'HRD' || r === 'WEBMASTER') allowed.add('hrd');
    if (r === 'WEBMASTER') allowed.add('webmaster');
    return allowed;
}

// --- 2. STATE PENGGUNA & WHITELIST (DIISI REAL-TIME DARI SUPABASE) ---
let registeredUsers = [];

const TEAM_WHATSAPP_DIRECTORY = {
    'Fauzie': '',
    'Putra': '',
    'Juan': '',
    'Riko': ''
};

const IS_GAS_ENV = Boolean(window.JC_CLOUD_ADAPTER && window.JC_CLOUD_ADAPTER.isReady);
const SHEET_BY_MODULE = {
    announcement: 'Pengumuman',
    job: 'Lowongan_Kerja',
    design: 'Order_Desain',
    studio: 'Jadwal_Studio',
    meeting: 'Jadwal_Meeting',
    product: 'Product_Knowledge',
    loan: 'Peminjaman_Produk',
    leave: 'Cuti_Karyawan'
};

function escHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildWaUrl(phone, text) {
    const base = 'https:/' + '/wa.me/';
    return base + encodeURIComponent(String(phone || '').replace(/[^0-9]/g, '')) + '?text=' + encodeURIComponent(text || '');
}

function getSavedPortalEmail() {
    try { return localStorage.getItem('jc_portal_email') || ''; } catch (e) { return ''; }
}

function setSavedPortalEmail(email) {
    try {
        if (email) localStorage.setItem('jc_portal_email', email);
        else localStorage.removeItem('jc_portal_email');
    } catch (e) {}
}

const DEFAULT_USER_PASSWORD = '12345678';
const localPasswords = {};
let isAuthenticatedSession = false;

function isValidNewPassword(pwd) {
    return /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]{8}$/.test(String(pwd || ''));
}

function runGas(fnName, args, onSuccess, onFailure) {
    if (!IS_GAS_ENV || !window.JC_CLOUD_ADAPTER) return false;
    const callArgs = Array.isArray(args) ? args.slice() : [];
    window.JC_CLOUD_ADAPTER.invoke(fnName, callArgs, res => {
        if (res && res.success === false && res.message && fnName !== 'authenticateUser' && fnName !== 'changeUserPassword') {
            showToast(res.message, 'error');
        }
        if (onSuccess) onSuccess(res);
    }, err => {
        console.error('Supabase Error [' + fnName + ']:', err);
        showToast('Gagal sinkronisasi real-time: ' + (err && err.message ? err.message : err), 'error');
        if (onFailure) onFailure(err);
    });
    return true;
}

function updateGasStatusBadge(state) {
    const dot = document.getElementById('gas-status-dot');
    const text = document.getElementById('gas-status-text');
    const icon = document.getElementById('gas-sync-icon');
    if (!dot || !text || !icon) return;
    if (state === 'syncing') {
        dot.className = 'w-2 h-2 rounded-full bg-brand-500 animate-pulse';
        text.textContent = 'Menyinkronkan...';
        icon.classList.add('fa-spin');
    } else if (state === 'live') {
        dot.className = 'w-2 h-2 rounded-full bg-emerald-500 animate-pulse';
        text.textContent = 'Realtime Live';
        icon.classList.remove('fa-spin');
    } else {
        dot.className = 'w-2 h-2 rounded-full bg-amber-400';
        text.textContent = 'Offline / Reconnect';
        icon.classList.remove('fa-spin');
    }
}

// --- REAL-TIME WEBSOCKET PATCHER (< 1 DETIK, RENDER SELEKTIF PER MODUL) ---
const pendingRealtimeTargets = new Set();
let activePortalTab = 'dashboard';
let isInitialDataLoaded = false;

window.jcOnRealtimeStatus = function(status) {
    if (status === 'SUBSCRIBED') updateGasStatusBadge('live');
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') updateGasStatusBadge('local');
};

window.jcApplyRealtimeChange = function(targetName, eventType, keyField, mappedNew, oldKeyVal) {
    pendingRealtimeTargets.add(targetName);
    const targetMap = {
        registeredUsers: () => registeredUsers,
        designOrders: () => designOrders,
        studioBookings: () => studioBookings,
        meetingBookings: () => meetingBookings,
        announcements: () => announcements,
        jobVacancies: () => jobVacancies,
        products: () => products,
        productLoans: () => productLoans,
        leaveRequests: () => leaveRequests,
        onboardingRequests: () => onboardingRequests,
        helperDocs: () => helperDocs
    };
    const arr = targetMap[targetName] ? targetMap[targetName]() : null;
    if (!arr) return;

    const matchKey = mappedNew ? String(mappedNew[keyField] || '').trim() : oldKeyVal;
    const idx = arr.findIndex(item => String(item[keyField] || '').trim().toLowerCase() === matchKey.toLowerCase());
    const prevItem = idx !== -1 ? { ...arr[idx] } : null;

    if (eventType === 'DELETE') {
        if (idx !== -1) arr.splice(idx, 1);
    } else if (mappedNew) {
        if (idx !== -1) arr[idx] = mappedNew;
        else arr.unshift(mappedNew);
    }

    // Sinkronkan profil user sendiri jika role/WA diubah Webmaster secara real-time
    if (targetName === 'registeredUsers' && mappedNew && isAuthenticatedSession && currentUser &&
        mappedNew.email.toLowerCase() === currentUser.email.toLowerCase()) {
        currentUser = { ...mappedNew };
        applyRolePermissions();
    }

    // Notifikasi Real-Time lintas user (tanpa refresh!)
    if (isAuthenticatedSession && currentUser && mappedNew) {
        const meEmail = (currentUser.email || '').toLowerCase();
        if (targetName === 'productLoans') {
            if (eventType === 'INSERT' && ROLE_PERMISSIONS[currentUser.role]?.canAccLoanLeader && mappedNew.leaderAcc === 'Menunggu') {
                showToast(`Pengajuan pinjam baru menunggu ACC: ${mappedNew.productName} (${mappedNew.borrower})`, 'info');
            } else if (eventType === 'UPDATE' && prevItem) {
                if (prevItem.status !== mappedNew.status && mappedNew.creatorEmail === meEmail) {
                    showToast(`Status peminjaman "${mappedNew.productName}" berubah menjadi: ${mappedNew.status}`, 'success');
                } else if (prevItem.leaderAcc !== mappedNew.leaderAcc && ['ADMIN_GUDANG', 'KEPALA_GUDANG'].includes(currentUser.role) && mappedNew.leaderAcc === 'Ya') {
                    showToast(`Peminjaman "${mappedNew.productName}" di-ACC Pimpinan — siap disiapkan!`, 'info');
                }
            }
        } else if (targetName === 'leaveRequests') {
            if (eventType === 'INSERT' && (ROLE_PERMISSIONS[currentUser.role]?.canAccLoanLeader || currentUser.role === 'HRD') && mappedNew.creatorEmail !== meEmail) {
                showToast(`Pengajuan cuti baru: ${mappedNew.employeeName} (${mappedNew.daysCount} hari)`, 'info');
            } else if (eventType === 'UPDATE' && prevItem && mappedNew.creatorEmail === meEmail) {
                if (prevItem.hrdAcc !== mappedNew.hrdAcc && mappedNew.hrdAcc !== 'Menunggu') {
                    showToast(`Cuti Anda (${mappedNew.id}) diproses HRD: ${mappedNew.hrdAcc === 'Ya' ? 'Disetujui Final' : 'Ditolak/Cancel'}`, mappedNew.hrdAcc === 'Ya' ? 'success' : 'error');
                } else if (prevItem.leaderAcc !== mappedNew.leaderAcc && mappedNew.leaderAcc !== 'Menunggu') {
                    showToast(`Cuti Anda (${mappedNew.id}) diproses Pimpinan: ${mappedNew.leaderAcc}`, mappedNew.leaderAcc === 'Ya' ? 'success' : 'error');
                }
            }
        } else if (targetName === 'onboardingRequests' && eventType === 'INSERT' && mappedNew.status === 'PENDING' && canAccessHrdDashboard()) {
            showToast(`Pengajuan akses karyawan baru masuk: ${mappedNew.fullName}${mappedNew.division ? ` (${mappedNew.division})` : ''}`, 'info');
        } else if (targetName === 'designOrders' && eventType === 'INSERT' && mappedNew.isUrgent && currentUser.role === 'DESIGNER') {
            showToast(`Order URGENT baru masuk: ${mappedNew.produk}`, 'error');
            if (deviceNotifEnabled) {
                triggerDesignerDeviceAlert('Order URGENT Baru!', mappedNew.produk, true);
            }
        }
    }
};

window.jcOnRealtimeRefresh = function() {
    const changed = Array.from(pendingRealtimeTargets);
    pendingRealtimeTargets.clear();
    if (changed.length === 0) {
        renderAll();
        return;
    }
    if (changed.includes('announcements')) renderAnnouncements();
    if (changed.includes('jobVacancies')) renderJobVacancies();
    if (changed.includes('productLoans')) {
        renderDashboardLoanApprovals();
        renderProductLoansTable();
    }
    if (changed.includes('leaveRequests')) {
        populateLeaveYearFilter();
        renderDashboardLeaveApprovals();
        renderLeaveView();
    }
    if (changed.includes('designOrders')) {
        populateDesignYearFilter();
        populateDesignerEvalFilters(true);
        if (activePortalTab === 'design') {
            if (activeDesignSubTab === 'eval') renderDesignerEvaluation();
            else renderDesignTable();
        }
    }
    if (changed.includes('studioBookings') && activePortalTab === 'studio') renderStudioTable();
    if (changed.includes('meetingBookings') && activePortalTab === 'meeting') renderMeetingTable();
    if (changed.includes('products') && activePortalTab === 'knowledge') renderProductGrid();
    if (changed.includes('helperDocs')) renderHelperDocs();
    if (changed.includes('onboardingRequests')) {
        if (canAccessHrdDashboard()) {
            renderHrdOnboardingView();
            updateHrdAlertsAndBadges();
        }
    }
    if (changed.includes('registeredUsers')) {
        if (activePortalTab === 'webmaster') renderWebmasterUsers();
        if (canAccessHrdDashboard()) {
            if (activePortalTab === 'hrd') renderHrdDashboard(false);
            else updateHrdAlertsAndBadges();
        }
        populateHelperSimUsers();
    }
    if (activePortalTab === 'webmaster') {
        populateWebmasterHistoryYears(true);
        renderWebmasterHistory();
    }
    updateDashboardStats();
};

function syncFromGoogleSheets(isManual = false) {
    if (!IS_GAS_ENV) {
        updateGasStatusBadge('local');
        if (isManual) showToast('Adapter Supabase belum terhubung.', 'info');
        return;
    }
    updateGasStatusBadge('syncing');
    const savedEmail = getSavedPortalEmail();
    runGas('getInitialPortalData', [savedEmail], res => {
        if (!res || !res.success) {
            updateGasStatusBadge('local');
            return;
        }
        if (Array.isArray(res.registeredUsers) && res.registeredUsers.length > 0) {
            registeredUsers = res.registeredUsers;
        }

        // Auto-pulihkan sesi login Supabase yang masih aktif (tidak perlu login ulang saat reload!)
        if (!isAuthenticatedSession && res.hasActiveSession && res.user) {
            currentUser = { ...res.user };
            isAuthenticatedSession = true;
            setSavedPortalEmail(currentUser.email);
            document.getElementById('login-screen').classList.add('hidden');
        } else if (isAuthenticatedSession && currentUser && currentUser.email) {
            const refreshedMe = registeredUsers.find(u => u.email.toLowerCase() === currentUser.email.toLowerCase());
            if (refreshedMe) currentUser = { ...refreshedMe };
        } else {
            const emailEl = document.getElementById('login-email');
            if (emailEl && !emailEl.value && savedEmail) {
                emailEl.value = savedEmail;
            }
        }

        designOrders = Array.isArray(res.designOrders) ? res.designOrders : [];
        studioBookings = Array.isArray(res.studioBookings) ? res.studioBookings : [];
        meetingBookings = Array.isArray(res.meetingBookings) ? res.meetingBookings : [];
        announcements = Array.isArray(res.announcements) ? res.announcements : [];
        jobVacancies = Array.isArray(res.jobVacancies) ? res.jobVacancies : [];
        products = Array.isArray(res.products) ? res.products : [];
        productLoans = Array.isArray(res.productLoans) ? res.productLoans : [];
        leaveRequests = Array.isArray(res.leaveRequests) ? res.leaveRequests : [];
        onboardingRequests = Array.isArray(res.onboardingRequests) ? res.onboardingRequests : [];
        if (res.onboardingToggle) {
            onboardingSelfRequestEnabled = Boolean(res.onboardingToggle.enabled);
            onboardingToggleMeta = {
                updatedBy: res.onboardingToggle.updatedBy || '',
                updatedAt: res.onboardingToggle.updatedAt || ''
            };
        }
        helperDocs = Array.isArray(res.helperDocs) ? res.helperDocs : [];

        populateDesignYearFilter();
        populateLeaveYearFilter();
        populateDesignerEvalFilters(true);
        populateWebmasterHistoryYears(true);
        isInitialDataLoaded = true;
        applyOnboardingToggleUI();
        applyRolePermissions();
        renderAll();
        updateGasStatusBadge('live');
        if (isManual) {
            showToast(`Tersinkron real-time (${designOrders.length} order, ${productLoans.length} peminjaman).`, 'success');
        }
    }, () => {
        updateGasStatusBadge('local');
    });
}

let currentUser = { email: '', name: 'Memuat...', role: 'GUEST', wa: '', isDefaultPassword: false };
let onlyUrgentFilter = false;
let deviceNotifEnabled = false;
let pendingDeleteTarget = null;

// --- 3. DATA MODUL (DIISI REAL-TIME DARI SUPABASE) ---
let announcements = [];
let jobVacancies = [];
let studioBookings = [];
let meetingBookings = [];

const designersList = [
    'Belum Ditugaskan',
    'Fauzie',
    'Putra',
    'Juan',
    'Riko'
];

function getDesignerOptionsForOrder(currentPic) {
    const set = new Set(designersList);
    registeredUsers.forEach(u => {
        if (u.role === 'DESIGNER' && u.name) set.add(u.name);
    });
    if (currentPic && currentPic.trim()) set.add(currentPic.trim());
    return Array.from(set);
}

function lookupDesignerWa(picName) {
    if (!picName) return '';
    if (TEAM_WHATSAPP_DIRECTORY[picName]) return TEAM_WHATSAPP_DIRECTORY[picName];
    const found = registeredUsers.find(u => u.name && u.name.toLowerCase() === picName.toLowerCase());
    return found ? (found.wa || '') : '';
}

let designOrders = [];
let products = [];
let productLoans = [];
let leaveRequests = [];
let onboardingRequests = [];
let onboardingSelfRequestEnabled = false;
let onboardingToggleMeta = { updatedBy: '', updatedAt: '' };
let lastHrdHandoverText = '';

window.jcOnOnboardingToggleChange = function(info) {
    if (!info) return;
    onboardingSelfRequestEnabled = Boolean(info.enabled);
    onboardingToggleMeta = {
        updatedBy: info.updatedBy || '',
        updatedAt: info.updatedAt || ''
    };
    applyOnboardingToggleUI();
};
let activeLeaveSubTab = 'list';
let helperDocs = [];
let activeHelperSubTab = 'chat';
let helperChatMessages = [];
let helperStatusLoaded = false;
let helperWebhookFullUrl = (typeof window !== 'undefined' && window.location && window.location.origin)
    ? `${window.location.origin}/api/whatsapp-webhook`
    : '/api/whatsapp-webhook';

// --- 4. INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date-display').textContent = todayObj.toLocaleDateString('id-ID', options);
    
    document.getElementById('order-deadline').value = tomorrowStr;
    document.getElementById('studio-date').value = todayStr;
    document.getElementById('meeting-date').value = todayStr;

    applyOnboardingToggleUI();
    fetch('/api/onboarding', { method: 'GET' })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
            if (data && data.success) {
                onboardingSelfRequestEnabled = Boolean(data.enabled);
                onboardingToggleMeta = {
                    updatedBy: data.updatedBy || '',
                    updatedAt: data.updatedAt || ''
                };
                applyOnboardingToggleUI();
            }
        })
        .catch(() => {});

    populateDesignYearFilter();
    populateLeaveYearFilter();
    populateDesignerEvalFilters(true);
    populateWebmasterHistoryYears();
    applyRolePermissions();
    renderAll();

    if (IS_GAS_ENV) {
        syncFromGoogleSheets(false);
    } else {
        updateGasStatusBadge('local');
        registeredUsers.forEach(u => {
            if (u.role !== 'GUEST' && u.isDefaultPassword === undefined) {
                u.isDefaultPassword = true;
            }
        });
    }

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    initPwaInstallSupport();
    initPortalTheme();
    initDesktopSidebar();
});

// --- CORPORATE DARK MODE CONTROLLER ---
function applyPortalTheme(isDark, persist = false) {
    document.documentElement.classList.toggle('dark', Boolean(isDark));
    const btn = document.getElementById('btn-theme-toggle');
    const icon = document.getElementById('theme-toggle-icon');
    if (btn) {
        btn.setAttribute('aria-pressed', String(Boolean(isDark)));
        btn.title = isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap';
    }
    if (icon) {
        icon.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon';
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#141416' : '#dc2626');
    }
    if (persist) {
        try { localStorage.setItem('jc_portal_theme', isDark ? 'dark' : 'light'); } catch (e) {}
    }
}

function initPortalTheme() {
    let isDark = document.documentElement.classList.contains('dark');
    try {
        const saved = localStorage.getItem('jc_portal_theme');
        if (saved === 'dark') isDark = true;
        else if (saved === 'light') isDark = false;
    } catch (e) {}
    applyPortalTheme(isDark, false);

    if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onSysChange = (ev) => {
            try {
                if (!localStorage.getItem('jc_portal_theme')) {
                    applyPortalTheme(ev.matches, false);
                }
            } catch (e) {}
        };
        if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSysChange);
    }
}

function togglePortalTheme() {
    const nextDark = !document.documentElement.classList.contains('dark');
    applyPortalTheme(nextDark, true);
    showToast(nextDark ? 'Mode Gelap (Corporate Dark) diaktifkan.' : 'Mode Terang diaktifkan.', 'info');
}

// --- PWA INSTALL HANDLER (ANDROID CHROME & IPHONE SAFARI) ---
let deferredPwaPrompt = null;
let isIosBrowser = false;

function isRunningStandalonePwa() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function setPwaInstallButtonsVisible(visible, labelText) {
    const topBtn = document.getElementById('btn-install-pwa');
    const topLbl = document.getElementById('install-pwa-label');
    const sideBtn = document.getElementById('btn-sidebar-install-pwa');
    if (topBtn) topBtn.classList.toggle('hidden', !visible);
    if (sideBtn) sideBtn.classList.toggle('hidden', !visible);
    if (topLbl && labelText) topLbl.textContent = labelText;
}

function initPwaInstallSupport() {
    if (isRunningStandalonePwa()) {
        setPwaInstallButtonsVisible(false);
        return;
    }
    const ua = navigator.userAgent || '';
    isIosBrowser = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIosBrowser) {
        setPwaInstallButtonsVisible(true, 'Install iPhone');
    }
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPwaPrompt = e;
        setPwaInstallButtonsVisible(true, 'Install App');
    });
    window.addEventListener('appinstalled', () => {
        deferredPwaPrompt = null;
        setPwaInstallButtonsVisible(false);
        showToast('JC PORTAL berhasil di-install ke perangkat Anda!', 'success');
    });
}

async function triggerPwaInstall() {
    if (deferredPwaPrompt) {
        deferredPwaPrompt.prompt();
        const choice = await deferredPwaPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
            setPwaInstallButtonsVisible(false);
        }
        deferredPwaPrompt = null;
        return;
    }
    if (isIosBrowser) {
        toggleModal('modal-ios-install');
        return;
    }
    showToast('Buka menu browser (⋮) lalu pilih "Install app" / "Add to Home screen".', 'info');
}

function renderAll() {
    renderAnnouncements();
    renderJobVacancies();
    renderDashboardLoanApprovals();
    renderDashboardLeaveApprovals();
    renderDesignTable();
    renderDesignerEvaluation();
    renderStudioTable();
    renderMeetingTable();
    renderProductGrid();
    renderProductLoansTable();
    renderLeaveView();
    renderHelperDocs();
    populateHelperSimUsers();
    renderWebmasterUsers();
    renderWebmasterHistory();
    updateDashboardStats();
}

// --- 5. SISTEM LOGIN, ROLE PERMISSIONS & HAK HAPUS ---
function canDeleteRecord(creatorEmail) {
    if (!currentUser) return false;
    if (currentUser.role === 'WEBMASTER') return true;
    if (currentUser.role === 'GUEST') return false;
    return creatorEmail && creatorEmail.toLowerCase() === currentUser.email.toLowerCase();
}

function canEditOwnedRecord(creatorEmail, hasModulePermission = true) {
    if (!currentUser || !hasModulePermission) return false;
    if (currentUser.role === 'WEBMASTER') return true;
    if (currentUser.role === 'GUEST') return false;
    return creatorEmail && creatorEmail.toLowerCase() === currentUser.email.toLowerCase();
}

function togglePasswordVisibility(inputId, iconId) {
    const inp = document.getElementById(inputId);
    const ico = document.getElementById(iconId);
    if (!inp) return;
    if (inp.type === 'password') {
        inp.type = 'text';
        if (ico) ico.className = 'fa-regular fa-eye-slash';
    } else {
        inp.type = 'password';
        if (ico) ico.className = 'fa-regular fa-eye';
    }
}

function showLoginError(msg) {
    const box = document.getElementById('login-error-alert');
    const span = document.getElementById('login-error-msg');
    if (box && span) {
        span.textContent = msg;
        box.classList.remove('hidden');
    }
    showToast(msg, 'error');
}

function hideLoginError() {
    const box = document.getElementById('login-error-alert');
    if (box) box.classList.add('hidden');
}

function setLoginSubmitting(isBusy) {
    const btn = document.getElementById('btn-login-submit');
    const txt = document.getElementById('btn-login-submit-text');
    if (!btn || !txt) return;
    btn.disabled = isBusy;
    btn.classList.toggle('opacity-70', isBusy);
    txt.textContent = isBusy ? 'Memverifikasi akun...' : 'Masuk ke JC PORTAL';
}

function handleManualLogin(e) {
    e.preventDefault();
    hideLoginError();
    const emailInput = document.getElementById('login-email').value.trim().toLowerCase();
    const passwordInput = document.getElementById('login-password').value;

    if (!emailInput) {
        showLoginError('Masukkan email akun terdaftar.');
        return;
    }

    if (IS_GAS_ENV) {
        setLoginSubmitting(true);
        runGas('authenticateUser', [emailInput, passwordInput], res => {
            setLoginSubmitting(false);
            if (!res || !res.success || !res.user) {
                showLoginError((res && res.message) ? res.message : 'Login gagal. Periksa email dan password Anda.');
                return;
            }
            currentUser = { ...res.user };
            document.getElementById('login-password').value = '';
            completeLogin(true);
            syncFromGoogleSheets(false);
        }, () => {
            setLoginSubmitting(false);
            showLoginError('Terjadi kendala koneksi ke server. Coba lagi.');
        });
        return;
    }

    // Mode Offline / Fallback Lokal
    const foundUser = registeredUsers.find(u => u.email.toLowerCase() === emailInput);
    if (!foundUser) {
        showLoginError('Email tidak terdaftar di whitelist kantor. Hubungi Webmaster.');
        return;
    }
    if (foundUser.role !== 'GUEST') {
        const expectedPw = localPasswords[emailInput] || DEFAULT_USER_PASSWORD;
        if (!passwordInput) {
            showLoginError('Password wajib diisi untuk akun non-Guest (default: 12345678).');
            return;
        }
        if (passwordInput !== expectedPw) {
            showLoginError('Password salah. Periksa kembali password Anda (default awal: 12345678).');
            return;
        }
        foundUser.isDefaultPassword = (expectedPw === DEFAULT_USER_PASSWORD);
    } else {
        foundUser.isDefaultPassword = false;
    }
    currentUser = { ...foundUser };
    document.getElementById('login-password').value = '';
    completeLogin(true);
}

function loginAsGuestDirect() {
    hideLoginError();
    currentUser = {
        email: 'guest@jc-portal.local',
        name: 'Guest (Tamu)',
        role: 'GUEST',
        wa: '',
        isDefaultPassword: false
    };
    completeLogin(false);
}

function loginAsRole(roleKey) {
    if (IS_GAS_ENV && roleKey !== 'GUEST') {
        showToast('Silakan masuk menggunakan email dan password Anda.', 'info');
        return;
    }
    const foundUser = registeredUsers.find(u => u.role === roleKey);
    if (foundUser) {
        const emailLower = foundUser.email.toLowerCase();
        const expectedPw = localPasswords[emailLower] || DEFAULT_USER_PASSWORD;
        currentUser = {
            ...foundUser,
            isDefaultPassword: foundUser.role !== 'GUEST' && expectedPw === DEFAULT_USER_PASSWORD
        };
        completeLogin(true);
    }
}

function completeLogin(shouldPromptDefaultPw = true) {
    isAuthenticatedSession = true;
    if (currentUser.role !== 'GUEST') {
        setSavedPortalEmail(currentUser.email);
    }
    document.getElementById('login-screen').classList.add('hidden');
    applyRolePermissions();
    switchTab('dashboard');
    renderAll();
    showToast(`Login sebagai ${currentUser.name} (${ROLE_PERMISSIONS[currentUser.role].label})`, 'success');

    if (shouldPromptDefaultPw && currentUser.role !== 'GUEST' && currentUser.isDefaultPassword) {
        setTimeout(() => openChangePasswordModal(true), 250);
    }
}

function openLoginScreen() {
    hideLoginError();
    isAuthenticatedSession = false;
    helperStatusLoaded = false;
    helperChatMessages = [];
    if (window.JC_CLOUD_ADAPTER && typeof window.JC_CLOUD_ADAPTER.signOut === 'function') {
        window.JC_CLOUD_ADAPTER.signOut();
    }
    const pwInput = document.getElementById('login-password');
    if (pwInput) pwInput.value = '';
    const modalPw = document.getElementById('modal-change-password');
    if (modalPw && !modalPw.classList.contains('hidden')) {
        toggleModal('modal-change-password');
    }
    document.getElementById('login-screen').classList.remove('hidden');
}

function openChangePasswordModal(isReminderMode = false) {
    if (!currentUser || currentUser.role === 'GUEST') return;
    const form = document.getElementById('form-change-password');
    if (form) form.reset();
    const errBox = document.getElementById('pw-error-alert');
    if (errBox) errBox.classList.add('hidden');
    const hint = document.getElementById('pw-rule-hint');
    if (hint) {
        hint.className = 'text-[11px] text-slate-500 mt-1';
        hint.textContent = 'Syarat: tepat 8 karakter, wajib mengandung huruf (A-Z) dan angka (0-9), tanpa spasi/simbol.';
    }

    const warnBox = document.getElementById('pw-default-warning-box');
    const titleEl = document.getElementById('pw-modal-title');
    const laterBtn = document.getElementById('btn-pw-later');
    const showWarning = Boolean(isReminderMode || currentUser.isDefaultPassword);
    if (warnBox) warnBox.classList.toggle('hidden', !showWarning);
    if (titleEl) titleEl.textContent = showWarning ? 'Segera Ganti Default Password' : 'Ganti Password Akun';
    if (laterBtn) laterBtn.textContent = showWarning ? 'Ingatkan Nanti' : 'Batal';

    const modal = document.getElementById('modal-change-password');
    if (modal && modal.classList.contains('hidden')) {
        toggleModal('modal-change-password');
    }
}

function validateNewPasswordLive() {
    const val = document.getElementById('pw-new').value;
    const hint = document.getElementById('pw-rule-hint');
    if (!hint) return;
    if (!val) {
        hint.className = 'text-[11px] text-slate-500 mt-1';
        hint.textContent = 'Syarat: tepat 8 karakter, wajib mengandung huruf (A-Z) dan angka (0-9), tanpa spasi/simbol.';
        return;
    }
    if (val === DEFAULT_USER_PASSWORD) {
        hint.className = 'text-[11px] font-semibold text-rose-600 mt-1';
        hint.textContent = 'Password baru tidak boleh sama dengan default (12345678).';
        return;
    }
    if (isValidNewPassword(val)) {
        hint.className = 'text-[11px] font-semibold text-emerald-600 mt-1';
        hint.textContent = '✓ Format valid (8 karakter kombinasi huruf & angka).';
    } else {
        hint.className = 'text-[11px] font-semibold text-amber-600 mt-1';
        hint.textContent = `Belum sesuai (${val.length}/8 karakter) — wajib tepat 8 karakter gabungan huruf & angka.`;
    }
}

function handleChangePassword(e) {
    e.preventDefault();
    if (!currentUser || currentUser.role === 'GUEST') return;

    const curPw = document.getElementById('pw-current').value;
    const newPw = document.getElementById('pw-new').value;
    const confPw = document.getElementById('pw-confirm').value;
    const errBox = document.getElementById('pw-error-alert');
    const showPwErr = (msg) => {
        if (errBox) {
            errBox.textContent = msg;
            errBox.classList.remove('hidden');
        }
    };
    if (errBox) errBox.classList.add('hidden');

    if (!curPw) {
        showPwErr('Password saat ini wajib diisi.');
        return;
    }
    if (!isValidNewPassword(newPw)) {
        showPwErr('Password baru harus tepat 8 karakter kombinasi huruf dan angka (tanpa spasi/simbol).');
        return;
    }
    if (newPw === DEFAULT_USER_PASSWORD) {
        showPwErr('Password baru tidak boleh sama dengan password default (12345678).');
        return;
    }
    if (newPw !== confPw) {
        showPwErr('Konfirmasi password baru tidak cocok.');
        return;
    }

    const saveBtn = document.getElementById('btn-pw-save');
    const onUpdated = () => {
        currentUser.isDefaultPassword = false;
        const reg = registeredUsers.find(u => u.email.toLowerCase() === currentUser.email.toLowerCase());
        if (reg) reg.isDefaultPassword = false;
        applyRolePermissions();
        renderWebmasterUsers();
        toggleModal('modal-change-password');
        showToast('Password baru berhasil disimpan! Notifikasi default password telah dinonaktifkan.', 'success');
    };

    if (IS_GAS_ENV) {
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan...'; }
        runGas('changeUserPassword', [currentUser.email, curPw, newPw], res => {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Simpan Password Baru'; }
            if (!res || !res.success) {
                showPwErr((res && res.message) ? res.message : 'Gagal memperbarui password.');
                return;
            }
            onUpdated();
        }, () => {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Simpan Password Baru'; }
            showPwErr('Gagal menghubungi server Supabase.');
        });
        return;
    }

    // Mode Offline / Fallback Lokal
    const emailLower = currentUser.email.toLowerCase();
    const expectedPw = localPasswords[emailLower] || DEFAULT_USER_PASSWORD;
    if (curPw !== expectedPw) {
        showPwErr('Password saat ini tidak sesuai.');
        return;
    }
    localPasswords[emailLower] = newPw;
    onUpdated();
}

function applyRolePermissions() {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    const isGuest = currentUser.role === 'GUEST';
    const isAdminGudang = currentUser.role === 'ADMIN_GUDANG';
    const isBasicStaff = BASIC_STAFF_ROLES.has(currentUser.role);
    const allowedTabs = getRoleAllowedTabs(currentUser.role);
    const initials = currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

    document.getElementById('sidebar-avatar').textContent = initials;
    document.getElementById('sidebar-user-name').textContent = currentUser.name;
    document.getElementById('sidebar-user-role').textContent = perms.label;
    document.getElementById('header-role-text').textContent = perms.label;
    document.getElementById('form-creator-preview').textContent = `${currentUser.name} (${currentUser.email})`;

    // Tampilkan/sembunyikan menu navigasi sidebar sesuai hak akses modul masing-masing role
    const navMap = {
        design: 'nav-design',
        studio: 'nav-studio',
        meeting: 'nav-meeting',
        knowledge: 'nav-knowledge',
        loan: 'nav-loan',
        leave: 'nav-leave',
        helper: 'nav-helper'
    };
    Object.entries(navMap).forEach(([tabKey, elId]) => {
        const el = document.getElementById(elId);
        if (el) el.classList.toggle('hidden', !allowedTabs.has(tabKey));
    });
    const btnDeviceNotif = document.getElementById('btn-device-notif');
    if (btnDeviceNotif) btnDeviceNotif.classList.toggle('hidden', !allowedTabs.has('design'));
    const btnSidebarChangePw = document.getElementById('btn-sidebar-change-pw');
    if (btnSidebarChangePw) btnSidebarChangePw.classList.toggle('hidden', isGuest);

    // Kontrol tombol & sub-tab Modul Pengajuan Cuti (HRD Ringan)
    const canViewLeaveQuotaAll = ['HRD', 'WEBMASTER'].includes(currentUser.role);
    const leaveSubtabsBar = document.getElementById('leave-subtabs-bar');
    if (leaveSubtabsBar) leaveSubtabsBar.classList.toggle('hidden', !canViewLeaveQuotaAll);
    if (!canViewLeaveQuotaAll && activeLeaveSubTab === 'quota') {
        switchLeaveSubTab('list');
    }
    const btnNewLeave = document.getElementById('btn-new-leave');
    if (btnNewLeave) btnNewLeave.classList.toggle('hidden', isGuest);

    // Kontrol tombol & panel JC Helper sesuai RBAC
    const canManageHelperDocs = HELPER_DOC_MANAGE_ROLES.has(currentUser.role);
    const btnNewHelperDoc = document.getElementById('btn-new-helper-doc');
    if (btnNewHelperDoc) btnNewHelperDoc.classList.toggle('hidden', !canManageHelperDocs);
    const isWebmasterRole = currentUser.role === 'WEBMASTER';
    const helperTabLogs = document.getElementById('helper-tab-logs');
    if (helperTabLogs) helperTabLogs.classList.toggle('hidden', !isWebmasterRole);
    const helperWmSimWrap = document.getElementById('helper-wm-sim-wrap');
    if (helperWmSimWrap) helperWmSimWrap.classList.toggle('hidden', !isWebmasterRole);
    if (!isWebmasterRole && activeHelperSubTab === 'logs') {
        switchHelperSubTab('chat');
    }

    // Banner pengingat ganti default password
    const defaultPwBanner = document.getElementById('default-password-banner');
    if (defaultPwBanner) {
        defaultPwBanner.classList.toggle('hidden', isGuest || !currentUser.isDefaultPassword);
    }

    // Tampilkan/sembunyikan menu Dashboard HRD (eksklusif HRD & Webmaster)
    const canHrdDash = ['HRD', 'WEBMASTER'].includes(currentUser.role);
    const navHrdWrap = document.getElementById('nav-hrd-wrapper');
    if (navHrdWrap) navHrdWrap.classList.toggle('hidden', !canHrdDash);
    if (!canHrdDash) {
        const hrdViewEl = document.getElementById('view-hrd');
        if (hrdViewEl && !hrdViewEl.classList.contains('hidden')) {
            switchTab('dashboard');
        }
    }

    // Tampilkan/sembunyikan menu Webmaster
    document.getElementById('nav-webmaster-wrapper').classList.toggle('hidden', !perms.canManageUsers);

    // Kontrol tombol aksi per modul
    document.getElementById('btn-new-announcement').classList.toggle('hidden', !perms.canCreateAnnouncement);
    document.getElementById('btn-new-job').classList.toggle('hidden', !perms.canCreateJob);
    document.getElementById('btn-booking-studio').classList.toggle('hidden', !perms.canBookStudio);
    document.getElementById('btn-booking-meeting').classList.toggle('hidden', !perms.canBookMeeting);
    document.getElementById('btn-new-product').classList.toggle('hidden', !perms.canCreatePK);
    const btnNewLoan = document.getElementById('btn-new-loan');
    if (btnNewLoan) btnNewLoan.classList.toggle('hidden', !perms.canRequestLoan);
    const hideOrderForm = !perms.canCreateOrder || currentUser.role === 'DESIGNER';
    document.getElementById('design-order-form-card').classList.toggle('hidden', hideOrderForm);

    const subtabEvalBtn = document.getElementById('subtab-btn-eval');
    if (subtabEvalBtn) subtabEvalBtn.classList.toggle('hidden', !perms.canViewDesignerEval);
    if (!perms.canViewDesignerEval) {
        switchDesignSubTab('queue');
    } else {
        switchDesignSubTab(activeDesignSubTab || 'queue');
    }

    // Mode kartu pintasan pada Dashboard Utama sesuai modul yang diizinkan untuk role aktif
    const quickCards = document.getElementById('dashboard-quick-cards');
    const annSubtitle = document.getElementById('announcement-subtitle');
    if (quickCards) {
        quickCards.classList.toggle('hidden', isGuest);
        const quickCardMap = {
            design: 'quick-card-design',
            studio: 'quick-card-studio',
            meeting: 'quick-card-meeting',
            knowledge: 'quick-card-knowledge',
            loan: 'quick-card-loan',
            leave: 'quick-card-leave'
        };
        let visibleQuickCount = 0;
        Object.entries(quickCardMap).forEach(([tabKey, cardId]) => {
            const cardEl = document.getElementById(cardId);
            const show = allowedTabs.has(tabKey);
            if (cardEl) cardEl.classList.toggle('hidden', !show);
            if (show) visibleQuickCount++;
        });
        const loanBadgeEl = document.getElementById('quick-card-loan-badge');
        if (loanBadgeEl) loanBadgeEl.textContent = isAdminGudang ? 'Modul Khusus Gudang' : 'Sub Menu 05';

        if (!isGuest && visibleQuickCount <= 2) {
            quickCards.className = 'grid grid-cols-1 sm:grid-cols-2 sm:max-w-2xl gap-4';
        } else if (!isGuest) {
            quickCards.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';
        }
    }
    if (annSubtitle) {
        annSubtitle.textContent = isGuest
            ? 'Pengumuman resmi dari HRD untuk seluruh karyawan & tamu'
            : 'Informasi resmi operasional, promo & kebijakan internal';
    }

    // Jika user sedang berada di tab yang tidak diizinkan oleh role aktifnya, kembalikan ke Dashboard
    const allViews = ['design', 'studio', 'meeting', 'knowledge', 'loan', 'leave', 'helper', 'hrd', 'webmaster'];
    const isOnRestricted = allViews.some(tabKey => {
        if (allowedTabs.has(tabKey)) return false;
        const el = document.getElementById(`view-${tabKey}`);
        return el && !el.classList.contains('hidden');
    });
    if (isOnRestricted) switchTab('dashboard');

    // Update banner info di Job Tracker
    document.getElementById('design-role-banner-title').textContent = `Mode Akses: ${perms.label} (${currentUser.name})`;
    document.getElementById('design-role-banner-desc').textContent = perms.summary + (currentUser.role === 'WEBMASTER' ? ' • Dapat menghapus item mana pun.' : ' • Dapat menghapus item yang Anda buat sendiri.');
}

// --- 6. NOTIFIKASI PERANGKAT TIM DESAIN (DESKTOP & MOBILE) ---
function requestDeviceNotificationPermission() {
    if (!('Notification' in window)) {
        deviceNotifEnabled = !deviceNotifEnabled;
        updateNotifButtonState();
        showToast(deviceNotifEnabled ? 'Notifikasi suara portal diaktifkan!' : 'Notifikasi portal dimatikan.', 'info');
        return;
    }
    if (Notification.permission === 'granted') {
        deviceNotifEnabled = !deviceNotifEnabled;
        updateNotifButtonState();
        showToast(deviceNotifEnabled ? 'Notifikasi perangkat aktif!' : 'Notifikasi perangkat dijeda.', 'info');
    } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
            deviceNotifEnabled = (permission === 'granted');
            updateNotifButtonState();
            showToast(deviceNotifEnabled ? 'Izin notifikasi perangkat berhasil diaktifkan!' : 'Izin notifikasi ditolak browser.', deviceNotifEnabled ? 'success' : 'error');
        });
    } else {
        deviceNotifEnabled = !deviceNotifEnabled;
        updateNotifButtonState();
        showToast('Notifikasi suara dalam aplikasi diaktifkan.', 'info');
    }
}

function updateNotifButtonState() {
    const btn = document.getElementById('btn-device-notif');
    const txt = document.getElementById('notif-status-text');
    const bell = document.getElementById('notif-bell-icon');
    if (deviceNotifEnabled) {
        btn.className = 'inline-flex items-center justify-center gap-1.5 bg-amber-500 text-white w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full text-xs font-bold shadow-sm transition-colors';
        if (bell) bell.className = 'fa-solid fa-bell text-white';
        txt.textContent = 'Notif Aktif';
    } else {
        btn.className = 'inline-flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-700 border border-slate-200 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full text-xs font-semibold transition-colors';
        if (bell) bell.className = 'fa-solid fa-bell text-amber-500';
        txt.textContent = 'Notif Perangkat';
    }
}

let toneLoadPromise = null;
function ensureToneLoaded() {
    if (typeof Tone !== 'undefined') return Promise.resolve(true);
    if (toneLoadPromise) return toneLoadPromise;
    toneLoadPromise = new Promise(resolve => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/tone/14.8.49/Tone.js';
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
    });
    return toneLoadPromise;
}

function triggerDesignerDeviceAlert(title, body, isUrgent = false) {
    ensureToneLoaded().then(ok => {
        if (!ok || typeof Tone === 'undefined') return;
        try {
            const synth = new Tone.Synth().toDestination();
            if (isUrgent) {
                synth.triggerAttackRelease('A5', '16n');
                setTimeout(() => synth.triggerAttackRelease('C6', '16n'), 150);
                setTimeout(() => synth.triggerAttackRelease('E6', '8n'), 300);
            } else {
                synth.triggerAttackRelease('G5', '8n');
            }
        } catch (e) {}
    });

    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
    }
}

// --- 7. NAVIGATION & MODAL HELPERS ---
function switchTab(tabName) {
    const allowedTabs = getRoleAllowedTabs(currentUser.role);
    if (currentUser.role === 'GUEST' && tabName !== 'dashboard') {
        showToast('Mode Guest hanya memiliki akses ke Papan Pengumuman & Info Lowongan Kerja.', 'info');
        tabName = 'dashboard';
    } else if (currentUser.role === 'ADMIN_GUDANG' && !allowedTabs.has(tabName)) {
        showToast('Akses Admin Gudang mencakup Dashboard Utama (Pengumuman & Loker), Peminjaman Produk, dan Pengajuan Cuti.', 'info');
        tabName = 'dashboard';
    } else if (BASIC_STAFF_ROLES.has(currentUser.role) && !allowedTabs.has(tabName)) {
        const label = ROLE_PERMISSIONS[currentUser.role]?.label || currentUser.role;
        showToast(`Akses ${label} mencakup Dashboard Utama, Product Knowledge, dan Pengajuan Cuti.`, 'info');
        tabName = 'dashboard';
    }
    if (tabName === 'helper' && !allowedTabs.has('helper')) {
        showToast('Akses ditolak: Menu JC Helper AI di portal khusus Webmaster, HRD & Kepala Gudang.', 'error');
        return;
    }
    if (tabName === 'hrd' && !canAccessHrdDashboard()) {
        showToast('Akses ditolak: Dashboard HRD hanya untuk HRD & Webmaster.', 'error');
        return;
    }
    if (tabName === 'webmaster' && currentUser.role !== 'WEBMASTER') {
        showToast('Akses ditolak: Hanya Webmaster yang dapat membuka halaman ini.', 'error');
        return;
    }

    const tabs = ['dashboard', 'design', 'studio', 'meeting', 'knowledge', 'loan', 'leave', 'helper', 'hrd', 'webmaster'];
    tabs.forEach(t => {
        const viewEl = document.getElementById(`view-${t}`);
        const navEl = document.getElementById(`nav-${t}`);
        if (viewEl) viewEl.classList.add('hidden');
        if (navEl) {
            navEl.classList.remove('bg-brand-600', 'bg-brand-700', 'bg-rose-600', 'bg-emerald-600', 'bg-purple-600', 'text-white', 'shadow-md', 'shadow-brand-600/20');
            navEl.classList.add((t === 'webmaster' || t === 'hrd') ? 'text-slate-200' : 'text-slate-300');
        }
    });

    activePortalTab = tabName;
    document.getElementById(`view-${tabName}`).classList.remove('hidden');
    if (tabName === 'design') {
        if (activeDesignSubTab === 'eval') renderDesignerEvaluation();
        else renderDesignTable();
    } else if (tabName === 'studio') renderStudioTable();
    else if (tabName === 'meeting') renderMeetingTable();
    else if (tabName === 'knowledge') renderProductGrid();
    else if (tabName === 'loan') renderProductLoansTable();
    else if (tabName === 'leave') renderLeaveView();
    else if (tabName === 'helper') initHelperView();
    else if (tabName === 'hrd') renderHrdDashboard(true);
    else if (tabName === 'webmaster') {
        renderWebmasterUsers();
        renderWebmasterHistory();
    }
    const activeNav = document.getElementById(`nav-${tabName}`);
    if (activeNav) {
        activeNav.classList.remove('text-slate-300', 'text-slate-200', 'text-rose-300', 'text-emerald-300');
        const activeBg = (tabName === 'webmaster' || tabName === 'hrd') ? 'bg-brand-700' : 'bg-brand-600';
        activeNav.classList.add(activeBg, 'text-white', 'shadow-md');
    }

    const titles = {
        dashboard: ['Dashboard Utama', 'Papan pengumuman kantor, info lowongan pekerjaan & akses cepat'],
        design: ['Job Tracker V.2.0', 'Antrean desain marketplace, histori lintas periode, revisi & kontak WA'],
        studio: ['Jadwal Studio Foto', 'Reservasi jadwal, keperluan sesi & peralatan studio kantor'],
        meeting: ['Jadwal Ruang Meeting', 'Reservasi ruang rapat internal & koordinasi antar divisi'],
        knowledge: ['Product Knowledge', 'Katalog spesifikasi produk & panduan jawaban chat pembeli'],
        loan: ['Peminjaman Produk', 'Pengajuan pinjam barang gudang, ACC Kapten/Kepala Divisi & pelacakan pengembalian'],
        leave: ['Pengajuan Cuti', 'Pengajuan cuti karyawan, ACC Kapten/Kepala Divisi & HRD, serta info sisa cuti (12 hari/tahun)'],
        helper: ['JC Helper AI', 'Asisten AI WhatsApp, basis pengetahuan SOP/FAQ & simulasi approval cepat'],
        hrd: ['Dashboard HRD', 'Pantauan cuti on-going bulanan, histori tahunan, rekap kuota, peringatan & cetak laporan resmi'],
        webmaster: ['Dashboard Webmaster', 'Manajemen user, pengaturan role & pemantauan seluruh modul']
    };
    document.getElementById('page-title').textContent = titles[tabName][0];
    document.getElementById('page-subtitle').textContent = titles[tabName][1];

    if (window.innerWidth < 1024) {
        const sidebar = document.getElementById('sidebar');
        if (!sidebar.classList.contains('-translate-x-full')) {
            toggleMobileSidebar();
        }
    }
}

let activeDesignSubTab = 'queue';

function switchDesignSubTab(subTab) {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    const target = (subTab === 'eval' && perms.canViewDesignerEval) ? 'eval' : 'queue';
    activeDesignSubTab = target;

    const queueSec = document.getElementById('design-queue-section');
    const evalSec = document.getElementById('designer-eval-section');
    const btnQueue = document.getElementById('subtab-btn-queue');
    const btnEval = document.getElementById('subtab-btn-eval');

    if (queueSec) queueSec.classList.toggle('hidden', target !== 'queue');
    if (evalSec) evalSec.classList.toggle('hidden', target !== 'eval');

    if (btnQueue) {
        btnQueue.className = target === 'queue'
            ? 'flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all bg-slate-900 text-white shadow-sm'
            : 'flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all text-slate-600 hover:text-slate-900 hover:bg-white/70';
    }
    if (btnEval) {
        const isHidden = !perms.canViewDesignerEval;
        btnEval.className = (isHidden ? 'hidden ' : '') + (target === 'eval'
            ? 'flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all bg-purple-700 text-white shadow-sm'
            : 'flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all text-slate-600 hover:text-purple-800 hover:bg-white/70');
    }

    if (target === 'eval') {
        renderDesignerEvaluation();
    }
}

function openUrgentOrders() {
    onlyUrgentFilter = true;
    updateUrgentFilterButtonUI();
    switchTab('design');
    switchDesignSubTab('queue');
    renderDesignTable();
}

function toggleMobileSidebar() {
    document.getElementById('sidebar').classList.toggle('-translate-x-full');
    document.getElementById('sidebar-backdrop').classList.toggle('hidden');
}

function applyDesktopSidebarState(collapsed, persist = false) {
    const isCollapsed = Boolean(collapsed);
    document.documentElement.classList.toggle('sidebar-collapsed', isCollapsed);

    const isDesktop = window.matchMedia && window.matchMedia('(min-width: 1024px)').matches;
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        const hideForA11y = isDesktop && isCollapsed;
        sidebar.setAttribute('aria-hidden', hideForA11y ? 'true' : 'false');
        sidebar.inert = hideForA11y;
    }

    const headerBtn = document.getElementById('btn-desktop-sidebar-toggle');
    const headerIcon = document.getElementById('desktop-sidebar-icon');
    if (headerBtn) {
        headerBtn.setAttribute('aria-expanded', String(!isCollapsed));
        headerBtn.title = isCollapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar';
        headerBtn.setAttribute('aria-label', isCollapsed ? 'Tampilkan sidebar navigasi' : 'Sembunyikan sidebar navigasi');
    }
    if (headerIcon) {
        headerIcon.className = isCollapsed ? 'fa-solid fa-angles-right text-base text-brand-600' : 'fa-solid fa-bars text-base';
    }

    if (persist) {
        try { localStorage.setItem('jc_portal_sidebar_collapsed', isCollapsed ? '1' : '0'); } catch (e) {}
    }
}

function initDesktopSidebar() {
    let savedCollapsed = false;
    try { savedCollapsed = localStorage.getItem('jc_portal_sidebar_collapsed') === '1'; } catch (e) {}
    applyDesktopSidebarState(savedCollapsed, false);
    if (window.matchMedia) {
        const mq = window.matchMedia('(min-width: 1024px)');
        const syncA11y = () => applyDesktopSidebarState(document.documentElement.classList.contains('sidebar-collapsed'), false);
        if (typeof mq.addEventListener === 'function') mq.addEventListener('change', syncA11y);
    }
}

function toggleDesktopSidebar() {
    const nextCollapsed = !document.documentElement.classList.contains('sidebar-collapsed');
    applyDesktopSidebarState(nextCollapsed, true);
}

let lastModalTriggerEl = null;

function toggleModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    if (modal.classList.contains('hidden')) {
        lastModalTriggerEl = document.activeElement;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        const firstFocus = modal.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
        if (firstFocus) setTimeout(() => firstFocus.focus(), 30);
    } else {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (lastModalTriggerEl && typeof lastModalTriggerEl.focus === 'function') {
            lastModalTriggerEl.focus();
            lastModalTriggerEl = null;
        }
    }
}

document.addEventListener('keydown', (e) => {
    const openModals = Array.from(document.querySelectorAll('[id^="modal-"][role="dialog"]:not(.hidden)'));
    if (openModals.length === 0) return;
    const topModal = openModals[openModals.length - 1];

    if (e.key === 'Escape') {
        toggleModal(topModal.id);
        return;
    }
    if (e.key === 'Tab') {
        const focusables = Array.from(topModal.querySelectorAll(
            'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(el => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }
});

function updateDashboardStats() {
    const isGuest = currentUser.role === 'GUEST';
    const isAdminGudang = currentUser.role === 'ADMIN_GUDANG';
    const pendingDesigns = designOrders.filter(o => o.status === 'Antrean' || o.status === 'Dikerjakan' || o.status === 'Pending' || o.status === 'Revisi').length;
    const urgentDesigns = designOrders.filter(o => o.isUrgent && o.status !== 'Selesai' && o.status !== 'Cancel').length;
    const todayStudio = studioBookings.filter(b => b.date === todayStr && b.status !== 'Dibatalkan').length;
    const todayMeeting = meetingBookings.filter(m => m.date === todayStr && m.status !== 'Dibatalkan').length;
    const activeLoans = productLoans.filter(l => l.leaderAcc !== 'Cancel' && !(l.status === 'Selesai!' && l.warehouseAcc)).length;

    document.getElementById('stat-design-pending').textContent = pendingDesigns;
    document.getElementById('stat-studio-today').textContent = todayStudio;
    document.getElementById('stat-meeting-today').textContent = todayMeeting;
    document.getElementById('stat-products-total').textContent = products.length;
    const statLoansEl = document.getElementById('stat-loans-active');
    if (statLoansEl) statLoansEl.textContent = activeLoans;

    const curYear = todayObj.getFullYear();
    const myQuota = typeof computeLeaveQuotaForUser === 'function'
        ? computeLeaveQuotaForUser(currentUser.email, curYear)
        : { remaining: 12 };
    const statLeaveEl = document.getElementById('stat-leave-remaining');
    if (statLeaveEl) statLeaveEl.textContent = myQuota.remaining;

    const pendingLeaves = leaveRequests.filter(lr => lr.leaderAcc !== 'Cancel' && lr.hrdAcc !== 'Cancel' && (lr.leaderAcc === 'Menunggu' || lr.hrdAcc === 'Menunggu')).length;

    document.getElementById('badge-design-count').textContent = pendingDesigns;
    document.getElementById('badge-studio-count').textContent = todayStudio;
    document.getElementById('badge-meeting-count').textContent = todayMeeting;
    const badgeLoanEl = document.getElementById('badge-loan-count');
    if (badgeLoanEl) badgeLoanEl.textContent = activeLoans;
    const badgeLeaveEl = document.getElementById('badge-leave-count');
    if (badgeLeaveEl) badgeLeaveEl.textContent = pendingLeaves;

    const urgentBanner = document.getElementById('dashboard-urgent-alert');
    document.getElementById('stat-design-urgent').textContent = urgentDesigns;
    if (getRoleAllowedTabs(currentUser.role).has('design') && urgentDesigns > 0) {
        urgentBanner.classList.remove('hidden');
    } else {
        urgentBanner.classList.add('hidden');
    }

    // Webmaster stats
    document.getElementById('wm-stat-users').textContent = registeredUsers.length;
    document.getElementById('wm-stat-orders').textContent = designOrders.length;
    document.getElementById('wm-stat-bookings').textContent = studioBookings.length + meetingBookings.length;
    document.getElementById('wm-stat-info').textContent = announcements.length + jobVacancies.length + products.length + productLoans.length;

    // Notifikasi & Badge Khusus Dashboard HRD (HRD & Webmaster)
    if (typeof updateHrdAlertsAndBadges === 'function') {
        updateHrdAlertsAndBadges();
    }
}

// --- 8. KONFIRMASI HAPUS ITEM UNIVERSAL ---
function requestDeleteRecord(moduleType, id, labelText) {
    pendingDeleteTarget = { moduleType, id: String(id) };
    let displayLabel = labelText || '';
    if (!displayLabel) {
        if (moduleType === 'design') {
            const o = designOrders.find(x => String(x.id) === String(id));
            displayLabel = o ? `${o.id} - ${o.produk.split('\n')[0].slice(0, 60)}` : id;
        } else if (moduleType === 'announcement') {
            const a = announcements.find(x => String(x.id) === String(id));
            displayLabel = a ? a.title : id;
        } else if (moduleType === 'job') {
            const j = jobVacancies.find(x => String(x.id) === String(id));
            displayLabel = j ? j.title : id;
        } else if (moduleType === 'studio') {
            const s = studioBookings.find(x => String(x.id) === String(id));
            displayLabel = s ? `Studio: ${s.keperluan}` : id;
        } else if (moduleType === 'meeting') {
            const m = meetingBookings.find(x => String(x.id) === String(id));
            displayLabel = m ? `Meeting: ${m.agenda}` : id;
        } else if (moduleType === 'product') {
            const p = products.find(x => String(x.id) === String(id));
            displayLabel = p ? p.name : id;
        } else if (moduleType === 'loan') {
            const l = productLoans.find(x => String(x.id) === String(id));
            displayLabel = l ? `Peminjaman ${l.id} - ${l.productName.split('\n')[0].slice(0, 50)}` : id;
        } else if (moduleType === 'leave') {
            const lr = leaveRequests.find(x => String(x.id) === String(id));
            displayLabel = lr ? `Cuti ${lr.id} - ${lr.employeeName} (${formatDateID(lr.startDate)})` : id;
        } else if (moduleType === 'helperDoc') {
            const d = helperDocs.find(x => String(x.id) === String(id));
            displayLabel = d ? `${d.docType}: ${d.title}` : id;
        }
    }
    document.getElementById('delete-confirm-text').textContent = `Anda akan menghapus "${displayLabel}". Tindakan ini tidak dapat dibatalkan.`;
    toggleModal('modal-confirm-delete');
}

function executeConfirmedDelete() {
    if (!pendingDeleteTarget) return;
    const { moduleType, id } = pendingDeleteTarget;

    if (moduleType === 'announcement') {
        announcements = announcements.filter(a => String(a.id) !== String(id));
        renderAnnouncements();
    } else if (moduleType === 'job') {
        jobVacancies = jobVacancies.filter(j => String(j.id) !== String(id));
        renderJobVacancies();
    } else if (moduleType === 'design') {
        designOrders = designOrders.filter(o => String(o.id) !== String(id));
        renderDesignTable();
        populateDesignerEvalFilters(false);
        renderDesignerEvaluation();
    } else if (moduleType === 'studio') {
        studioBookings = studioBookings.filter(s => String(s.id) !== String(id));
        renderStudioTable();
    } else if (moduleType === 'meeting') {
        meetingBookings = meetingBookings.filter(m => String(m.id) !== String(id));
        renderMeetingTable();
    } else if (moduleType === 'product') {
        products = products.filter(p => String(p.id) !== String(id));
        renderProductGrid();
    } else if (moduleType === 'loan') {
        productLoans = productLoans.filter(l => String(l.id) !== String(id));
        renderProductLoansTable();
        renderDashboardLoanApprovals();
    } else if (moduleType === 'leave') {
        leaveRequests = leaveRequests.filter(lr => String(lr.id) !== String(id));
        renderLeaveView();
        renderDashboardLeaveApprovals();
    } else if (moduleType === 'helperDoc') {
        helperDocs = helperDocs.filter(d => String(d.id) !== String(id));
        renderHelperDocs();
        if (IS_GAS_ENV) {
            runGas('deleteHelperDocInDb', [id], res => {
                if (res && res.success === false) syncFromGoogleSheets(false);
            });
        }
    }

    if (IS_GAS_ENV && SHEET_BY_MODULE[moduleType]) {
        runGas('deleteRecordFromSheet', [SHEET_BY_MODULE[moduleType], id], res => {
            if (res && res.success === false) syncFromGoogleSheets(false);
        });
    }

    updateDashboardStats();
    renderWebmasterHistory();
    toggleModal('modal-confirm-delete');
    pendingDeleteTarget = null;
    showToast('Item berhasil dihapus.', 'info');
}

// --- 9. DASHBOARD: PENGUMUMAN & LOWONGAN KERJA ---
function renderAnnouncements() {
    const container = document.getElementById('announcement-list');
    const isGuest = currentUser.role === 'GUEST';
    const visibleAnnouncements = isGuest
        ? announcements.filter(a => a.creatorRole === 'HRD')
        : announcements;

    if (visibleAnnouncements.length === 0) {
        const msg = !isInitialDataLoaded
            ? 'Memuat pengumuman real-time...'
            : (isGuest ? 'Belum ada pengumuman dari HRD saat ini.' : 'Belum ada pengumuman kantor.');
        container.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">${msg}</p>`;
        return;
    }
    container.innerHTML = visibleAnnouncements.map(item => {
        const badgeColor = item.category.includes('Event') ? 'bg-amber-50 text-amber-700 border-amber-200' :
                           item.category.includes('Operasional') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                           'bg-brand-50 text-brand-700 border-brand-200';
        const canDel = canDeleteRecord(item.creatorEmail);
        const canEdit = canEditOwnedRecord(item.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreateAnnouncement);

        return `
            <div class="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white transition-colors">
                <div class="flex items-start justify-between gap-2 mb-1.5">
                    <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badgeColor}">${escHtml(item.category)}</span>
                    <div class="flex items-center gap-2">
                        <span class="text-[11px] text-slate-500">${escHtml(item.time)}</span>
                        ${canEdit ? `<button aria-label="Edit Pengumuman Milik Sendiri" onclick="openEditItemModal('announcement', '${escHtml(item.id)}')" title="Edit Pengumuman Milik Sendiri" class="jc-touch-btn text-slate-500 hover:text-brand-600 text-xs transition-colors"><i class="fa-solid fa-pen-to-square"></i></button>` : ''}
                        ${canDel ? `<button aria-label="Hapus Pengumuman" onclick="requestDeleteRecord('announcement', '${escHtml(item.id)}')" title="Hapus Pengumuman" class="jc-touch-btn text-slate-500 hover:text-rose-600 text-xs transition-colors"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                    </div>
                </div>
                <h3 class="font-bold text-slate-800 text-sm">${escHtml(item.title)}</h3>
                <p class="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">${escHtml(item.content)}</p>
                <p class="text-[11px] text-slate-500 mt-2.5 font-medium"><i class="fa-regular fa-user mr-1"></i>Diposting oleh: ${escHtml(item.author)}</p>
            </div>
        `;
    }).join('');
}

function handleAddAnnouncement(e) {
    e.preventDefault();
    const perms = ROLE_PERMISSIONS[currentUser.role];
    if (!perms.canCreateAnnouncement) {
        showToast('Anda tidak memiliki izin membuat pengumuman.', 'error');
        return;
    }
    const title = document.getElementById('ann-title').value.trim();
    const category = document.getElementById('ann-category').value;
    const content = document.getElementById('ann-content').value.trim();

    const newItem = {
        id: String(Date.now()),
        dateISO: todayStr,
        title,
        category,
        author: currentUser.name,
        creatorEmail: currentUser.email,
        creatorRole: currentUser.role,
        time: formatDateID(todayStr),
        content
    };
    announcements.unshift(newItem);

    if (IS_GAS_ENV) {
        runGas('saveAnnouncementToSheet', [newItem]);
    }

    e.target.reset();
    toggleModal('modal-announcement');
    renderAnnouncements();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast('Pengumuman baru berhasil diterbitkan!', 'success');
}

function renderJobVacancies() {
    const container = document.getElementById('job-vacancy-list');
    if (jobVacancies.length === 0) {
        const msg = !isInitialDataLoaded ? 'Memuat info lowongan real-time...' : 'Belum ada posisi lowongan terbuka saat ini.';
        container.innerHTML = `<p class="text-xs text-slate-500 text-center py-6">${msg}</p>`;
        return;
    }
    const fallbackHrdWa = (registeredUsers.find(u => u.role === 'HRD' && String(u.wa || '').trim()) || {}).wa || '';
    container.innerHTML = jobVacancies.map(job => {
        const canDel = canDeleteRecord(job.creatorEmail);
        const canEdit = canEditOwnedRecord(job.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreateJob);
        const waTarget = (job.waHrd && job.waHrd !== '6281234567811') ? job.waHrd : fallbackHrdWa;
        const waUrl = waTarget
            ? buildWaUrl(waTarget, `Halo HRD, saya ingin mereferensikan kandidat / bertanya terkait lowongan *${job.title}* (${job.dept}).`)
            : '';
        return `
            <div class="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/30 hover:bg-white transition-colors">
                <div class="flex items-start justify-between gap-2">
                    <div>
                        <span class="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">${escHtml(job.type)}</span>
                        <h3 class="font-bold text-slate-900 text-sm mt-1.5">${escHtml(job.title)}</h3>
                        <p class="text-[11px] font-semibold text-emerald-700">${escHtml(job.dept)}</p>
                    </div>
                    <div class="flex items-center gap-2">
                        ${canEdit ? `<button aria-label="Edit Loker Milik Sendiri" onclick="openEditItemModal('job', '${escHtml(job.id)}')" title="Edit Loker Milik Sendiri" class="jc-touch-btn text-slate-500 hover:text-emerald-700 text-xs"><i class="fa-solid fa-pen-to-square"></i></button>` : ''}
                        ${canDel ? `<button aria-label="Hapus Loker" onclick="requestDeleteRecord('job', '${escHtml(job.id)}')" title="Hapus Loker" class="jc-touch-btn text-slate-500 hover:text-rose-600 text-xs"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                    </div>
                </div>
                <p class="text-xs text-slate-600 mt-2 leading-relaxed whitespace-pre-line">${escHtml(job.desc)}</p>
                <div class="mt-3 pt-2.5 border-t border-emerald-100 flex items-center justify-between">
                    <span class="text-[11px] text-slate-500">PIC: ${escHtml(job.author)}</span>
                    ${waUrl ? `<a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800">
                        <i class="fa-brands fa-whatsapp"></i> Kirim Referral ke HRD
                    </a>` : `<span class="text-[11px] text-slate-500">Hubungi HRD untuk referral</span>`}
                </div>
            </div>
        `;
    }).join('');
}

function handleAddJobVacancy(e) {
    e.preventDefault();
    const perms = ROLE_PERMISSIONS[currentUser.role];
    if (!perms.canCreateJob) {
        showToast('Hanya HRD / Webmaster yang dapat mengisi lowongan pekerjaan.', 'error');
        return;
    }
    const hrdWaFallback = (registeredUsers.find(u => u.role === 'HRD' && String(u.wa || '').trim()) || {}).wa || '';
    const newJob = {
        id: String(Date.now()),
        dateISO: todayStr,
        title: document.getElementById('job-title').value.trim(),
        dept: document.getElementById('job-dept').value.trim(),
        type: document.getElementById('job-type').value,
        desc: document.getElementById('job-desc').value.trim(),
        author: currentUser.name,
        creatorEmail: currentUser.email,
        waHrd: currentUser.wa || hrdWaFallback
    };
    jobVacancies.unshift(newJob);

    if (IS_GAS_ENV) {
        runGas('saveJobVacancyToSheet', [newJob]);
    }

    e.target.reset();
    toggleModal('modal-job-vacancy');
    renderJobVacancies();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast('Info lowongan pekerjaan berhasil diposting!', 'success');
}

// --- 10. MODUL JOB TRACKER V.2.0 (ORDER DESAIN) ---
function populateDesignYearFilter() {
    const yearSelect = document.getElementById('filter-design-year');
    const monthSelect = document.getElementById('filter-design-month');
    const yearsSet = new Set([currentYearStr, '2025', '2024']);
    designOrders.forEach(o => {
        if (o.dateISO && o.dateISO.length >= 4) yearsSet.add(o.dateISO.substring(0, 4));
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    yearSelect.innerHTML = '<option value="ALL">Semua Tahun</option>' + 
        sortedYears.map(y => `<option value="${y}">${y}</option>`).join('');
    
    yearSelect.value = currentYearStr;
    const hasCurrentMonth = designOrders.some(o => o.dateISO && o.dateISO.startsWith(`${currentYearStr}-${currentMonthStr}`));
    monthSelect.value = hasCurrentMonth ? currentMonthStr : 'ALL';
}

function toggleUrgentFilter() {
    onlyUrgentFilter = !onlyUrgentFilter;
    updateUrgentFilterButtonUI();
    renderDesignTable();
}

function updateUrgentFilterButtonUI() {
    const btn = document.getElementById('btn-filter-urgent');
    if (onlyUrgentFilter) {
        btn.className = 'text-xs font-bold px-3 py-2 rounded-xl border border-rose-600 bg-rose-600 text-white shadow-sm transition-colors flex items-center gap-1.5';
    } else {
        btn.className = 'text-xs font-bold px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors flex items-center gap-1.5';
    }
}

function updateDesignRecapCards(ordersInPeriod, yearVal, monthVal) {
    const monthNames = {
        '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
        '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
        '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember'
    };

    let periodText = 'Semua Periode';
    if (yearVal !== 'ALL' && monthVal !== 'ALL') periodText = `${monthNames[monthVal]} ${yearVal}`;
    else if (yearVal !== 'ALL') periodText = `Tahun ${yearVal}`;
    else if (monthVal !== 'ALL') periodText = `Bulan ${monthNames[monthVal]}`;

    document.getElementById('recap-period-label').textContent = periodText;
    document.getElementById('recap-total').textContent = ordersInPeriod.length;
    document.getElementById('recap-antrean').textContent = ordersInPeriod.filter(o => o.status === 'Antrean' || o.status === 'Dikerjakan').length;
    document.getElementById('recap-pending').textContent = ordersInPeriod.filter(o => o.status === 'Pending').length;
    document.getElementById('recap-revisi').textContent = ordersInPeriod.filter(o => o.status === 'Revisi').length;
    document.getElementById('recap-selesai').textContent = ordersInPeriod.filter(o => o.status === 'Selesai').length;
}

const STATUS_STYLES = {
    design: {
        Antrean: 'bg-slate-100 text-slate-700 border-slate-200',
        Dikerjakan: 'bg-sky-50 text-sky-700 border-sky-200',
        Pending: 'bg-amber-50 text-amber-700 border-amber-200',
        Revisi: 'bg-purple-50 text-purple-700 border-purple-200',
        Selesai: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Cancel: 'bg-rose-50 text-rose-700 border-rose-200'
    },
    loan: {
        Booking: 'bg-slate-100 text-slate-700 border-slate-200',
        Disiapkan: 'bg-amber-50 text-amber-800 border-amber-200',
        'Sudah Siap': 'bg-sky-50 text-sky-800 border-sky-200',
        Diambil: 'bg-brand-50 text-brand-700 border-brand-200',
        'Selesai!': 'bg-emerald-50 text-emerald-800 border-emerald-200'
    },
    leaderAcc: {
        Menunggu: 'bg-amber-50 text-amber-800 border-amber-200',
        Ya: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        Cancel: 'bg-rose-50 text-rose-800 border-rose-200'
    },
    booking: {
        Terbooking: 'bg-brand-50 text-brand-700 border-brand-200',
        Terjadwal: 'bg-sky-50 text-sky-700 border-sky-200',
        Booked: 'bg-brand-50 text-brand-700 border-brand-200',
        Selesai: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Dibatalkan: 'bg-rose-50 text-rose-700 border-rose-200'
    }
};

let designCurrentPage = 1;
let designShowAll = false;
let lastDesignFilterKey = '';
const DESIGN_PAGE_SIZE = 50;

function changeDesignPage(delta) {
    designShowAll = false;
    designCurrentPage = Math.max(1, designCurrentPage + delta);
    renderDesignTable();
    const sec = document.getElementById('design-queue-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleDesignShowAll() {
    designShowAll = !designShowAll;
    designCurrentPage = 1;
    renderDesignTable();
}

function renderDesignTable() {
    const tbody = document.getElementById('design-orders-tbody');
    const yearFilter = document.getElementById('filter-design-year').value;
    const monthFilter = document.getElementById('filter-design-month').value;
    const storeFilter = document.getElementById('filter-design-store').value;
    const statusFilter = document.getElementById('filter-design-status').value;
    const searchEl = document.getElementById('filter-design-search');
    const searchQuery = searchEl ? searchEl.value.toLowerCase().trim() : '';
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;

    const filterKey = `${yearFilter}|${monthFilter}|${storeFilter}|${statusFilter}|${onlyUrgentFilter}|${searchQuery}`;
    if (filterKey !== lastDesignFilterKey) {
        lastDesignFilterKey = filterKey;
        designCurrentPage = 1;
        designShowAll = false;
    }

    const periodFiltered = designOrders.filter(o => {
        const oYear = o.dateISO ? o.dateISO.substring(0, 4) : '';
        const oMonth = o.dateISO ? o.dateISO.substring(5, 7) : '';
        const matchYear = yearFilter === 'ALL' || oYear === yearFilter;
        const matchMonth = monthFilter === 'ALL' || oMonth === monthFilter;
        return matchYear && matchMonth;
    });

    updateDesignRecapCards(periodFiltered, yearFilter, monthFilter);

    const filtered = periodFiltered.filter(o => {
        const matchStore = storeFilter === 'ALL' || o.stores.includes(storeFilter);
        const matchStatus = statusFilter === 'ALL' || o.status === statusFilter;
        const matchUrgent = !onlyUrgentFilter || o.isUrgent;
        const matchSearch = !searchQuery ||
            (o.id || '').toLowerCase().includes(searchQuery) ||
            (o.produk || '').toLowerCase().includes(searchQuery) ||
            (o.keterangan || '').toLowerCase().includes(searchQuery) ||
            (o.pic || '').toLowerCase().includes(searchQuery) ||
            (o.creatorName || '').toLowerCase().includes(searchQuery);
        return matchStore && matchStatus && matchUrgent && matchSearch;
    }).sort((a, b) => {
        const aActiveUrgent = a.isUrgent && a.status !== 'Selesai' && a.status !== 'Cancel';
        const bActiveUrgent = b.isUrgent && b.status !== 'Selesai' && b.status !== 'Cancel';
        if (aActiveUrgent && !bActiveUrgent) return -1;
        if (!aActiveUrgent && bActiveUrgent) return 1;
        return 0;
    });

    const pagBar = document.getElementById('design-pagination-bar');
    const mobileCardsEl = document.getElementById('design-mobile-cards');
    if (filtered.length === 0) {
        if (pagBar) pagBar.classList.add('hidden');
        const emptyText = !isInitialDataLoaded ? 'Memuat data real-time...' : 'Tidak ada order pada periode atau filter yang dipilih.';
        tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-xs text-slate-500">${emptyText}</td></tr>`;
        if (mobileCardsEl) mobileCardsEl.innerHTML = `<div class="py-10 px-4 text-center text-xs text-slate-500">${emptyText}</div>`;
        return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / DESIGN_PAGE_SIZE));
    if (designCurrentPage > totalPages) designCurrentPage = totalPages;
    const startIdx = designShowAll ? 0 : (designCurrentPage - 1) * DESIGN_PAGE_SIZE;
    const pageItems = designShowAll ? filtered : filtered.slice(startIdx, startIdx + DESIGN_PAGE_SIZE);

    if (pagBar) {
        pagBar.classList.toggle('hidden', filtered.length <= DESIGN_PAGE_SIZE);
        const infoEl = document.getElementById('design-pagination-info');
        const pageEl = document.getElementById('design-pagination-page');
        const prevBtn = document.getElementById('btn-design-prev-page');
        const nextBtn = document.getElementById('btn-design-next-page');
        const allBtn = document.getElementById('btn-design-show-all');
        if (infoEl) {
            infoEl.textContent = designShowAll
                ? `Menampilkan seluruh ${filtered.length} order`
                : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + DESIGN_PAGE_SIZE, filtered.length)} dari ${filtered.length} order`;
        }
        if (pageEl) pageEl.textContent = designShowAll ? 'Semua' : `${designCurrentPage} / ${totalPages}`;
        if (prevBtn) prevBtn.disabled = designShowAll || designCurrentPage <= 1;
        if (nextBtn) nextBtn.disabled = designShowAll || designCurrentPage >= totalPages;
        if (allBtn) allBtn.textContent = designShowAll ? 'Mode 50/Hal' : 'Semua';
    }

    tbody.innerHTML = pageItems.map(order => {
        const safeId = escHtml(order.id);
        const storeBadges = order.stores.map(s => {
            let cls = 'bg-slate-100 text-slate-700 border-slate-200';
            if (s === 'Godwin') cls = 'bg-brand-50 text-brand-700 border-brand-200';
            else if (s === 'Sidji') cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            else if (s === 'Gudang Trail') cls = 'bg-amber-50 text-amber-800 border-amber-200';
            else if (s === 'JSH') cls = 'bg-sky-50 text-sky-700 border-sky-200';
            else if (s === 'JC') cls = 'bg-rose-50 text-rose-700 border-rose-200';
            else if (s === 'JSH Speedshop') cls = 'bg-cyan-50 text-cyan-700 border-cyan-200';
            else if (s === 'Maxiclub') cls = 'bg-purple-50 text-purple-700 border-purple-200';
            return `<span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border ${cls} mr-1 mb-1">${escHtml(s)}</span>`;
        }).join('');

        const statusColor = STATUS_STYLES.design[order.status] || STATUS_STYLES.design.Antrean;

        const isLockedDone = order.status === 'Selesai';
        const isAccAllowed = perms.canAccOrder && isLockedDone && !order.accAdmin;
        const isActiveUrgent = order.isUrgent && order.status !== 'Selesai' && order.status !== 'Cancel';

        const rowHighlightClass = isActiveUrgent
            ? 'bg-rose-50/90 hover:bg-rose-100/70 border-l-4 border-l-rose-600'
            : (order.isUrgent ? 'bg-rose-50/30 hover:bg-slate-50/80 border-l-4 border-l-rose-300' : 'hover:bg-slate-50/80');

        const urgentBadgeHtml = order.isUrgent
            ? `<span class="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-600 text-white shadow-sm ${isActiveUrgent ? 'animate-pulse' : ''}"><i class="fa-solid fa-fire text-[11px]"></i> URGENT</span>`
            : '';

        const toggleUrgentBtn = (perms.canCreateOrder && !isLockedDone)
            ? `<button type="button" onclick="toggleOrderUrgent('${safeId}')" class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1.5 rounded border ${order.isUrgent ? 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100' : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'}">${order.isUrgent ? 'Set Normal' : '+ Urgent'}</button>`
            : '';

        const adminWaUrl = order.creatorWa
            ? buildWaUrl(order.creatorWa, `Halo ${order.creatorName}, saya ingin konfirmasi detail untuk Job Tracker *${order.id}* (${order.produk.split('\n')[0]}).`)
            : '';
        const adminWaBtn = adminWaUrl
            ? `<a href="${adminWaUrl}" target="_blank" class="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-md transition-colors"><i class="fa-brands fa-whatsapp text-emerald-600"></i> WA Admin</a>`
            : '';

        const designerWaNumber = lookupDesignerWa(order.pic);
        const lastRevNote = order.revisionLogs && order.revisionLogs.length > 0 ? order.revisionLogs[0].note : '';
        const designerWaUrl = designerWaNumber
            ? buildWaUrl(
                designerWaNumber,
                `Halo ${order.pic}, update untuk Job Tracker *${order.id}* (${order.produk.split('\n')[0]}) - Status: *${order.status}*.` +
                (lastRevNote ? `\nCatatan Revisi: "${lastRevNote}"` : '')
            )
            : '';
        const designerWaBtn = designerWaUrl
            ? `<a href="${designerWaUrl}" target="_blank" class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-md transition-colors"><i class="fa-brands fa-whatsapp text-emerald-600"></i> WA ${escHtml(order.pic.split(' ')[0])}</a>`
            : '';

        const revBadgeHtml = order.revisionCount > 0
            ? `<button type="button" onclick="openRevisionModal('${safeId}')" class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1.5 rounded-md bg-purple-100 text-purple-800 hover:bg-purple-200 transition-colors"><i class="fa-solid fa-rotate-left"></i> Rev ${order.revisionCount}x (Lihat)</button>`
            : '';

        const requestRevBtn = perms.canCreateOrder
            ? `<button type="button" onclick="openRevisionModal('${safeId}')" class="mt-1.5 ml-1 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1.5 rounded-md border border-purple-200 bg-white text-purple-700 hover:bg-purple-50 transition-colors"><i class="fa-solid fa-pen-to-square"></i> + Revisi</button>`
            : '';

        const canDel = canDeleteRecord(order.creatorEmail) && !isLockedDone;
        const picOptions = getDesignerOptionsForOrder(order.pic);
        const createdTimeHHMM = extractHHMM(order.startedAt);
        const completedTimeHHMM = extractHHMM(order.completedAt);
        const completedTimeHtml = (order.status === 'Selesai' && completedTimeHHMM)
            ? `<div title="Selesai pada: ${escHtml(formatTimestampShortID(order.completedAt))}" class="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md"><i class="fa-regular fa-clock"></i> ${escHtml(completedTimeHHMM)}</div>`
            : '';

        return `
            <tr class="${rowHighlightClass} transition-colors align-top">
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                        <span class="font-bold text-slate-900 text-xs">${safeId}</span>
                        ${urgentBadgeHtml}
                    </div>
                    <span class="block text-[11px] text-slate-500 mb-1.5">${escHtml(order.date)}${createdTimeHHMM ? ` <span class="font-semibold text-slate-700">&bull; ${escHtml(createdTimeHHMM)}</span>` : ''}</span>
                    <div class="p-2 rounded-lg bg-slate-100/80 border border-slate-200/70">
                        <p class="text-[11px] font-bold text-slate-800 leading-tight"><i class="fa-solid fa-user-pen text-brand-600 mr-1"></i>${escHtml(order.creatorName || '-')}</p>
                        ${order.creatorEmail ? `<p class="text-[11px] text-slate-500 truncate max-w-[155px]">${escHtml(order.creatorEmail)}</p>` : ''}
                        ${adminWaBtn}
                    </div>
                    ${toggleUrgentBtn}
                </td>
                <td class="py-3.5 px-4 max-w-xs">
                    <p class="font-bold ${isActiveUrgent ? 'text-rose-950' : 'text-slate-900'} text-xs sm:text-sm whitespace-pre-line">${escHtml(order.produk)}</p>
                    <span class="inline-block text-[11px] font-medium text-brand-600 mt-0.5">${escHtml(order.jenis)}</span>
                    ${order.keterangan ? `<p class="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">${escHtml(order.keterangan)}</p>` : ''}
                    <div class="flex flex-wrap items-center gap-3 mt-1.5">
                        ${order.link ? `<a href="${escHtml(order.link)}" target="_blank" class="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"><i class="fa-solid fa-folder-open"></i> Bahan</a>` : ''}
                        ${order.resultLink ? `<a href="${escHtml(order.resultLink)}" target="_blank" class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline"><i class="fa-solid fa-image"></i> Hasil Jadi</a>` : ''}
                        ${(perms.canEditDesignProgress && !isLockedDone) ? `<button type="button" onclick="attachDesignResult('${safeId}')" class="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-600"><i class="fa-solid fa-link"></i> ${order.resultLink ? 'Ubah Link Hasil' : 'Lampirkan Hasil'}</button>` : ''}
                    </div>
                </td>
                <td class="py-3.5 px-4 max-w-[180px]">
                    <div class="flex flex-wrap">${storeBadges}</div>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    ${renderDeadlineCellHtml(order.deadline, isActiveUrgent)}
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <select onchange="updateOrderPic('${safeId}', this.value)" ${(!perms.canEditDesignProgress || isLockedDone) ? 'disabled' : ''} title="${isLockedDone ? 'Order sudah Selesai (Read-Only)' : ''}" class="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed block">
                        ${picOptions.map(d => `<option value="${escHtml(d)}" ${order.pic === d ? 'selected' : ''}>${escHtml(d)}</option>`).join('')}
                    </select>
                    ${designerWaBtn}
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <select onchange="updateOrderStatus('${safeId}', this.value)" ${(!perms.canEditDesignProgress || isLockedDone) ? 'disabled' : ''} title="${isLockedDone ? 'Order sudah Selesai (Read-Only kecuali Revisi & ACC)' : ''}" class="text-xs font-semibold border rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-75 disabled:cursor-not-allowed block ${statusColor}">
                        <option value="Antrean" ${order.status === 'Antrean' ? 'selected' : ''}>Antrean</option>
                        <option value="Dikerjakan" ${order.status === 'Dikerjakan' ? 'selected' : ''}>Dikerjakan</option>
                        <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="Revisi" ${order.status === 'Revisi' ? 'selected' : ''}>Revisi</option>
                        <option value="Selesai" ${order.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                        <option value="Cancel" ${order.status === 'Cancel' ? 'selected' : ''}>Cancel</option>
                    </select>
                    ${completedTimeHtml}
                    <div class="flex flex-wrap items-center">
                        ${revBadgeHtml}
                        ${requestRevBtn}
                    </div>
                </td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    <label class="inline-flex flex-col items-center ${isAccAllowed ? 'cursor-pointer' : 'cursor-not-allowed'}">
                        <input type="checkbox" ${order.accAdmin ? 'checked' : ''} ${!isAccAllowed ? 'disabled' : ''} onchange="toggleOrderAcc('${safeId}', this.checked)" class="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 disabled:opacity-40">
                        <span class="text-[11px] font-semibold mt-1 ${order.accAdmin ? 'text-emerald-600' : 'text-slate-500'}">
                            ${order.accAdmin ? 'Approved' : (order.status === 'Selesai' ? 'Menunggu ACC' : 'Belum Selesai')}
                        </span>
                    </label>
                </td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    ${canDel ? `<button aria-label="Hapus Order" onclick="requestDeleteRecord('design', '${safeId}')" title="Hapus Order" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"><i class="fa-solid fa-trash-can"></i></button>` : (isLockedDone ? '<span title="Order sudah Selesai (Read-Only)" class="text-slate-500 text-xs"><i class="fa-solid fa-lock"></i></span>' : '<span class="text-[11px] text-slate-500">-</span>')}
                </td>
            </tr>
        `;
    }).join('');

    if (mobileCardsEl) {
        mobileCardsEl.innerHTML = pageItems.map(order => {
            const safeId = escHtml(order.id);
            const isLockedDone = order.status === 'Selesai';
            const isAccAllowed = perms.canAccOrder && isLockedDone && !order.accAdmin;
            const isActiveUrgent = order.isUrgent && order.status !== 'Selesai' && order.status !== 'Cancel';
            const statusColor = STATUS_STYLES.design[order.status] || STATUS_STYLES.design.Antrean;
            const picOptions = getDesignerOptionsForOrder(order.pic);
            const createdTimeHHMM = extractHHMM(order.startedAt);
            const completedTimeHHMM = extractHHMM(order.completedAt);
            const canDel = canDeleteRecord(order.creatorEmail) && !isLockedDone;
            const storeBadges = order.stores.map(s => `<span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border bg-brand-50 text-brand-700 border-brand-200">${escHtml(s)}</span>`).join('');
            const cardBg = isActiveUrgent ? 'bg-rose-50/70' : (isLockedDone ? 'bg-emerald-50/20' : 'bg-white');

            return `
                <article class="p-4 space-y-3 ${cardBg}">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="font-extrabold text-slate-900 text-xs">${safeId}</span>
                                ${order.isUrgent ? '<span class="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white"><i class="fa-solid fa-fire"></i> URGENT</span>' : ''}
                                <span class="text-[11px] text-slate-500">${escHtml(order.date)}${createdTimeHHMM ? ` &bull; ${escHtml(createdTimeHHMM)}` : ''}</span>
                            </div>
                            <p class="font-bold text-slate-900 text-sm mt-1 whitespace-pre-line">${escHtml(order.produk)}</p>
                            <p class="text-[11px] font-medium text-brand-600">${escHtml(order.jenis)} &bull; Oleh ${escHtml(order.creatorName || '-')}</p>
                        </div>
                        ${canDel ? `<button type="button" aria-label="Hapus Order" onclick="requestDeleteRecord('design', '${safeId}')" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600 rounded-lg shrink-0"><i class="fa-solid fa-trash-can"></i></button>` : (isLockedDone ? '<span class="text-slate-500 p-1 shrink-0" title="Read-Only"><i class="fa-solid fa-lock text-xs"></i></span>' : '')}
                    </div>

                    ${order.keterangan ? `<p class="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 whitespace-pre-line">${escHtml(order.keterangan)}</p>` : ''}

                    <div class="flex flex-wrap items-center gap-1.5">
                        ${storeBadges}
                        <span class="ml-auto text-[11px] font-semibold text-slate-600"><i class="fa-regular fa-calendar mr-1"></i>${escHtml(order.deadline || '-')}</span>
                    </div>

                    <div class="grid grid-cols-2 gap-2">
                        <div>
                            <span class="block text-[11px] font-bold text-slate-500 mb-1">PIC Desainer</span>
                            <select aria-label="PIC Desainer ${safeId}" onchange="updateOrderPic('${safeId}', this.value)" ${(!perms.canEditDesignProgress || isLockedDone) ? 'disabled' : ''} class="w-full text-xs font-medium border border-slate-200 rounded-xl px-2.5 py-2 bg-white text-slate-700 disabled:bg-slate-100 disabled:text-slate-500">
                                ${picOptions.map(d => `<option value="${escHtml(d)}" ${order.pic === d ? 'selected' : ''}>${escHtml(d)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <span class="block text-[11px] font-bold text-slate-500 mb-1">Status${(order.status === 'Selesai' && completedTimeHHMM) ? ` (${escHtml(completedTimeHHMM)})` : ''}</span>
                            <select aria-label="Status Order ${safeId}" onchange="updateOrderStatus('${safeId}', this.value)" ${(!perms.canEditDesignProgress || isLockedDone) ? 'disabled' : ''} class="w-full text-xs font-semibold border rounded-xl px-2.5 py-2 disabled:opacity-75 ${statusColor}">
                                <option value="Antrean" ${order.status === 'Antrean' ? 'selected' : ''}>Antrean</option>
                                <option value="Dikerjakan" ${order.status === 'Dikerjakan' ? 'selected' : ''}>Dikerjakan</option>
                                <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                                <option value="Revisi" ${order.status === 'Revisi' ? 'selected' : ''}>Revisi</option>
                                <option value="Selesai" ${order.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                                <option value="Cancel" ${order.status === 'Cancel' ? 'selected' : ''}>Cancel</option>
                            </select>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div class="flex flex-wrap items-center gap-2">
                            ${order.link ? `<a href="${escHtml(order.link)}" target="_blank" class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 px-2.5 py-1.5 rounded-lg bg-brand-50"><i class="fa-solid fa-folder-open"></i> Bahan</a>` : ''}
                            ${order.resultLink ? `<a href="${escHtml(order.resultLink)}" target="_blank" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 px-2.5 py-1.5 rounded-lg bg-emerald-50"><i class="fa-solid fa-image"></i> Hasil</a>` : ''}
                            ${(perms.canEditDesignProgress && !isLockedDone) ? `<button type="button" onclick="attachDesignResult('${safeId}')" class="jc-touch-btn inline-flex items-center gap-1 text-xs font-semibold text-slate-700 px-2.5 py-1.5 rounded-lg bg-slate-100"><i class="fa-solid fa-link"></i> Hasil</button>` : ''}
                            ${(order.revisionCount > 0 || perms.canCreateOrder) ? `<button type="button" onclick="openRevisionModal('${safeId}')" class="jc-touch-btn inline-flex items-center gap-1 text-xs font-bold text-purple-700 px-2.5 py-1.5 rounded-lg bg-purple-50 border border-purple-200"><i class="fa-solid fa-rotate-left"></i> ${order.revisionCount > 0 ? `Rev ${order.revisionCount}x` : '+ Revisi'}</button>` : ''}
                        </div>
                        <label class="inline-flex items-center gap-2 text-xs font-bold ${order.accAdmin ? 'text-emerald-700' : 'text-slate-600'} ${isAccAllowed ? 'cursor-pointer' : 'opacity-60'}">
                            <input type="checkbox" ${order.accAdmin ? 'checked' : ''} ${!isAccAllowed ? 'disabled' : ''} onchange="toggleOrderAcc('${safeId}', this.checked)" class="w-4 h-4 rounded text-emerald-600">
                            <span>${order.accAdmin ? 'ACC ✓' : 'ACC'}</span>
                        </label>
                    </div>
                </article>
            `;
        }).join('');
    }
}

function handleAddDesignOrder(e) {
    e.preventDefault();
    const perms = ROLE_PERMISSIONS[currentUser.role];
    if (!perms.canCreateOrder) {
        showToast('Akses ditolak: Anda tidak memiliki wewenang membuat order.', 'error');
        return;
    }

    const produk = document.getElementById('order-product').value.trim();
    const jenis = document.getElementById('order-type').value;
    const deadlineRaw = document.getElementById('order-deadline').value;
    const deadlineTimeEl = document.getElementById('order-deadline-time');
    const deadlineTimeRaw = deadlineTimeEl ? deadlineTimeEl.value.trim() : '';
    const keterangan = document.getElementById('order-notes').value.trim();
    const link = document.getElementById('order-link').value.trim();
    const isUrgent = document.getElementById('order-urgent').checked;

    const checkedStores = Array.from(document.querySelectorAll('input[name="order_stores"]:checked')).map(cb => cb.value);
    if (checkedStores.length === 0) {
        showToast('Pilih minimal 1 toko marketplace!', 'error');
        return;
    }

    const newId = 'ORD-' + String(designOrders.length + 1).padStart(4, '0');
    const formattedDeadline = formatShortDeadlineID(deadlineRaw, deadlineTimeRaw);
    const newOrder = {
        id: newId,
        dateISO: todayStr,
        date: formatDateID(todayStr),
        creatorName: currentUser.name,
        creatorEmail: currentUser.email,
        creatorWa: currentUser.wa || '',
        produk,
        jenis,
        stores: checkedStores,
        deadline: formattedDeadline,
        link,
        resultLink: '',
        keterangan,
        pic: 'Belum Ditugaskan',
        status: 'Antrean',
        accAdmin: false,
        isUrgent,
        revisionCount: 0,
        revisionLogs: [],
        startedAt: getNowTimestampISO(),
        completedAt: ''
    };
    designOrders.unshift(newOrder);

    if (IS_GAS_ENV) {
        runGas('saveNewDesignOrderToSheet', [newOrder], res => {
            if (res && res.success && res.id) {
                newOrder.id = res.id;
                renderDesignTable();
                renderDesignerEvaluation();
                renderWebmasterHistory();
            }
        });
    }

    e.target.reset();
    document.getElementById('order-deadline').value = tomorrowStr;
    populateDesignYearFilter();
    populateDesignerEvalFilters(false);
    populateWebmasterHistoryYears();
    renderDesignTable();
    renderDesignerEvaluation();
    renderWebmasterHistory();
    updateDashboardStats();

    triggerDesignerDeviceAlert(
        isUrgent ? `🔥 URGENT Job Tracker (${newId})` : `🎨 Order Desain Baru (${newId})`,
        `${produk} (${checkedStores.join(', ')}) oleh ${currentUser.name}`,
        isUrgent
    );

    showToast(isUrgent ? `Order URGENT ${newId} dikirim & notifikasi perangkat dipicu!` : `Order ${newId} berhasil dikirim ke tim desain!`, isUrgent ? 'error' : 'success');
}

function openRevisionModal(orderId) {
    const order = designOrders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('rev-order-id').value = orderId;
    document.getElementById('rev-modal-subtitle').textContent = `${order.id} • ${order.produk}`;
    document.getElementById('rev-note-input').value = '';

    const perms = ROLE_PERMISSIONS[currentUser.role];
    document.getElementById('form-submit-revision').classList.toggle('hidden', !perms.canCreateOrder);

    const historyContainer = document.getElementById('rev-history-list');
    if (!order.revisionLogs || order.revisionLogs.length === 0) {
        historyContainer.innerHTML = '<p class="text-xs text-slate-500 italic bg-slate-50 p-3 rounded-xl border border-slate-200/60">Belum ada catatan revisi untuk order ini.</p>';
    } else {
        historyContainer.innerHTML = order.revisionLogs.map(log => `
            <div class="p-3 rounded-xl bg-purple-50/70 border border-purple-200/80">
                <div class="flex items-center justify-between text-[11px] font-bold text-purple-900 mb-1">
                    <span>Putaran Revisi #${log.round} • ${escHtml(log.by)}</span>
                    <span class="text-purple-600 font-normal">${escHtml(log.time)}</span>
                </div>
                <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-line">${escHtml(log.note)}</p>
            </div>
        `).join('');
    }

    toggleModal('modal-revision');
}

function handleSaveRevision(e) {
    e.preventDefault();
    const orderId = document.getElementById('rev-order-id').value;
    const note = document.getElementById('rev-note-input').value.trim();
    const order = designOrders.find(o => o.id === orderId);
    if (!order || !note) return;

    order.revisionCount = (order.revisionCount || 0) + 1;
    order.status = 'Revisi';
    order.accAdmin = false;
    order.completedAt = '';
    if (!order.revisionLogs) order.revisionLogs = [];
    order.revisionLogs.unshift({
        round: order.revisionCount,
        by: currentUser.name,
        time: formatDateID(todayStr),
        note
    });

    if (IS_GAS_ENV) {
        runGas('updateDesignOrderFields', [orderId, {
            Status: 'Revisi',
            ACC_Admin: false,
            Waktu_Selesai: '',
            Jumlah_Revisi: order.revisionCount,
            Log_Revisi_JSON: JSON.stringify(order.revisionLogs)
        }]);
    }

    toggleModal('modal-revision');
    renderDesignTable();
    renderDesignerEvaluation();
    updateDashboardStats();
    triggerDesignerDeviceAlert(`🔄 Revisi Desain #${order.revisionCount} (${order.id})`, `${order.produk}: ${note}`, order.isUrgent);
    showToast(`Revisi #${order.revisionCount} tersimpan & notifikasi dikirim ke tim desain!`, 'info');
}

function toggleOrderUrgent(orderId) {
    if (!ROLE_PERMISSIONS[currentUser.role].canCreateOrder) return;
    const order = designOrders.find(o => o.id === orderId);
    if (!order) return;
    if (order.status === 'Selesai') {
        showToast('Order yang sudah Selesai bersifat Read-Only (kecuali Revisi & ACC).', 'info');
        return;
    }
    order.isUrgent = !order.isUrgent;
    if (IS_GAS_ENV) {
        runGas('updateDesignOrderFields', [orderId, { Is_Urgent: order.isUrgent }]);
    }
    renderDesignTable();
    updateDashboardStats();
    showToast(order.isUrgent ? `Order ${orderId} ditandai URGENT!` : `Prioritas ${orderId} dikembalikan ke Normal.`, order.isUrgent ? 'error' : 'info');
}

function updateOrderPic(orderId, newPic) {
    if (!ROLE_PERMISSIONS[currentUser.role].canEditDesignProgress) return;
    const order = designOrders.find(o => o.id === orderId);
    if (!order) return;
    if (order.status === 'Selesai') {
        showToast('Order yang sudah Selesai bersifat Read-Only.', 'info');
        renderDesignTable();
        return;
    }
    order.pic = newPic;
    const updates = { PIC: newPic };
    let statusChangedTo = '';

    const hasAssignedPic = Boolean(newPic && newPic !== 'Belum Ditugaskan');
    if (hasAssignedPic && (order.status === 'Antrean' || order.status === 'Pending')) {
        order.status = 'Dikerjakan';
        updates.Status = 'Dikerjakan';
        statusChangedTo = 'Dikerjakan';
        if (!order.startedAt) {
            order.startedAt = getNowTimestampISO();
            updates.Waktu_Mulai = order.startedAt;
        }
    } else if (!hasAssignedPic && order.status === 'Dikerjakan') {
        order.status = 'Antrean';
        updates.Status = 'Antrean';
        statusChangedTo = 'Antrean';
    }

    if (IS_GAS_ENV) {
        runGas('updateDesignOrderFields', [orderId, updates]);
    }
    renderDesignTable();
    populateDesignerEvalFilters(false);
    renderDesignerEvaluation();
    updateDashboardStats();
    showToast(
        statusChangedTo
            ? `PIC Desainer ${orderId} diubah ke ${newPic} • Status otomatis: ${statusChangedTo}`
            : `PIC Desainer ${orderId} diubah ke ${newPic}`,
        'info'
    );
}

function updateOrderStatus(orderId, newStatus) {
    if (!ROLE_PERMISSIONS[currentUser.role].canEditDesignProgress) return;
    const order = designOrders.find(o => o.id === orderId);
    if (!order) return;
    if (order.status === 'Selesai') {
        showToast('Order yang sudah Selesai terkunci (ajukan Revisi jika perlu perbaikan).', 'info');
        renderDesignTable();
        return;
    }
    order.status = newStatus;
    const updates = { Status: newStatus };
    if (!order.startedAt) {
        order.startedAt = getNowTimestampISO();
        updates.Waktu_Mulai = order.startedAt;
    }
    if (newStatus === 'Selesai') {
        order.completedAt = getNowTimestampISO();
        updates.Waktu_Selesai = order.completedAt;
    } else {
        order.accAdmin = false;
        order.completedAt = '';
        updates.ACC_Admin = false;
        updates.Waktu_Selesai = '';
    }
    if (IS_GAS_ENV) {
        runGas('updateDesignOrderFields', [orderId, updates]);
    }
    renderDesignTable();
    renderDesignerEvaluation();
    updateDashboardStats();
    showToast(`Status ${orderId} diperbarui menjadi ${newStatus}`, 'info');
}

function toggleOrderAcc(orderId, isChecked) {
    if (!ROLE_PERMISSIONS[currentUser.role].canAccOrder) return;
    const order = designOrders.find(o => o.id === orderId);
    if (!order) return;
    if (order.status !== 'Selesai' || order.accAdmin) {
        renderDesignTable();
        return;
    }
    order.accAdmin = Boolean(isChecked);
    if (IS_GAS_ENV) {
        runGas('updateDesignOrderFields', [orderId, { ACC_Admin: order.accAdmin }]);
    }
    renderDesignTable();
    showToast(order.accAdmin ? `Order ${orderId} telah di-ACC!` : `ACC untuk ${orderId} dibatalkan.`, order.accAdmin ? 'success' : 'info');
}

function attachDesignResult(orderId) {
    if (!ROLE_PERMISSIONS[currentUser.role].canEditDesignProgress) return;
    const order = designOrders.find(o => o.id === orderId);
    if (!order) return;
    if (order.status === 'Selesai') {
        showToast('Order yang sudah Selesai bersifat Read-Only.', 'info');
        return;
    }
    const inputUrl = window.prompt('Masukkan URL Google Drive / link hasil desain:', order.resultLink || 'https://drive.google.com/');
    if (inputUrl === null) return;
    order.resultLink = inputUrl.trim();
    if (IS_GAS_ENV) {
        runGas('updateDesignOrderFields', [orderId, { Link_Hasil: order.resultLink }]);
    }
    renderDesignTable();
    showToast(order.resultLink ? `Link hasil desain berhasil dilampirkan pada ${orderId}!` : `Link hasil desain pada ${orderId} dikosongkan.`, 'success');
}

// --- 10B. EVALUASI KINERJA STAFF DESAIN (KEPALA DIVISI DESAIN & WEBMASTER) ---
let evalFilterInitialized = false;

function populateDesignerEvalFilters(resetToLatest = false) {
    const yearSel = document.getElementById('eval-filter-year');
    const monthSel = document.getElementById('eval-filter-month');
    const staffSel = document.getElementById('eval-filter-staff');
    if (!yearSel || !monthSel || !staffSel) return;

    const prevYear = yearSel.value || 'ALL';
    const prevStaff = staffSel.value || 'ALL';

    const yearsSet = new Set([currentYearStr, '2025', '2024']);
    const yearMonths = [];
    const staffSet = new Set();

    designOrders.forEach(o => {
        if (o.dateISO && /^\d{4}-\d{2}/.test(o.dateISO)) {
            yearsSet.add(o.dateISO.substring(0, 4));
            yearMonths.push(o.dateISO.substring(0, 7));
        }
        const picName = (o.pic || 'Belum Ditugaskan').trim();
        if (picName) staffSet.add(picName);
    });
    registeredUsers.forEach(u => {
        if (u.role === 'DESIGNER' && u.name) staffSet.add(u.name.trim());
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    yearSel.innerHTML = '<option value="ALL">Semua Tahun</option>' +
        sortedYears.map(y => `<option value="${y}">${y}</option>`).join('');

    const sortedStaff = Array.from(staffSet).sort((a, b) => a.localeCompare(b));
    staffSel.innerHTML = '<option value="ALL">Semua Staff Desain</option>' +
        sortedStaff.map(s => `<option value="${escHtml(s)}">${escHtml(s)}</option>`).join('');

    if (!evalFilterInitialized || resetToLatest) {
        let latestYear = currentYearStr;
        let latestMonth = currentMonthStr;
        if (yearMonths.length > 0) {
            yearMonths.sort((a, b) => b.localeCompare(a));
            latestYear = yearMonths[0].substring(0, 4);
            latestMonth = yearMonths[0].substring(5, 7);
        }
        yearSel.value = latestYear;
        monthSel.value = latestMonth;
        staffSel.value = 'ALL';
        evalFilterInitialized = true;
    } else {
        yearSel.value = prevYear;
        staffSel.value = sortedStaff.includes(prevStaff) ? prevStaff : 'ALL';
    }
}

function renderDesignerEvaluation() {
    const section = document.getElementById('designer-eval-section');
    if (!section) return;
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    if (!perms.canViewDesignerEval) return;

    const yearVal = document.getElementById('eval-filter-year').value;
    const monthVal = document.getElementById('eval-filter-month').value;
    const staffVal = document.getElementById('eval-filter-staff').value;

    const monthNames = {
        '01': 'Januari', '02': 'Februari', '03': 'Maret', '04': 'April',
        '05': 'Mei', '06': 'Juni', '07': 'Juli', '08': 'Agustus',
        '09': 'September', '10': 'Oktober', '11': 'November', '12': 'Desember'
    };
    let periodLabel = 'Semua Periode (Ongoing)';
    if (yearVal !== 'ALL' && monthVal !== 'ALL') periodLabel = `${monthNames[monthVal]} ${yearVal}`;
    else if (yearVal !== 'ALL') periodLabel = `Tahun ${yearVal} (Ongoing)`;
    else if (monthVal !== 'ALL') periodLabel = `Bulan ${monthNames[monthVal]}`;

    const filtered = designOrders.filter(o => {
        const oYear = o.dateISO ? o.dateISO.substring(0, 4) : '';
        const oMonth = o.dateISO ? o.dateISO.substring(5, 7) : '';
        const picName = (o.pic || 'Belum Ditugaskan').trim();
        const matchYear = yearVal === 'ALL' || oYear === yearVal;
        const matchMonth = monthVal === 'ALL' || oMonth === monthVal;
        const matchStaff = staffVal === 'ALL' || picName === staffVal;
        return matchYear && matchMonth && matchStaff;
    });

    // 1. Hitung KPI Utama
    const totalCount = filtered.length;
    const doneOrders = filtered.filter(o => o.status === 'Selesai');
    const unfinishedOrders = filtered.filter(o => o.status !== 'Selesai');
    const completionPct = totalCount > 0 ? Math.round((doneOrders.length / totalCount) * 100) : 0;

    const measuredDurations = [];
    filtered.forEach(o => {
        const info = computeJobDurationInfo(o);
        if (info.isMeasured && info.minutes != null) measuredDurations.push(info.minutes);
    });
    const overallAvg = measuredDurations.length > 0
        ? formatMinutesID(measuredDurations.reduce((a, b) => a + b, 0) / measuredDurations.length)
        : '-';

    document.getElementById('eval-kpi-total').textContent = totalCount;
    document.getElementById('eval-kpi-period-note').textContent = periodLabel;
    document.getElementById('eval-kpi-done').textContent = doneOrders.length;
    document.getElementById('eval-kpi-rate').textContent = `${completionPct}% tingkat selesai`;
    document.getElementById('eval-kpi-avg-time').textContent = overallAvg;
    document.getElementById('eval-kpi-open').textContent = unfinishedOrders.length;
    document.getElementById('eval-unfinished-count-badge').textContent = `${unfinishedOrders.length} Job`;
    const subtabBadge = document.getElementById('subtab-eval-open-badge');
    if (subtabBadge) subtabBadge.textContent = unfinishedOrders.length;

    // 2. Rekapitulasi per Staff Desain
    const staffMap = {};
    filtered.forEach(o => {
        const pic = (o.pic || 'Belum Ditugaskan').trim();
        if (!staffMap[pic]) {
            staffMap[pic] = { pic, total: 0, selesai: 0, antrean: 0, pending: 0, revisi: 0, cancel: 0, durations: [] };
        }
        const rec = staffMap[pic];
        rec.total++;
        if (o.status === 'Selesai') rec.selesai++;
        else if (o.status === 'Pending') rec.pending++;
        else if (o.status === 'Revisi') rec.revisi++;
        else if (o.status === 'Cancel') rec.cancel++;
        else rec.antrean++;

        const dInfo = computeJobDurationInfo(o);
        if (dInfo.isMeasured && dInfo.minutes != null) rec.durations.push(dInfo.minutes);
    });

    const staffRows = Object.values(staffMap).sort((a, b) => b.total - a.total);
    const recapTbody = document.getElementById('eval-staff-recap-tbody');
    if (staffRows.length === 0) {
        recapTbody.innerHTML = '<tr><td colspan="9" class="py-8 text-center text-slate-500">Belum ada data job pada periode ini.</td></tr>';
    } else {
        recapTbody.innerHTML = staffRows.map(r => {
            const pct = r.total > 0 ? Math.round((r.selesai / r.total) * 100) : 0;
            const avgStr = r.durations.length > 0
                ? `${formatMinutesID(r.durations.reduce((a, b) => a + b, 0) / r.durations.length)} (${r.durations.length} job)`
                : 'Belum ada jam selesai';
            return `
                <tr class="hover:bg-slate-50/80">
                    <td class="py-3 px-3.5 font-bold text-slate-900">${escHtml(r.pic)}</td>
                    <td class="py-3 px-3 text-center font-extrabold text-slate-900">${r.total}</td>
                    <td class="py-3 px-3 text-center font-bold text-emerald-700 bg-emerald-50/40">${r.selesai}</td>
                    <td class="py-3 px-3 text-center font-semibold text-slate-600">${r.antrean}</td>
                    <td class="py-3 px-3 text-center font-bold text-amber-700 bg-amber-50/40">${r.pending}</td>
                    <td class="py-3 px-3 text-center font-bold text-purple-700 bg-purple-50/40">${r.revisi}</td>
                    <td class="py-3 px-3 text-center font-bold text-rose-700 bg-rose-50/40">${r.cancel}</td>
                    <td class="py-3 px-3 text-center">
                        <span class="inline-block px-2 py-0.5 rounded-md font-bold ${pct >= 80 ? 'bg-emerald-100 text-emerald-800' : (pct >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800')}">${pct}%</span>
                    </td>
                    <td class="py-3 px-3.5 font-semibold text-brand-700">${escHtml(avgStr)}</td>
                </tr>
            `;
        }).join('');
    }

    // 3. Tabel Rincian Waktu Pengerjaan Setiap Job
    const durTbody = document.getElementById('eval-duration-tbody');
    if (filtered.length === 0) {
        durTbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-500">Tidak ada job pada periode ini.</td></tr>';
    } else {
        durTbody.innerHTML = filtered.map(o => {
            const dInfo = computeJobDurationInfo(o);
            const startDisplay = o.startedAt ? formatTimestampShortID(o.startedAt) : (o.date || '-');
            const endDisplay = o.completedAt ? formatTimestampShortID(o.completedAt) : (o.status === 'Selesai' ? 'Tercatat Selesai' : '-');
            let stCls = 'bg-slate-100 text-slate-700';
            if (o.status === 'Selesai') stCls = 'bg-emerald-100 text-emerald-800';
            else if (o.status === 'Dikerjakan') stCls = 'bg-sky-100 text-sky-800';
            else if (o.status === 'Pending') stCls = 'bg-amber-100 text-amber-800';
            else if (o.status === 'Revisi') stCls = 'bg-purple-100 text-purple-800';
            else if (o.status === 'Cancel') stCls = 'bg-rose-100 text-rose-800';
            return `
                <tr class="hover:bg-slate-50/80 align-top">
                    <td class="py-2.5 px-3.5 whitespace-nowrap">
                        <span class="font-bold text-slate-900 block">${escHtml(o.id)}</span>
                        <span class="text-[11px] text-slate-500">${escHtml(o.date)}</span>
                    </td>
                    <td class="py-2.5 px-3.5 max-w-xs">
                        <p class="font-semibold text-slate-900 whitespace-pre-line">${escHtml(o.produk)}</p>
                        <p class="text-[11px] text-slate-500 mt-0.5">${escHtml((o.stores || []).join(', '))}</p>
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-700">${escHtml(o.pic || 'Belum Ditugaskan')}</td>
                    <td class="py-2.5 px-3 whitespace-nowrap text-slate-600">${escHtml(startDisplay)}</td>
                    <td class="py-2.5 px-3 whitespace-nowrap text-slate-600">${escHtml(endDisplay)}</td>
                    <td class="py-2.5 px-3 whitespace-nowrap font-bold ${dInfo.isMeasured ? 'text-brand-700' : 'text-slate-500'}">${escHtml(dInfo.label)}</td>
                    <td class="py-2.5 px-3 text-center whitespace-nowrap">
                        <span class="inline-block px-2 py-0.5 rounded-md font-bold text-[11px] ${stCls}">${escHtml(o.status)}</span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // 4. Tabel Khusus Job Tidak Selesai, Pending, Revisi, atau Cancel
    const unfTbody = document.getElementById('eval-unfinished-tbody');
    if (unfinishedOrders.length === 0) {
        unfTbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-emerald-600 font-semibold"><i class="fa-solid fa-circle-check mr-1"></i>Semua job pada periode ini berstatus Selesai!</td></tr>';
    } else {
        unfTbody.innerHTML = unfinishedOrders.map(o => {
            const dInfo = computeJobDurationInfo(o);
            let stCls = 'bg-slate-100 text-slate-700';
            if (o.status === 'Pending') stCls = 'bg-amber-100 text-amber-800';
            else if (o.status === 'Revisi') stCls = 'bg-purple-100 text-purple-800';
            else if (o.status === 'Cancel') stCls = 'bg-rose-100 text-rose-800';
            return `
                <tr class="hover:bg-rose-50/40 align-top">
                    <td class="py-2.5 px-3.5 whitespace-nowrap">
                        <span class="font-bold text-slate-900 block">${escHtml(o.id)}</span>
                        <span class="text-[11px] text-slate-500">${escHtml(o.date)}</span>
                    </td>
                    <td class="py-2.5 px-3.5 max-w-sm">
                        <p class="font-bold text-slate-900 whitespace-pre-line">${escHtml(o.produk)}</p>
                        ${o.keterangan ? `<p class="text-[11px] text-slate-600 mt-0.5 whitespace-pre-line">${escHtml(o.keterangan)}</p>` : ''}
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-700">${escHtml(o.pic || 'Belum Ditugaskan')}</td>
                    <td class="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-700">${escHtml(formatShortDeadlineID(o.deadline))}</td>
                    <td class="py-2.5 px-3 whitespace-nowrap font-bold text-rose-700">${escHtml(dInfo.label)}</td>
                    <td class="py-2.5 px-3 text-center whitespace-nowrap">
                        <span class="inline-block px-2 py-0.5 rounded-md font-bold text-[11px] ${stCls}">${escHtml(o.status)}</span>
                    </td>
                </tr>
            `;
        }).join('');
    }
}

function printDesignerEvalReport() {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    if (!perms.canViewDesignerEval) {
        showToast('Khusus Kepala Divisi Desain / Webmaster untuk mencetak laporan evaluasi.', 'error');
        return;
    }

    const yearVal = document.getElementById('eval-filter-year').value;
    const monthSel = document.getElementById('eval-filter-month');
    const monthVal = monthSel.value;
    const staffSel = document.getElementById('eval-filter-staff');

    let periodLabel = 'Semua Periode (Ongoing)';
    if (yearVal !== 'ALL' && monthVal !== 'ALL') periodLabel = `${monthSel.options[monthSel.selectedIndex].text} ${yearVal}`;
    else if (yearVal !== 'ALL') periodLabel = `Tahun ${yearVal} (Ongoing)`;
    else if (monthVal !== 'ALL') periodLabel = `Bulan ${monthSel.options[monthSel.selectedIndex].text}`;

    const nowStr = new Date().toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    document.getElementById('eval-print-by').textContent = `${currentUser.name} (${currentUser.email})`;
    document.getElementById('eval-print-time').textContent = `${nowStr} WIB`;
    document.getElementById('eval-print-period').textContent = periodLabel;
    document.getElementById('eval-print-staff').textContent = staffSel.options[staffSel.selectedIndex].text;
    document.getElementById('eval-print-sign-name').textContent = currentUser.name;

    document.body.classList.add('printing-designer-eval');
    const cleanup = () => {
        document.body.classList.remove('printing-designer-eval');
        window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
}

// --- 11. MODUL JADWAL STUDIO FOTO ---
function renderStudioTable() {
    const tbody = document.getElementById('studio-tbody');
    const filterDate = document.getElementById('filter-studio-date').value;
    const perms = ROLE_PERMISSIONS[currentUser.role];

    const filtered = studioBookings
        .filter(b => !filterDate || b.date === filterDate)
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

    if (filtered.length === 0) {
        const msg = !isInitialDataLoaded ? 'Memuat jadwal studio real-time...' : 'Belum ada jadwal studio pada tanggal ini.';
        tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-xs text-slate-500">${msg}</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(b => {
        const normalizedSt = b.status === 'Booked' ? 'Terbooking' : (b.status || 'Terbooking');
        const statusBadge = STATUS_STYLES.booking[normalizedSt] || STATUS_STYLES.booking.Terbooking;

        const canDel = canDeleteRecord(b.creatorEmail);
        const canEditStatus = canEditOwnedRecord(b.creatorEmail, perms.canBookStudio);

        return `
            <tr class="hover:bg-slate-50/80 transition-colors">
                <td class="py-3.5 px-4 whitespace-nowrap font-semibold text-xs text-slate-800">${escHtml(formatDateID(b.date))}</td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <span class="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">${escHtml(b.startTime)} - ${escHtml(b.endTime)}</span>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-slate-800">${escHtml(b.user)}</td>
                <td class="py-3.5 px-4 text-xs text-slate-700 max-w-xs font-medium">${escHtml(b.keperluan)}</td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700">${escHtml(b.divisi)}</span>
                </td>
                <td class="py-3.5 px-4 text-xs text-slate-500">${escHtml(b.peralatan || '-')}</td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <select aria-label="Status jadwal studio" onchange="updateStudioStatus('${escHtml(b.id)}', this.value)" ${!canEditStatus ? 'disabled' : ''} title="${canEditStatus ? 'Ubah status jadwal Anda' : 'Hanya pembuat jadwal yang dapat mengubah status ini'}" class="text-xs font-semibold border rounded-lg px-2.5 py-1.5 focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed ${statusBadge}">
                        <option value="Terbooking" ${normalizedSt === 'Terbooking' ? 'selected' : ''}>Terbooking</option>
                        <option value="Selesai" ${normalizedSt === 'Selesai' ? 'selected' : ''}>Selesai</option>
                        <option value="Dibatalkan" ${normalizedSt === 'Dibatalkan' ? 'selected' : ''}>Dibatalkan</option>
                    </select>
                </td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    ${canDel ? `<button aria-label="Hapus Jadwal" onclick="requestDeleteRecord('studio', '${escHtml(b.id)}')" title="Hapus Jadwal" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"><i class="fa-solid fa-trash-can"></i></button>` : '<span class="text-[11px] text-slate-500">-</span>'}
                </td>
            </tr>
        `;
    }).join('');
}

function handleAddStudioBooking(e) {
    e.preventDefault();
    if (!ROLE_PERMISSIONS[currentUser.role].canBookStudio) {
        showToast('Anda tidak memiliki izin booking studio foto.', 'error');
        return;
    }

    const user = document.getElementById('studio-user').value.trim();
    const divisi = document.getElementById('studio-division').value;
    const date = document.getElementById('studio-date').value;
    const startTime = document.getElementById('studio-start').value;
    const endTime = document.getElementById('studio-end').value;
    const keperluan = document.getElementById('studio-purpose').value.trim();
    const peralatan = document.getElementById('studio-equipment').value.trim();

    const alertBox = document.getElementById('studio-conflict-alert');
    const alertMsg = document.getElementById('studio-conflict-msg');

    if (startTime >= endTime) {
        alertBox.classList.remove('hidden');
        alertMsg.textContent = 'Jam selesai harus lebih akhir dari jam mulai.';
        return;
    }

    const conflict = studioBookings.find(b => 
        b.date === date && 
        b.status !== 'Dibatalkan' &&
        (startTime < b.endTime && endTime > b.startTime)
    );

    if (conflict) {
        alertBox.classList.remove('hidden');
        alertMsg.textContent = `Jadwal bentrok dengan ${conflict.user} (${conflict.startTime} - ${conflict.endTime}) untuk "${conflict.keperluan}".`;
        return;
    }

    alertBox.classList.add('hidden');
    const newBooking = {
        id: String(Date.now()),
        user,
        creatorEmail: currentUser.email,
        date,
        startTime,
        endTime,
        keperluan,
        divisi,
        peralatan,
        status: 'Booked'
    };
    studioBookings.push(newBooking);

    if (IS_GAS_ENV) {
        runGas('saveStudioBookingToSheet', [newBooking], res => {
            if (res && res.success === false) syncFromGoogleSheets(false);
        });
    }

    e.target.reset();
    document.getElementById('studio-date').value = todayStr;
    toggleModal('modal-studio');
    renderStudioTable();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast('Booking studio foto berhasil disimpan!', 'success');
}

function updateStudioStatus(id, newStatus) {
    const booking = studioBookings.find(b => String(b.id) === String(id));
    if (!booking) return;
    if (!canEditOwnedRecord(booking.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canBookStudio)) {
        showToast('Anda hanya dapat mengubah jadwal studio yang Anda buat sendiri.', 'error');
        renderStudioTable();
        return;
    }
    booking.status = newStatus;
    if (IS_GAS_ENV) {
        runGas('updateOwnedRecordInSheet', ['Jadwal_Studio', String(id), { Status: newStatus }]);
    }
    renderStudioTable();
    updateDashboardStats();
    showToast(`Status studio diubah menjadi ${newStatus}`, 'info');
}

function resetStudioFilter() {
    document.getElementById('filter-studio-date').value = '';
    renderStudioTable();
}

// --- 12. MODUL JADWAL RUANG MEETING ---
function renderMeetingTable() {
    const tbody = document.getElementById('meeting-tbody');
    const filterRoom = document.getElementById('filter-meeting-room').value;
    const filterDate = document.getElementById('filter-meeting-date').value;
    const perms = ROLE_PERMISSIONS[currentUser.role];

    const filtered = meetingBookings
        .filter(m => (filterRoom === 'ALL' || m.room === filterRoom) && (!filterDate || m.date === filterDate))
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

    if (filtered.length === 0) {
        const msg = !isInitialDataLoaded ? 'Memuat jadwal meeting real-time...' : 'Belum ada jadwal meeting pada filter yang dipilih.';
        tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-xs text-slate-500">${msg}</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(m => {
        const normalizedSt = m.status === 'Booked' ? 'Terjadwal' : (m.status || 'Terjadwal');
        const statusBadge = STATUS_STYLES.booking[normalizedSt] || STATUS_STYLES.booking.Terjadwal;

        const canDel = canDeleteRecord(m.creatorEmail);
        const canEditStatus = canEditOwnedRecord(m.creatorEmail, perms.canBookMeeting);

        return `
            <tr class="hover:bg-slate-50/80 transition-colors">
                <td class="py-3.5 px-4 whitespace-nowrap font-semibold text-xs text-slate-800">${escHtml(formatDateID(m.date))}</td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <span class="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">${escHtml(m.startTime)} - ${escHtml(m.endTime)}</span>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap text-xs font-bold text-sky-700">${escHtml(m.room)}</td>
                <td class="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-slate-800">${escHtml(m.user)}</td>
                <td class="py-3.5 px-4 text-xs text-slate-700 max-w-xs font-medium">${escHtml(m.agenda)}</td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">${escHtml(m.divisi)}</span>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <select aria-label="Status jadwal meeting" onchange="updateMeetingStatus('${escHtml(m.id)}', this.value)" ${!canEditStatus ? 'disabled' : ''} title="${canEditStatus ? 'Ubah status meeting Anda' : 'Hanya pembuat jadwal yang dapat mengubah status ini'}" class="text-xs font-semibold border rounded-lg px-2.5 py-1.5 focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed ${statusBadge}">
                        <option value="Terjadwal" ${normalizedSt === 'Terjadwal' ? 'selected' : ''}>Terjadwal</option>
                        <option value="Selesai" ${normalizedSt === 'Selesai' ? 'selected' : ''}>Selesai</option>
                        <option value="Dibatalkan" ${normalizedSt === 'Dibatalkan' ? 'selected' : ''}>Dibatalkan</option>
                    </select>
                </td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    ${canDel ? `<button aria-label="Hapus Jadwal Meeting" onclick="requestDeleteRecord('meeting', '${escHtml(m.id)}')" title="Hapus Jadwal Meeting" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"><i class="fa-solid fa-trash-can"></i></button>` : '<span class="text-[11px] text-slate-500">-</span>'}
                </td>
            </tr>
        `;
    }).join('');
}

function handleAddMeetingBooking(e) {
    e.preventDefault();
    if (!ROLE_PERMISSIONS[currentUser.role].canBookMeeting) {
        showToast('Anda tidak memiliki izin booking ruang meeting.', 'error');
        return;
    }

    const user = document.getElementById('meeting-user').value.trim();
    const room = document.getElementById('meeting-room').value;
    const date = document.getElementById('meeting-date').value;
    const startTime = document.getElementById('meeting-start').value;
    const endTime = document.getElementById('meeting-end').value;
    const agenda = document.getElementById('meeting-agenda').value.trim();
    const divisi = document.getElementById('meeting-division').value.trim();

    const alertBox = document.getElementById('meeting-conflict-alert');
    const alertMsg = document.getElementById('meeting-conflict-msg');

    if (startTime >= endTime) {
        alertBox.classList.remove('hidden');
        alertMsg.textContent = 'Jam selesai harus lebih akhir dari jam mulai.';
        return;
    }

    const conflict = meetingBookings.find(m =>
        m.room === room &&
        m.date === date &&
        m.status !== 'Dibatalkan' &&
        (startTime < m.endTime && endTime > m.startTime)
    );

    if (conflict) {
        alertBox.classList.remove('hidden');
        alertMsg.textContent = `${room} sudah dibooking oleh ${conflict.user} (${conflict.startTime} - ${conflict.endTime}) untuk "${conflict.agenda}".`;
        return;
    }

    alertBox.classList.add('hidden');
    const newMeeting = {
        id: String(Date.now()),
        user,
        creatorEmail: currentUser.email,
        room,
        date,
        startTime,
        endTime,
        agenda,
        divisi,
        status: 'Booked'
    };
    meetingBookings.push(newMeeting);

    if (IS_GAS_ENV) {
        runGas('saveMeetingBookingToSheet', [newMeeting], res => {
            if (res && res.success === false) syncFromGoogleSheets(false);
        });
    }

    e.target.reset();
    document.getElementById('meeting-date').value = todayStr;
    toggleModal('modal-meeting');
    renderMeetingTable();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast('Booking ruang meeting berhasil disimpan!', 'success');
}

function updateMeetingStatus(id, newStatus) {
    const item = meetingBookings.find(m => String(m.id) === String(id));
    if (!item) return;
    if (!canEditOwnedRecord(item.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canBookMeeting)) {
        showToast('Anda hanya dapat mengubah jadwal meeting yang Anda buat sendiri.', 'error');
        renderMeetingTable();
        return;
    }
    item.status = newStatus;
    if (IS_GAS_ENV) {
        runGas('updateOwnedRecordInSheet', ['Jadwal_Meeting', String(id), { Status: newStatus }]);
    }
    renderMeetingTable();
    updateDashboardStats();
    showToast(`Status ruang meeting diubah menjadi ${newStatus}`, 'info');
}

function resetMeetingFilter() {
    document.getElementById('filter-meeting-room').value = 'ALL';
    document.getElementById('filter-meeting-date').value = '';
    renderMeetingTable();
}

// --- 13. MODUL PRODUCT KNOWLEDGE ---
const PK_BRAND_OPTIONS = ['HarvyMX', 'Freeday', 'Lainnya'];
const pkPendingImageFiles = { add: null, edit: null };
const pkPreviewObjectUrls = { add: '', edit: '' };

function openNewProductModal() {
    if (!ROLE_PERMISSIONS[currentUser.role].canCreatePK) {
        showToast('Anda tidak memiliki izin menambah item Product Knowledge.', 'error');
        return;
    }
    const form = document.getElementById('form-product-add');
    if (form) form.reset();
    clearPkImageSelection('add');
    toggleModal('modal-product-add');
}

function normalizePkBrand(raw) {
    const clean = String(raw || '').split('•')[0].trim();
    if (/^harvymx$/i.test(clean)) return 'HarvyMX';
    if (/^freeday$/i.test(clean)) return 'Freeday';
    return 'Lainnya';
}

function getPkRefLinkMeta(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) return null;
    if (/youtube\.com|youtu\.be/i.test(url)) {
        return { url, label: 'Video YouTube', icon: 'fa-brands fa-youtube', cls: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' };
    }
    if (/drive\.google\.com|docs\.google\.com/i.test(url)) {
        return { url, label: 'Google Drive', icon: 'fa-brands fa-google-drive', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' };
    }
    return { url, label: 'Link Referensi', icon: 'fa-solid fa-arrow-up-right-from-square', cls: 'bg-brand-50 text-brand-700 border-brand-200 hover:bg-brand-100' };
}

function compressImageFileToBlob(file, maxDim = 960, quality = 0.82) {
    return new Promise(resolve => {
        if (!file || !file.type || !file.type.startsWith('image/')) {
            resolve(file);
            return;
        }
        const reader = new FileReader();
        reader.onload = ev => {
            const img = new Image();
            img.onload = () => {
                let w = img.width;
                let h = img.height;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                canvas.toBlob(blob => {
                    resolve(blob || file);
                }, 'image/webp', quality);
            };
            img.onerror = () => resolve(file);
            img.src = ev.target.result;
        };
        reader.onerror = () => resolve(file);
        reader.readAsDataURL(file);
    });
}

function setPkImagePreview(mode, srcUrl) {
    const prefix = mode === 'edit' ? 'edit-pk-image' : 'pk-image';
    const wrap = document.getElementById(`${prefix}-preview-wrap`);
    const img = document.getElementById(`${prefix}-preview`);
    if (!wrap || !img) return;
    if (srcUrl) {
        img.src = srcUrl;
        wrap.classList.remove('hidden');
    } else {
        img.src = '';
        wrap.classList.add('hidden');
    }
}

function handlePkImageFileChange(e, mode) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showToast('Pilih file gambar (JPG, PNG, WebP, atau GIF).', 'error');
        e.target.value = '';
        return;
    }
    if (file.size > 8 * 1024 * 1024) {
        showToast('Ukuran foto maksimal 8MB.', 'error');
        e.target.value = '';
        return;
    }
    if (pkPreviewObjectUrls[mode]) {
        URL.revokeObjectURL(pkPreviewObjectUrls[mode]);
        pkPreviewObjectUrls[mode] = '';
    }
    pkPendingImageFiles[mode] = file;
    const objUrl = URL.createObjectURL(file);
    pkPreviewObjectUrls[mode] = objUrl;
    setPkImagePreview(mode, objUrl);
}

function handlePkImageUrlInput(mode) {
    const prefix = mode === 'edit' ? 'edit-pk-image' : 'pk-image';
    const urlVal = (document.getElementById(`${prefix}-url`)?.value || '').trim();
    if (!pkPendingImageFiles[mode]) {
        setPkImagePreview(mode, /^https?:\/\//i.test(urlVal) ? urlVal : '');
    }
}

function clearPkImageSelection(mode) {
    const prefix = mode === 'edit' ? 'edit-pk-image' : 'pk-image';
    if (pkPreviewObjectUrls[mode]) {
        URL.revokeObjectURL(pkPreviewObjectUrls[mode]);
        pkPreviewObjectUrls[mode] = '';
    }
    pkPendingImageFiles[mode] = null;
    const fileEl = document.getElementById(`${prefix}-file`);
    const urlEl = document.getElementById(`${prefix}-url`);
    if (fileEl) fileEl.value = '';
    if (urlEl) urlEl.value = '';
    setPkImagePreview(mode, '');
}

async function resolvePkCoverUrlForSave(mode, skuHint) {
    const prefix = mode === 'edit' ? 'edit-pk-image' : 'pk-image';
    const urlInputVal = (document.getElementById(`${prefix}-url`)?.value || '').trim();
    const pendingFile = pkPendingImageFiles[mode];
    if (!pendingFile) {
        return /^https?:\/\//i.test(urlInputVal) ? urlInputVal : '';
    }
    const compressed = await compressImageFileToBlob(pendingFile, 960, 0.82);
    if (!IS_GAS_ENV) {
        return new Promise(resolve => {
            const r = new FileReader();
            r.onload = () => resolve(r.result || '');
            r.onerror = () => resolve('');
            r.readAsDataURL(compressed);
        });
    }
    return new Promise((resolve, reject) => {
        runGas('uploadProductCoverImage', [compressed, skuHint], res => {
            if (res && res.success && res.publicUrl) resolve(res.publicUrl);
            else reject(new Error(res?.message || 'Gagal mengunggah foto cover produk.'));
        }, err => reject(err || new Error('Gagal mengunggah foto cover produk.')));
    });
}

function renderProductGrid() {
    const grid = document.getElementById('product-grid');
    const query = document.getElementById('search-product').value.toLowerCase().trim();

    const filtered = products.filter(p => 
        p.name.toLowerCase().includes(query) || 
        p.sku.toLowerCase().includes(query) || 
        p.category.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Produk tidak ditemukan.</div>`;
        return;
    }

    grid.innerHTML = filtered.map(p => {
        const canDel = canDeleteRecord(p.creatorEmail);
        const canEdit = canEditOwnedRecord(p.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreatePK);
        const brandLabel = p.category ? p.category.split('•')[0].trim() : 'Lainnya';
        const safeImg = (p.imageUrl && /^(https?:\/\/|data:image\/)/i.test(p.imageUrl)) ? p.imageUrl : '';
        const refMeta = getPkRefLinkMeta(p.referenceUrl);

        const coverHtml = safeImg
            ? `<button type="button" aria-label="Lihat detail produk ${escHtml(p.name)}" onclick="openProductDetail('${escHtml(p.id)}')" class="block w-full text-left relative h-44 bg-slate-100 overflow-hidden cursor-pointer">
                   <img src="${escHtml(safeImg)}" alt="${escHtml(p.name)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
                   <span class="absolute top-3 left-3 text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-slate-900/80 text-white backdrop-blur-sm">${escHtml(brandLabel)}</span>
               </button>`
            : `<button type="button" aria-label="Lihat detail produk ${escHtml(p.name)}" onclick="openProductDetail('${escHtml(p.id)}')" class="w-full relative h-32 bg-gradient-to-br from-slate-100 to-brand-50/70 flex items-center justify-center cursor-pointer">
                   <div class="text-center text-slate-500">
                       <i class="fa-regular fa-image text-2xl"></i>
                       <p class="text-[11px] font-semibold mt-1">Belum ada foto cover</p>
                   </div>
                   <span class="absolute top-3 left-3 text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-white/90 text-brand-700 border border-brand-200 shadow-sm">${escHtml(brandLabel)}</span>
               </button>`;

        return `
            <div class="group bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col justify-between hover:border-brand-300 hover:shadow-md transition-all">
                <div>
                    ${coverHtml}
                    <div class="p-5 pb-3">
                        <div class="flex items-center justify-between gap-2 mb-2.5">
                            <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">${escHtml(p.sku)}</span>
                            <div class="flex items-center gap-1.5">
                                ${canEdit ? `<button aria-label="Edit Produk Milik Sendiri" onclick="openEditItemModal('product', '${escHtml(p.id)}')" title="Edit Produk Milik Sendiri" class="jc-touch-btn p-1.5 text-slate-500 hover:text-brand-600 text-xs"><i class="fa-solid fa-pen-to-square"></i></button>` : ''}
                                ${canDel ? `<button aria-label="Hapus Item PK" onclick="requestDeleteRecord('product', '${escHtml(p.id)}')" title="Hapus Item PK" class="jc-touch-btn p-1.5 text-slate-500 hover:text-rose-600 text-xs"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                            </div>
                        </div>
                        <h3 class="font-bold text-slate-900 text-base leading-snug">${escHtml(p.name)}</h3>
                        <p class="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">${escHtml(p.usp)}</p>
                        ${refMeta ? `
                            <div class="mt-3">
                                <a href="${escHtml(refMeta.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${refMeta.cls}">
                                    <i class="${refMeta.icon}"></i>
                                    <span>${escHtml(refMeta.label)}</span>
                                </a>
                            </div>
                        ` : ''}
                    </div>
                </div>
                <div class="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between">
                    <span class="text-[11px] text-slate-500">${p.specs.length} Poin Spesifikasi</span>
                    <button onclick="openProductDetail('${escHtml(p.id)}')" class="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700">
                        <span>Lihat Detail &amp; FAQ</span>
                        <i class="fa-solid fa-arrow-right text-[11px]"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function openEditItemModal(type, id) {
    document.getElementById('edit-item-type').value = type;
    document.getElementById('edit-item-id').value = String(id);
    const pkExtra = document.getElementById('edit-pk-extra');
    const pkBrandWrap = document.getElementById('edit-pk-brand-wrap');
    const field2Group = document.getElementById('edit-group-field2');
    if (pkExtra) pkExtra.classList.add('hidden');
    if (pkBrandWrap) pkBrandWrap.classList.add('hidden');
    if (field2Group) field2Group.classList.remove('hidden');

    if (type === 'announcement') {
        const item = announcements.find(a => String(a.id) === String(id));
        if (!item || !canEditOwnedRecord(item.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreateAnnouncement)) {
            showToast('Anda hanya dapat mengedit pengumuman yang Anda buat sendiri.', 'error');
            return;
        }
        document.getElementById('edit-modal-title').textContent = 'Edit Pengumuman Kantor';
        document.getElementById('edit-label-field1').textContent = 'Judul Pengumuman *';
        document.getElementById('edit-field1').value = item.title;
        document.getElementById('edit-label-field2').textContent = 'Kategori *';
        document.getElementById('edit-field2').value = item.category;
        document.getElementById('edit-label-field3').textContent = 'Isi Pengumuman *';
        document.getElementById('edit-field3').value = item.content;
    } else if (type === 'job') {
        const job = jobVacancies.find(j => String(j.id) === String(id));
        if (!job || !canEditOwnedRecord(job.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreateJob)) {
            showToast('Anda hanya dapat mengedit lowongan kerja yang Anda buat sendiri.', 'error');
            return;
        }
        document.getElementById('edit-modal-title').textContent = 'Edit Info Lowongan Pekerjaan';
        document.getElementById('edit-label-field1').textContent = 'Posisi yang Dibutuhkan *';
        document.getElementById('edit-field1').value = job.title;
        document.getElementById('edit-label-field2').textContent = 'Divisi *';
        document.getElementById('edit-field2').value = job.dept;
        document.getElementById('edit-label-field3').textContent = 'Kualifikasi Singkat *';
        document.getElementById('edit-field3').value = job.desc;
    } else if (type === 'product') {
        const prod = products.find(p => String(p.id) === String(id));
        if (!prod || !canEditOwnedRecord(prod.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreatePK)) {
            showToast('Anda hanya dapat mengedit item Product Knowledge yang Anda buat sendiri.', 'error');
            return;
        }
        document.getElementById('edit-modal-title').textContent = `Edit Product Knowledge (${prod.sku})`;
        document.getElementById('edit-label-field1').textContent = 'Nama Produk *';
        document.getElementById('edit-field1').value = prod.name;
        if (field2Group) field2Group.classList.add('hidden');
        if (pkBrandWrap) pkBrandWrap.classList.remove('hidden');
        document.getElementById('edit-pk-brand').value = normalizePkBrand(prod.category);
        document.getElementById('edit-label-field3').textContent = 'Keunggulan Utama (USP) *';
        document.getElementById('edit-field3').value = prod.usp;
        pkExtra.classList.remove('hidden');
        clearPkImageSelection('edit');
        if (prod.imageUrl) {
            document.getElementById('edit-pk-image-url').value = prod.imageUrl;
            setPkImagePreview('edit', prod.imageUrl);
        }
        document.getElementById('edit-pk-specs').value = prod.specs.join(', ');
        document.getElementById('edit-pk-faq').value = prod.faq;
        document.getElementById('edit-pk-ref-url').value = prod.referenceUrl || '';
    }

    toggleModal('modal-edit-item');
}

async function handleSaveEditedItem(e) {
    e.preventDefault();
    const type = document.getElementById('edit-item-type').value;
    const id = String(document.getElementById('edit-item-id').value);
    const val1 = document.getElementById('edit-field1').value.trim();
    const val2 = document.getElementById('edit-field2').value.trim();
    const val3 = document.getElementById('edit-field3').value.trim();

    if (type === 'announcement') {
        const item = announcements.find(a => String(a.id) === id);
        if (!item || !canEditOwnedRecord(item.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreateAnnouncement)) return;
        item.title = val1;
        item.category = val2;
        item.content = val3;
        if (IS_GAS_ENV) {
            runGas('updateOwnedRecordInSheet', ['Pengumuman', id, { Judul: val1, Kategori: val2, Isi: val3 }]);
        }
        renderAnnouncements();
    } else if (type === 'job') {
        const job = jobVacancies.find(j => String(j.id) === id);
        if (!job || !canEditOwnedRecord(job.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreateJob)) return;
        job.title = val1;
        job.dept = val2;
        job.desc = val3;
        if (IS_GAS_ENV) {
            runGas('updateOwnedRecordInSheet', ['Lowongan_Kerja', id, { Posisi: val1, Divisi: val2, Deskripsi: val3 }]);
        }
        renderJobVacancies();
    } else if (type === 'product') {
        const prod = products.find(p => String(p.id) === id);
        if (!prod || !canEditOwnedRecord(prod.creatorEmail, ROLE_PERMISSIONS[currentUser.role].canCreatePK)) return;
        const submitBtn = document.getElementById('btn-edit-item-submit');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Menyimpan...'; }
        let finalImgUrl = prod.imageUrl || '';
        try {
            finalImgUrl = await resolvePkCoverUrlForSave('edit', prod.sku);
        } catch (err) {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Simpan Perubahan'; }
            showToast(err.message || 'Gagal upload foto cover.', 'error');
            return;
        }
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Simpan Perubahan'; }

        const brandVal = document.getElementById('edit-pk-brand').value || 'Lainnya';
        const refUrlVal = (document.getElementById('edit-pk-ref-url')?.value || '').trim();
        prod.name = val1;
        prod.category = brandVal;
        prod.usp = val3;
        prod.imageUrl = finalImgUrl;
        prod.referenceUrl = refUrlVal;
        const specsStr = document.getElementById('edit-pk-specs').value;
        prod.specs = specsStr.split(',').map(s => s.trim()).filter(Boolean);
        prod.faq = document.getElementById('edit-pk-faq').value.trim();
        if (IS_GAS_ENV) {
            runGas('updateOwnedRecordInSheet', ['Product_Knowledge', id, {
                Nama_Produk: val1,
                Brand_Toko: brandVal,
                USP: val3,
                Spesifikasi: prod.specs.join(', '),
                FAQ: prod.faq,
                Image_URL: finalImgUrl,
                Reference_URL: refUrlVal
            }]);
        }
        clearPkImageSelection('edit');
        renderProductGrid();
    }

    toggleModal('modal-edit-item');
    showToast('Perubahan item milik Anda berhasil disimpan!', 'success');
}

async function handleAddProductKnowledge(e) {
    e.preventDefault();
    if (!ROLE_PERMISSIONS[currentUser.role].canCreatePK) {
        showToast('Anda tidak memiliki izin menambah item Product Knowledge.', 'error');
        return;
    }

    const sku = document.getElementById('pk-sku').value.trim().toUpperCase();
    const brand = document.getElementById('pk-store').value || 'Lainnya';
    const name = document.getElementById('pk-name').value.trim();
    const usp = document.getElementById('pk-usp').value.trim();
    const specsRaw = document.getElementById('pk-specs').value.trim();
    const faq = document.getElementById('pk-faq').value.trim();
    const referenceUrl = (document.getElementById('pk-ref-url')?.value || '').trim();

    const submitBtn = document.getElementById('btn-pk-submit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Menyimpan...'; }

    let imageUrl = '';
    try {
        imageUrl = await resolvePkCoverUrlForSave('add', sku);
    } catch (err) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Simpan Produk'; }
        showToast(err.message || 'Gagal mengunggah foto produk.', 'error');
        return;
    }
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Simpan Produk'; }

    const newProd = {
        id: String(Date.now()),
        dateISO: todayStr,
        sku,
        name,
        category: brand,
        creatorEmail: currentUser.email,
        usp,
        specs: specsRaw.split(',').map(s => s.trim()).filter(Boolean),
        faq,
        imageUrl,
        referenceUrl
    };
    products.unshift(newProd);

    if (IS_GAS_ENV) {
        runGas('saveProductKnowledgeToSheet', [newProd]);
    }

    e.target.reset();
    clearPkImageSelection('add');
    toggleModal('modal-product-add');
    renderProductGrid();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast(`Item Product Knowledge ${sku} berhasil ditambahkan!`, 'success');
}

function openProductDetail(id) {
    const product = products.find(p => String(p.id) === String(id));
    if (!product) return;

    document.getElementById('detail-prod-sku').textContent = product.sku;
    document.getElementById('detail-prod-name').textContent = product.name;
    document.getElementById('detail-prod-category').textContent = `Brand: ${product.category ? product.category.split('•')[0].trim() : 'Lainnya'}`;
    document.getElementById('detail-prod-usp').textContent = product.usp;
    document.getElementById('detail-prod-faq').textContent = product.faq;
    document.getElementById('detail-prod-specs').innerHTML = product.specs.map(s => `<li>${escHtml(s)}</li>`).join('');

    const imgWrap = document.getElementById('detail-prod-image-wrap');
    const imgEl = document.getElementById('detail-prod-image');
    const safeImg = (product.imageUrl && /^(https?:\/\/|data:image\/)/i.test(product.imageUrl)) ? product.imageUrl : '';
    if (imgWrap && imgEl) {
        if (safeImg) {
            imgEl.src = safeImg;
            imgEl.alt = product.name;
            imgWrap.classList.remove('hidden');
        } else {
            imgEl.src = '';
            imgWrap.classList.add('hidden');
        }
    }

    const refWrap = document.getElementById('detail-prod-ref-wrap');
    const refLink = document.getElementById('detail-prod-ref-link');
    const refIcon = document.getElementById('detail-prod-ref-icon');
    const refLabel = document.getElementById('detail-prod-ref-label');
    const refMeta = getPkRefLinkMeta(product.referenceUrl);
    if (refWrap && refLink) {
        if (refMeta) {
            refLink.href = refMeta.url;
            if (refIcon) refIcon.className = refMeta.icon;
            if (refLabel) refLabel.textContent = `Buka ${refMeta.label}`;
            refWrap.classList.remove('hidden');
        } else {
            refLink.href = '#';
            refWrap.classList.add('hidden');
        }
    }

    const copyBtn = document.getElementById('btn-copy-copywriting');
    copyBtn.onclick = () => {
        const refLine = refMeta ? `\n\nLink Referensi:\n${refMeta.url}` : '';
        const textToCopy = `${product.name} (${product.sku})\nBrand: ${product.category}\n\nKeunggulan:\n${product.usp}\n\nSpesifikasi:\n- ${product.specs.join('\n- ')}${refLine}`;
        navigator.clipboard.writeText(textToCopy);
        showToast('Copywriting deskripsi produk disalin ke clipboard!', 'success');
    };

    toggleModal('modal-product-detail');
}

// --- 13B. MODUL PEMINJAMAN PRODUK ---
function renderDashboardLoanApprovals() {
    const panel = document.getElementById('dashboard-loan-approval-panel');
    const listEl = document.getElementById('dashboard-loan-approval-list');
    const countEl = document.getElementById('dash-loan-pending-count');
    if (!panel || !listEl || !countEl) return;

    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    const pendingLoans = productLoans.filter(l => !l.leaderAcc || l.leaderAcc === 'Menunggu');

    if (!perms.canAccLoanLeader || pendingLoans.length === 0) {
        panel.classList.add('hidden');
        return;
    }

    panel.classList.remove('hidden');
    countEl.textContent = pendingLoans.length;

    listEl.innerHTML = pendingLoans.map(loan => {
        const safeId = escHtml(loan.id);
        return `
            <div class="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[11px] font-extrabold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">${safeId}</span>
                        <span class="text-[11px] font-semibold text-slate-500"><i class="fa-regular fa-clock mr-1"></i>${escHtml(formatDayDateTimeShortID(loan.borrowTime || loan.dateISO))}</span>
                        <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-brand-50 text-brand-700">${escHtml(loan.division)}</span>
                    </div>
                    <p class="text-xs sm:text-sm font-bold text-slate-900 mt-1 whitespace-pre-line">${escHtml(loan.productName)}</p>
                    <p class="text-xs text-slate-600 mt-0.5"><span class="font-semibold">${escHtml(loan.borrower)}</span> &bull; Keperluan: ${escHtml(loan.purpose)}</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="updateLoanLeaderAcc('${safeId}', 'Ya')" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors">
                        <i class="fa-solid fa-check"></i> ACC (Ya)
                    </button>
                    <button type="button" onclick="updateLoanLeaderAcc('${safeId}', 'Cancel')" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors">
                        <i class="fa-solid fa-xmark"></i> Cancel
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function renderProductLoansTable() {
    const tbody = document.getElementById('loan-tbody');
    if (!tbody) return;

    const searchEl = document.getElementById('filter-loan-search');
    const accEl = document.getElementById('filter-loan-acc');
    const statusEl = document.getElementById('filter-loan-status');
    const query = searchEl ? searchEl.value.toLowerCase().trim() : '';
    const accFilter = accEl ? accEl.value : 'ALL';
    const statusFilter = statusEl ? statusEl.value : 'ALL';
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;

    // Update 4 KPI cards
    const statTotal = document.getElementById('loan-stat-total');
    const statWait = document.getElementById('loan-stat-wait-leader');
    const statActive = document.getElementById('loan-stat-active');
    const statRet = document.getElementById('loan-stat-returned');
    if (statTotal) statTotal.textContent = productLoans.length;
    if (statWait) statWait.textContent = productLoans.filter(l => !l.leaderAcc || l.leaderAcc === 'Menunggu').length;
    if (statActive) statActive.textContent = productLoans.filter(l => l.leaderAcc !== 'Cancel' && !(l.status === 'Selesai!' && l.warehouseAcc)).length;
    if (statRet) statRet.textContent = productLoans.filter(l => l.status === 'Selesai!' && l.warehouseAcc).length;

    const filtered = productLoans.filter(l => {
        const lAcc = l.leaderAcc || 'Menunggu';
        const matchAcc = accFilter === 'ALL' || lAcc === accFilter;
        const matchStatus = statusFilter === 'ALL' || l.status === statusFilter;
        const matchQuery = !query ||
            (l.id || '').toLowerCase().includes(query) ||
            (l.productName || '').toLowerCase().includes(query) ||
            (l.borrower || '').toLowerCase().includes(query) ||
            (l.purpose || '').toLowerCase().includes(query) ||
            (l.division || '').toLowerCase().includes(query);
        return matchAcc && matchStatus && matchQuery;
    });

    const mobileCardsEl = document.getElementById('loan-mobile-cards');
    if (filtered.length === 0) {
        const emptyMsg = !isInitialDataLoaded ? 'Memuat data real-time...' : 'Belum ada data peminjaman produk yang sesuai filter.';
        tbody.innerHTML = `<tr><td colspan="8" class="py-10 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
        if (mobileCardsEl) mobileCardsEl.innerHTML = `<div class="py-10 px-4 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        return;
    }

    tbody.innerHTML = filtered.map(loan => {
        const safeId = escHtml(loan.id);
        const lAcc = loan.leaderAcc || 'Menunggu';
        const isCancelled = lAcc === 'Cancel';
        const isReturnedComplete = loan.status === 'Selesai!' && Boolean(loan.warehouseAcc);
        const isBorrowerSelf = currentUser && loan.creatorEmail && loan.creatorEmail.toLowerCase() === currentUser.email.toLowerCase();

        const leaderCls = STATUS_STYLES.leaderAcc[lAcc] || STATUS_STYLES.leaderAcc.Menunggu;
        const statusCls = STATUS_STYLES.loan[loan.status] || STATUS_STYLES.loan.Booking;

        const canEditLeaderAcc = perms.canAccLoanLeader && !isReturnedComplete;
        const canEditStatusAll = perms.canManageLoanStatus && !isReturnedComplete && !isCancelled;
        const canMarkDoneSelf = isBorrowerSelf && !canEditStatusAll && !isReturnedComplete && !isCancelled && loan.status !== 'Selesai!';
        const canCheckWarehouse = perms.canAccLoanWarehouse && loan.status === 'Selesai!' && !isCancelled && !isReturnedComplete;
        const canDel = canDeleteRecord(loan.creatorEmail) && !isReturnedComplete;

        const statusOptionsHtml = ['Booking', 'Disiapkan', 'Sudah Siap', 'Diambil', 'Selesai!']
            .map(st => `<option value="${st}" ${loan.status === st ? 'selected' : ''}>${st}</option>`)
            .join('');

        return `
            <tr class="${isCancelled ? 'bg-rose-50/40' : (isReturnedComplete ? 'bg-emerald-50/30' : 'hover:bg-slate-50/80')} transition-colors align-top">
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <span class="font-bold text-slate-900 text-xs block">${safeId}</span>
                    <span class="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                        <i class="fa-regular fa-clock text-[11px]"></i>
                        ${escHtml(formatDayDateTimeShortID(loan.borrowTime || loan.dateISO))}
                    </span>
                </td>
                <td class="py-3.5 px-4 max-w-xs">
                    <p class="font-bold text-slate-900 text-xs sm:text-sm whitespace-pre-line">${escHtml(loan.productName)}</p>
                    <p class="text-xs text-slate-600 mt-1"><span class="font-semibold text-slate-500">Keperluan:</span> ${escHtml(loan.purpose)}</p>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <p class="text-xs font-bold text-slate-800">${escHtml(loan.borrower)}</p>
                    <span class="inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200">${escHtml(loan.division)}</span>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <select onchange="updateLoanLeaderAcc('${safeId}', this.value)" ${!canEditLeaderAcc ? 'disabled' : ''} title="${canEditLeaderAcc ? 'Pilih ACC Kapten Tim / Kepala Divisi' : 'Hanya Kapten Tim / Kepala Divisi yang dapat mengubah ACC ini'}" class="text-xs font-bold border rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-75 disabled:cursor-not-allowed block ${leaderCls}">
                        <option value="Menunggu" ${lAcc === 'Menunggu' ? 'selected' : ''}>Menunggu ACC</option>
                        <option value="Ya" ${lAcc === 'Ya' ? 'selected' : ''}>✓ Ya (ACC)</option>
                        <option value="Cancel" ${lAcc === 'Cancel' ? 'selected' : ''}>✕ Cancel</option>
                    </select>
                    ${loan.leaderAccBy ? `<span class="block text-[11px] text-slate-500 mt-1">Oleh: ${escHtml(loan.leaderAccBy)}</span>` : ''}
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    ${isCancelled
                        ? '<span class="inline-block text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 border border-rose-200">Dibatalkan (Cancel)</span>'
                        : `<select onchange="updateLoanStatus('${safeId}', this.value)" ${!canEditStatusAll ? 'disabled' : ''} class="text-xs font-semibold border rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-75 disabled:cursor-not-allowed block ${statusCls}">
                            ${statusOptionsHtml}
                           </select>
                           ${canMarkDoneSelf ? `<button type="button" onclick="updateLoanStatus('${safeId}', 'Selesai!')" class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-check"></i> Tandai Selesai!</button>` : ''}`
                    }
                </td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    <label class="inline-flex flex-col items-center ${canCheckWarehouse ? 'cursor-pointer' : 'cursor-not-allowed'}">
                        <input type="checkbox" ${loan.warehouseAcc ? 'checked' : ''} ${!canCheckWarehouse ? 'disabled' : ''} onchange="toggleLoanWarehouseAcc('${safeId}', this.checked)" class="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 disabled:opacity-40">
                        <span class="text-[11px] font-semibold mt-1 ${loan.warehouseAcc ? 'text-emerald-700' : 'text-slate-500'}">
                            ${loan.warehouseAcc ? 'Kembali ✓' : (loan.status === 'Selesai!' ? 'Menunggu Gudang' : 'Belum Selesai!')}
                        </span>
                        ${loan.warehouseAccBy ? `<span class="text-[11px] text-slate-500">${escHtml(loan.warehouseAccBy)}</span>` : ''}
                    </label>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    ${(loan.status === 'Selesai!' && loan.warehouseAcc && loan.returnedAt)
                        ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg"><i class="fa-solid fa-calendar-check"></i>${escHtml(formatDayDateTimeShortID(loan.returnedAt))}</span>`
                        : '<span class="text-[11px] text-slate-500 italic">Otomatis saat Selesai! &amp; ACC Gudang</span>'
                    }
                </td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    ${canDel
                        ? `<button aria-label="Hapus Peminjaman" type="button" onclick="requestDeleteRecord('loan', '${safeId}')" title="Hapus Peminjaman" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"><i class="fa-solid fa-trash-can"></i></button>`
                        : (isReturnedComplete ? '<span title="Barang sudah kembali & di-ACC Gudang" class="text-emerald-600 text-xs"><i class="fa-solid fa-lock"></i></span>' : '<span class="text-[11px] text-slate-500">-</span>')
                    }
                </td>
            </tr>
        `;
    }).join('');

    if (mobileCardsEl) {
        mobileCardsEl.innerHTML = filtered.map(loan => {
            const safeId = escHtml(loan.id);
            const lAcc = loan.leaderAcc || 'Menunggu';
            const isCancelled = lAcc === 'Cancel';
            const isReturnedComplete = loan.status === 'Selesai!' && Boolean(loan.warehouseAcc);
            const isBorrowerSelf = currentUser && loan.creatorEmail && loan.creatorEmail.toLowerCase() === currentUser.email.toLowerCase();
            const leaderCls = STATUS_STYLES.leaderAcc[lAcc] || STATUS_STYLES.leaderAcc.Menunggu;
            const statusCls = STATUS_STYLES.loan[loan.status] || STATUS_STYLES.loan.Booking;
            const canEditLeaderAcc = perms.canAccLoanLeader && !isReturnedComplete;
            const canEditStatusAll = perms.canManageLoanStatus && !isReturnedComplete && !isCancelled;
            const canMarkDoneSelf = isBorrowerSelf && !canEditStatusAll && !isReturnedComplete && !isCancelled && loan.status !== 'Selesai!';
            const canCheckWarehouse = perms.canAccLoanWarehouse && loan.status === 'Selesai!' && !isCancelled && !isReturnedComplete;
            const canDel = canDeleteRecord(loan.creatorEmail) && !isReturnedComplete;
            const statusOptionsHtml = ['Booking', 'Disiapkan', 'Sudah Siap', 'Diambil', 'Selesai!']
                .map(st => `<option value="${st}" ${loan.status === st ? 'selected' : ''}>${st}</option>`).join('');
            const cardBg = isCancelled ? 'bg-rose-50/40' : (isReturnedComplete ? 'bg-emerald-50/30' : 'bg-white');

            return `
                <article class="p-4 space-y-3 ${cardBg}">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="font-extrabold text-slate-900 text-xs">${safeId}</span>
                                <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                                    <i class="fa-regular fa-clock"></i> ${escHtml(formatDayDateTimeShortID(loan.borrowTime || loan.dateISO))}
                                </span>
                            </div>
                            <p class="font-bold text-slate-900 text-sm mt-1.5 whitespace-pre-line">${escHtml(loan.productName)}</p>
                            <p class="text-xs text-slate-600 mt-0.5"><span class="font-semibold text-slate-500">Keperluan:</span> ${escHtml(loan.purpose)}</p>
                            <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                                <span class="text-xs font-bold text-slate-800"><i class="fa-regular fa-user mr-1 text-slate-500"></i>${escHtml(loan.borrower)}</span>
                                <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200">${escHtml(loan.division)}</span>
                            </div>
                        </div>
                        ${canDel ? `<button aria-label="Hapus Peminjaman" type="button" onclick="requestDeleteRecord('loan', '${safeId}')" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600 rounded-lg shrink-0"><i class="fa-solid fa-trash-can"></i></button>` : (isReturnedComplete ? '<span class="text-emerald-600 p-1 shrink-0" title="Terkunci"><i class="fa-solid fa-lock text-xs"></i></span>' : '')}
                    </div>

                    <div class="grid grid-cols-2 gap-2">
                        <div>
                            <span class="block text-[11px] font-bold text-slate-500 mb-1">ACC Kapten / Kepala</span>
                            <select aria-label="ACC Kepala ${safeId}" onchange="updateLoanLeaderAcc('${safeId}', this.value)" ${!canEditLeaderAcc ? 'disabled' : ''} class="w-full text-xs font-bold border rounded-xl px-2.5 py-2 disabled:opacity-75 ${leaderCls}">
                                <option value="Menunggu" ${lAcc === 'Menunggu' ? 'selected' : ''}>Menunggu ACC</option>
                                <option value="Ya" ${lAcc === 'Ya' ? 'selected' : ''}>✓ Ya (ACC)</option>
                                <option value="Cancel" ${lAcc === 'Cancel' ? 'selected' : ''}>✕ Cancel</option>
                            </select>
                            ${loan.leaderAccBy ? `<span class="block text-[11px] text-slate-500 mt-0.5">Oleh: ${escHtml(loan.leaderAccBy)}</span>` : ''}
                        </div>
                        <div>
                            <span class="block text-[11px] font-bold text-slate-500 mb-1">Status Barang</span>
                            ${isCancelled
                                ? '<span class="inline-block w-full text-center text-xs font-bold px-2.5 py-2 rounded-xl bg-rose-100 text-rose-700 border border-rose-200">Dibatalkan</span>'
                                : `<select aria-label="Status Barang ${safeId}" onchange="updateLoanStatus('${safeId}', this.value)" ${!canEditStatusAll ? 'disabled' : ''} class="w-full text-xs font-semibold border rounded-xl px-2.5 py-2 disabled:opacity-75 ${statusCls}">${statusOptionsHtml}</select>`
                            }
                        </div>
                    </div>

                    ${canMarkDoneSelf ? `<button type="button" onclick="updateLoanStatus('${safeId}', 'Selesai!')" class="jc-touch-btn w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"><i class="fa-solid fa-check"></i> Tandai Barang Selesai Dipakai!</button>` : ''}

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <label class="inline-flex items-center gap-2 text-xs font-bold ${loan.warehouseAcc ? 'text-emerald-700' : 'text-slate-600'} ${canCheckWarehouse ? 'cursor-pointer' : 'opacity-70'}">
                            <input type="checkbox" ${loan.warehouseAcc ? 'checked' : ''} ${!canCheckWarehouse ? 'disabled' : ''} onchange="toggleLoanWarehouseAcc('${safeId}', this.checked)" class="w-4 h-4 rounded text-emerald-600">
                            <span>${loan.warehouseAcc ? `ACC Gudang ✓ (${escHtml(loan.warehouseAccBy || 'Gudang')})` : (loan.status === 'Selesai!' ? 'Centang ACC Gudang' : 'ACC Gudang (tunggu Selesai!)')}</span>
                        </label>
                        ${(loan.status === 'Selesai!' && loan.warehouseAcc && loan.returnedAt)
                            ? `<span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-lg"><i class="fa-solid fa-calendar-check"></i> ${escHtml(formatDayDateTimeShortID(loan.returnedAt))}</span>`
                            : ''
                        }
                    </div>
                </article>
            `;
        }).join('');
    }
}

function openNewLoanModal() {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    if (!perms.canRequestLoan) {
        showToast('Akses ditolak: Anda tidak dapat mengajukan peminjaman produk.', 'error');
        return;
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    document.getElementById('loan-date').value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    document.getElementById('loan-time').value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    document.getElementById('loan-borrower').value = currentUser.name || '';
    document.getElementById('loan-product').value = '';
    document.getElementById('loan-purpose').value = '';
    toggleModal('modal-loan');
}

function handleAddProductLoan(e) {
    e.preventDefault();
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    if (!perms.canRequestLoan) {
        showToast('Akses ditolak untuk mengajukan peminjaman produk.', 'error');
        return;
    }

    const dateVal = document.getElementById('loan-date').value || todayStr;
    const timeVal = document.getElementById('loan-time').value || '09:00';
    const productName = document.getElementById('loan-product').value.trim();
    const borrower = document.getElementById('loan-borrower').value.trim();
    const division = document.getElementById('loan-division').value;
    const purpose = document.getElementById('loan-purpose').value.trim();

    const newId = 'PJM-' + String(productLoans.length + 1).padStart(4, '0');
    const newLoan = {
        id: newId,
        dateISO: dateVal,
        borrowTime: `${dateVal}T${timeVal}:00`,
        productName,
        borrower,
        creatorEmail: currentUser.email,
        purpose,
        division,
        leaderAcc: 'Menunggu',
        leaderAccBy: '',
        status: 'Booking',
        warehouseAcc: false,
        warehouseAccBy: '',
        returnedAt: ''
    };
    productLoans.unshift(newLoan);

    if (IS_GAS_ENV) {
        runGas('saveProductLoanToSheet', [newLoan], res => {
            if (res && res.success && res.id) {
                newLoan.id = res.id;
                renderProductLoansTable();
                renderDashboardLoanApprovals();
                renderWebmasterHistory();
            }
        });
    }

    e.target.reset();
    toggleModal('modal-loan');
    renderProductLoansTable();
    renderDashboardLoanApprovals();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast(`Pengajuan peminjaman ${newId} berhasil dikirim (menunggu ACC Kapten/Kepala Divisi)!`, 'success');
}

function updateLoanLeaderAcc(loanId, decision) {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    if (!perms.canAccLoanLeader) {
        showToast('Hanya Kapten Tim atau Kepala Divisi yang dapat mengubah ACC ini.', 'error');
        renderProductLoansTable();
        return;
    }
    const loan = productLoans.find(l => String(l.id) === String(loanId));
    if (!loan) return;
    if (loan.status === 'Selesai!' && loan.warehouseAcc) {
        showToast('Barang sudah dikembalikan & di-ACC gudang.', 'info');
        renderProductLoansTable();
        return;
    }
    loan.leaderAcc = decision;
    loan.leaderAccBy = decision === 'Menunggu' ? '' : currentUser.name;

    if (IS_GAS_ENV) {
        runGas('updateProductLoanLeaderAcc', [loanId, decision]);
    }

    renderProductLoansTable();
    renderDashboardLoanApprovals();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast(
        decision === 'Ya' ? `Peminjaman ${loanId} disetujui (ACC: Ya)!` :
        (decision === 'Cancel' ? `Peminjaman ${loanId} dibatalkan (Cancel).` : `Status ACC ${loanId} dikembalikan ke Menunggu.`),
        decision === 'Ya' ? 'success' : (decision === 'Cancel' ? 'error' : 'info')
    );
}

function updateLoanStatus(loanId, newStatus) {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    const loan = productLoans.find(l => String(l.id) === String(loanId));
    if (!loan) return;
    const isBorrowerSelf = currentUser && loan.creatorEmail && loan.creatorEmail.toLowerCase() === currentUser.email.toLowerCase();
    const canProceed = perms.canManageLoanStatus || (isBorrowerSelf && newStatus === 'Selesai!');
    if (!canProceed) {
        showToast('Status peminjaman dikelola oleh Admin Gudang / Web Admin.', 'error');
        renderProductLoansTable();
        return;
    }
    if (loan.leaderAcc === 'Cancel' || (loan.status === 'Selesai!' && loan.warehouseAcc)) {
        renderProductLoansTable();
        return;
    }

    loan.status = newStatus;
    if (newStatus !== 'Selesai!') {
        loan.warehouseAcc = false;
        loan.warehouseAccBy = '';
        loan.returnedAt = '';
    }

    if (IS_GAS_ENV) {
        runGas('updateProductLoanStatus', [loanId, newStatus]);
    }

    renderProductLoansTable();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast(`Status peminjaman ${loanId} diperbarui menjadi "${newStatus}".`, 'info');
}

function toggleLoanWarehouseAcc(loanId, isChecked) {
    const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
    if (!perms.canAccLoanWarehouse) {
        showToast('Hanya Admin Gudang (atau Webmaster) yang dapat mencentang ACC kembali ke gudang.', 'error');
        renderProductLoansTable();
        return;
    }
    const loan = productLoans.find(l => String(l.id) === String(loanId));
    if (!loan) return;
    if (loan.status !== 'Selesai!' || loan.leaderAcc === 'Cancel') {
        showToast('ACC Admin Gudang hanya aktif setelah barang berstatus "Selesai!".', 'error');
        renderProductLoansTable();
        return;
    }

    loan.warehouseAcc = Boolean(isChecked);
    loan.warehouseAccBy = loan.warehouseAcc ? currentUser.name : '';
    loan.returnedAt = loan.warehouseAcc ? getNowTimestampISO() : '';

    if (IS_GAS_ENV) {
        runGas('updateProductLoanWarehouseAcc', [loanId, loan.warehouseAcc], res => {
            if (res && res.success && res.returnedAt !== undefined) {
                loan.returnedAt = res.returnedAt;
                renderProductLoansTable();
                renderWebmasterHistory();
            }
        });
    }

    renderProductLoansTable();
    renderWebmasterHistory();
    updateDashboardStats();
    showToast(
        loan.warehouseAcc
            ? `Barang ${loanId} telah di-ACC kembali ke gudang! Waktu pengembalian tercatat otomatis.`
            : `ACC pengembalian gudang ${loanId} dibatalkan.`,
        loan.warehouseAcc ? 'success' : 'info'
    );
}

// --- 14. MODUL DASHBOARD WEBMASTER ---
function renderWebmasterUsers() {
    const tbody = document.getElementById('wm-users-tbody');
    if (!tbody) return;

    tbody.innerHTML = registeredUsers.map((u, idx) => {
        const roleInfo = ROLE_PERMISSIONS[u.role] || ROLE_PERMISSIONS.GUEST;
        const isSelf = currentUser && u.email.toLowerCase() === currentUser.email.toLowerCase();
        const pwBadge = u.role === 'GUEST'
            ? '<span class="inline-block mt-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">Tanpa Password</span>'
            : (u.isDefaultPassword
                ? '<span class="inline-block mt-1 text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200"><i class="fa-solid fa-triangle-exclamation mr-0.5"></i>Default PW</span>'
                : '<span class="inline-block mt-1 text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa-solid fa-lock mr-0.5"></i>Password Aktif</span>');
        return `
            <tr class="hover:bg-slate-50/80 transition-colors">
                <td class="py-3.5 px-4 font-bold text-xs text-slate-900">
                    <div>${escHtml(u.name)}</div>
                    ${pwBadge}
                </td>
                <td class="py-3.5 px-4 text-xs text-slate-600">${escHtml(u.email)}</td>
                <td class="py-3.5 px-4 text-xs text-slate-600">${escHtml(u.wa || '-')}</td>
                <td class="py-3.5 px-4">
                    <select onchange="updateUserRoleByWebmaster(${idx}, this.value)" class="text-xs font-bold border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500">
                        ${Object.keys(ROLE_PERMISSIONS).map(rKey => `<option value="${rKey}" ${u.role === rKey ? 'selected' : ''}>${ROLE_PERMISSIONS[rKey].label}</option>`).join('')}
                    </select>
                </td>
                <td class="py-3.5 px-4 text-xs text-slate-500">${escHtml(roleInfo.summary)}</td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    <button type="button" onclick="openEditUserModal(${idx})" title="Edit Nama, No. WhatsApp & Role" class="px-2.5 py-1 text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg mr-1"><i class="fa-solid fa-pen-to-square mr-1"></i>Edit</button>
                    ${u.role !== 'GUEST' ? `<button type="button" onclick="resetUserPasswordByWebmasterUI(${idx})" title="Reset Password ke Default (12345678)" class="px-2 py-1 text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg mr-1"><i class="fa-solid fa-key"></i> Reset PW</button>` : ''}
                    <button type="button" onclick="switchToUserAccount(${idx})" title="Uji Login sebagai Akun Ini" class="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-brand-50 text-slate-700 hover:text-brand-700 rounded-lg mr-1">Uji Login</button>
                    ${(!isSelf && !(u.role === 'WEBMASTER' && registeredUsers.filter(x => x.role === 'WEBMASTER').length <= 1)) ? `<button aria-label="Hapus User" type="button" onclick="deleteWebmasterUser(${idx})" title="Hapus User" class="jc-touch-btn p-2.5 text-slate-500 hover:text-rose-600 rounded-lg"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

function resetUserPasswordByWebmasterUI(idx) {
    if (currentUser.role !== 'WEBMASTER') return;
    const u = registeredUsers[idx];
    if (!u || u.role === 'GUEST') return;
    if (!window.confirm(`Reset password akun ${u.name} (${u.email}) kembali ke default "12345678"?`)) return;

    u.isDefaultPassword = true;
    localPasswords[u.email.toLowerCase()] = DEFAULT_USER_PASSWORD;
    if (currentUser.email.toLowerCase() === u.email.toLowerCase()) {
        currentUser.isDefaultPassword = true;
        applyRolePermissions();
    }
    if (IS_GAS_ENV) {
        runGas('resetUserPasswordByWebmaster', [u.email]);
    }
    renderWebmasterUsers();
    showToast(`Password ${u.name} direset ke default (12345678).`, 'info');
}

function openEditUserModal(idx) {
    if (currentUser.role !== 'WEBMASTER') return;
    const u = registeredUsers[idx];
    if (!u) return;

    document.getElementById('wm-edit-user-idx').value = idx;
    document.getElementById('wm-edit-user-email').value = u.email;
    document.getElementById('wm-edit-user-name').value = u.name || '';
    document.getElementById('wm-edit-user-wa').value = u.wa || '';

    const roleSelect = document.getElementById('wm-edit-user-role');
    roleSelect.innerHTML = Object.keys(ROLE_PERMISSIONS)
        .map(rKey => `<option value="${rKey}" ${u.role === rKey ? 'selected' : ''}>${ROLE_PERMISSIONS[rKey].label}</option>`)
        .join('');

    toggleModal('modal-wm-edit-user');
}

function handleSaveEditedUser(e) {
    e.preventDefault();
    if (currentUser.role !== 'WEBMASTER') return;

    const idx = Number(document.getElementById('wm-edit-user-idx').value);
    const u = registeredUsers[idx];
    if (!u) return;

    const newName = document.getElementById('wm-edit-user-name').value.trim();
    const newWa = document.getElementById('wm-edit-user-wa').value.trim();
    const newRole = document.getElementById('wm-edit-user-role').value;
    if (!newName) return;

    u.name = newName;
    u.wa = newWa;
    u.role = newRole;

    // Jika mengedit akun yang sedang aktif, sinkronkan profil sidebar & header
    if (currentUser.email.toLowerCase() === u.email.toLowerCase()) {
        currentUser = { ...u };
        applyRolePermissions();
    }

    if (IS_GAS_ENV) {
        runGas('updateUserProfileInSheet', [u.email, { name: newName, wa: newWa, role: newRole }]);
    }

    toggleModal('modal-wm-edit-user');
    renderWebmasterUsers();
    renderDesignTable();
    showToast(`Data user ${newName} berhasil diperbarui!`, 'success');
}

function handleAddWebmasterUser(e) {
    e.preventDefault();
    if (currentUser.role !== 'WEBMASTER') return;

    const name = document.getElementById('wm-user-name').value.trim();
    const email = document.getElementById('wm-user-email').value.trim().toLowerCase();
    const wa = document.getElementById('wm-user-wa').value.trim();
    const role = document.getElementById('wm-user-role').value;

    if (registeredUsers.some(u => u.email.toLowerCase() === email)) {
        showToast('Email tersebut sudah terdaftar.', 'error');
        return;
    }

    const newUser = { name, email, wa, role, isDefaultPassword: role !== 'GUEST' };
    registeredUsers.push(newUser);
    if (IS_GAS_ENV) {
        runGas('addUserByWebmaster', [newUser]);
    }
    e.target.reset();
    renderWebmasterUsers();
    updateDashboardStats();
    showToast(`User ${name} (${ROLE_PERMISSIONS[role].label}) berhasil ditambahkan!`, 'success');
}

function updateUserRoleByWebmaster(idx, newRole) {
    if (currentUser.role !== 'WEBMASTER') return;
    registeredUsers[idx].role = newRole;
    if (IS_GAS_ENV) {
        runGas('updateUserRoleInSheet', [registeredUsers[idx].email, newRole]);
    }
    renderWebmasterUsers();
    showToast(`Role ${registeredUsers[idx].name} diubah menjadi ${ROLE_PERMISSIONS[newRole].label}`, 'info');
}

function switchToUserAccount(idx) {
    currentUser = { ...registeredUsers[idx] };
    applyRolePermissions();
    switchTab('dashboard');
    renderAll();
    showToast(`Beralih ke akun: ${currentUser.name} (${ROLE_PERMISSIONS[currentUser.role].label})`, 'success');
}

function deleteWebmasterUser(idx) {
    const removed = registeredUsers.splice(idx, 1)[0];
    if (IS_GAS_ENV && removed) {
        runGas('deleteUserInSheet', [removed.email]);
    }
    renderWebmasterUsers();
    updateDashboardStats();
    showToast(`User ${removed.name} dihapus dari daftar akses.`, 'info');
}

// --- 14B. WEBMASTER: HISTORI SEMUA MODUL & CETAK LAPORAN ---
function getUnifiedModuleHistory() {
    const records = [];

    designOrders.forEach(o => {
        records.push({
            dateISO: o.dateISO || todayStr,
            moduleKey: 'DESIGN',
            moduleLabel: 'Job Tracker V.2.0',
            badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
            refId: o.id,
            title: `${o.produk} (${o.stores.join(', ')})`,
            detail: `${o.jenis} • Deadline: ${formatShortDeadlineID(o.deadline)}${o.isUrgent ? ' • [URGENT]' : ''}${o.revisionCount ? ` • Rev ${o.revisionCount}x` : ''}`,
            actor: `${o.creatorName} → PIC: ${o.pic}`,
            status: o.accAdmin ? `${o.status} (ACC)` : o.status
        });
    });

    studioBookings.forEach(s => {
        records.push({
            dateISO: s.date || todayStr,
            moduleKey: 'STUDIO',
            moduleLabel: 'Jadwal Studio Foto',
            badgeClass: 'bg-brand-50 text-brand-800 border-brand-200',
            refId: `STD-${s.id}`,
            title: s.keperluan,
            detail: `Jam ${s.startTime} - ${s.endTime} • Divisi: ${s.divisi}${s.peralatan ? ` • Alat: ${s.peralatan}` : ''}`,
            actor: s.user,
            status: s.status
        });
    });

    meetingBookings.forEach(m => {
        records.push({
            dateISO: m.date || todayStr,
            moduleKey: 'MEETING',
            moduleLabel: 'Jadwal Ruang Meeting',
            badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
            refId: `MTG-${m.id}`,
            title: m.agenda,
            detail: `${m.room} • Jam ${m.startTime} - ${m.endTime} • Divisi: ${m.divisi}`,
            actor: m.user,
            status: m.status
        });
    });

    announcements.forEach(a => {
        records.push({
            dateISO: a.dateISO || todayStr,
            moduleKey: 'ANNOUNCEMENT',
            moduleLabel: 'Pengumuman Kantor',
            badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
            refId: `ANN-${a.id}`,
            title: a.title,
            detail: `${a.category} • ${a.content}`,
            actor: a.author,
            status: 'Terbit'
        });
    });

    jobVacancies.forEach(j => {
        records.push({
            dateISO: j.dateISO || todayStr,
            moduleKey: 'JOB',
            moduleLabel: 'Info Lowongan Kerja',
            badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
            refId: `JOB-${j.id}`,
            title: `${j.title} (${j.dept})`,
            detail: `${j.type} • ${j.desc}`,
            actor: j.author,
            status: 'Aktif'
        });
    });

    products.forEach(p => {
        records.push({
            dateISO: p.dateISO || todayStr,
            moduleKey: 'PRODUCT',
            moduleLabel: 'Product Knowledge',
            badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
            refId: p.sku,
            title: p.name,
            detail: `${p.category} • ${p.usp}`,
            actor: p.creatorEmail || 'Tim Produk',
            status: `${p.specs.length} Spesifikasi`
        });
    });

    productLoans.forEach(l => {
        records.push({
            dateISO: l.dateISO || todayStr,
            moduleKey: 'LOAN',
            moduleLabel: 'Peminjaman Produk',
            badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
            refId: l.id,
            title: `${l.productName} (${l.division})`,
            detail: `Pinjam: ${formatDayDateTimeShortID(l.borrowTime || l.dateISO)} • Keperluan: ${l.purpose} • ACC Kepala: ${l.leaderAcc || 'Menunggu'}${l.returnedAt ? ` • Kembali: ${formatDayDateTimeShortID(l.returnedAt)}` : ''}`,
            actor: l.borrower,
            status: (l.status === 'Selesai!' && l.warehouseAcc) ? 'Selesai! (ACC Gudang)' : (l.leaderAcc === 'Cancel' ? 'Cancel (Kepala)' : l.status)
        });
    });

    return records.sort((a, b) => b.dateISO.localeCompare(a.dateISO));
}

let wmHistoryFilterInitialized = false;

function populateWebmasterHistoryYears(resetToLatest = false) {
    const yearSelect = document.getElementById('wm-filter-year');
    const monthSelect = document.getElementById('wm-filter-month');
    if (!yearSelect) return;

    const prevYear = yearSelect.value || 'ALL';
    const historyItems = getUnifiedModuleHistory();
    const yearsSet = new Set([currentYearStr, '2025', '2024']);
    const yearMonths = [];

    historyItems.forEach(r => {
        if (r.dateISO && /^\d{4}-\d{2}/.test(r.dateISO)) {
            yearsSet.add(r.dateISO.substring(0, 4));
            yearMonths.push(r.dateISO.substring(0, 7));
        }
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    yearSelect.innerHTML = '<option value="ALL">Semua Tahun</option>' +
        sortedYears.map(y => `<option value="${y}">${y}</option>`).join('');

    if (!wmHistoryFilterInitialized || resetToLatest) {
        let latestYear = currentYearStr;
        let latestMonth = currentMonthStr;
        if (yearMonths.length > 0) {
            yearMonths.sort((a, b) => b.localeCompare(a));
            const newestYM = yearMonths[0];
            latestYear = newestYM.substring(0, 4);
            latestMonth = newestYM.substring(5, 7);
        }
        yearSelect.value = latestYear;
        if (monthSelect) monthSelect.value = latestMonth;
        wmHistoryFilterInitialized = true;
    } else {
        yearSelect.value = prevYear;
    }
}

let wmHistoryShowAll = false;
const WM_HISTORY_LIMIT = 100;

function toggleWmHistoryShowAll() {
    wmHistoryShowAll = !wmHistoryShowAll;
    renderWebmasterHistory();
}

function renderWebmasterHistory(forceFull = false) {
    const tbody = document.getElementById('wm-history-tbody');
    if (!tbody) return;

    const moduleVal = document.getElementById('wm-filter-module').value;
    const yearVal = document.getElementById('wm-filter-year').value;
    const monthVal = document.getElementById('wm-filter-month').value;
    const searchVal = document.getElementById('wm-filter-search').value.toLowerCase().trim();

    const allHistory = getUnifiedModuleHistory();
    const filtered = allHistory.filter(item => {
        const iYear = item.dateISO ? item.dateISO.substring(0, 4) : '';
        const iMonth = item.dateISO ? item.dateISO.substring(5, 7) : '';
        const matchModule = moduleVal === 'ALL' || item.moduleKey === moduleVal;
        const matchYear = yearVal === 'ALL' || iYear === yearVal;
        const matchMonth = monthVal === 'ALL' || iMonth === monthVal;
        const matchSearch = !searchVal ||
            item.title.toLowerCase().includes(searchVal) ||
            item.detail.toLowerCase().includes(searchVal) ||
            item.actor.toLowerCase().includes(searchVal) ||
            item.refId.toLowerCase().includes(searchVal);
        return matchModule && matchYear && matchMonth && matchSearch;
    });

    // Update ringkasan angka
    document.getElementById('wm-hist-total').textContent = filtered.length;
    document.getElementById('wm-hist-design').textContent = filtered.filter(i => i.moduleKey === 'DESIGN').length;
    document.getElementById('wm-hist-studio').textContent = filtered.filter(i => i.moduleKey === 'STUDIO').length;
    document.getElementById('wm-hist-meeting').textContent = filtered.filter(i => i.moduleKey === 'MEETING').length;
    document.getElementById('wm-hist-other').textContent = filtered.filter(i => ['ANNOUNCEMENT', 'JOB', 'PRODUCT', 'LOAN'].includes(i.moduleKey)).length;

    if (filtered.length === 0) {
        const msg = !isInitialDataLoaded ? 'Memuat histori aktivitas real-time...' : 'Tidak ada data histori yang cocok dengan filter laporan.';
        tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-500">${msg}</td></tr>`;
        return;
    }

    const showAll = forceFull || wmHistoryShowAll || filtered.length <= WM_HISTORY_LIMIT;
    const visible = showAll ? filtered : filtered.slice(0, WM_HISTORY_LIMIT);

    const rowsHtml = visible.map((item, idx) => `
        <tr class="hover:bg-slate-50/80 transition-colors align-top">
            <td class="py-3 px-4 text-center font-semibold text-slate-500">${idx + 1}</td>
            <td class="py-3 px-4 whitespace-nowrap font-semibold text-slate-800">${escHtml(formatDateID(item.dateISO))}</td>
            <td class="py-3 px-4 whitespace-nowrap">
                <span class="inline-block text-[11px] font-bold px-2 py-0.5 rounded-md border ${item.badgeClass}">${escHtml(item.moduleLabel)}</span>
            </td>
            <td class="py-3 px-4 whitespace-nowrap font-bold text-slate-700">${escHtml(item.refId)}</td>
            <td class="py-3 px-4 max-w-md">
                <p class="font-bold text-slate-900">${escHtml(item.title)}</p>
                <p class="text-[11px] text-slate-500 mt-0.5 leading-relaxed">${escHtml(item.detail)}</p>
            </td>
            <td class="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">${escHtml(item.actor)}</td>
            <td class="py-3 px-4 whitespace-nowrap">
                <span class="inline-block text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800">${escHtml(item.status)}</span>
            </td>
        </tr>
    `).join('');

    const capRowHtml = (!forceFull && filtered.length > WM_HISTORY_LIMIT)
        ? `<tr class="no-print bg-slate-50"><td colspan="7" class="py-3 px-4 text-center">
            <span class="text-xs text-slate-600 mr-3">Menampilkan ${visible.length} dari ${filtered.length} aktivitas.</span>
            <button type="button" onclick="toggleWmHistoryShowAll()" class="jc-touch-btn px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors">
                ${wmHistoryShowAll ? `Batasi ${WM_HISTORY_LIMIT} Baris` : `Tampilkan Semua (${filtered.length})`}
            </button>
          </td></tr>`
        : '';

    tbody.innerHTML = rowsHtml + capRowHtml;
}

function printWebmasterReport() {
    if (currentUser.role !== 'WEBMASTER') {
        showToast('Hanya Webmaster yang dapat mencetak laporan gabungan.', 'error');
        return;
    }
    renderWebmasterHistory(true);

    const modSelect = document.getElementById('wm-filter-module');
    const yearVal = document.getElementById('wm-filter-year').value;
    const monthSelect = document.getElementById('wm-filter-month');
    const monthVal = monthSelect.value;

    let periodLabel = 'Semua Periode';
    if (yearVal !== 'ALL' && monthVal !== 'ALL') {
        periodLabel = `${monthSelect.options[monthSelect.selectedIndex].text} ${yearVal}`;
    } else if (yearVal !== 'ALL') {
        periodLabel = `Tahun ${yearVal}`;
    } else if (monthVal !== 'ALL') {
        periodLabel = `Bulan ${monthSelect.options[monthSelect.selectedIndex].text} (Semua Tahun)`;
    }

    const nowStr = new Date().toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    document.getElementById('print-report-by').textContent = `${currentUser.name} (${currentUser.email})`;
    document.getElementById('print-report-time').textContent = `${nowStr} WIB`;
    document.getElementById('print-report-module').textContent = modSelect.options[modSelect.selectedIndex].text;
    document.getElementById('print-report-period').textContent = periodLabel;

    window.print();
}

// --- 15. TOAST NOTIFICATION ---
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    
    const colors = {
        success: 'bg-slate-900 text-white border-l-4 border-emerald-400',
        error: 'bg-rose-950 text-white border-l-4 border-rose-500',
        info: 'bg-slate-900 text-white border-l-4 border-brand-400'
    };

    const icons = {
        success: 'fa-circle-check text-emerald-400',
        error: 'fa-circle-exclamation text-rose-400',
        info: 'fa-circle-info text-brand-400'
    };

    toast.className = `${colors[type]} px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center gap-3 pointer-events-auto fade-in`;
    toast.innerHTML = `<i class="fa-solid ${icons[type]} text-sm"></i><span>${escHtml(message)}</span>`;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// --- 16. JC HELPER AI (ASISTEN WHATSAPP, SOP/FAQ & APPROVAL CEPAT) ---
function initHelperView() {
    const urlEl = document.getElementById('helper-webhook-url');
    if (urlEl) urlEl.textContent = helperWebhookFullUrl;

    populateHelperSimUsers();
    updateHelperSimIdentity();
    renderHelperDocs();
    switchHelperSubTab(activeHelperSubTab || 'chat');

    if (helperChatMessages.length === 0) {
        const perms = ROLE_PERMISSIONS[currentUser.role] || ROLE_PERMISSIONS.GUEST;
        const canAcc = Boolean(perms.canAccLoanLeader);
        helperChatMessages.push({
            sender: 'bot',
            badge: 'Sistem',
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            text: [
                `Halo *${currentUser.name || 'Rekan JC'}* (${perms.label})! Saya *JC Helper*.`,
                'Anda bisa langsung bertanya tentang *Product Knowledge*, *SOP/FAQ*, antrean *Job Tracker*, *Jadwal Studio/Meeting*, atau *Peminjaman Produk*.',
                canAcc
                    ? 'Karena role Anda berwenang melakukan ACC, Anda juga bisa menguji balas *ACC PJM-xxxx* atau *CANCEL PJM-xxxx* langsung dari simulator ini!'
                    : 'Coba klik salah satu tombol cepat di bawah untuk langsung menguji respons JC Helper.'
            ].join('\n\n')
        });
    }
    renderHelperChatMessages();

    if (!helperStatusLoaded && IS_GAS_ENV) {
        helperStatusLoaded = true;
        runGas('invokeJcHelperApi', ['status', {}], res => {
            if (!res || !res.success) {
                helperStatusLoaded = false;
                updateHelperStatusBadges(null);
                return;
            }
            if (res.webhookUrl) {
                helperWebhookFullUrl = res.webhookUrl;
                const el = document.getElementById('helper-webhook-url');
                if (el) el.textContent = helperWebhookFullUrl;
            }
            updateHelperStatusBadges(res);
        }, () => {
            helperStatusLoaded = false;
            updateHelperStatusBadges(null);
        });
    }
}

function updateHelperStatusBadges(statusRes) {
    const gemEl = document.getElementById('helper-badge-gemini');
    const waEl = document.getElementById('helper-badge-wa');
    if (gemEl) {
        if (statusRes && statusRes.geminiReady) {
            const mdl = escHtml(statusRes.geminiModel || 'gemini-4-hydrogen');
            gemEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span>Gemini AI: Aktif (${mdl})</span>`;
        } else if (statusRes) {
            gemEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span><span>Gemini AI: Mode Ringkas (Belum Set API Key)</span>`;
        } else {
            gemEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>Gemini AI: Mode Lokal</span>`;
        }
    }
    if (waEl) {
        if (statusRes && statusRes.whatsappReady) {
            waEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span>Webhook WA: Terhubung Live</span>`;
        } else {
            waEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-sky-400"></span><span>Webhook WA: Siap Colok</span>`;
        }
    }
}

function switchHelperSubTab(subTab) {
    const isWebmaster = currentUser.role === 'WEBMASTER';
    const target = (subTab === 'logs' && !isWebmaster) ? 'chat' : (['chat', 'docs', 'logs'].includes(subTab) ? subTab : 'chat');
    activeHelperSubTab = target;

    const panels = {
        chat: document.getElementById('helper-panel-chat'),
        docs: document.getElementById('helper-panel-docs'),
        logs: document.getElementById('helper-panel-logs')
    };
    const btns = {
        chat: document.getElementById('helper-tab-chat'),
        docs: document.getElementById('helper-tab-docs'),
        logs: document.getElementById('helper-tab-logs')
    };

    Object.keys(panels).forEach(k => {
        if (panels[k]) panels[k].classList.toggle('hidden', k !== target);
    });
    Object.keys(btns).forEach(k => {
        const b = btns[k];
        if (!b) return;
        const isActive = k === target;
        b.className = `${k === 'logs' && !isWebmaster ? 'hidden ' : ''}flex-1 min-w-[140px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all ${
            isActive
                ? 'font-extrabold bg-slate-900 text-white shadow-sm'
                : 'font-bold text-slate-600 hover:bg-white/70'
        }`;
    });

    if (target === 'docs') renderHelperDocs();
    else if (target === 'logs' && isWebmaster) loadHelperLogs();
}

function populateHelperSimUsers() {
    const sel = document.getElementById('helper-sim-user');
    if (!sel) return;
    const prevVal = sel.value;
    const staff = registeredUsers
        .filter(u => u.role && u.role !== 'GUEST')
        .slice()
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    sel.innerHTML = '<option value="">Akun Saya Sendiri</option>' + staff.map(u => {
        const roleLbl = ROLE_PERMISSIONS[u.role]?.label || u.role;
        return `<option value="${escHtml(u.email)}">${escHtml(u.name)} (${escHtml(roleLbl)})</option>`;
    }).join('');
    if (prevVal && staff.some(u => u.email === prevVal)) {
        sel.value = prevVal;
    }
}

function getActiveHelperSimUser() {
    const sel = document.getElementById('helper-sim-user');
    if (currentUser.role === 'WEBMASTER' && sel && sel.value) {
        const match = registeredUsers.find(u => u.email.toLowerCase() === sel.value.toLowerCase());
        if (match) return match;
    }
    return currentUser;
}

function updateHelperSimIdentity() {
    const el = document.getElementById('helper-sim-identity');
    if (!el) return;
    const actor = getActiveHelperSimUser();
    const roleLbl = ROLE_PERMISSIONS[actor.role]?.label || actor.role;
    const waText = actor.wa ? ` • WA ${actor.wa}` : '';
    const isSim = actor.email && currentUser.email && actor.email.toLowerCase() !== currentUser.email.toLowerCase();
    el.textContent = `${isSim ? 'Simulasi: ' : ''}${actor.name} (${roleLbl})${waText}`;
}

function formatWaMarkdown(rawText) {
    return escHtml(rawText || '')
        .replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>')
        .replace(/_([^_\n]+)_/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
}

function renderHelperChatMessages() {
    const box = document.getElementById('helper-chat-messages');
    if (!box) return;
    box.innerHTML = helperChatMessages.map(m => {
        const isUser = m.sender === 'user';
        const alignCls = isUser ? 'justify-end' : 'justify-start';
        const bubbleCls = isUser
            ? 'bg-emerald-600 text-white rounded-2xl rounded-br-sm'
            : 'bg-white text-slate-800 border border-slate-200/90 rounded-2xl rounded-bl-sm';
        const metaCls = isUser ? 'text-emerald-100' : 'text-slate-500';
        const badgeHtml = (!isUser && m.badge)
            ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${m.badgeClass || 'bg-slate-100 text-slate-700'}">${escHtml(m.badge)}</span>`
            : '';
        return `
            <div class="flex ${alignCls}">
                <div class="max-w-[88%] sm:max-w-[78%] px-4 py-3 shadow-sm ${bubbleCls}">
                    ${badgeHtml ? `<div class="mb-1.5 flex items-center gap-1.5">${badgeHtml}</div>` : ''}
                    <div class="text-xs sm:text-[13px] leading-relaxed break-words">${m.isTyping ? '<span class="inline-flex items-center gap-1.5 text-slate-500"><i class="fa-solid fa-circle-notch fa-spin text-emerald-600"></i>JC Helper sedang memproses...</span>' : formatWaMarkdown(m.text)}</div>
                    <div class="mt-1.5 text-[11px] ${metaCls} text-right">${escHtml(m.actorLabel ? `${m.actorLabel} • ` : '')}${escHtml(m.time || '')}</div>
                </div>
            </div>
        `;
    }).join('');
    box.scrollTop = box.scrollHeight;
}

function sendQuickHelperPrompt(promptText) {
    const input = document.getElementById('helper-chat-input');
    if (!input) return;
    input.value = promptText;
    const form = document.getElementById('form-helper-chat');
    if (form) form.requestSubmit();
}

function prefillHelperPrompt(promptText) {
    const input = document.getElementById('helper-chat-input');
    if (!input) return;
    input.value = promptText;
    input.focus();
    input.setSelectionRange(promptText.length, promptText.length);
}

function handleSendHelperChat(e) {
    e.preventDefault();
    const input = document.getElementById('helper-chat-input');
    const sendBtn = document.getElementById('btn-helper-send');
    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;

    const actor = getActiveHelperSimUser();
    const isSim = currentUser.role === 'WEBMASTER' && actor.email && actor.email.toLowerCase() !== currentUser.email.toLowerCase();
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    helperChatMessages.push({
        sender: 'user',
        text: msg,
        actorLabel: isSim ? `Simulasi: ${actor.name}` : actor.name,
        time: nowTime
    });
    const typingIdx = helperChatMessages.length;
    helperChatMessages.push({
        sender: 'bot',
        isTyping: true,
        text: '',
        time: nowTime
    });
    input.value = '';
    renderHelperChatMessages();

    if (!IS_GAS_ENV) {
        helperChatMessages[typingIdx] = {
            sender: 'bot',
            badge: 'Offline',
            badgeClass: 'bg-amber-100 text-amber-800',
            text: 'JC Helper memerlukan koneksi ke server Cloudflare Pages (/api/jc-helper) dan Supabase.',
            time: nowTime
        };
        renderHelperChatMessages();
        return;
    }

    if (sendBtn) sendBtn.disabled = true;
    const payload = {
        message: msg,
        simulateEmail: isSim ? actor.email : '',
        simulatePhone: isSim ? (actor.wa || '') : ''
    };

    runGas('invokeJcHelperApi', ['chat', payload], res => {
        if (sendBtn) sendBtn.disabled = false;
        const replyTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        if (!res || !res.success) {
            helperChatMessages[typingIdx] = {
                sender: 'bot',
                badge: 'Kendala',
                badgeClass: 'bg-rose-100 text-rose-700',
                text: (res && res.message) ? res.message : 'Gagal menghubungi JC Helper API.',
                time: replyTime
            };
            renderHelperChatMessages();
            return;
        }

        let badge = 'Mode Ringkas';
        let badgeClass = 'bg-slate-100 text-slate-700';
        const intentStr = String(res.intent || '');
        if (res.actionExecuted) {
            const isApproval = intentStr.includes('approved') || intentStr.includes('cancelled');
            badge = isApproval ? 'Approval Cepat ⚡' : `Aksi Tulis AI ⚡ (${res.model || 'Gemini'})`;
            badgeClass = 'bg-emerald-100 text-emerald-800';
            showToast(isApproval ? 'Approval cepat berhasil diproses!' : 'Data berhasil disimpan ke JC PORTAL secara real-time!', 'success');
        } else if (intentStr.includes('conflict') || intentStr.includes('sop_rejected') || intentStr.includes('invalid_args')) {
            badge = 'Validasi SOP / Jadwal';
            badgeClass = 'bg-amber-100 text-amber-800';
        } else if (intentStr.includes('denied')) {
            badge = 'RBAC Guard';
            badgeClass = 'bg-rose-100 text-rose-700';
        } else if (res.usedAi) {
            badge = `Gemini AI (${res.model || 'gemini-4-hydrogen'})`;
            badgeClass = 'bg-brand-100 text-brand-700';
        } else if (res.fallbackReason && /503|429|demand|overload|timeout/i.test(res.fallbackReason)) {
            badge = 'Mode Ringkas (Server AI Padat)';
            badgeClass = 'bg-amber-100 text-amber-800';
        }

        helperChatMessages[typingIdx] = {
            sender: 'bot',
            badge,
            badgeClass,
            text: res.reply || 'Tidak ada balasan dari JC Helper.',
            time: replyTime
        };
        renderHelperChatMessages();
    }, () => {
        if (sendBtn) sendBtn.disabled = false;
        const replyTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        helperChatMessages[typingIdx] = {
            sender: 'bot',
            badge: 'Error',
            badgeClass: 'bg-rose-100 text-rose-700',
            text: 'Koneksi ke endpoint /api/jc-helper gagal. Pastikan server sudah berjalan.',
            time: replyTime
        };
        renderHelperChatMessages();
    });
}

function copyHelperWebhookUrl() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(helperWebhookFullUrl)
            .then(() => showToast('URL Webhook WhatsApp berhasil disalin!', 'success'))
            .catch(() => showToast('Salin manual: ' + helperWebhookFullUrl, 'info'));
    } else {
        showToast('URL Webhook: ' + helperWebhookFullUrl, 'info');
    }
}

function renderHelperDocs() {
    const countEl = document.getElementById('helper-docs-count');
    if (countEl) countEl.textContent = helperDocs.length;

    const grid = document.getElementById('helper-docs-grid');
    if (!grid) return;

    const searchQ = (document.getElementById('filter-helper-docs-search')?.value || '').trim().toLowerCase();
    const typeF = document.getElementById('filter-helper-docs-type')?.value || 'ALL';
    const canManage = HELPER_DOC_MANAGE_ROLES.has(currentUser.role);

    const filtered = helperDocs.filter(d => {
        if (typeF !== 'ALL' && d.docType !== typeF) return false;
        if (searchQ) {
            const hay = `${d.title} ${d.division} ${d.docType} ${d.content}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
        }
        return true;
    });

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="md:col-span-2 py-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300">
                <i class="fa-solid fa-book-bookmark text-3xl text-slate-500 mb-2"></i>
                <p class="text-sm font-bold text-slate-700">${helperDocs.length === 0 ? 'Belum ada dokumen SOP / FAQ di JC Helper' : 'Tidak ada SOP / FAQ yang cocok dengan pencarian'}</p>
                <p class="text-xs text-slate-500 mt-1">${canManage ? 'Klik tombol "Tambah SOP / FAQ" untuk mulai melatih basis pengetahuan JC Helper.' : 'Hubungi HRD / Kepala Gudang / Webmaster untuk menambahkan dokumen SOP baru.'}</p>
            </div>
        `;
        return;
    }

    const typeStyle = {
        SOP: 'bg-brand-50 text-brand-700 border-brand-200',
        FAQ: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        INFO: 'bg-amber-50 text-amber-800 border-amber-200'
    };

    grid.innerHTML = filtered.map(d => {
        const badgeCls = typeStyle[d.docType] || 'bg-slate-100 text-slate-700 border-slate-200';
        const safeUrl = (d.sourceUrl && /^https?:\/\//i.test(d.sourceUrl)) ? d.sourceUrl : '';
        return `
            <article class="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-brand-300 transition-colors">
                <div class="space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${badgeCls}">${escHtml(d.docType)}</span>
                            <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">${escHtml(d.division || 'Umum')}</span>
                        </div>
                        ${canManage ? `
                            <div class="flex items-center gap-1 shrink-0">
                                <button type="button" aria-label="Edit SOP atau FAQ" onclick="openHelperDocModal('${escHtml(d.id)}')" class="jc-touch-btn p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-white transition-colors">
                                    <i class="fa-solid fa-pen-to-square text-xs"></i>
                                </button>
                                <button type="button" aria-label="Hapus SOP atau FAQ" onclick="requestDeleteRecord('helperDoc', '${escHtml(d.id)}')" class="jc-touch-btn p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white transition-colors">
                                    <i class="fa-solid fa-trash-can text-xs"></i>
                                </button>
                            </div>
                        ` : ''}
                    </div>
                    <h4 class="text-sm font-extrabold text-slate-900 leading-snug">${escHtml(d.title)}</h4>
                    <p class="text-xs text-slate-600 whitespace-pre-line leading-relaxed">${escHtml(d.content)}</p>
                </div>
                <div class="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>Diperbarui: ${escHtml(formatTimestampShortID(d.updatedAt))}</span>
                    ${safeUrl ? `<a href="${escHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="font-bold text-brand-600 hover:underline inline-flex items-center gap-1"><i class="fa-solid fa-arrow-up-right-from-square text-[11px]"></i>Referensi</a>` : ''}
                </div>
            </article>
        `;
    }).join('');
}

function openHelperDocModal(docId = '') {
    if (!HELPER_DOC_MANAGE_ROLES.has(currentUser.role)) {
        showToast('Hanya Webmaster, Web Admin, HRD, atau Kepala Gudang yang dapat mengelola SOP/FAQ JC Helper.', 'error');
        return;
    }
    const form = document.getElementById('form-helper-doc');
    if (form) form.reset();
    const idEl = document.getElementById('helper-doc-id');
    const titleHeader = document.getElementById('modal-helper-doc-title');

    if (docId) {
        const doc = helperDocs.find(d => String(d.id) === String(docId));
        if (!doc) return;
        if (idEl) idEl.value = doc.id;
        if (titleHeader) titleHeader.textContent = 'Edit Dokumen SOP / FAQ JC Helper';
        document.getElementById('helper-doc-title').value = doc.title || '';
        document.getElementById('helper-doc-type').value = doc.docType || 'SOP';
        document.getElementById('helper-doc-division').value = doc.division || 'Umum';
        document.getElementById('helper-doc-content').value = doc.content || '';
        document.getElementById('helper-doc-url').value = doc.sourceUrl || '';
    } else {
        if (idEl) idEl.value = '';
        if (titleHeader) titleHeader.textContent = 'Tambah Dokumen SOP / FAQ JC Helper';
        document.getElementById('helper-doc-division').value = currentUser.role === 'KEPALA_GUDANG' ? 'Gudang' : 'Umum';
    }
    toggleModal('modal-helper-doc');
}

function handleSaveHelperDoc(e) {
    e.preventDefault();
    if (!HELPER_DOC_MANAGE_ROLES.has(currentUser.role)) {
        showToast('Akses ditolak.', 'error');
        return;
    }
    const docId = document.getElementById('helper-doc-id').value.trim();
    const payload = {
        title: document.getElementById('helper-doc-title').value.trim(),
        docType: document.getElementById('helper-doc-type').value,
        division: document.getElementById('helper-doc-division').value.trim() || 'Umum',
        content: document.getElementById('helper-doc-content').value.trim(),
        sourceUrl: document.getElementById('helper-doc-url').value.trim()
    };
    if (!payload.title || !payload.content) {
        showToast('Judul dan isi SOP/FAQ wajib diisi.', 'error');
        return;
    }

    if (!IS_GAS_ENV) {
        if (docId) {
            const idx = helperDocs.findIndex(d => String(d.id) === docId);
            if (idx !== -1) helperDocs[idx] = { ...helperDocs[idx], ...payload, updatedAt: getNowTimestampISO() };
        } else {
            helperDocs.unshift({ id: 'DOC-' + Date.now(), ...payload, createdBy: currentUser.email, updatedAt: getNowTimestampISO() });
        }
        renderHelperDocs();
        toggleModal('modal-helper-doc');
        showToast('Dokumen SOP/FAQ tersimpan (lokal).', 'success');
        return;
    }

    const fnName = docId ? 'updateHelperDocInDb' : 'saveHelperDocToDb';
    const fnArgs = docId ? [docId, payload] : [payload];
    runGas(fnName, fnArgs, res => {
        if (!res || !res.success) return;
        if (res.doc) {
            const idx = helperDocs.findIndex(d => String(d.id) === String(res.doc.id));
            if (idx !== -1) helperDocs[idx] = res.doc;
            else helperDocs.unshift(res.doc);
        }
        renderHelperDocs();
        toggleModal('modal-helper-doc');
        showToast(docId ? 'Dokumen SOP/FAQ berhasil diperbarui!' : 'Dokumen SOP/FAQ ditambahkan ke JC Helper!', 'success');
    });
}

function loadHelperLogs() {
    if (currentUser.role !== 'WEBMASTER') return;
    const tbody = document.getElementById('helper-logs-tbody');
    const mobileCards = document.getElementById('helper-logs-mobile-cards');
    if (!tbody) return;
    if (!IS_GAS_ENV) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-500">Mode lokal: tidak terhubung ke server Supabase.</td></tr>';
        if (mobileCards) mobileCards.innerHTML = '<div class="p-6 text-center text-xs text-slate-500">Mode lokal: tidak terhubung ke server Supabase.</div>';
        return;
    }
    tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-500"><i class="fa-solid fa-circle-notch fa-spin mr-1.5 text-brand-600"></i>Memuat audit log JC Helper...</td></tr>';
    if (mobileCards) mobileCards.innerHTML = '<div class="p-6 text-center text-xs text-slate-500"><i class="fa-solid fa-circle-notch fa-spin mr-1.5 text-brand-600"></i>Memuat audit log JC Helper...</div>';

    runGas('invokeJcHelperApi', ['list_logs', {}], res => {
        if (!res || !res.success) {
            const errTxt = escHtml(res?.message || 'Gagal memuat log.');
            tbody.innerHTML = `<tr><td colspan="4" class="py-8 text-center text-rose-600">${errTxt}</td></tr>`;
            if (mobileCards) mobileCards.innerHTML = `<div class="p-6 text-center text-xs text-rose-600">${errTxt}</div>`;
            return;
        }
        const logs = Array.isArray(res.logs) ? res.logs : [];
        if (logs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-slate-500">Belum ada aktivitas percakapan JC Helper.</td></tr>';
            if (mobileCards) mobileCards.innerHTML = '<div class="p-6 text-center text-xs text-slate-500">Belum ada aktivitas percakapan JC Helper.</div>';
            return;
        }
        tbody.innerHTML = logs.map(l => {
            const isOut = l.direction === 'outbound';
            const dirBadge = isOut
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-sky-50 text-sky-700 border-sky-200';
            const dtStr = l.created_at ? new Date(l.created_at).toLocaleString('id-ID', {
                day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
            }) : '-';
            const msgText = l.message_text || l.message || '';
            const phoneOrEmail = l.user_email || l.wa_phone || l.phone || '-';
            const reasonHint = l.action_payload && l.action_payload.fallbackReason
                ? `<p class="text-[11px] text-amber-700 mt-1 font-medium">${escHtml(l.action_payload.fallbackReason)}</p>`
                : '';
            return `
                <tr class="hover:bg-slate-50/80 align-top">
                    <td class="py-3 px-4 whitespace-nowrap text-slate-600 font-medium">${escHtml(dtStr)}</td>
                    <td class="py-3 px-4 whitespace-nowrap">
                        <p class="font-bold text-slate-800">${escHtml(phoneOrEmail)}</p>
                        <span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${escHtml(l.user_role || '-')}</span>
                    </td>
                    <td class="py-3 px-4 whitespace-nowrap">
                        <span class="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded border ${dirBadge}">${isOut ? 'BALASAN BOT' : 'PESAN MASUK'}</span>
                        <p class="text-[11px] text-slate-500 mt-1">${escHtml(l.intent || '-')}</p>
                        ${reasonHint}
                    </td>
                    <td class="py-3 px-4 text-slate-700 max-w-md whitespace-pre-line break-words">${escHtml(msgText.slice(0, 320))}${msgText.length > 320 ? '…' : ''}</td>
                </tr>
            `;
        }).join('');

        if (mobileCards) {
            mobileCards.innerHTML = logs.map(l => {
                const isOut = l.direction === 'outbound';
                const dirBadge = isOut
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-sky-50 text-sky-700 border-sky-200';
                const dtStr = l.created_at ? new Date(l.created_at).toLocaleString('id-ID', {
                    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                }) : '-';
                const msgText = l.message_text || l.message || '';
                const phoneOrEmail = l.user_email || l.wa_phone || l.phone || '-';
                const reasonHint = l.action_payload && l.action_payload.fallbackReason
                    ? `<p class="text-[11px] text-amber-700 font-medium">${escHtml(l.action_payload.fallbackReason)}</p>`
                    : '';
                return `
                    <div class="p-4 space-y-2 bg-white">
                        <div class="flex items-center justify-between gap-2">
                            <span class="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded border ${dirBadge}">${isOut ? 'BALASAN BOT' : 'PESAN MASUK'}</span>
                            <span class="text-[11px] text-slate-500 font-medium">${escHtml(dtStr)}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 text-xs">
                            <span class="font-bold text-slate-900">${escHtml(phoneOrEmail)}</span>
                            <span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${escHtml(l.user_role || '-')}</span>
                            <span class="text-[11px] text-slate-500">• ${escHtml(l.intent || '-')}</span>
                        </div>
                        ${reasonHint}
                        <p class="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 whitespace-pre-line break-words">${escHtml(msgText.slice(0, 320))}${msgText.length > 320 ? '…' : ''}</p>
                    </div>
                `;
            }).join('');
        }
    }, () => {
        tbody.innerHTML = '<tr><td colspan="4" class="py-8 text-center text-rose-600">Gagal menghubungi /api/jc-helper.</td></tr>';
        if (mobileCards) mobileCards.innerHTML = '<div class="p-6 text-center text-xs text-rose-600">Gagal menghubungi /api/jc-helper.</div>';
    });
}

// --- 17. MODUL PENGAJUAN CUTI KARYAWAN (HRD RINGAN — SOP TERBARU) ---
const ANNUAL_LEAVE_QUOTA = 12;
const MONTH_NAMES_ID_FULL = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function expandDateRangeISO(startISO, endISO) {
    const out = [];
    if (!startISO) return out;
    const s = new Date(`${startISO}T00:00:00`);
    const e = new Date(`${(endISO || startISO)}T00:00:00`);
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return out;
    const cur = new Date(s);
    while (cur <= e && out.length < 31) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, '0');
        const d = String(cur.getDate()).padStart(2, '0');
        out.push(`${y}-${m}-${d}`);
        cur.setDate(cur.getDate() + 1);
    }
    return out;
}

function canAccLeaveLeader() {
    return Boolean(ROLE_PERMISSIONS[currentUser.role]?.canAccLoanLeader);
}

function canAccLeaveHrd() {
    return currentUser.role === 'HRD' || currentUser.role === 'WEBMASTER';
}

function canViewAllLeaves() {
    return canAccLeaveLeader() || canAccLeaveHrd();
}

function computeLeaveQuotaForUser(email, year) {
    const emailLower = String(email || '').trim().toLowerCase();
    const targetYear = Number(year) || todayObj.getFullYear();
    const userLeaves = leaveRequests.filter(lr =>
        (lr.creatorEmail || '').toLowerCase() === emailLower &&
        Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) === targetYear
    );

    const approvedMonthCounts = {};
    const activeMonthCounts = {};
    let approvedDays = 0;
    let pendingDays = 0;

    userLeaves.forEach(lr => {
        if (lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel') return;
        const days = expandDateRangeISO(lr.startDate, lr.endDate);
        const isApproved = lr.hrdAcc === 'Ya';
        if (isApproved) approvedDays += days.length;
        else pendingDays += days.length;

        days.forEach(dISO => {
            const mIdx = Number(dISO.slice(5, 7)) - 1;
            activeMonthCounts[mIdx] = (activeMonthCounts[mIdx] || 0) + 1;
            if (isApproved) {
                approvedMonthCounts[mIdx] = (approvedMonthCounts[mIdx] || 0) + 1;
            }
        });
    });

    const specialApprovedMonths = Object.keys(approvedMonthCounts)
        .filter(k => approvedMonthCounts[k] > 1)
        .map(k => ({ monthIdx: Number(k), monthName: MONTH_NAMES_ID_FULL[Number(k)], count: approvedMonthCounts[k] }));
    const specialActiveMonths = Object.keys(activeMonthCounts)
        .filter(k => activeMonthCounts[k] > 1)
        .map(k => ({ monthIdx: Number(k), monthName: MONTH_NAMES_ID_FULL[Number(k)], count: activeMonthCounts[k] }));

    return {
        year: targetYear,
        quota: ANNUAL_LEAVE_QUOTA,
        approvedDays,
        pendingDays,
        remaining: Math.max(0, ANNUAL_LEAVE_QUOTA - approvedDays),
        specialApprovedMonth: specialApprovedMonths[0] || null,
        specialActiveMonth: specialActiveMonths[0] || null,
        activeMonthCounts
    };
}

function validateLeaveRequestAgainstSop(email, startISO, endISO) {
    if (!startISO || !endISO) {
        return { valid: false, days: 0, message: 'Pilih tanggal mulai dan tanggal selesai cuti.' };
    }
    if (endISO < startISO) {
        return { valid: false, days: 0, message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.' };
    }
    const startYear = Number(startISO.slice(0, 4));
    const endYear = Number(endISO.slice(0, 4));
    if (startYear !== endYear) {
        return { valid: false, days: 0, message: 'Pengajuan cuti tidak boleh melintasi pergantian tahun. Buat pengajuan terpisah.' };
    }

    const candidateDays = expandDateRangeISO(startISO, endISO);
    if (candidateDays.length < 1 || candidateDays.length > 3) {
        return { valid: false, days: candidateDays.length, message: `Durasi dipilih ${candidateDays.length} hari. Maksimal 3 hari dalam 1 pengajuan sesuai SOP terbaru.` };
    }

    const emailLower = String(email || '').trim().toLowerCase();
    const activeLeaves = leaveRequests.filter(lr =>
        (lr.creatorEmail || '').toLowerCase() === emailLower &&
        lr.leaderAcc !== 'Cancel' &&
        lr.hrdAcc !== 'Cancel'
    );

    const overlap = activeLeaves.find(lr => lr.startDate <= endISO && lr.endDate >= startISO);
    if (overlap) {
        return { valid: false, days: candidateDays.length, message: `Tanggal bertabrakan dengan pengajuan cuti Anda sebelumnya (${overlap.id}: ${formatDateID(overlap.startDate)}).` };
    }

    const monthCounts = {};
    let totalYearDays = 0;
    activeLeaves
        .filter(lr => Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) === startYear)
        .forEach(lr => {
            expandDateRangeISO(lr.startDate, lr.endDate).forEach(dISO => {
                const mIdx = Number(dISO.slice(5, 7)) - 1;
                monthCounts[mIdx] = (monthCounts[mIdx] || 0) + 1;
                totalYearDays += 1;
            });
        });

    candidateDays.forEach(dISO => {
        const mIdx = Number(dISO.slice(5, 7)) - 1;
        monthCounts[mIdx] = (monthCounts[mIdx] || 0) + 1;
        totalYearDays += 1;
    });

    if (totalYearDays > ANNUAL_LEAVE_QUOTA) {
        return { valid: false, days: candidateDays.length, message: `Melebihi jatah cuti ${ANNUAL_LEAVE_QUOTA} hari/tahun untuk ${startYear} (total aktif akan menjadi ${totalYearDays} hari).` };
    }

    const overMonth = Object.keys(monthCounts).find(k => monthCounts[k] > 3);
    if (overMonth !== undefined) {
        return { valid: false, days: candidateDays.length, message: `Bulan ${MONTH_NAMES_ID_FULL[Number(overMonth)]} melebihi batas maksimal 3 hari cuti dalam 1 bulan.` };
    }

    const multiDayMonths = Object.keys(monthCounts).filter(k => monthCounts[k] > 1);
    if (multiDayMonths.length > 1) {
        const names = multiDayMonths.map(k => MONTH_NAMES_ID_FULL[Number(k)]).join(' & ');
        return { valid: false, days: candidateDays.length, message: `Hak cuti >1 hari dalam 1 bulan (maks. 3x) hanya boleh dipakai 1 bulan saja dalam setahun (bentrok: ${names}).` };
    }

    const usesSpecialQuota = multiDayMonths.length === 1 && candidateDays.some(d => Number(d.slice(5, 7)) - 1 === Number(multiDayMonths[0]));
    const qInfo = computeLeaveQuotaForUser(emailLower, startYear);
    return {
        valid: true,
        days: candidateDays.length,
        usesSpecialQuota,
        message: `Valid (${candidateDays.length} hari cuti). Sisa jatah resmi tahun ${startYear}: ${qInfo.remaining}/12 hari (baru terpotong setelah ACC HRD final).${usesSpecialQuota ? ' Catatan: pengajuan ini menggunakan hak khusus cuti >1 hari/bulan (1x/tahun).' : ''}`
    };
}

function populateLeaveYearFilter() {
    const sel = document.getElementById('filter-leave-year');
    if (!sel) return;
    const prevVal = sel.value;
    const years = new Set([String(todayObj.getFullYear())]);
    leaveRequests.forEach(lr => {
        const y = String(lr.leaveYear || (lr.startDate || '').slice(0, 4));
        if (/^\d{4}$/.test(y)) years.add(y);
    });
    const sorted = Array.from(years).sort((a, b) => Number(b) - Number(a));
    sel.innerHTML = sorted.map(y => `<option value="${y}">Tahun ${y}</option>`).join('');
    if (prevVal && sorted.includes(prevVal)) sel.value = prevVal;
}

function switchLeaveSubTab(subTab) {
    const canQuota = canAccLeaveHrd();
    const target = (subTab === 'quota' && canQuota) ? 'quota' : 'list';
    activeLeaveSubTab = target;

    const pList = document.getElementById('leave-panel-list');
    const pQuota = document.getElementById('leave-panel-quota');
    const bList = document.getElementById('leave-tab-list');
    const bQuota = document.getElementById('leave-tab-quota');

    if (pList) pList.classList.toggle('hidden', target !== 'list');
    if (pQuota) pQuota.classList.toggle('hidden', target !== 'quota');
    if (bList) {
        bList.className = `flex-1 min-w-[160px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all ${
            target === 'list' ? 'font-extrabold bg-slate-900 text-white shadow-sm' : 'font-bold text-slate-600 hover:bg-white/70'
        }`;
    }
    if (bQuota) {
        bQuota.className = `flex-1 min-w-[160px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all ${
            target === 'quota' ? 'font-extrabold bg-slate-900 text-white shadow-sm' : 'font-bold text-slate-600 hover:bg-white/70'
        }`;
    }

    if (target === 'quota') renderLeaveQuotaSummary();
    else renderLeaveTable();
}

function renderLeaveView() {
    const yearVal = Number(document.getElementById('filter-leave-year')?.value) || todayObj.getFullYear();
    const myQ = computeLeaveQuotaForUser(currentUser.email, yearVal);

    const remEl = document.getElementById('leave-stat-remaining');
    const usedSubEl = document.getElementById('leave-stat-used-sub');
    const specStatusEl = document.getElementById('leave-stat-special-status');
    const specSubEl = document.getElementById('leave-stat-special-sub');
    const pendEl = document.getElementById('leave-stat-pending');
    const appEl = document.getElementById('leave-stat-approved');
    const privSubEl = document.getElementById('leave-privacy-subtitle');

    if (remEl) remEl.textContent = `${myQ.remaining} / ${myQ.quota}`;
    if (usedSubEl) usedSubEl.textContent = `Terpakai: ${myQ.approvedDays} • Menunggu ACC: ${myQ.pendingDays}`;
    if (specStatusEl && specSubEl) {
        if (myQ.specialApprovedMonth) {
            specStatusEl.textContent = 'Sudah Terpakai';
            specStatusEl.className = 'text-base sm:text-lg font-extrabold text-amber-700 mt-2.5';
            specSubEl.textContent = `Bulan ${myQ.specialApprovedMonth.monthName} (${myQ.specialApprovedMonth.count} hari)`;
        } else if (myQ.specialActiveMonth) {
            specStatusEl.textContent = 'Diajukan (Menunggu)';
            specStatusEl.className = 'text-base sm:text-lg font-extrabold text-brand-700 mt-2.5';
            specSubEl.textContent = `Bulan ${myQ.specialActiveMonth.monthName} (${myQ.specialActiveMonth.count} hari)`;
        } else {
            specStatusEl.textContent = 'Tersedia';
            specStatusEl.className = 'text-base sm:text-lg font-extrabold text-emerald-700 mt-2.5';
            specSubEl.textContent = `1x per tahun ${yearVal} (SOP baru)`;
        }
    }

    const visibleInYear = getVisibleLeavesForCurrentUser().filter(lr => Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) === yearVal);
    if (pendEl) pendEl.textContent = visibleInYear.filter(lr => lr.leaderAcc !== 'Cancel' && lr.hrdAcc !== 'Cancel' && (lr.leaderAcc === 'Menunggu' || lr.hrdAcc === 'Menunggu')).length;
    if (appEl) appEl.textContent = visibleInYear.filter(lr => lr.hrdAcc === 'Ya').length;
    if (privSubEl) {
        privSubEl.textContent = canViewAllLeaves()
            ? 'Mode Pimpinan / HRD: menampilkan seluruh pengajuan cuti karyawan untuk proses ACC.'
            : 'Mode Privat: hanya menampilkan riwayat pengajuan cuti Anda sendiri.';
    }

    renderLeaveTable();
    if (canAccLeaveHrd()) renderLeaveQuotaSummary();
    if (canAccessHrdDashboard() && activePortalTab === 'hrd') renderHrdDashboard(false);
}

function getVisibleLeavesForCurrentUser() {
    if (canViewAllLeaves()) return leaveRequests.slice();
    const me = (currentUser.email || '').toLowerCase();
    return leaveRequests.filter(lr => (lr.creatorEmail || '').toLowerCase() === me);
}

function renderLeaveTable() {
    const tbody = document.getElementById('leave-tbody');
    const mobileCards = document.getElementById('leave-mobile-cards');
    if (!tbody) return;

    const searchQ = (document.getElementById('filter-leave-search')?.value || '').trim().toLowerCase();
    const yearVal = Number(document.getElementById('filter-leave-year')?.value) || todayObj.getFullYear();
    const statusF = document.getElementById('filter-leave-status')?.value || 'ALL';

    const allowLeader = canAccLeaveLeader();
    const allowHrd = canAccLeaveHrd();

    const filtered = getVisibleLeavesForCurrentUser().filter(lr => {
        if (Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) !== yearVal) return false;
        const isCancel = lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel';
        const isApproved = lr.hrdAcc === 'Ya';
        const isPending = !isCancel && !isApproved;
        if (statusF === 'PENDING' && !isPending) return false;
        if (statusF === 'APPROVED' && !isApproved) return false;
        if (statusF === 'CANCEL' && !isCancel) return false;
        if (searchQ) {
            const hay = `${lr.id} ${lr.employeeName} ${lr.division} ${lr.reason} ${lr.startDate}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
        }
        return true;
    }).sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));

    if (filtered.length === 0) {
        const emptyMsg = !isInitialDataLoaded ? 'Memuat data cuti real-time...' : `Belum ada pengajuan cuti untuk tahun ${yearVal}.`;
        tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
        if (mobileCards) mobileCards.innerHTML = `<div class="p-8 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        return;
    }

    const accBadge = (val, by, finalLabel = '') => {
        if (val === 'Ya') {
            return `<span class="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa-solid fa-check"></i>${finalLabel || 'Ya'}</span>${by ? `<p class="text-[11px] text-slate-500 mt-1">oleh ${escHtml(by)}</p>` : ''}`;
        }
        if (val === 'Cancel') {
            return `<span class="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200"><i class="fa-solid fa-xmark"></i>Cancel</span>${by ? `<p class="text-[11px] text-slate-500 mt-1">oleh ${escHtml(by)}</p>` : ''}`;
        }
        return `<span class="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200"><i class="fa-regular fa-clock"></i>Menunggu</span>`;
    };

    const renderAccControls = (lr, tier) => {
        const isLeaderTier = tier === 'leader';
        const curVal = isLeaderTier ? lr.leaderAcc : lr.hrdAcc;
        const by = isLeaderTier ? lr.leaderAccBy : lr.hrdAccBy;
        const canEdit = isLeaderTier ? (allowLeader && lr.hrdAcc !== 'Ya') : allowHrd;
        if (!canEdit) {
            return accBadge(curVal, by, isLeaderTier ? 'Disetujui' : 'Disetujui Final');
        }
        const fn = isLeaderTier ? 'handleUpdateLeaveLeaderAcc' : 'handleUpdateLeaveHrdAcc';
        return `
            <div class="space-y-1.5">
                <select aria-label="${isLeaderTier ? 'ACC Pimpinan' : 'ACC HRD'} ${escHtml(lr.id)}" onchange="${fn}('${escHtml(lr.id)}', this.value)" class="text-xs font-bold rounded-lg px-2.5 py-1.5 border ${curVal === 'Ya' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : (curVal === 'Cancel' ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-amber-50 border-amber-300 text-amber-800')} focus:outline-none focus:ring-2 focus:ring-purple-500">
                    <option value="Menunggu" ${curVal === 'Menunggu' ? 'selected' : ''}>⏳ Menunggu</option>
                    <option value="Ya" ${curVal === 'Ya' ? 'selected' : ''}>✅ ${isLeaderTier ? 'Ya (ACC)' : 'Ya (ACC Final)'}</option>
                    <option value="Cancel" ${curVal === 'Cancel' ? 'selected' : ''}>❌ Cancel / Tolak</option>
                </select>
                ${by ? `<p class="text-[11px] text-slate-500">oleh ${escHtml(by)}</p>` : ''}
            </div>
        `;
    };

    tbody.innerHTML = filtered.map(lr => {
        const rangeText = lr.startDate === lr.endDate
            ? formatDateID(lr.startDate)
            : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
        const empQ = computeLeaveQuotaForUser(lr.creatorEmail, yearVal);
        const canDel = (currentUser.role === 'WEBMASTER' || currentUser.role === 'HRD')
            || ((lr.creatorEmail || '').toLowerCase() === (currentUser.email || '').toLowerCase() && lr.hrdAcc !== 'Ya');
        return `
            <tr class="hover:bg-slate-50/80 transition-colors align-top">
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <p class="font-extrabold text-xs text-purple-700">${escHtml(lr.id)}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5">Ajuan: ${escHtml(formatDateID(lr.dateISO))}</p>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <p class="font-bold text-slate-900">${escHtml(lr.employeeName)}</p>
                    <p class="text-[11px] text-slate-500">${escHtml(lr.division || '-')}</p>
                    <span class="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">Sisa: ${empQ.remaining}/12 hari</span>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">
                    <p class="font-bold text-slate-800 text-xs">${escHtml(rangeText)}</p>
                    <span class="inline-block mt-1 text-[11px] font-extrabold px-2 py-0.5 rounded-md ${lr.daysCount > 1 ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-700'}">${lr.daysCount} Hari${lr.daysCount > 1 ? ' • Hak 3x/Bln' : ''}</span>
                </td>
                <td class="py-3.5 px-4 max-w-xs">
                    <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-line">${escHtml(lr.reason || '-')}</p>
                </td>
                <td class="py-3.5 px-4 whitespace-nowrap">${renderAccControls(lr, 'leader')}</td>
                <td class="py-3.5 px-4 whitespace-nowrap">${renderAccControls(lr, 'hrd')}</td>
                <td class="py-3.5 px-4 text-center whitespace-nowrap">
                    ${canDel ? `<button type="button" aria-label="Hapus pengajuan cuti ${escHtml(lr.id)}" onclick="requestDeleteRecord('leave', '${escHtml(lr.id)}')" class="jc-touch-btn p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"><i class="fa-solid fa-trash-can"></i></button>` : '<span class="text-[11px] font-semibold text-slate-500">Final</span>'}
                </td>
            </tr>
        `;
    }).join('');

    if (mobileCards) {
        mobileCards.innerHTML = filtered.map(lr => {
            const rangeText = lr.startDate === lr.endDate
                ? formatDateID(lr.startDate)
                : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
            const empQ = computeLeaveQuotaForUser(lr.creatorEmail, yearVal);
            const canDel = (currentUser.role === 'WEBMASTER' || currentUser.role === 'HRD')
                || ((lr.creatorEmail || '').toLowerCase() === (currentUser.email || '').toLowerCase() && lr.hrdAcc !== 'Ya');
            return `
                <div class="p-4 space-y-3 bg-white">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <div class="flex items-center gap-2">
                                <span class="text-xs font-extrabold text-purple-700">${escHtml(lr.id)}</span>
                                <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">${lr.daysCount} Hari</span>
                            </div>
                            <p class="text-sm font-bold text-slate-900 mt-1">${escHtml(lr.employeeName)} <span class="text-xs font-normal text-slate-500">• ${escHtml(lr.division || '-')}</span></p>
                            <p class="text-xs font-semibold text-slate-700 mt-0.5"><i class="fa-regular fa-calendar mr-1 text-purple-600"></i>${escHtml(rangeText)} <span class="text-[11px] text-slate-500">(Sisa: ${empQ.remaining}/12)</span></p>
                        </div>
                        ${canDel ? `<button type="button" aria-label="Hapus pengajuan cuti" onclick="requestDeleteRecord('leave', '${escHtml(lr.id)}')" class="jc-touch-btn p-2 text-slate-500 hover:text-rose-600"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                    </div>
                    <p class="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">${escHtml(lr.reason || '-')}</p>
                    <div class="grid grid-cols-2 gap-2.5 pt-1">
                        <div>
                            <p class="text-[11px] font-bold uppercase text-slate-500 mb-1">ACC Pimpinan</p>
                            ${renderAccControls(lr, 'leader')}
                        </div>
                        <div>
                            <p class="text-[11px] font-bold uppercase text-slate-500 mb-1">ACC HRD Final</p>
                            ${renderAccControls(lr, 'hrd')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }
}

function renderLeaveQuotaSummary() {
    if (!canAccLeaveHrd()) return;
    const tbody = document.getElementById('leave-quota-tbody');
    const mobileCards = document.getElementById('leave-quota-mobile-cards');
    if (!tbody) return;

    const yearVal = Number(document.getElementById('filter-leave-year')?.value) || todayObj.getFullYear();
    const q = (document.getElementById('filter-leave-quota-search')?.value || '').trim().toLowerCase();

    const staff = registeredUsers
        .filter(u => u.role && u.role !== 'GUEST')
        .filter(u => !q || `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q))
        .slice()
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    if (staff.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-500">Tidak ada karyawan yang cocok.</td></tr>';
        if (mobileCards) mobileCards.innerHTML = '<div class="p-6 text-center text-xs text-slate-500">Tidak ada karyawan yang cocok.</div>';
        return;
    }

    const mapped = staff.map(u => {
        const info = computeLeaveQuotaForUser(u.email, yearVal);
        const roleLbl = ROLE_PERMISSIONS[u.role]?.label || u.role;
        const remCls = info.remaining <= 2 ? 'bg-rose-100 text-rose-800' : (info.remaining <= 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800');
        const specialHtml = info.specialApprovedMonth
            ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold">Terpakai (${escHtml(info.specialApprovedMonth.monthName)} • ${info.specialApprovedMonth.count}h)</span>`
            : (info.specialActiveMonth
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 font-bold">Diajukan (${escHtml(info.specialActiveMonth.monthName)})</span>`
                : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">Tersedia (1x/thn)</span>`);
        return { u, info, roleLbl, remCls, specialHtml };
    });

    tbody.innerHTML = mapped.map(({ u, info, roleLbl, remCls, specialHtml }) => `
        <tr class="hover:bg-slate-50/80">
            <td class="py-3 px-4">
                <p class="font-bold text-slate-900">${escHtml(u.name)}</p>
                <p class="text-[11px] text-slate-500">${escHtml(roleLbl)} • ${escHtml(u.email)}</p>
            </td>
            <td class="py-3 px-4 text-center font-bold text-slate-700">${info.quota}</td>
            <td class="py-3 px-4 text-center font-extrabold text-purple-700">${info.approvedDays}</td>
            <td class="py-3 px-4 text-center font-bold text-amber-600">${info.pendingDays}</td>
            <td class="py-3 px-4 text-center"><span class="inline-block px-2.5 py-0.5 rounded-full font-extrabold ${remCls}">${info.remaining} Hari</span></td>
            <td class="py-3 px-4">${specialHtml}</td>
        </tr>
    `).join('');

    if (mobileCards) {
        mobileCards.innerHTML = mapped.map(({ u, info, roleLbl, remCls, specialHtml }) => `
            <div class="p-4 space-y-2.5 bg-white">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-sm font-bold text-slate-900 truncate">${escHtml(u.name)}</p>
                        <p class="text-[11px] text-slate-500 truncate">${escHtml(roleLbl)} • ${escHtml(u.email)}</p>
                    </div>
                    <span class="shrink-0 px-2.5 py-1 rounded-full text-xs font-extrabold ${remCls}">Sisa ${info.remaining}/${info.quota}</span>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                    <span>Terpakai: <strong class="text-purple-700">${info.approvedDays}h</strong> • Menunggu: <strong class="text-amber-600">${info.pendingDays}h</strong></span>
                    ${specialHtml}
                </div>
            </div>
        `).join('');
    }
}

function renderDashboardLeaveApprovals() {
    const panel = document.getElementById('dashboard-leave-approval-panel');
    const listEl = document.getElementById('dashboard-leave-approval-list');
    const countEl = document.getElementById('dash-leave-pending-count');
    if (!panel || !listEl || !countEl) return;

    const allowLeader = canAccLeaveLeader();
    const allowHrd = canAccLeaveHrd();
    if (!allowLeader && !allowHrd) {
        panel.classList.add('hidden');
        return;
    }

    const pending = leaveRequests.filter(lr => {
        if (lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel') return false;
        const needLeader = allowLeader && lr.leaderAcc === 'Menunggu';
        const needHrd = allowHrd && lr.hrdAcc === 'Menunggu';
        return needLeader || needHrd;
    });

    countEl.textContent = pending.length;
    if (pending.length === 0) {
        panel.classList.add('hidden');
        return;
    }

    panel.classList.remove('hidden');
    listEl.innerHTML = pending.slice(0, 6).map(lr => {
        const rangeText = lr.startDate === lr.endDate
            ? formatDateID(lr.startDate)
            : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
        const showLeaderBtns = allowLeader && lr.leaderAcc === 'Menunggu';
        const showHrdBtns = allowHrd && lr.hrdAcc === 'Menunggu';
        return `
            <div class="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-[11px] font-extrabold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-md">${escHtml(lr.id)}</span>
                        <span class="text-xs font-extrabold text-slate-900">${escHtml(lr.employeeName)}</span>
                        <span class="text-[11px] font-bold text-slate-600">(${lr.daysCount} hari: ${escHtml(rangeText)})</span>
                    </div>
                    <p class="text-xs text-slate-600 mt-1 truncate">${escHtml(lr.reason || '-')}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5">ACC Pimpinan: <strong>${escHtml(lr.leaderAcc)}</strong> • ACC HRD: <strong>${escHtml(lr.hrdAcc)}</strong></p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    ${showLeaderBtns ? `
                        <button type="button" onclick="handleUpdateLeaveLeaderAcc('${escHtml(lr.id)}', 'Ya')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors">ACC Pimpinan</button>
                        <button type="button" onclick="handleUpdateLeaveLeaderAcc('${escHtml(lr.id)}', 'Cancel')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors">Cancel</button>
                    ` : ''}
                    ${showHrdBtns ? `
                        <button type="button" onclick="handleUpdateLeaveHrdAcc('${escHtml(lr.id)}', 'Ya')" class="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors">ACC HRD Final</button>
                        <button type="button" onclick="handleUpdateLeaveHrdAcc('${escHtml(lr.id)}', 'Cancel')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors">Tolak</button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function openNewLeaveModal() {
    if (currentUser.role === 'GUEST') {
        showToast('Akun Guest tidak dapat mengajukan cuti.', 'error');
        return;
    }
    const form = document.getElementById('form-leave-add');
    if (form) form.reset();
    const sEl = document.getElementById('leave-start-date');
    const eEl = document.getElementById('leave-end-date');
    const divEl = document.getElementById('leave-division');
    if (sEl) sEl.value = tomorrowStr;
    if (eEl) eEl.value = tomorrowStr;
    if (divEl) divEl.value = ROLE_PERMISSIONS[currentUser.role]?.label || '';
    updateLeaveFormPreview();
    toggleModal('modal-leave-add');
}

function updateLeaveFormPreview() {
    const sVal = document.getElementById('leave-start-date')?.value || '';
    const eEl = document.getElementById('leave-end-date');
    if (eEl && sVal && (!eEl.value || eEl.value < sVal)) {
        eEl.value = sVal;
    }
    const eVal = eEl?.value || sVal;
    const box = document.getElementById('leave-form-preview');
    const btn = document.getElementById('btn-leave-submit');
    if (!box) return;

    const check = validateLeaveRequestAgainstSop(currentUser.email, sVal, eVal);
    if (check.valid) {
        box.className = 'p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 leading-relaxed font-medium';
        box.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-600 mr-1.5"></i>${escHtml(check.message)}`;
        if (btn) btn.disabled = false;
    } else {
        box.className = 'p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 leading-relaxed font-semibold';
        box.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-rose-600 mr-1.5"></i>${escHtml(check.message)}`;
        if (btn) btn.disabled = true;
    }
}

function handleAddLeaveRequest(e) {
    e.preventDefault();
    if (currentUser.role === 'GUEST') return;

    const startDate = document.getElementById('leave-start-date').value;
    const endDate = document.getElementById('leave-end-date').value;
    const division = document.getElementById('leave-division').value.trim();
    const reason = document.getElementById('leave-reason').value.trim();

    const check = validateLeaveRequestAgainstSop(currentUser.email, startDate, endDate);
    if (!check.valid) {
        showToast(check.message, 'error');
        return;
    }

    const newLeave = {
        id: 'CTI-' + String(Date.now()).slice(-6),
        dateISO: todayStr,
        employeeName: currentUser.name,
        creatorEmail: currentUser.email,
        division,
        startDate,
        endDate,
        daysCount: check.days,
        leaveYear: Number(startDate.slice(0, 4)),
        reason,
        leaderAcc: 'Menunggu',
        leaderAccBy: '',
        hrdAcc: 'Menunggu',
        hrdAccBy: '',
        hrdNotes: ''
    };

    if (!IS_GAS_ENV) {
        leaveRequests.unshift(newLeave);
        populateLeaveYearFilter();
        renderLeaveView();
        renderDashboardLeaveApprovals();
        updateDashboardStats();
        toggleModal('modal-leave-add');
        showToast('Pengajuan cuti tersimpan (lokal).', 'success');
        return;
    }

    const btn = document.getElementById('btn-leave-submit');
    if (btn) btn.disabled = true;
    runGas('saveLeaveRequestToDb', [newLeave], res => {
        if (btn) btn.disabled = false;
        if (!res || !res.success) return;
        if (res.leave) {
            const idx = leaveRequests.findIndex(x => String(x.id) === String(res.leave.id));
            if (idx !== -1) leaveRequests[idx] = res.leave;
            else leaveRequests.unshift(res.leave);
        }
        populateLeaveYearFilter();
        renderLeaveView();
        renderDashboardLeaveApprovals();
        updateDashboardStats();
        toggleModal('modal-leave-add');
        showToast(`Pengajuan cuti ${newLeave.id} (${check.days} hari) berhasil dikirim untuk ACC Pimpinan & HRD!`, 'success');
    }, () => {
        if (btn) btn.disabled = false;
    });
}

function handleUpdateLeaveLeaderAcc(leaveId, decision) {
    if (!canAccLeaveLeader()) {
        showToast('Hanya Kapten Tim / Kepala Divisi yang dapat memproses ACC Pimpinan.', 'error');
        return;
    }
    const target = leaveRequests.find(lr => String(lr.id) === String(leaveId));
    if (!target) return;
    target.leaderAcc = decision;
    target.leaderAccBy = decision === 'Menunggu' ? '' : currentUser.name;
    renderLeaveView();
    renderDashboardLeaveApprovals();
    updateDashboardStats();

    if (IS_GAS_ENV) {
        runGas('updateLeaveLeaderAcc', [leaveId, decision], res => {
            if (!res || !res.success) {
                syncFromGoogleSheets(false);
                return;
            }
            if (res.leave) {
                const idx = leaveRequests.findIndex(x => String(x.id) === String(res.leave.id));
                if (idx !== -1) leaveRequests[idx] = res.leave;
            }
            renderLeaveView();
            renderDashboardLeaveApprovals();
            updateDashboardStats();
            showToast(`ACC Pimpinan untuk ${leaveId}: ${decision}`, decision === 'Ya' ? 'success' : 'info');
        });
    }
}

function handleUpdateLeaveHrdAcc(leaveId, decision) {
    if (!canAccLeaveHrd()) {
        showToast('Hanya HRD yang dapat memproses ACC HRD Final.', 'error');
        return;
    }
    const target = leaveRequests.find(lr => String(lr.id) === String(leaveId));
    if (!target) return;
    target.hrdAcc = decision;
    target.hrdAccBy = decision === 'Menunggu' ? '' : currentUser.name;
    renderLeaveView();
    renderDashboardLeaveApprovals();
    updateDashboardStats();

    if (IS_GAS_ENV) {
        runGas('updateLeaveHrdAcc', [leaveId, decision, ''], res => {
            if (!res || !res.success) {
                syncFromGoogleSheets(false);
                return;
            }
            if (res.leave) {
                const idx = leaveRequests.findIndex(x => String(x.id) === String(res.leave.id));
                if (idx !== -1) leaveRequests[idx] = res.leave;
            }
            renderLeaveView();
            renderDashboardLeaveApprovals();
            updateDashboardStats();
            showToast(`ACC HRD Final untuk ${leaveId}: ${decision === 'Ya' ? 'Disetujui (kuota terpotong)' : decision}`, decision === 'Ya' ? 'success' : 'info');
        });
    }
}

// =========================================================================
// --- 17. MODUL DASHBOARD HRD (EKSKLUSIF HRD & WEBMASTER) ---
// =========================================================================
const HRD_LOW_QUOTA_THRESHOLD = 3; // Peringatan jika sisa cuti tahunan <= 3 hari dari 12 hari
const HRD_MONTH_NAMES_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
let activeHrdSubTab = 'ongoing';
let hrdMonthInitialized = false;
let hrdLowQuotaToastShown = false;

function canAccessHrdDashboard() {
    return ['HRD', 'WEBMASTER'].includes(currentUser.role);
}

function getHrdSelectedYear() {
    const el = document.getElementById('hrd-filter-year');
    return Number(el && el.value) || todayObj.getFullYear();
}

function getHrdSelectedMonth() {
    const el = document.getElementById('hrd-filter-month');
    return (el && el.value) || String(todayObj.getMonth() + 1).padStart(2, '0');
}

function populateHrdFilters() {
    const yearSel = document.getElementById('hrd-filter-year');
    if (yearSel) {
        const prev = yearSel.value;
        const years = new Set([String(todayObj.getFullYear())]);
        leaveRequests.forEach(lr => {
            const y = String(lr.leaveYear || (lr.startDate || '').slice(0, 4));
            if (/^\d{4}$/.test(y)) years.add(y);
        });
        const sorted = Array.from(years).sort((a, b) => Number(b) - Number(a));
        yearSel.innerHTML = sorted.map(y => `<option value="${y}">${y}</option>`).join('');
        yearSel.value = (prev && sorted.includes(prev)) ? prev : String(todayObj.getFullYear());
    }

    const monthSel = document.getElementById('hrd-filter-month');
    if (monthSel && !hrdMonthInitialized) {
        monthSel.value = String(todayObj.getMonth() + 1).padStart(2, '0');
        hrdMonthInitialized = true;
    }

    const empSel = document.getElementById('hrd-history-employee');
    if (empSel) {
        const prevEmp = empSel.value || 'ALL';
        const staffList = registeredUsers
            .filter(u => u.role && u.role !== 'GUEST')
            .slice()
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        empSel.innerHTML = `<option value="ALL">Semua Karyawan</option>` + staffList.map(u => {
            const val = (u.email || '').toLowerCase();
            return `<option value="${escHtml(val)}">${escHtml(u.name)}</option>`;
        }).join('');
        if (Array.from(empSel.options).some(o => o.value === prevEmp)) {
            empSel.value = prevEmp;
        }
    }
}

function computeHrdAnnualStaffStats(yearVal) {
    const yr = Number(yearVal) || todayObj.getFullYear();
    const staff = registeredUsers
        .filter(u => u.role && u.role !== 'GUEST')
        .slice()
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    return staff.map(u => {
        const emailLower = (u.email || '').toLowerCase();
        const quotaInfo = computeLeaveQuotaForUser(emailLower, yr);
        const monthlyApproved = new Array(12).fill(0);

        leaveRequests.forEach(lr => {
            if ((lr.creatorEmail || '').toLowerCase() !== emailLower) return;
            if (lr.hrdAcc !== 'Ya') return;
            const days = enumerateIsoDates(lr.startDate, lr.endDate);
            days.forEach(iso => {
                if (Number(iso.slice(0, 4)) === yr) {
                    const mIdx = Number(iso.slice(5, 7)) - 1;
                    if (mIdx >= 0 && mIdx < 12) monthlyApproved[mIdx]++;
                }
            });
        });

        const remaining = quotaInfo.remaining;
        const pendingDays = quotaInfo.pendingDays;
        const projectedRemaining = Math.max(0, remaining - pendingDays);
        const isExhausted = remaining <= 0;
        const isLowQuota = remaining <= HRD_LOW_QUOTA_THRESHOLD;
        const isProjectedLow = !isLowQuota && projectedRemaining <= HRD_LOW_QUOTA_THRESHOLD;

        return {
            user: u,
            roleLabel: ROLE_PERMISSIONS[u.role]?.label || u.role,
            quota: quotaInfo.quota,
            approvedDays: quotaInfo.approvedDays,
            pendingDays,
            remaining,
            projectedRemaining,
            monthlyApproved,
            specialApprovedMonth: quotaInfo.specialApprovedMonth,
            specialActiveMonth: quotaInfo.specialActiveMonth,
            isExhausted,
            isLowQuota,
            isProjectedLow
        };
    });
}

function updateHrdAlertsAndBadges() {
    const canHrd = canAccessHrdDashboard();
    const dashBanner = document.getElementById('dashboard-hrd-low-quota-alert');
    const dashText = document.getElementById('dash-hrd-low-quota-text');
    const navBadge = document.getElementById('badge-hrd-alert');
    const onbTabBadge = document.getElementById('hrd-tab-onboarding-badge');

    if (!canHrd) {
        if (dashBanner) dashBanner.classList.add('hidden');
        if (navBadge) navBadge.classList.add('hidden');
        if (onbTabBadge) onbTabBadge.classList.add('hidden');
        return;
    }

    const curYear = todayObj.getFullYear();
    const stats = computeHrdAnnualStaffStats(curYear);
    const lowStaff = stats.filter(s => s.isLowQuota);
    const pendingHrd = leaveRequests.filter(lr =>
        Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) === curYear &&
        lr.leaderAcc !== 'Cancel' &&
        lr.hrdAcc === 'Menunggu'
    ).length;
    const pendingOnboarding = onboardingRequests.filter(r => r.status === 'PENDING').length;

    if (onbTabBadge) {
        onbTabBadge.textContent = pendingOnboarding;
        onbTabBadge.classList.toggle('hidden', pendingOnboarding === 0);
    }

    const totalAlertCount = lowStaff.length + pendingHrd + pendingOnboarding;
    if (navBadge) {
        navBadge.textContent = totalAlertCount;
        navBadge.classList.toggle('hidden', totalAlertCount === 0);
    }

    if (dashBanner && dashText) {
        if (lowStaff.length > 0) {
            const previewNames = lowStaff.slice(0, 4).map(s => `${s.user.name} (sisa ${s.remaining}h)`).join(', ');
            const extra = lowStaff.length > 4 ? ` +${lowStaff.length - 4} lainnya` : '';
            dashText.textContent = `${lowStaff.length} karyawan memiliki sisa cuti tahun ${curYear} ≤ ${HRD_LOW_QUOTA_THRESHOLD} hari: ${previewNames}${extra}.`;
            dashBanner.classList.remove('hidden');
        } else {
            dashBanner.classList.add('hidden');
        }
    }
}

function openHrdLowQuotaView() {
    if (!canAccessHrdDashboard()) return;
    switchTab('hrd');
    switchHrdSubTab('recap');
    const cb = document.getElementById('hrd-recap-only-low');
    if (cb) {
        cb.checked = true;
        renderHrdAnnualRecap();
    }
}

function switchHrdSubTab(subTab) {
    if (!canAccessHrdDashboard()) return;
    const validTabs = ['ongoing', 'history', 'recap', 'onboarding'];
    activeHrdSubTab = validTabs.includes(subTab) ? subTab : 'ongoing';

    validTabs.forEach(t => {
        const panel = document.getElementById(`hrd-panel-${t}`);
        const btn = document.getElementById(`hrd-tab-${t}`);
        const isActive = t === activeHrdSubTab;
        if (panel) panel.classList.toggle('hidden', !isActive);
        if (btn) {
            const minW = t === 'onboarding' ? 'min-w-[155px]' : 'min-w-[140px]';
            btn.className = `flex-1 ${minW} flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm transition-all ${
                isActive ? 'font-extrabold bg-slate-900 text-white shadow-sm' : 'font-bold text-slate-600 hover:bg-white/70'
            }`;
        }
    });

    if (activeHrdSubTab === 'ongoing') renderHrdOngoingTable();
    else if (activeHrdSubTab === 'history') renderHrdHistoryTable();
    else if (activeHrdSubTab === 'onboarding') renderHrdOnboardingView();
    else renderHrdAnnualRecap();
}

function getHrdOngoingLeaves(yearVal, monthStr, searchQ = '') {
    const prefix = `${yearVal}-${monthStr}`;
    const q = String(searchQ || '').trim().toLowerCase();
    return leaveRequests.filter(lr => {
        const days = enumerateIsoDates(lr.startDate, lr.endDate);
        const touchesMonth = days.some(d => d.startsWith(prefix)) || String(lr.startDate || '').startsWith(prefix);
        if (!touchesMonth) return false;
        if (q) {
            const hay = `${lr.id} ${lr.employeeName} ${lr.division} ${lr.reason} ${lr.creatorEmail}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    }).sort((a, b) => {
        const rank = item => {
            const isCancel = item.leaderAcc === 'Cancel' || item.hrdAcc === 'Cancel';
            if (isCancel) return 4;
            if (item.hrdAcc === 'Ya' && item.startDate <= todayStr && item.endDate >= todayStr) return 0;
            if (item.hrdAcc === 'Menunggu') return 1;
            if (item.hrdAcc === 'Ya' && item.startDate >= todayStr) return 2;
            return 3;
        };
        const diff = rank(a) - rank(b);
        return diff !== 0 ? diff : String(b.startDate || '').localeCompare(String(a.startDate || ''));
    });
}

function getHrdOngoingStatusMeta(lr) {
    const isCancel = lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel';
    if (isCancel) {
        return { label: 'Ditolak / Cancel', cls: 'bg-rose-100 text-rose-800 border-rose-200' };
    }
    if (lr.hrdAcc === 'Ya') {
        if (lr.startDate <= todayStr && lr.endDate >= todayStr) {
            return { label: 'Sedang Cuti Hari Ini', cls: 'bg-brand-600 text-white border-brand-700' };
        }
        if (lr.startDate > todayStr) {
            return { label: 'Terjadwal (ACC HRD)', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
        }
        return { label: 'Selesai (ACC HRD)', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
    if (lr.leaderAcc === 'Ya' && lr.hrdAcc === 'Menunggu') {
        return { label: 'Menunggu ACC HRD', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
    }
    return { label: 'Menunggu ACC Pimpinan', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
}

function renderHrdDashboard(showToastOnLow = false) {
    if (!canAccessHrdDashboard()) return;
    populateHrdFilters();

    const yearVal = getHrdSelectedYear();
    const monthStr = getHrdSelectedMonth();
    const monthName = HRD_MONTH_NAMES_ID[Number(monthStr) - 1] || monthStr;
    const searchQ = (document.getElementById('hrd-filter-search')?.value || '').trim().toLowerCase();

    const staffStats = computeHrdAnnualStaffStats(yearVal);
    const lowQuotaStaff = staffStats.filter(s => s.isLowQuota);
    const projectedLowStaff = staffStats.filter(s => s.isProjectedLow);

    // 1. Banner Notifikasi Karyawan Hampir Habis Jatah Cuti
    const lowBanner = document.getElementById('hrd-low-quota-banner');
    const lowBadge = document.getElementById('hrd-low-quota-badge');
    const lowList = document.getElementById('hrd-low-quota-list');
    if (lowBanner && lowList && lowBadge) {
        const alertTargets = lowQuotaStaff.concat(projectedLowStaff);
        if (alertTargets.length > 0) {
            lowBanner.classList.remove('hidden');
            lowBadge.textContent = `${lowQuotaStaff.length} Kritis${projectedLowStaff.length ? ` • ${projectedLowStaff.length} Hampir (Pending)` : ''}`;
            lowList.innerHTML = alertTargets.map(s => {
                const pillCls = s.isExhausted
                    ? 'bg-rose-600 text-white border-rose-700'
                    : (s.isLowQuota ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-white text-amber-800 border-amber-200');
                const labelTxt = s.isExhausted
                    ? 'HABIS (0/12)'
                    : (s.isLowQuota ? `Sisa ${s.remaining}/12 hr` : `Sisa ${s.remaining}h (Pending ${s.pendingDays}h)`);
                const waBtn = s.user.wa
                    ? `<a href="${buildWaUrl(s.user.wa, `Halo ${s.user.name}, info dari HRD JC PORTAL: sisa jatah cuti tahunan ${yearVal} Anda saat ini tersisa ${s.remaining} hari dari 12 hari.`)}" target="_blank" rel="noopener noreferrer" title="Ingatkan via WhatsApp" class="ml-1.5 underline font-extrabold"><i class="fa-brands fa-whatsapp"></i></a>`
                    : '';
                return `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold ${pillCls}"><i class="fa-solid fa-user-clock"></i> ${escHtml(s.user.name)} — ${labelTxt}${waBtn}</span>`;
            }).join('');

            if (showToastOnLow && lowQuotaStaff.length > 0 && !hrdLowQuotaToastShown) {
                hrdLowQuotaToastShown = true;
                showToast(`Perhatian HRD: ${lowQuotaStaff.length} karyawan memiliki sisa cuti tahun ${yearVal} ≤ ${HRD_LOW_QUOTA_THRESHOLD} hari.`, 'info');
            }
        } else {
            lowBanner.classList.add('hidden');
        }
    }

    // 2. KPI Cards
    const ongoingAll = getHrdOngoingLeaves(yearVal, monthStr, '');
    const ongoingActiveCount = ongoingAll.filter(lr => lr.leaderAcc !== 'Cancel' && lr.hrdAcc !== 'Cancel').length;
    const yearLeaves = leaveRequests.filter(lr => Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) === yearVal);
    const pendingHrdCount = yearLeaves.filter(lr => lr.leaderAcc !== 'Cancel' && lr.hrdAcc === 'Menunggu').length;
    const approvedYearLeaves = yearLeaves.filter(lr => lr.hrdAcc === 'Ya');
    const approvedYearDays = approvedYearLeaves.reduce((sum, lr) => sum + (Number(lr.daysCount) || 0), 0);

    const elOngoing = document.getElementById('hrd-stat-ongoing');
    const elOngoingSub = document.getElementById('hrd-stat-ongoing-sub');
    const elPendingHrd = document.getElementById('hrd-stat-pending-hrd');
    const elLowQ = document.getElementById('hrd-stat-low-quota');
    const elLowSub = document.getElementById('hrd-stat-low-quota-sub');
    const elTotalDays = document.getElementById('hrd-stat-total-days');
    const elTotalSub = document.getElementById('hrd-stat-total-sub');

    if (elOngoing) elOngoing.textContent = ongoingActiveCount;
    if (elOngoingSub) elOngoingSub.textContent = `${monthName} ${yearVal} (${ongoingAll.length} total)`;
    if (elPendingHrd) elPendingHrd.textContent = pendingHrdCount;
    if (elLowQ) elLowQ.textContent = lowQuotaStaff.length;
    if (elLowSub) elLowSub.textContent = `Dari ${staffStats.length} karyawan aktif (${yearVal})`;
    if (elTotalDays) elTotalDays.textContent = `${approvedYearDays} Hari`;
    if (elTotalSub) elTotalSub.textContent = `${approvedYearLeaves.length} pengajuan ACC HRD (${yearVal})`;

    // 3. Render seluruh 4 sub-panel HRD
    renderHrdOngoingTable();
    renderHrdHistoryTable();
    renderHrdAnnualRecap();
    renderHrdOnboardingView();
    updateHrdAlertsAndBadges();
}

function renderHrdOngoingTable() {
    if (!canAccessHrdDashboard()) return;
    const tbody = document.getElementById('hrd-ongoing-tbody');
    const mobileCards = document.getElementById('hrd-ongoing-mobile-cards');
    if (!tbody) return;

    const yearVal = getHrdSelectedYear();
    const monthStr = getHrdSelectedMonth();
    const monthName = HRD_MONTH_NAMES_ID[Number(monthStr) - 1] || monthStr;
    const searchQ = (document.getElementById('hrd-filter-search')?.value || '').trim().toLowerCase();

    const headingEl = document.getElementById('hrd-ongoing-heading');
    const pillEl = document.getElementById('hrd-ongoing-count-pill');
    if (headingEl) headingEl.textContent = `Cuti On-Going — ${monthName} ${yearVal}`;

    const rows = getHrdOngoingLeaves(yearVal, monthStr, searchQ);
    if (pillEl) pillEl.textContent = `${rows.length} Pengajuan`;

    if (rows.length === 0) {
        const emptyMsg = `Tidak ada data cuti pada bulan ${monthName} ${yearVal}.`;
        tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
        if (mobileCards) mobileCards.innerHTML = `<div class="p-8 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        return;
    }

    tbody.innerHTML = rows.map(lr => {
        const safeId = escHtml(lr.id);
        const st = getHrdOngoingStatusMeta(lr);
        const rangeText = lr.startDate === lr.endDate
            ? formatDateID(lr.startDate)
            : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
        const qInfo = computeLeaveQuotaForUser(lr.creatorEmail, yearVal);
        const remCls = qInfo.remaining <= HRD_LOW_QUOTA_THRESHOLD
            ? 'bg-rose-100 text-rose-800 border-rose-200'
            : (qInfo.remaining <= 5 ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-emerald-100 text-emerald-800 border-emerald-200');
        const isCancel = lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel';

        const leaderBadge = lr.leaderAcc === 'Ya'
            ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">Ya</span>${lr.leaderAccBy ? `<span class="block text-[11px] text-slate-500 mt-0.5">${escHtml(lr.leaderAccBy)}</span>` : ''}`
            : (lr.leaderAcc === 'Cancel'
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-bold">Cancel</span>`
                : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold">Menunggu</span>`);

        const hrdCell = (lr.hrdAcc === 'Menunggu' && !isCancel)
            ? `<div class="no-print flex items-center gap-1.5">
                    <button type="button" onclick="handleUpdateLeaveHrdAcc('${safeId}', 'Ya')" class="jc-touch-btn px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">ACC Ya</button>
                    <button type="button" onclick="handleUpdateLeaveHrdAcc('${safeId}', 'Cancel')" class="jc-touch-btn px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">Cancel</button>
               </div><span class="hidden hrd-print-only font-bold">Menunggu</span>`
            : (lr.hrdAcc === 'Ya'
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">ACC Final</span>${lr.hrdAccBy ? `<span class="block text-[11px] text-slate-500 mt-0.5">${escHtml(lr.hrdAccBy)}</span>` : ''}`
                : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-bold">${escHtml(lr.hrdAcc || 'Cancel')}</span>`);

        return `
            <tr class="hover:bg-slate-50/80 align-top">
                <td class="py-3 px-4 whitespace-nowrap">
                    <span class="font-extrabold text-slate-900 block">${safeId}</span>
                    <span class="inline-flex items-center px-2 py-0.5 mt-1 rounded-full border text-[11px] font-bold ${st.cls}">${st.label}</span>
                </td>
                <td class="py-3 px-4">
                    <p class="font-bold text-slate-900">${escHtml(lr.employeeName)}</p>
                    <p class="text-[11px] text-slate-500">${escHtml(lr.division || '-')}</p>
                </td>
                <td class="py-3 px-4 whitespace-nowrap">
                    <p class="font-bold text-slate-900">${escHtml(rangeText)}</p>
                    <span class="text-[11px] font-semibold text-brand-600">${lr.daysCount} hari</span>
                </td>
                <td class="py-3 px-4 max-w-xs text-slate-700">${escHtml(lr.reason || '-')}</td>
                <td class="py-3 px-4 whitespace-nowrap">${leaderBadge}</td>
                <td class="py-3 px-4 whitespace-nowrap">${hrdCell}</td>
                <td class="py-3 px-4 text-center whitespace-nowrap">
                    <span class="inline-block px-2.5 py-0.5 rounded-full border font-extrabold ${remCls}">${qInfo.remaining} / ${qInfo.quota}</span>
                </td>
            </tr>
        `;
    }).join('');

    if (mobileCards) {
        mobileCards.innerHTML = rows.map(lr => {
            const safeId = escHtml(lr.id);
            const st = getHrdOngoingStatusMeta(lr);
            const rangeText = lr.startDate === lr.endDate
                ? formatDateID(lr.startDate)
                : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
            const qInfo = computeLeaveQuotaForUser(lr.creatorEmail, yearVal);
            const isCancel = lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel';
            const remCls = qInfo.remaining <= HRD_LOW_QUOTA_THRESHOLD ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800';
            return `
                <div class="p-4 space-y-2.5 bg-white">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-sm font-extrabold text-slate-900 truncate">${escHtml(lr.employeeName)}</p>
                            <p class="text-[11px] text-slate-500">${safeId} • ${escHtml(lr.division || '-')}</p>
                        </div>
                        <span class="shrink-0 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${st.cls}">${st.label}</span>
                    </div>
                    <p class="text-xs font-bold text-slate-800">${escHtml(rangeText)} <span class="text-brand-600">(${lr.daysCount} hari)</span></p>
                    <p class="text-xs text-slate-600">${escHtml(lr.reason || '-')}</p>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${remCls}">Sisa Kuota: ${qInfo.remaining}/${qInfo.quota}</span>
                        ${(lr.hrdAcc === 'Menunggu' && !isCancel) ? `
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="handleUpdateLeaveHrdAcc('${safeId}', 'Ya')" class="jc-touch-btn px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">ACC HRD</button>
                                <button type="button" onclick="handleUpdateLeaveHrdAcc('${safeId}', 'Cancel')" class="jc-touch-btn px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold">Cancel</button>
                            </div>
                        ` : `<span class="text-[11px] font-bold text-slate-500">Pimpinan: ${escHtml(lr.leaderAcc)} • HRD: ${escHtml(lr.hrdAcc)}</span>`}
                    </div>
                </div>
            `;
        }).join('');
    }
}

function getHrdFilteredHistory(yearVal) {
    const searchQ = (document.getElementById('hrd-filter-search')?.value || '').trim().toLowerCase();
    const empFilter = (document.getElementById('hrd-history-employee')?.value || 'ALL').toLowerCase();
    const statusFilter = document.getElementById('hrd-history-status')?.value || 'ALL';

    return leaveRequests.filter(lr => {
        if (Number(lr.leaveYear || (lr.startDate || '').slice(0, 4)) !== yearVal) return false;
        if (empFilter !== 'all' && (lr.creatorEmail || '').toLowerCase() !== empFilter) return false;
        const isCancel = lr.leaderAcc === 'Cancel' || lr.hrdAcc === 'Cancel';
        const isApproved = lr.hrdAcc === 'Ya';
        const isPending = !isCancel && !isApproved;
        if (statusFilter === 'APPROVED' && !isApproved) return false;
        if (statusFilter === 'PENDING' && !isPending) return false;
        if (statusFilter === 'CANCEL' && !isCancel) return false;
        if (searchQ) {
            const hay = `${lr.id} ${lr.employeeName} ${lr.division} ${lr.reason} ${lr.creatorEmail}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
        }
        return true;
    }).sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
}

function renderHrdHistoryTable() {
    if (!canAccessHrdDashboard()) return;
    const tbody = document.getElementById('hrd-history-tbody');
    const mobileCards = document.getElementById('hrd-history-mobile-cards');
    if (!tbody) return;

    const yearVal = getHrdSelectedYear();
    const headingEl = document.getElementById('hrd-history-heading');
    if (headingEl) headingEl.textContent = `Histori Pengajuan Cuti Tahun ${yearVal}`;

    const rows = getHrdFilteredHistory(yearVal);
    if (rows.length === 0) {
        const emptyMsg = `Belum ada histori pengajuan cuti untuk filter tahun ${yearVal}.`;
        tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
        if (mobileCards) mobileCards.innerHTML = `<div class="p-8 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        return;
    }

    tbody.innerHTML = rows.map(lr => {
        const mIdx = Number(String(lr.startDate || '').slice(5, 7)) - 1;
        const mName = HRD_MONTH_NAMES_ID[mIdx] || '-';
        const rangeText = lr.startDate === lr.endDate
            ? formatDateID(lr.startDate)
            : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
        const lCls = lr.leaderAcc === 'Ya' ? 'bg-emerald-100 text-emerald-800' : (lr.leaderAcc === 'Cancel' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800');
        const hCls = lr.hrdAcc === 'Ya' ? 'bg-emerald-100 text-emerald-800' : (lr.hrdAcc === 'Cancel' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800');
        return `
            <tr class="hover:bg-slate-50/80 align-top">
                <td class="py-3 px-4 whitespace-nowrap">
                    <span class="font-extrabold text-slate-900 block">${escHtml(lr.id)}</span>
                    <span class="text-[11px] text-slate-500">${escHtml(formatDateID(lr.dateISO || lr.startDate))}</span>
                </td>
                <td class="py-3 px-4">
                    <p class="font-bold text-slate-900">${escHtml(lr.employeeName)}</p>
                    <p class="text-[11px] text-slate-500">${escHtml(lr.division || '-')}</p>
                </td>
                <td class="py-3 px-4 whitespace-nowrap font-semibold text-slate-700">${escHtml(mName)}</td>
                <td class="py-3 px-4 whitespace-nowrap">
                    <p class="font-bold text-slate-900">${escHtml(rangeText)}</p>
                    <span class="text-[11px] font-semibold text-brand-600">${lr.daysCount} hari</span>
                </td>
                <td class="py-3 px-4 max-w-xs text-slate-700">${escHtml(lr.reason || '-')}</td>
                <td class="py-3 px-4 whitespace-nowrap">
                    <span class="inline-block px-2 py-0.5 rounded-md font-bold ${lCls}">${escHtml(lr.leaderAcc)}</span>
                    ${lr.leaderAccBy ? `<span class="block text-[11px] text-slate-500 mt-0.5">${escHtml(lr.leaderAccBy)}</span>` : ''}
                </td>
                <td class="py-3 px-4 whitespace-nowrap">
                    <span class="inline-block px-2 py-0.5 rounded-md font-bold ${hCls}">${escHtml(lr.hrdAcc)}</span>
                    ${lr.hrdAccBy ? `<span class="block text-[11px] text-slate-500 mt-0.5">${escHtml(lr.hrdAccBy)}</span>` : ''}
                </td>
            </tr>
        `;
    }).join('');

    if (mobileCards) {
        mobileCards.innerHTML = rows.map(lr => {
            const mIdx = Number(String(lr.startDate || '').slice(5, 7)) - 1;
            const mName = HRD_MONTH_NAMES_ID[mIdx] || '-';
            const rangeText = lr.startDate === lr.endDate
                ? formatDateID(lr.startDate)
                : `${formatDateID(lr.startDate)} – ${formatDateID(lr.endDate)}`;
            const hCls = lr.hrdAcc === 'Ya' ? 'bg-emerald-100 text-emerald-800' : (lr.hrdAcc === 'Cancel' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800');
            return `
                <div class="p-4 space-y-2 bg-white">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-sm font-extrabold text-slate-900 truncate">${escHtml(lr.employeeName)}</p>
                            <p class="text-[11px] text-slate-500">${escHtml(lr.id)} • ${escHtml(mName)} ${yearVal} • ${escHtml(lr.division || '-')}</p>
                        </div>
                        <span class="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${hCls}">HRD: ${escHtml(lr.hrdAcc)}</span>
                    </div>
                    <p class="text-xs font-bold text-slate-800">${escHtml(rangeText)} <span class="text-brand-600">(${lr.daysCount} hari)</span></p>
                    <p class="text-xs text-slate-600">${escHtml(lr.reason || '-')}</p>
                    <p class="text-[11px] text-slate-500 pt-1 border-t border-slate-100">ACC Pimpinan: <strong>${escHtml(lr.leaderAcc)}</strong>${lr.leaderAccBy ? ` (${escHtml(lr.leaderAccBy)})` : ''}</p>
                </div>
            `;
        }).join('');
    }
}

function getHrdFilteredRecapRows(yearVal) {
    const searchQ = (document.getElementById('hrd-filter-search')?.value || '').trim().toLowerCase();
    const onlyLow = Boolean(document.getElementById('hrd-recap-only-low')?.checked);
    return computeHrdAnnualStaffStats(yearVal).filter(s => {
        if (onlyLow && !s.isLowQuota && !s.isProjectedLow) return false;
        if (searchQ) {
            const hay = `${s.user.name} ${s.user.email} ${s.roleLabel}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
        }
        return true;
    });
}

function renderHrdAnnualRecap() {
    if (!canAccessHrdDashboard()) return;
    const tbody = document.getElementById('hrd-recap-tbody');
    const tfoot = document.getElementById('hrd-recap-tfoot');
    const mobileCards = document.getElementById('hrd-recap-mobile-cards');
    if (!tbody) return;

    const yearVal = getHrdSelectedYear();
    const headingEl = document.getElementById('hrd-recap-heading');
    if (headingEl) headingEl.textContent = `Rekap Cuti Tahunan Karyawan ${yearVal}`;

    const rows = getHrdFilteredRecapRows(yearVal);
    if (rows.length === 0) {
        const emptyMsg = 'Tidak ada data karyawan sesuai filter.';
        tbody.innerHTML = `<tr><td colspan="17" class="py-10 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        if (mobileCards) mobileCards.innerHTML = `<div class="p-8 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        return;
    }

    const monthlyTotals = new Array(12).fill(0);
    let totalApproved = 0;
    let totalPending = 0;
    let totalRemaining = 0;

    tbody.innerHTML = rows.map(s => {
        totalApproved += s.approvedDays;
        totalPending += s.pendingDays;
        totalRemaining += s.remaining;

        const monthCells = s.monthlyApproved.map((cnt, idx) => {
            monthlyTotals[idx] += cnt;
            if (cnt === 0) return `<td class="py-2.5 px-1.5 text-center text-slate-500">·</td>`;
            const cls = cnt > 1 ? 'bg-amber-100 text-amber-900 font-extrabold' : 'bg-emerald-50 text-emerald-800 font-bold';
            return `<td class="py-2.5 px-1.5 text-center ${cls}">${cnt}</td>`;
        }).join('');

        const statusBadge = s.isExhausted
            ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold"><i class="fa-solid fa-circle-exclamation"></i> Habis</span>`
            : (s.isLowQuota
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold"><i class="fa-solid fa-triangle-exclamation"></i> Hampir Habis</span>`
                : (s.isProjectedLow
                    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">Pending Kritis</span>`
                    : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Aman</span>`));

        const remCls = s.isExhausted ? 'text-rose-700 font-extrabold' : (s.isLowQuota ? 'text-amber-700 font-extrabold' : 'text-emerald-700 font-extrabold');
        const rowBg = s.isExhausted ? 'bg-rose-50/40' : (s.isLowQuota ? 'bg-amber-50/40' : '');

        return `
            <tr class="${rowBg} hover:bg-slate-50/80">
                <td class="py-2.5 px-3.5 whitespace-nowrap">
                    <p class="font-bold text-slate-900">${escHtml(s.user.name)}</p>
                    <p class="text-[11px] text-slate-500">${escHtml(s.roleLabel)}</p>
                </td>
                ${monthCells}
                <td class="py-2.5 px-2.5 text-center font-extrabold text-slate-900">${s.approvedDays}</td>
                <td class="py-2.5 px-2.5 text-center font-bold text-amber-600">${s.pendingDays}</td>
                <td class="py-2.5 px-2.5 text-center ${remCls}">${s.remaining} / ${s.quota}</td>
                <td class="py-2.5 px-3 whitespace-nowrap">${statusBadge}</td>
            </tr>
        `;
    }).join('');

    if (tfoot) {
        const mFootCells = monthlyTotals.map(v => `<td class="py-3 px-1.5 text-center">${v || '0'}</td>`).join('');
        tfoot.innerHTML = `
            <tr>
                <td class="py-3 px-3.5">TOTAL (${rows.length} Karyawan)</td>
                ${mFootCells}
                <td class="py-3 px-2.5 text-center text-brand-700">${totalApproved}</td>
                <td class="py-3 px-2.5 text-center text-amber-700">${totalPending}</td>
                <td class="py-3 px-2.5 text-center text-emerald-700">${totalRemaining}</td>
                <td class="py-3 px-3">Kuota: ${rows.length * 12} hr</td>
            </tr>
        `;
    }

    if (mobileCards) {
        mobileCards.innerHTML = rows.map(s => {
            const usedMonths = s.monthlyApproved
                .map((v, i) => v > 0 ? `${HRD_MONTH_NAMES_ID[i].slice(0, 3)}: ${v}h` : '')
                .filter(Boolean)
                .join(' • ');
            const badgeCls = s.isExhausted
                ? 'bg-rose-600 text-white'
                : (s.isLowQuota ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800');
            const badgeTxt = s.isExhausted ? 'HABIS (0/12)' : `Sisa ${s.remaining}/12`;
            return `
                <div class="p-4 space-y-2 bg-white">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-sm font-extrabold text-slate-900 truncate">${escHtml(s.user.name)}</p>
                            <p class="text-[11px] text-slate-500 truncate">${escHtml(s.roleLabel)}</p>
                        </div>
                        <span class="shrink-0 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${badgeCls}">${badgeTxt}</span>
                    </div>
                    <p class="text-[11px] text-slate-600">Terpakai ACC HRD: <strong>${s.approvedDays} hr</strong> • Menunggu ACC: <strong class="text-amber-600">${s.pendingDays} hr</strong></p>
                    <p class="text-[11px] text-slate-500 pt-1 border-t border-slate-100">${usedMonths ? `Rincian bulan: ${escHtml(usedMonths)}` : 'Belum ada pemakaian cuti ACC HRD di tahun ini.'}</p>
                </div>
            `;
        }).join('');
    }
}

function getHrdActiveExportDataset() {
    const yearVal = getHrdSelectedYear();
    const monthStr = getHrdSelectedMonth();
    const monthName = HRD_MONTH_NAMES_ID[Number(monthStr) - 1] || monthStr;
    const searchQ = (document.getElementById('hrd-filter-search')?.value || '').trim().toLowerCase();

    if (activeHrdSubTab === 'ongoing') {
        const list = getHrdOngoingLeaves(yearVal, monthStr, searchQ);
        return {
            sheetTitle: `Laporan Cuti On-Going ${monthName} ${yearVal}`,
            fileBase: `JC_HRD_Cuti_OnGoing_${yearVal}-${monthStr}`,
            periodLabel: `${monthName} ${yearVal}`,
            headers: ['ID', 'Status', 'Karyawan', 'Email', 'Divisi', 'Tanggal Mulai', 'Tanggal Selesai', 'Durasi (Hari)', 'Alasan', 'ACC Pimpinan', 'ACC HRD Final', 'Sisa Kuota'],
            rows: list.map(lr => {
                const st = getHrdOngoingStatusMeta(lr);
                const qInfo = computeLeaveQuotaForUser(lr.creatorEmail, yearVal);
                return [
                    lr.id, st.label, lr.employeeName, lr.creatorEmail, lr.division || '-',
                    lr.startDate, lr.endDate, lr.daysCount, lr.reason || '-',
                    lr.leaderAccBy ? `${lr.leaderAcc} (${lr.leaderAccBy})` : lr.leaderAcc,
                    lr.hrdAccBy ? `${lr.hrdAcc} (${lr.hrdAccBy})` : lr.hrdAcc,
                    `${qInfo.remaining} / ${qInfo.quota}`
                ];
            })
        };
    }

    if (activeHrdSubTab === 'history') {
        const list = getHrdFilteredHistory(yearVal);
        return {
            sheetTitle: `Histori Cuti Tahunan ${yearVal}`,
            fileBase: `JC_HRD_Histori_Cuti_${yearVal}`,
            periodLabel: `Tahun ${yearVal} (Januari – Desember)`,
            headers: ['ID', 'Tanggal Ajuan', 'Karyawan', 'Email', 'Divisi', 'Bulan', 'Tanggal Mulai', 'Tanggal Selesai', 'Durasi (Hari)', 'Alasan', 'ACC Pimpinan', 'ACC HRD Final'],
            rows: list.map(lr => {
                const mIdx = Number(String(lr.startDate || '').slice(5, 7)) - 1;
                return [
                    lr.id, lr.dateISO || lr.startDate, lr.employeeName, lr.creatorEmail, lr.division || '-',
                    HRD_MONTH_NAMES_ID[mIdx] || '-', lr.startDate, lr.endDate, lr.daysCount, lr.reason || '-',
                    lr.leaderAccBy ? `${lr.leaderAcc} (${lr.leaderAccBy})` : lr.leaderAcc,
                    lr.hrdAccBy ? `${lr.hrdAcc} (${lr.hrdAccBy})` : lr.hrdAcc
                ];
            })
        };
    }

    if (activeHrdSubTab === 'onboarding') {
        const staffList = getHrdFilteredStaffList(searchQ);
        return {
            sheetTitle: `Daftar Karyawan Aktif JC PORTAL`,
            fileBase: `JC_HRD_Daftar_Karyawan_${todayStr}`,
            periodLabel: `Per Tanggal ${formatDateID(todayStr)}`,
            headers: ['Nama Lengkap', 'Email Akun', 'No. WhatsApp', 'Role Akses', 'Tanggal Mulai Kerja', 'Status Password'],
            rows: staffList.map(u => [
                u.name,
                u.email,
                u.wa || '-',
                ROLE_PERMISSIONS[u.role]?.label || u.role,
                u.joinDate ? formatDateID(u.joinDate) : '-',
                u.isDefaultPassword ? 'Default (12345678)' : 'Sudah Diganti'
            ])
        };
    }

    const recapList = getHrdFilteredRecapRows(yearVal);
    return {
        sheetTitle: `Rekap Cuti Tahunan Karyawan ${yearVal}`,
        fileBase: `JC_HRD_Rekap_Tahunan_${yearVal}`,
        periodLabel: `Tahun ${yearVal} (Matriks Jan – Des)`,
        headers: [
            'Karyawan', 'Email', 'Role',
            'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
            'Jatah Tahunan', 'Terpakai (ACC HRD)', 'Menunggu ACC', 'Sisa Cuti', 'Status Kuota'
        ],
        rows: recapList.map(s => [
            s.user.name, s.user.email, s.roleLabel,
            ...s.monthlyApproved,
            s.quota, s.approvedDays, s.pendingDays, s.remaining,
            s.isExhausted ? 'HABIS' : (s.isLowQuota ? 'HAMPIR HABIS' : (s.isProjectedLow ? 'PENDING KRITIS' : 'AMAN'))
        ])
    };
}

function triggerFileDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function exportHrdReportCsv() {
    if (!canAccessHrdDashboard()) {
        showToast('Akses ditolak: Ekspor laporan hanya untuk HRD & Webmaster.', 'error');
        return;
    }
    const ds = getHrdActiveExportDataset();
    const csvEscape = val => {
        const str = String(val === null || val === undefined ? '' : val);
        return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const csvLines = [
        ds.headers.map(csvEscape).join(','),
        ...ds.rows.map(r => r.map(csvEscape).join(','))
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, `${ds.fileBase}.csv`);
    showToast(`File CSV siap untuk Google Sheets / Excel (${ds.rows.length} baris).`, 'success');
}

function exportHrdReportExcel() {
    if (!canAccessHrdDashboard()) {
        showToast('Akses ditolak: Ekspor laporan hanya untuk HRD & Webmaster.', 'error');
        return;
    }
    const ds = getHrdActiveExportDataset();
    const nowStr = new Date().toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    const thHtml = ds.headers.map(h => `<th style="background:#141416;color:#ffffff;font-weight:bold;border:1px solid #333336;padding:6px 8px;">${escHtml(h)}</th>`).join('');
    const bodyHtml = ds.rows.map(r => `<tr>${r.map(cell => `<td style="border:1px solid #cccccc;padding:5px 8px;mso-number-format:'\\@';">${escHtml(cell)}</td>`).join('')}</tr>`).join('');

    const htmlDoc = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><title>${escHtml(ds.sheetTitle)}</title></head><body>` +
        `<h2 style="font-family:Arial,sans-serif;margin:0 0 4px;">JOGJA HOLYC MOTORINDO — ${escHtml(ds.sheetTitle)}</h2>` +
        `<p style="font-family:Arial,sans-serif;font-size:12px;color:#4b4b4f;margin:0 0 12px;">Periode: ${escHtml(ds.periodLabel)} | Dicetak oleh: ${escHtml(currentUser.name)} (${escHtml(nowStr)} WIB)</p>` +
        `<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px;"><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></body></html>`;

    const blob = new Blob(['\uFEFF' + htmlDoc], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    triggerFileDownload(blob, `${ds.fileBase}.xls`);
    showToast(`File Excel (.xls) berhasil diunduh (${ds.rows.length} baris).`, 'success');
}

function printHrdReport() {
    if (!canAccessHrdDashboard()) {
        showToast('Akses ditolak: Cetak laporan hanya untuk HRD & Webmaster.', 'error');
        return;
    }
    const ds = getHrdActiveExportDataset();
    const nowStr = new Date().toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const elTitle = document.getElementById('hrd-print-title');
    const elPeriod = document.getElementById('hrd-print-period');
    const elBy = document.getElementById('hrd-print-by');
    const elTime = document.getElementById('hrd-print-time');
    const elSign = document.getElementById('hrd-print-sign-name');

    if (elTitle) elTitle.textContent = ds.sheetTitle.toUpperCase();
    if (elPeriod) elPeriod.textContent = `Periode: ${ds.periodLabel}`;
    if (elBy) elBy.textContent = `${currentUser.name} (${currentUser.email})`;
    if (elTime) elTime.textContent = `${nowStr} WIB`;
    if (elSign) elSign.textContent = currentUser.name;

    document.body.classList.add('printing-hrd-report');
    const cleanup = () => {
        document.body.classList.remove('printing-hrd-report');
        window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1200);
}

// =========================================================================
// DUAL-PATH EMPLOYEE ONBOARDING & OFFBOARDING (JALUR A & JALUR B — HRD)
// =========================================================================
function getAssignableRolesForCurrentActor() {
    const isWebmaster = currentUser && currentUser.role === 'WEBMASTER';
    const orderedKeys = [
        'ADMIN_MP',
        'STAFF_ADMIN',
        'TIM_KONTEN_HARVYMX',
        'TIM_KONTEN_FREEDAY',
        'TIM_KONTEN_TOKO',
        'DESIGNER',
        'ADMIN_GUDANG',
        'STAFF_GUDANG',
        'STAFF_PACKING_ONLINE',
        'STAFF_REPACK',
        'STAFF_RETUR',
        'DRIVER',
        'KEPALA_GUDANG',
        'KAPTEN_TIM',
        'KEPALA_MP',
        'KEPALA_DM',
        'KEPALA_BRANDING',
        'KEPALA_DESAIN',
        'KEPALA_KONTEN',
        'HRD',
        'WEB_ADMIN',
        'WEBMASTER'
    ];
    return orderedKeys
        .filter(k => ROLE_PERMISSIONS[k] && (isWebmaster || k !== 'WEBMASTER'))
        .map(k => ({ key: k, label: ROLE_PERMISSIONS[k].label }));
}

function guessDefaultRoleFromDivision(division) {
    const d = String(division || '').toLowerCase();
    if (d.includes('packing')) return 'STAFF_PACKING_ONLINE';
    if (d.includes('repack')) return 'STAFF_REPACK';
    if (d.includes('retur')) return 'STAFF_RETUR';
    if (d.includes('driver')) return 'DRIVER';
    if (d.includes('kepala gudang')) return 'KEPALA_GUDANG';
    if (d.includes('staff gudang')) return 'STAFF_GUDANG';
    if (d.includes('gudang')) return 'ADMIN_GUDANG';
    if (d.includes('harvymx')) return 'TIM_KONTEN_HARVYMX';
    if (d.includes('freeday')) return 'TIM_KONTEN_FREEDAY';
    if (d.includes('konten') && d.includes('toko')) return 'TIM_KONTEN_TOKO';
    if (d.includes('staff admin')) return 'STAFF_ADMIN';
    if (d.includes('desain')) return 'DESIGNER';
    if (d.includes('hrd')) return 'HRD';
    if (d.includes('konten') || d.includes('studio')) return 'TIM_KONTEN_TOKO';
    if (d.includes('branding') || d.includes('marketing')) return 'KEPALA_BRANDING';
    return 'ADMIN_MP';
}

function populateHrdRoleSelect(selectId, selectedVal = 'ADMIN_MP') {
    const el = document.getElementById(selectId);
    if (!el) return;
    const roles = getAssignableRolesForCurrentActor();
    el.innerHTML = roles
        .map(r => `<option value="${escHtml(r.key)}">${escHtml(r.label)}</option>`)
        .join('');
    const valid = roles.some(r => r.key === selectedVal) ? selectedVal : (roles[0]?.key || 'ADMIN_MP');
    el.value = valid;
}

function applyOnboardingToggleUI() {
    const isOn = Boolean(onboardingSelfRequestEnabled);

    // 1. Layar Login: tampilkan/sembunyikan tombol "Karyawan Baru? Ajukan Akses"
    const loginBtn = document.getElementById('btn-login-onboarding-request');
    const loginWrap = document.getElementById('login-secondary-actions');
    if (loginBtn) loginBtn.classList.toggle('hidden', !isOn);
    if (loginWrap) {
        loginWrap.className = isOn ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid grid-cols-1 gap-2.5';
    }
    if (!isOn) {
        const modal = document.getElementById('modal-onboarding-request');
        if (modal && !modal.classList.contains('hidden')) {
            toggleModal('modal-onboarding-request');
        }
    }

    // 2. Dashboard HRD: update kartu sakelar ON/OFF
    const badge = document.getElementById('hrd-onb-toggle-badge');
    const iconBox = document.getElementById('hrd-onb-toggle-icon');
    const metaEl = document.getElementById('hrd-onb-toggle-meta');
    const toggleBtn = document.getElementById('btn-hrd-toggle-onboarding');
    const lastBy = onboardingToggleMeta?.updatedBy ? ` • Terakhir diubah: ${onboardingToggleMeta.updatedBy}` : '';

    if (badge) {
        badge.textContent = isOn ? 'DIBUKA (ON)' : 'DITUTUP (OFF)';
        badge.className = isOn
            ? 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200'
            : 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200';
    }
    if (iconBox) {
        iconBox.className = isOn
            ? 'w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0'
            : 'w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0';
    }
    if (metaEl) {
        metaEl.textContent = isOn
            ? `Tombol "Ajukan Akses" aktif di layar login untuk karyawan baru.${lastBy}`
            : `Tombol "Ajukan Akses" disembunyikan dari layar login untuk mencegah spam. Aktifkan hanya saat ada karyawan baru masuk.${lastBy}`;
    }
    if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        toggleBtn.disabled = false;
        toggleBtn.className = isOn
            ? 'jc-touch-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm shrink-0 transition-colors'
            : 'jc-touch-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shrink-0 transition-colors';
        toggleBtn.innerHTML = isOn
            ? '<i class="fa-solid fa-toggle-on"></i><span>Tutup Pendaftaran</span>'
            : '<i class="fa-solid fa-toggle-off"></i><span>Buka Pendaftaran</span>';
    }
}

function handleToggleOnboardingSelfRequest() {
    if (!canAccessHrdDashboard()) return;
    const nextState = !onboardingSelfRequestEnabled;
    const toggleBtn = document.getElementById('btn-hrd-toggle-onboarding');
    if (toggleBtn) {
        toggleBtn.disabled = true;
        toggleBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Menyimpan...</span>';
    }

    runGas('setOnboardingToggleStatus', [nextState], res => {
        if (!res || !res.success) {
            applyOnboardingToggleUI();
            showToast((res && res.message) || 'Gagal mengubah status pendaftaran mandiri.', 'error');
            return;
        }
        onboardingSelfRequestEnabled = Boolean(res.enabled);
        onboardingToggleMeta = {
            updatedBy: res.updatedBy || currentUser.name,
            updatedAt: res.updatedAt || getNowTimestampISO()
        };
        applyOnboardingToggleUI();
        showToast(
            onboardingSelfRequestEnabled
                ? 'Pendaftaran Mandiri DIBUKA — tombol "Ajukan Akses" kini tampil di halaman login.'
                : 'Pendaftaran Mandiri DITUTUP — tombol "Ajukan Akses" disembunyikan dari halaman login.',
            onboardingSelfRequestEnabled ? 'success' : 'info'
        );
    }, () => {
        applyOnboardingToggleUI();
        showToast('Gagal menghubungi server pengaturan onboarding.', 'error');
    });
}

function openOnboardingRequestModal() {
    if (!onboardingSelfRequestEnabled) {
        showToast('Pendaftaran akses mandiri sedang ditutup oleh HRD. Hubungi HRD secara langsung.', 'info');
        return;
    }
    const form = document.getElementById('form-onboarding-request');
    if (form) form.reset();
    const fb = document.getElementById('onb-feedback-box');
    if (fb) {
        fb.className = 'hidden p-3 rounded-xl text-xs font-semibold';
        fb.textContent = '';
    }
    const btn = document.getElementById('btn-onb-submit');
    if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Kirim Pengajuan ke HRD</span>';
    }
    const modal = document.getElementById('modal-onboarding-request');
    if (modal && modal.classList.contains('hidden')) {
        toggleModal('modal-onboarding-request');
    }
}

function handleSubmitOnboardingRequest(e) {
    if (e) e.preventDefault();
    const payload = {
        website: (document.getElementById('onb-website')?.value || '').trim(),
        fullName: (document.getElementById('onb-name')?.value || '').trim(),
        email: (document.getElementById('onb-email')?.value || '').trim().toLowerCase(),
        wa: (document.getElementById('onb-wa')?.value || '').trim(),
        division: '',
        joinDate: '',
        notes: (document.getElementById('onb-notes')?.value || '').trim()
    };

    const fb = document.getElementById('onb-feedback-box');
    const btn = document.getElementById('btn-onb-submit');
    const showFb = (msg, isOk) => {
        if (!fb) return;
        fb.className = `p-3 rounded-xl text-xs font-semibold border ${
            isOk
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
        }`;
        fb.textContent = msg;
    };

    if (!payload.fullName || !payload.email || !payload.wa) {
        showFb('Nama lengkap, Email, dan No. WhatsApp wajib diisi.', false);
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Mengirim...</span>';
    }

    const doneCb = (res) => {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i><span>Kirim Pengajuan ke HRD</span>';
        }
        if (res && res.success) {
            showFb(res.message || 'Pengajuan akses berhasil dikirim! Silakan tunggu konfirmasi HRD via WhatsApp.', true);
            const form = document.getElementById('form-onboarding-request');
            if (form) form.reset();
        } else {
            showFb((res && res.message) || 'Gagal mengirim pengajuan akses.', false);
        }
    };

    if (IS_GAS_ENV) {
        runGas('submitOnboardingRequest', [payload], doneCb, () => {
            doneCb({ success: false, message: 'Gagal menghubungi server onboarding.' });
        });
    } else {
        fetch('/api/onboarding', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'submit', payload })
        })
            .then(r => r.json())
            .then(doneCb)
            .catch(() => doneCb({ success: false, message: 'Gagal menghubungi server onboarding.' }));
    }
}

function buildOnboardingWaMessage(userObj) {
    const origin = (typeof window !== 'undefined' && window.location && window.location.origin && !window.location.origin.includes('localhost'))
        ? window.location.origin
        : 'https://jc-portal-v1-0.pages.dev';
    const roleLabel = ROLE_PERMISSIONS[userObj.role]?.label || userObj.role || 'Karyawan';
    return [
        `Halo *${userObj.name}* 👋`,
        `Selamat bergabung di *Jogja Holyc Motorindo*!`,
        ``,
        `Akun *JC PORTAL V.2.0* Anda sudah aktif:`,
        `• Link Portal: ${origin}`,
        `• Email Login: ${userObj.email}`,
        `• Password Awal: ${DEFAULT_USER_PASSWORD}`,
        `• Role Akses: ${roleLabel}`,
        ``,
        `Langkah pertama setelah login:`,
        `1. Segera ganti password awal (wajib 8 karakter kombinasi huruf & angka).`,
        `2. Gunakan JC PORTAL untuk cek pengumuman, Product Knowledge, dan pengajuan cuti.`,
        ``,
        `Jika ada kendala login, silakan balas pesan ini ke HRD. Terima kasih!`
    ].join('\n');
}

function showHrdHandoverBar(userObj) {
    if (!userObj) return;
    lastHrdHandoverText = buildOnboardingWaMessage(userObj);
    const bar = document.getElementById('hrd-wa-handover-bar');
    const summaryEl = document.getElementById('hrd-wa-handover-summary');
    const linkEl = document.getElementById('hrd-wa-handover-link');
    const roleLabel = ROLE_PERMISSIONS[userObj.role]?.label || userObj.role || '-';

    if (summaryEl) {
        summaryEl.textContent = `${userObj.name} (${userObj.email}) • Role: ${roleLabel} • Password awal: ${DEFAULT_USER_PASSWORD}`;
    }
    if (linkEl) {
        const cleanWa = String(userObj.wa || '').replace(/[^\d]/g, '');
        linkEl.href = cleanWa
            ? buildWaUrl(cleanWa, lastHrdHandoverText)
            : `https://wa.me/?text=${encodeURIComponent(lastHrdHandoverText)}`;
    }
    if (bar) {
        bar.classList.remove('hidden');
        bar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function showHrdHandoverBarForEmail(email) {
    const u = registeredUsers.find(item => item.email.toLowerCase() === String(email || '').toLowerCase());
    if (!u) return;
    showHrdHandoverBar(u);
}

function copyHrdHandoverMessage() {
    if (!lastHrdHandoverText) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastHrdHandoverText)
            .then(() => showToast('Pesan info login berhasil disalin ke clipboard.', 'success'))
            .catch(() => showToast('Gagal menyalin pesan.', 'error'));
    } else {
        showToast('Browser tidak mendukung salin otomatis.', 'info');
    }
}

function dismissHrdHandoverBar() {
    const bar = document.getElementById('hrd-wa-handover-bar');
    if (bar) bar.classList.add('hidden');
}

function getHrdFilteredStaffList(searchQ = '') {
    const q = String(searchQ || '').trim().toLowerCase();
    return registeredUsers
        .filter(u => u && u.role !== 'GUEST')
        .filter(u => {
            if (!q) return true;
            const roleLabel = ROLE_PERMISSIONS[u.role]?.label || u.role;
            return `${u.name} ${u.email} ${u.wa} ${u.role} ${roleLabel}`.toLowerCase().includes(q);
        })
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

function renderHrdOnboardingView() {
    if (!canAccessHrdDashboard()) return;
    applyOnboardingToggleUI();
    const searchQ = (document.getElementById('hrd-filter-search')?.value || '').trim().toLowerCase();
    const isWebmaster = currentUser.role === 'WEBMASTER';
    const meEmail = (currentUser.email || '').toLowerCase();
    const assignableRoles = getAssignableRolesForCurrentActor();

    // --- BAGIAN A: ANTREAN PENDING (JALUR A) ---
    const pendingList = onboardingRequests.filter(r => r.status === 'PENDING');
    const pendingPill = document.getElementById('hrd-onboarding-pending-pill');
    const pendingTbody = document.getElementById('hrd-onboarding-pending-tbody');
    const pendingMobile = document.getElementById('hrd-onboarding-pending-mobile-cards');

    if (pendingPill) {
        pendingPill.textContent = `${pendingList.length} Menunggu`;
        pendingPill.className = pendingList.length > 0
            ? 'px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-extrabold'
            : 'px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold';
    }

    if (pendingTbody) {
        if (pendingList.length === 0) {
            const emptyMsg = 'Tidak ada pengajuan akses karyawan baru yang menunggu verifikasi.';
            pendingTbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
            if (pendingMobile) pendingMobile.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        } else {
            pendingTbody.innerHTML = pendingList.map(req => {
                const safeId = escHtml(req.id);
                const guessedRole = guessDefaultRoleFromDivision(req.division || req.notes);
                const roleOpts = assignableRoles.map(r =>
                    `<option value="${escHtml(r.key)}" ${r.key === guessedRole ? 'selected' : ''}>${escHtml(r.label)}</option>`
                ).join('');
                return `
                    <tr class="hover:bg-slate-50/80 align-top">
                        <td class="py-3 px-4">
                            <p class="font-extrabold text-slate-900">${escHtml(req.fullName)}</p>
                            <p class="text-[11px] text-slate-500">${escHtml(req.email)}</p>
                        </td>
                        <td class="py-3 px-4 max-w-xs">
                            <p class="font-semibold text-slate-800">${escHtml(req.wa || '-')}</p>
                            <p class="text-[11px] text-slate-500 mt-0.5">${escHtml(req.notes || 'Tidak ada catatan')}</p>
                            <span class="inline-block mt-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">Tgl Masuk: Otomatis saat ACC</span>
                        </td>
                        <td class="py-3 px-4 whitespace-nowrap">
                            <input type="text" id="onb-div-d-${safeId}" value="${escHtml(req.division || '')}" aria-label="Divisi atau Toko untuk ${escHtml(req.fullName)}" placeholder="Misal: Gudang / Godwin..." class="w-40 text-xs font-medium border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500">
                        </td>
                        <td class="py-3 px-4 whitespace-nowrap">
                            <select id="onb-role-d-${safeId}" aria-label="Pilih role untuk ${escHtml(req.fullName)}" class="text-xs font-semibold border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500">
                                ${roleOpts}
                            </select>
                        </td>
                        <td class="py-3 px-4 text-center whitespace-nowrap">
                            <div class="inline-flex items-center gap-1.5">
                                <button type="button" onclick="handleApproveOnboarding('${safeId}', 'd')" class="jc-touch-btn px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">
                                    <i class="fa-solid fa-check mr-1"></i>ACC &amp; Aktifkan
                                </button>
                                <button type="button" onclick="handleRejectOnboarding('${safeId}')" class="jc-touch-btn px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold">
                                    Tolak
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

            if (pendingMobile) {
                pendingMobile.innerHTML = pendingList.map(req => {
                    const safeId = escHtml(req.id);
                    const guessedRole = guessDefaultRoleFromDivision(req.division || req.notes);
                    const roleOpts = assignableRoles.map(r =>
                        `<option value="${escHtml(r.key)}" ${r.key === guessedRole ? 'selected' : ''}>${escHtml(r.label)}</option>`
                    ).join('');
                    return `
                        <div class="p-4 space-y-2.5 bg-white">
                            <div class="flex items-start justify-between gap-2">
                                <div class="min-w-0">
                                    <p class="text-sm font-extrabold text-slate-900 truncate">${escHtml(req.fullName)}</p>
                                    <p class="text-[11px] text-slate-500 truncate">${escHtml(req.email)}</p>
                                </div>
                                <span class="shrink-0 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">Pending</span>
                            </div>
                            <p class="text-xs text-slate-700"><strong>WA:</strong> ${escHtml(req.wa || '-')} ${req.notes ? `• ${escHtml(req.notes)}` : ''}</p>
                            <p class="text-[11px] font-semibold text-emerald-700">Tgl Masuk terisi otomatis saat di-ACC HRD</p>
                            <div class="pt-2 border-t border-slate-100 flex flex-col gap-2">
                                <input type="text" id="onb-div-m-${safeId}" value="${escHtml(req.division || '')}" aria-label="Divisi atau Toko mobile untuk ${escHtml(req.fullName)}" placeholder="Isi Divisi / Toko (opsional)..." class="w-full text-xs font-medium border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-800">
                                <select id="onb-role-m-${safeId}" aria-label="Pilih role mobile untuk ${escHtml(req.fullName)}" class="w-full text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-800">
                                    ${roleOpts}
                                </select>
                                <div class="flex items-center gap-2">
                                    <button type="button" onclick="handleApproveOnboarding('${safeId}', 'm')" class="jc-touch-btn flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">ACC &amp; Aktifkan</button>
                                    <button type="button" onclick="handleRejectOnboarding('${safeId}')" class="jc-touch-btn px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold">Tolak</button>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
    }

    // --- BAGIAN B: DAFTAR KARYAWAN AKTIF & OFFBOARDING ---
    const staffList = getHrdFilteredStaffList(searchQ);
    const staffTbody = document.getElementById('hrd-staff-tbody');
    const staffMobile = document.getElementById('hrd-staff-mobile-cards');

    if (staffTbody) {
        if (staffList.length === 0) {
            const emptyMsg = 'Tidak ada data karyawan sesuai filter pencarian.';
            staffTbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
            if (staffMobile) staffMobile.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">${emptyMsg}</div>`;
        } else {
            staffTbody.innerHTML = staffList.map(u => {
                const safeEmail = escHtml(u.email);
                const jsEmail = u.email.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                const roleLabel = ROLE_PERMISSIONS[u.role]?.label || u.role;
                const canManageTarget = isWebmaster || u.role !== 'WEBMASTER';
                const isSelf = u.email.toLowerCase() === meEmail;
                const pwBadge = u.isDefaultPassword
                    ? `<span class="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">Default</span>`
                    : `<span class="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Custom</span>`;

                const actionsHtml = !canManageTarget
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"><i class="fa-solid fa-shield-halved"></i>Khusus Webmaster</span>`
                    : `<div class="inline-flex items-center justify-center gap-1">
                            <button type="button" aria-label="Kirim atau salin info login via WhatsApp" title="Kirim / Salin Info Login via WA" onclick="showHrdHandoverBarForEmail('${jsEmail}')" class="jc-touch-btn px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold"><i class="fa-brands fa-whatsapp"></i></button>
                            <button type="button" title="Edit Data Karyawan" onclick="openHrdEditEmployeeModal('${jsEmail}')" class="jc-touch-btn px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">Edit</button>
                            <button type="button" title="Reset Password ke 12345678" onclick="handleHrdResetEmployeePassword('${jsEmail}')" class="jc-touch-btn px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-bold">Reset PW</button>
                            ${isSelf ? '' : `<button type="button" title="Nonaktifkan / Offboard Karyawan" onclick="handleHrdOffboardEmployee('${jsEmail}')" class="jc-touch-btn px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold">Offboard</button>`}
                       </div>`;

                return `
                    <tr class="hover:bg-slate-50/80">
                        <td class="py-3 px-4">
                            <p class="font-bold text-slate-900">${escHtml(u.name)}</p>
                            <p class="text-[11px] text-slate-500">${safeEmail}</p>
                        </td>
                        <td class="py-3 px-4 whitespace-nowrap text-slate-700">${escHtml(u.wa || '-')}</td>
                        <td class="py-3 px-4 whitespace-nowrap">
                            <span class="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-bold">${escHtml(roleLabel)}</span>
                        </td>
                        <td class="py-3 px-4 whitespace-nowrap text-slate-700">${u.joinDate ? escHtml(formatDateID(u.joinDate)) : '-'}</td>
                        <td class="py-3 px-4 text-center whitespace-nowrap">${pwBadge}</td>
                        <td class="py-3 px-4 text-center whitespace-nowrap no-print">${actionsHtml}</td>
                    </tr>
                `;
            }).join('');

            if (staffMobile) {
                staffMobile.innerHTML = staffList.map(u => {
                    const jsEmail = u.email.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    const roleLabel = ROLE_PERMISSIONS[u.role]?.label || u.role;
                    const canManageTarget = isWebmaster || u.role !== 'WEBMASTER';
                    const isSelf = u.email.toLowerCase() === meEmail;
                    return `
                        <div class="p-4 space-y-2 bg-white">
                            <div class="flex items-start justify-between gap-2">
                                <div class="min-w-0">
                                    <p class="text-sm font-extrabold text-slate-900 truncate">${escHtml(u.name)}</p>
                                    <p class="text-[11px] text-slate-500 truncate">${escHtml(u.email)}</p>
                                </div>
                                <span class="shrink-0 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold">${escHtml(roleLabel)}</span>
                            </div>
                            <p class="text-[11px] text-slate-600">WA: ${escHtml(u.wa || '-')} • Masuk: ${u.joinDate ? escHtml(formatDateID(u.joinDate)) : '-'} • PW: <strong>${u.isDefaultPassword ? 'Default' : 'Custom'}</strong></p>
                            <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                                ${!canManageTarget
                                    ? `<span class="text-[11px] font-bold text-slate-500"><i class="fa-solid fa-shield-halved mr-1"></i>Akun Webmaster dilindungi</span>`
                                    : `<button type="button" onclick="showHrdHandoverBarForEmail('${jsEmail}')" class="jc-touch-btn px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold"><i class="fa-brands fa-whatsapp mr-1"></i>WA Info</button>
                                       <button type="button" onclick="openHrdEditEmployeeModal('${jsEmail}')" class="jc-touch-btn px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">Edit</button>
                                       <button type="button" onclick="handleHrdResetEmployeePassword('${jsEmail}')" class="jc-touch-btn px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold">Reset PW</button>
                                       ${isSelf ? '' : `<button type="button" onclick="handleHrdOffboardEmployee('${jsEmail}')" class="jc-touch-btn px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">Offboard</button>`}`
                                }
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
    }

    // --- BAGIAN C: RIWAYAT VERIFIKASI ONBOARDING ---
    const historyTbody = document.getElementById('hrd-onboarding-history-tbody');
    if (historyTbody) {
        const histRows = onboardingRequests.filter(r => r.status !== 'PENDING').slice(0, 25);
        if (histRows.length === 0) {
            historyTbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-xs text-slate-500">Belum ada riwayat verifikasi onboarding.</td></tr>`;
        } else {
            historyTbody.innerHTML = histRows.map(r => {
                const isAcc = r.status === 'APPROVED';
                const statusBadge = isAcc
                    ? `<span class="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Disetujui (${escHtml(ROLE_PERMISSIONS[r.assignedRole]?.label || r.assignedRole || '-')})</span>`
                    : `<span class="inline-block px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">Ditolak</span>`;
                return `
                    <tr class="hover:bg-slate-50/80">
                        <td class="py-2.5 px-4">
                            <p class="font-bold text-slate-900">${escHtml(r.fullName)}</p>
                            <p class="text-[11px] text-slate-500">${escHtml(r.email)}</p>
                        </td>
                        <td class="py-2.5 px-4 text-slate-700">${escHtml(r.division || '-')}</td>
                        <td class="py-2.5 px-4">${statusBadge}</td>
                        <td class="py-2.5 px-4 text-slate-600">
                            <p class="font-semibold">${escHtml(r.reviewedBy || '-')}</p>
                            <p class="text-[11px] text-slate-500">${escHtml(formatTimestampShortID(r.reviewedAt))}</p>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }
}

function handleApproveOnboarding(reqId, mode = 'd') {
    if (!canAccessHrdDashboard()) return;
    const req = onboardingRequests.find(r => r.id === reqId);
    if (!req) return;
    const sel = document.getElementById(`onb-role-${mode}-${reqId}`);
    const divInput = document.getElementById(`onb-div-${mode}-${reqId}`);
    const chosenRole = sel ? sel.value : guessDefaultRoleFromDivision(req.division || req.notes);
    const roleLabel = ROLE_PERMISSIONS[chosenRole]?.label || chosenRole;
    const finalDivision = (divInput ? divInput.value.trim() : '') || req.division || roleLabel;

    if (currentUser.role !== 'WEBMASTER' && chosenRole === 'WEBMASTER') {
        showToast('HRD tidak berwenang menetapkan role Webmaster.', 'error');
        return;
    }

    if (!window.confirm(`Aktifkan akun untuk ${req.fullName} (${req.email}) dengan role ${roleLabel}?\nDivisi/Toko: ${finalDivision}\nTgl Mulai Kerja: Otomatis (${formatDateID(todayStr)})\nPassword awal: ${DEFAULT_USER_PASSWORD}`)) {
        return;
    }

    runGas('approveOnboardingRequest', [reqId, chosenRole, { division: finalDivision }], res => {
        if (!res || !res.success) {
            showToast((res && res.message) || 'Gagal mengaktifkan akun karyawan.', 'error');
            return;
        }
        const approvedJoinDate = (res.user && res.user.joinDate) || todayStr;
        req.status = 'APPROVED';
        req.assignedRole = chosenRole;
        req.division = finalDivision;
        req.joinDate = approvedJoinDate;
        req.reviewedBy = currentUser.name;
        req.reviewedAt = getNowTimestampISO();

        const newUser = res.user || {
            email: req.email,
            name: req.fullName,
            role: chosenRole,
            wa: req.wa,
            joinDate: approvedJoinDate,
            isDefaultPassword: true
        };
        const idx = registeredUsers.findIndex(u => u.email.toLowerCase() === newUser.email.toLowerCase());
        if (idx === -1) registeredUsers.push(newUser);
        else registeredUsers[idx] = newUser;

        renderHrdDashboard(false);
        if (activePortalTab === 'webmaster') renderWebmasterUsers();
        showToast(`Akun ${newUser.name} berhasil diaktifkan (Tgl Masuk: ${formatDateID(approvedJoinDate)})!`, 'success');
        showHrdHandoverBar(newUser);
    }, () => {
        showToast('Gagal menghubungi server onboarding.', 'error');
    });
}

function handleRejectOnboarding(reqId) {
    if (!canAccessHrdDashboard()) return;
    const req = onboardingRequests.find(r => r.id === reqId);
    if (!req) return;
    const reason = window.prompt(`Alasan penolakan pengajuan untuk ${req.fullName} (opsional):`, '');
    if (reason === null) return;

    runGas('rejectOnboardingRequest', [reqId, reason.trim()], res => {
        if (!res || !res.success) {
            showToast((res && res.message) || 'Gagal menolak pengajuan.', 'error');
            return;
        }
        req.status = 'REJECTED';
        req.reviewedBy = currentUser.name;
        req.reviewedAt = getNowTimestampISO();
        if (reason.trim()) req.notes = reason.trim();
        renderHrdOnboardingView();
        updateHrdAlertsAndBadges();
        showToast(`Pengajuan ${req.fullName} ditandai ditolak.`, 'info');
    }, () => {
        showToast('Gagal menghubungi server onboarding.', 'error');
    });
}

function openHrdAddEmployeeModal() {
    if (!canAccessHrdDashboard()) return;
    const form = document.getElementById('form-hrd-add-employee');
    if (form) form.reset();
    const joinEl = document.getElementById('hrd-add-join-date');
    if (joinEl) joinEl.value = todayStr;
    populateHrdRoleSelect('hrd-add-role', 'ADMIN_MP');
    const modal = document.getElementById('modal-hrd-add-employee');
    if (modal && modal.classList.contains('hidden')) {
        toggleModal('modal-hrd-add-employee');
    }
}

function handleHrdAddEmployeeDirect(e) {
    if (e) e.preventDefault();
    if (!canAccessHrdDashboard()) return;

    const name = (document.getElementById('hrd-add-name')?.value || '').trim();
    const email = (document.getElementById('hrd-add-email')?.value || '').trim().toLowerCase();
    const wa = (document.getElementById('hrd-add-wa')?.value || '').trim();
    const role = (document.getElementById('hrd-add-role')?.value || 'ADMIN_MP').trim().toUpperCase();
    const joinDate = (document.getElementById('hrd-add-join-date')?.value || '').trim();

    if (!name || !email || !wa) {
        showToast('Nama lengkap, Email, dan No. WhatsApp wajib diisi.', 'error');
        return;
    }
    if (currentUser.role !== 'WEBMASTER' && role === 'WEBMASTER') {
        showToast('HRD tidak berwenang membuat akun Webmaster.', 'error');
        return;
    }

    const btn = document.getElementById('btn-hrd-add-submit');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Mengaktifkan...';
    }

    runGas('addUserByWebmaster', [{ name, email, wa, role, joinDate }], res => {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Aktifkan Akun Sekarang';
        }
        if (!res || !res.success) {
            showToast((res && res.message) || 'Gagal menambah karyawan baru.', 'error');
            return;
        }
        const newUser = res.user || { email, name, role, wa, joinDate, isDefaultPassword: true };
        const idx = registeredUsers.findIndex(u => u.email.toLowerCase() === newUser.email.toLowerCase());
        if (idx === -1) registeredUsers.push(newUser);
        else registeredUsers[idx] = newUser;

        toggleModal('modal-hrd-add-employee');
        renderHrdDashboard(false);
        if (activePortalTab === 'webmaster') renderWebmasterUsers();
        showToast(`Akun karyawan ${newUser.name} aktif dengan password awal ${DEFAULT_USER_PASSWORD}.`, 'success');
        showHrdHandoverBar(newUser);
    }, () => {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Aktifkan Akun Sekarang';
        }
        showToast('Gagal menghubungi server aktivasi akun.', 'error');
    });
}

function openHrdEditEmployeeModal(email) {
    if (!canAccessHrdDashboard()) return;
    const u = registeredUsers.find(item => item.email.toLowerCase() === String(email || '').toLowerCase());
    if (!u) return;
    if (currentUser.role !== 'WEBMASTER' && u.role === 'WEBMASTER') {
        showToast('HRD tidak berwenang mengubah akun Webmaster.', 'error');
        return;
    }

    const elHidden = document.getElementById('hrd-edit-email-hidden');
    const elDisp = document.getElementById('hrd-edit-email-display');
    const elName = document.getElementById('hrd-edit-name');
    const elWa = document.getElementById('hrd-edit-wa');
    const elJoin = document.getElementById('hrd-edit-join-date');

    if (elHidden) elHidden.value = u.email;
    if (elDisp) elDisp.value = u.email;
    if (elName) elName.value = u.name || '';
    if (elWa) elWa.value = u.wa || '';
    if (elJoin) elJoin.value = u.joinDate || '';
    populateHrdRoleSelect('hrd-edit-role', u.role);

    const modal = document.getElementById('modal-hrd-edit-employee');
    if (modal && modal.classList.contains('hidden')) {
        toggleModal('modal-hrd-edit-employee');
    }
}

function handleHrdSaveEditedEmployee(e) {
    if (e) e.preventDefault();
    if (!canAccessHrdDashboard()) return;
    const email = (document.getElementById('hrd-edit-email-hidden')?.value || '').trim().toLowerCase();
    const name = (document.getElementById('hrd-edit-name')?.value || '').trim();
    const wa = (document.getElementById('hrd-edit-wa')?.value || '').trim();
    const role = (document.getElementById('hrd-edit-role')?.value || '').trim().toUpperCase();
    const joinDate = (document.getElementById('hrd-edit-join-date')?.value || '').trim();

    if (!email || !name) {
        showToast('Nama lengkap wajib diisi.', 'error');
        return;
    }
    if (currentUser.role !== 'WEBMASTER' && role === 'WEBMASTER') {
        showToast('HRD tidak berwenang menetapkan role Webmaster.', 'error');
        return;
    }

    runGas('updateUserProfileInSheet', [email, { name, wa, role, joinDate }], res => {
        if (!res || !res.success) {
            showToast((res && res.message) || 'Gagal menyimpan perubahan karyawan.', 'error');
            return;
        }
        const idx = registeredUsers.findIndex(u => u.email.toLowerCase() === email);
        if (idx !== -1) {
            registeredUsers[idx] = {
                ...registeredUsers[idx],
                name,
                wa: res.patch?.wa !== undefined ? res.patch.wa : wa,
                role,
                joinDate
            };
        }
        toggleModal('modal-hrd-edit-employee');
        renderHrdDashboard(false);
        if (activePortalTab === 'webmaster') renderWebmasterUsers();
        showToast(`Data karyawan ${name} berhasil diperbarui.`, 'success');
    }, () => {
        showToast('Gagal menyimpan perubahan ke server.', 'error');
    });
}

function handleHrdResetEmployeePassword(email) {
    if (!canAccessHrdDashboard()) return;
    const u = registeredUsers.find(item => item.email.toLowerCase() === String(email || '').toLowerCase());
    if (!u) return;
    if (currentUser.role !== 'WEBMASTER' && u.role === 'WEBMASTER') {
        showToast('HRD tidak berwenang mereset password akun Webmaster.', 'error');
        return;
    }
    if (!window.confirm(`Reset password ${u.name} (${u.email}) kembali ke default "${DEFAULT_USER_PASSWORD}"?`)) {
        return;
    }

    runGas('resetUserPasswordByWebmaster', [u.email], res => {
        if (!res || !res.success) {
            showToast((res && res.message) || 'Gagal mereset password.', 'error');
            return;
        }
        u.isDefaultPassword = true;
        renderHrdOnboardingView();
        showToast(`Password ${u.name} berhasil direset ke ${DEFAULT_USER_PASSWORD}.`, 'success');
        showHrdHandoverBar(u);
    }, () => {
        showToast('Gagal menghubungi server reset password.', 'error');
    });
}

function handleHrdOffboardEmployee(email) {
    if (!canAccessHrdDashboard()) return;
    const u = registeredUsers.find(item => item.email.toLowerCase() === String(email || '').toLowerCase());
    if (!u) return;
    if (u.email.toLowerCase() === (currentUser.email || '').toLowerCase()) {
        showToast('Tidak dapat menonaktifkan akun Anda sendiri.', 'error');
        return;
    }
    if (currentUser.role !== 'WEBMASTER' && u.role === 'WEBMASTER') {
        showToast('HRD tidak berwenang menghapus akun Webmaster.', 'error');
        return;
    }
    if (!window.confirm(`OFFBOARDING KARYAWAN:\nNonaktifkan & hapus akses login untuk ${u.name} (${u.email})?\n\nCatatan: Riwayat cuti & job tracker lama tetap tersimpan rapi di arsip.`)) {
        return;
    }

    runGas('deleteUserInSheet', [u.email], res => {
        if (!res || !res.success) {
            showToast((res && res.message) || 'Gagal menonaktifkan karyawan.', 'error');
            return;
        }
        registeredUsers = registeredUsers.filter(item => item.email.toLowerCase() !== u.email.toLowerCase());
        renderHrdDashboard(false);
        if (activePortalTab === 'webmaster') renderWebmasterUsers();
        showToast(`Akses login ${u.name} berhasil dinonaktifkan (Offboarding selesai).`, 'success');
    }, () => {
        showToast('Gagal menghubungi server offboarding.', 'error');
    });
}
