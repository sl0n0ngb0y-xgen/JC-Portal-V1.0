// JC PORTAL V.2.0 — Modular HRD Dashboard, Annual Leave Recap & Dual-Path Onboarding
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
            const days = expandDateRangeISO(lr.startDate, lr.endDate);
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
        const days = expandDateRangeISO(lr.startDate, lr.endDate);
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
    const historyMobile = document.getElementById('hrd-onboarding-history-mobile-cards');
    if (historyTbody) {
        const histRows = onboardingRequests.filter(r => r.status !== 'PENDING').slice(0, 25);
        if (histRows.length === 0) {
            const emptyMsg = 'Belum ada riwayat verifikasi onboarding.';
            historyTbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-xs text-slate-500">${emptyMsg}</td></tr>`;
            if (historyMobile) historyMobile.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">${emptyMsg}</div>`;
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

            if (historyMobile) {
                historyMobile.innerHTML = histRows.map(r => {
                    const isAcc = r.status === 'APPROVED';
                    const statusBadge = isAcc
                        ? `<span class="shrink-0 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">Disetujui</span>`
                        : `<span class="shrink-0 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">Ditolak</span>`;
                    return `
                        <article class="p-4 space-y-1.5 bg-white">
                            <div class="flex items-start justify-between gap-2">
                                <div class="min-w-0">
                                    <p class="text-sm font-extrabold text-slate-900 truncate">${escHtml(r.fullName)}</p>
                                    <p class="text-[11px] text-slate-500 truncate">${escHtml(r.email)}</p>
                                </div>
                                ${statusBadge}
                            </div>
                            <p class="text-xs text-slate-700">${escHtml(r.division || '-')}${isAcc ? ` &bull; Role: <strong>${escHtml(ROLE_PERMISSIONS[r.assignedRole]?.label || r.assignedRole || '-')}</strong>` : ''}</p>
                            <p class="text-[11px] text-slate-500">Diproses oleh ${escHtml(r.reviewedBy || '-')} (${escHtml(formatTimestampShortID(r.reviewedAt))})</p>
                        </article>
                    `;
                }).join('');
            }
        }
    }
}

async function handleApproveOnboarding(reqId, mode = 'd') {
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

    const ok = await openPortalConfirmModal({
        title: 'ACC & Aktifkan Karyawan Baru',
        message: `Aktifkan akun untuk ${req.fullName} (${req.email})?\n• Divisi/Toko: ${finalDivision}\n• Role: ${roleLabel}\n• Tgl Mulai Kerja: Otomatis (${formatDateID(todayStr)})\n• Password awal: ${DEFAULT_USER_PASSWORD}`,
        confirmText: 'Aktifkan Akun',
        tone: 'emerald',
        icon: 'fa-user-check'
    });
    if (!ok) return;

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

async function handleRejectOnboarding(reqId) {
    if (!canAccessHrdDashboard()) return;
    const req = onboardingRequests.find(r => r.id === reqId);
    if (!req) return;
    const reason = await openPortalPromptModal({
        title: 'Tolak Pengajuan Akses',
        message: `Tandai pengajuan akses untuk ${req.fullName} (${req.email}) sebagai ditolak?`,
        inputLabel: 'Alasan Penolakan (Opsional)',
        placeholder: 'Misal: Data tidak dikenali / bukan karyawan baru...',
        defaultValue: '',
        confirmText: 'Tolak Pengajuan',
        tone: 'danger',
        icon: 'fa-user-xmark'
    });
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

async function handleHrdResetEmployeePassword(email) {
    if (!canAccessHrdDashboard()) return;
    const u = registeredUsers.find(item => item.email.toLowerCase() === String(email || '').toLowerCase());
    if (!u) return;
    if (currentUser.role !== 'WEBMASTER' && u.role === 'WEBMASTER') {
        showToast('HRD tidak berwenang mereset password akun Webmaster.', 'error');
        return;
    }
    const ok = await openPortalConfirmModal({
        title: 'Reset Password Karyawan',
        message: `Reset password ${u.name} (${u.email}) kembali ke default "${DEFAULT_USER_PASSWORD}"?`,
        confirmText: 'Ya, Reset Password',
        tone: 'danger',
        icon: 'fa-key'
    });
    if (!ok) return;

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

async function handleHrdOffboardEmployee(email) {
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
    const ok = await openPortalConfirmModal({
        title: 'Offboarding Karyawan',
        message: `Nonaktifkan & hapus akses login untuk ${u.name} (${u.email})?\n\nCatatan: Riwayat cuti & Job Tracker lama tetap tersimpan rapi di arsip.`,
        confirmText: 'Nonaktifkan Akses',
        tone: 'danger',
        icon: 'fa-user-slash'
    });
    if (!ok) return;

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
