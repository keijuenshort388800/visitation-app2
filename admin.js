/* =============================================
   Admin Dashboard - JavaScript (API Version)
   ============================================= */

// =============================================
// Login Configuration
// =============================================
// ★★★ 管理者ID・パスワード ★★★
const ADMIN_ID = 'keijuen388800';
const ADMIN_PASSWORD = 'keiaikai2025';

// Session key for localStorage
const SESSION_KEY = 'admin_logged_in';

// Check if user is logged in
function isLoggedIn() {
    return sessionStorage.getItem(SESSION_KEY) === 'true';
}

// Login function
function attemptLogin(id, password) {
    if (id === ADMIN_ID && password === ADMIN_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, 'true');
        return true;
    }
    return false;
}

// Logout function
function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.reload();
}

// Show dashboard after login
function showDashboard() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('main-content').style.display = 'block';
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
}

// Show login screen
function showLoginScreen() {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('main-content').style.display = 'none';
}

// Handle login button click
function handleLogin() {
    const id = document.getElementById('login-id').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');

    if (attemptLogin(id, password)) {
        errorEl.style.display = 'none';
        showDashboard();
        initDashboard();
    } else {
        errorEl.style.display = 'block';
    }
}

// =============================================
// Dashboard State
// =============================================

// Current view state
let currentView = 'list';
let filterDateFrom = null;
let filterDateTo = null;
let deleteTargetId = null;
let replyTargetId = null;

// Cached data
let cachedRequests = [];
let cachedSettings = {};

// =============================================
// Data Loading
// =============================================

// Load all data from API
async function loadData() {
    if (!isAPIConfigured()) {
        console.warn('API not configured');
        return;
    }

    showLoading(true);
    try {
        cachedRequests = await getRequestsFromAPI();
        cachedSettings = await getSettingsFromAPI();
    } catch (error) {
        showAPIError(error.message);
    } finally {
        showLoading(false);
    }
}

// Get requests (from cache)
function getRequests() {
    return cachedRequests;
}

// Get monthly settings (from cache)
function getMonthlySettings() {
    return cachedSettings;
}

// =============================================
// Format Functions
// =============================================

function formatDateJP(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    const options = {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    };
    return date.toLocaleDateString('ja-JP', options);
}

function formatDateTime(isoStr) {
    if (!isoStr) return '-';
    const date = new Date(isoStr);
    return date.toLocaleDateString('ja-JP', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getDayOfWeekJP(dateStr) {
    if (!dateStr) return '';
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const date = new Date(dateStr);
    return days[date.getDay()];
}

function getStatusBadge(status) {
    const statusMap = {
        'pending': { text: '確認待ち', class: 'pending' },
        'confirmed': { text: '確定', class: 'confirmed' },
        'cancelled': { text: 'キャンセル', class: 'cancelled' }
    };
    const s = statusMap[status] || statusMap['pending'];
    return `<span class="status-badge ${s.class}">${s.text}</span>`;
}

function getPreferencePills(preferences) {
    if (!preferences) return '';
    return preferences.map(p =>
        `<div class="preference-pill">
            <span class="rank">${p.rank}.</span>
            ${p.date ? `${formatDateJP(p.date)}(${getDayOfWeekJP(p.date)})` : '-'} 
            ${p.time || ''}
        </div>`
    ).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

// =============================================
// Filter Functions
// =============================================

function filterRequests(requests) {
    if (!filterDateFrom && !filterDateTo) return requests;

    return requests.filter(r => {
        if (!r.preferences) return false;
        return r.preferences.some(p => {
            if (!p.date) return false;
            const date = new Date(p.date);
            const from = filterDateFrom ? new Date(filterDateFrom) : null;
            const to = filterDateTo ? new Date(filterDateTo) : null;

            if (from && to) {
                return date >= from && date <= to;
            } else if (from) {
                return date >= from;
            } else if (to) {
                return date <= to;
            }
            return true;
        });
    });
}

// =============================================
// Stats & Views
// =============================================

function updateStats() {
    const requests = getRequests();
    const today = new Date().toISOString().split('T')[0];

    const total = requests.length;
    const pending = requests.filter(r => r.status === 'pending').length;
    const confirmed = requests.filter(r => r.status === 'confirmed').length;
    const todayCount = requests.filter(r =>
        r.preferences && r.preferences.some(p => p.date === today)
    ).length;

    document.getElementById('total-count').textContent = total;
    document.getElementById('pending-count').textContent = pending;
    document.getElementById('confirmed-count').textContent = confirmed;
    document.getElementById('today-count').textContent = todayCount;
}

function renderListView() {
    const requests = filterRequests(getRequests());
    const tbody = document.getElementById('requests-tbody');
    const emptyState = document.getElementById('empty-state');
    const table = tbody.closest('table');

    if (requests.length === 0) {
        table.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }

    table.style.display = 'table';
    emptyState.style.display = 'none';

    requests.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

    tbody.innerHTML = requests.map(r => `
        <tr data-id="${r.id}">
            <td>
                <span class="date-badge">
                    📅 ${formatDateTime(r.submittedAt)}
                </span>
            </td>
            <td><strong>${escapeHtml(r.visitorName)}</strong></td>
            <td>${escapeHtml(r.residentName)}</td>
            <td>
                <div class="preference-pills">
                    ${getPreferencePills(r.preferences)}
                </div>
            </td>
            <td>${getStatusBadge(r.status)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-action confirm" onclick="confirmRequest('${r.id}')" title="確定">✓</button>
                    <button class="btn-action delete" onclick="showDeleteModal('${r.id}')" title="削除">✕</button>
                </div>
            </td>
        </tr>
    `).join('');
}

function renderDailyView() {
    const requests = filterRequests(getRequests());
    const container = document.getElementById('daily-sections');
    const emptyState = document.getElementById('daily-empty-state');

    const byDate = {};

    requests.forEach(r => {
        if (!r.preferences) return;
        r.preferences.forEach(p => {
            if (p.date) {
                if (!byDate[p.date]) {
                    byDate[p.date] = [];
                }
                byDate[p.date].push({
                    ...r,
                    selectedTime: p.time,
                    preferenceRank: p.rank
                });
            }
        });
    });

    const sortedDates = Object.keys(byDate).sort();

    if (sortedDates.length === 0) {
        container.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    container.innerHTML = sortedDates.map(date => {
        const items = byDate[date].sort((a, b) => {
            return (a.selectedTime || '').localeCompare(b.selectedTime || '');
        });

        return `
            <div class="daily-section">
                <div class="daily-header">
                    <span class="daily-date">📅 ${formatDateJP(date)} (${getDayOfWeekJP(date)})</span>
                    <span class="daily-count">${items.length}件</span>
                </div>
                <div class="daily-content">
                    ${items.map(item => `
                        <div class="daily-item">
                            <div class="daily-item-info">
                                <span class="daily-item-time">${item.selectedTime || '-'}</span>
                                <div class="daily-item-names">
                                    <span class="daily-item-visitor">${escapeHtml(item.visitorName)}</span>
                                    <span class="daily-item-resident">→ ${escapeHtml(item.residentName)}</span>
                                </div>
                            </div>
                            ${getStatusBadge(item.status)}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function switchView(view) {
    currentView = view;

    const listView = document.getElementById('list-view');
    const dailyView = document.getElementById('daily-view');
    const calendarView = document.getElementById('calendar-view');
    const btnList = document.getElementById('btn-list-view');
    const btnDaily = document.getElementById('btn-daily-view');
    const btnCalendar = document.getElementById('btn-calendar-view');

    // Reset all buttons
    [btnList, btnDaily, btnCalendar].forEach(btn => {
        if (btn) {
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-secondary');
        }
    });

    // Hide all views
    listView.style.display = 'none';
    dailyView.style.display = 'none';
    if (calendarView) calendarView.style.display = 'none';

    if (view === 'list') {
        listView.style.display = 'block';
        btnList.classList.remove('btn-secondary');
        btnList.classList.add('btn-primary');
        renderListView();
    } else if (view === 'daily') {
        dailyView.style.display = 'block';
        btnDaily.classList.remove('btn-secondary');
        btnDaily.classList.add('btn-primary');
        renderDailyView();
    } else if (view === 'calendar') {
        calendarView.style.display = 'block';
        btnCalendar.classList.remove('btn-secondary');
        btnCalendar.classList.add('btn-primary');
        renderCalendarView();
    }
}

// =============================================
// Calendar View
// =============================================

function renderCalendarView() {
    const requests = getRequests();
    const container = document.getElementById('calendar-grid');
    if (!container) return;

    // Get selected month or current month
    const monthInput = document.getElementById('filter-month');
    let year, month;

    if (monthInput && monthInput.value) {
        const parts = monthInput.value.split('-');
        year = parseInt(parts[0]);
        month = parseInt(parts[1]) - 1;
    } else {
        const now = new Date();
        year = now.getFullYear();
        month = now.getMonth();
        if (monthInput) {
            monthInput.value = `${year}-${String(month + 1).padStart(2, '0')}`;
        }
    }

    // Build calendar data
    const calendarData = buildCalendarData(requests, year, month);

    // Generate calendar HTML
    container.innerHTML = generateCalendarHTML(year, month, calendarData);
}

function buildCalendarData(requests, year, month) {
    const data = {};  // { 'YYYY-MM-DD': { 'timeSlot': [requests] } }

    requests.forEach(r => {
        if (!r.preferences) return;
        r.preferences.forEach(p => {
            if (!p.date) return;

            const date = new Date(p.date);
            if (date.getFullYear() !== year || date.getMonth() !== month) return;

            const dateStr = p.date;
            if (!data[dateStr]) data[dateStr] = {};
            if (!data[dateStr][p.time]) data[dateStr][p.time] = [];

            data[dateStr][p.time].push({
                visitorName: r.visitorName,
                residentName: r.residentName,
                status: r.status
            });
        });
    });

    return data;
}

function generateCalendarHTML(year, month, calendarData) {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    const dayNames = ['日', '月', '火', '水', '木', '金', '土'];

    let html = '<div class="calendar-table-wrapper"><table class="calendar-table">';

    // Header row
    html += '<thead><tr>';
    dayNames.forEach((d, i) => {
        const weekendClass = (i === 0 || i === 6) ? ' weekend' : '';
        html += `<th class="${weekendClass}">${d}</th>`;
    });
    html += '</tr></thead>';

    // Body
    html += '<tbody>';
    let currentDay = 1;
    let weekRow = 0;

    while (currentDay <= daysInMonth) {
        html += '<tr>';
        for (let dow = 0; dow < 7; dow++) {
            if ((weekRow === 0 && dow < startDayOfWeek) || currentDay > daysInMonth) {
                html += '<td class="empty"></td>';
            } else {
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(currentDay).padStart(2, '0')}`;
                const dayData = calendarData[dateStr] || {};
                const weekendClass = (dow === 0 || dow === 6) ? ' weekend' : '';

                html += `<td class="calendar-day${weekendClass}">`;
                html += `<div class="day-number">${currentDay}</div>`;
                html += `<div class="day-slots">`;

                // Show time slots with counts
                const slots = Object.entries(dayData);
                if (slots.length > 0) {
                    slots.forEach(([time, people]) => {
                        const count = people.length;
                        const alertClass = count >= 3 ? ' alert' : '';
                        const names = people.map(p => p.residentName).join(', ');
                        html += `<div class="slot-entry${alertClass}" title="${time}: ${names}">`;
                        html += `<span class="slot-time">${getShortTimeLabel(time)}</span>`;
                        html += `<span class="slot-count">${count}名</span>`;
                        html += `<span class="slot-names print-only">${names}</span>`;
                        html += '</div>';
                    });
                }

                html += '</div></td>';
                currentDay++;
            }
        }
        html += '</tr>';
        weekRow++;
    }

    html += '</tbody></table></div>';
    return html;
}

function getShortTimeLabel(time) {
    // Convert time slot to short label (①②③ etc)
    const timeMap = {
        '9:20-9:45': '①',
        '9:50-10:15': '②',
        '10:20-10:45': '③',
        '10:50-11:15': '④',
        '13:40-14:05': '⑤',
        '14:10-14:35': '⑥',
        '14:40-15:05': '⑦',
        '15:10-15:35': '⑧',
        '15:40-16:05': '⑨'
    };
    return timeMap[time] || time;
}

// =============================================
// Reply Modal
// =============================================

function confirmRequest(id) {
    replyTargetId = id;
    const request = cachedRequests.find(r => r.id === id);
    if (request) {
        document.getElementById('reply-target-info').textContent =
            `${request.visitorName} 様 → ${request.residentName} 様`;
        document.getElementById('reply-message').value = '';
    }
    document.getElementById('reply-modal').classList.add('show');
}

function closeReplyModal() {
    replyTargetId = null;
    document.getElementById('reply-modal').classList.remove('show');
}

async function handleReplyConfirm() {
    if (!replyTargetId) return;

    const replyMessage = document.getElementById('reply-message').value.trim();

    showLoading(true);
    try {
        await updateRequestInAPI(replyTargetId, 'confirmed', replyMessage || null);
        closeReplyModal();
        await loadData();
        refresh();
    } catch (error) {
        showAPIError(error.message);
    } finally {
        showLoading(false);
    }
}

// =============================================
// Delete Modal
// =============================================

function showDeleteModal(id) {
    deleteTargetId = id;
    document.getElementById('delete-modal').classList.add('show');
}

function closeDeleteModal() {
    deleteTargetId = null;
    document.getElementById('delete-modal').classList.remove('show');
}

async function handleDeleteConfirm() {
    if (!deleteTargetId) return;

    showLoading(true);
    try {
        await deleteRequestFromAPI(deleteTargetId);
        closeDeleteModal();
        await loadData();
        refresh();
    } catch (error) {
        showAPIError(error.message);
    } finally {
        showLoading(false);
    }
}

// =============================================
// Settings Modal
// =============================================

function showSettingsModal() {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    document.getElementById('settings-month').value = currentMonth;

    loadSettingsForMonth(currentMonth);
    renderCurrentSettings();

    document.getElementById('settings-modal').classList.add('show');
}

function closeSettingsModal() {
    document.getElementById('settings-modal').classList.remove('show');
}

function loadSettingsForMonth(yearMonth) {
    const monthSetting = cachedSettings[yearMonth];
    if (monthSetting) {
        document.getElementById('settings-limit').value = monthSetting.visitLimit;
    } else {
        document.getElementById('settings-limit').value = '3';
    }
}

function renderCurrentSettings() {
    const container = document.getElementById('current-settings');

    const entries = Object.entries(cachedSettings);
    if (entries.length === 0) {
        container.innerHTML = '<p class="no-settings">設定された月はありません（デフォルト: 3回/月）</p>';
        return;
    }

    entries.sort((a, b) => a[0].localeCompare(b[0]));

    container.innerHTML = `
        <h4 style="margin-top: 1rem; margin-bottom: 0.5rem;">現在の設定</h4>
        <div class="settings-list">
            ${entries.map(([month, data]) => `
                <div class="settings-item">
                    <span class="settings-month-label">${month}</span>
                    <span class="settings-limit-label">${data.visitLimit === 0 ? '制限なし' : data.visitLimit + '回/月'}</span>
                </div>
            `).join('')}
        </div>
    `;
}

async function handleSaveSettings() {
    const yearMonth = document.getElementById('settings-month').value;
    const visitLimit = parseInt(document.getElementById('settings-limit').value);

    if (!yearMonth) {
        alert('対象月を選択してください');
        return;
    }

    showLoading(true);
    try {
        await saveSettingsToAPI(yearMonth, visitLimit);
        await loadData();
        renderCurrentSettings();
        alert('設定を保存しました');
    } catch (error) {
        showAPIError(error.message);
    } finally {
        showLoading(false);
    }
}

// =============================================
// Filter & Export
// =============================================

function applyFilter() {
    filterDateFrom = document.getElementById('filter-date-from').value || null;
    filterDateTo = document.getElementById('filter-date-to').value || null;
    refresh();
}

function clearFilter() {
    filterDateFrom = null;
    filterDateTo = null;
    document.getElementById('filter-date-from').value = '';
    document.getElementById('filter-date-to').value = '';
    refresh();
}

function exportToCSV() {
    const requests = filterRequests(getRequests());

    if (requests.length === 0) {
        alert('エクスポートするデータがありません');
        return;
    }

    const headers = ['申込日', '訪問者', '入居者', '続柄', '第1希望日', '第1希望時間', '第2希望日', '第2希望時間', '第3希望日', '第3希望時間', '備考', 'ステータス', '返信メッセージ'];

    const rows = requests.map(r => [
        formatDateTime(r.submittedAt),
        r.visitorName,
        r.residentName,
        r.relationship || '',
        r.preferences?.[0]?.date || '',
        r.preferences?.[0]?.time || '',
        r.preferences?.[1]?.date || '',
        r.preferences?.[1]?.time || '',
        r.preferences?.[2]?.date || '',
        r.preferences?.[2]?.time || '',
        r.notes || '',
        r.status === 'confirmed' ? '確定' : r.status === 'cancelled' ? 'キャンセル' : '確認待ち',
        r.adminReply || ''
    ]);

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const bom = '\uFEFF';
    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `面会予約_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    URL.revokeObjectURL(url);
}

// =============================================
// Refresh & Initialize
// =============================================

function refresh() {
    updateStats();
    if (currentView === 'list') {
        renderListView();
    } else if (currentView === 'daily') {
        renderDailyView();
    } else if (currentView === 'calendar') {
        renderCalendarView();
    }
}

async function initDashboard() {
    // Event listeners for dashboard
    document.getElementById('btn-list-view').addEventListener('click', () => switchView('list'));
    document.getElementById('btn-daily-view').addEventListener('click', () => switchView('daily'));

    const btnCalendar = document.getElementById('btn-calendar-view');
    if (btnCalendar) {
        btnCalendar.addEventListener('click', () => switchView('calendar'));
    }

    const btnApplyMonth = document.getElementById('btn-apply-month');
    if (btnApplyMonth) {
        btnApplyMonth.addEventListener('click', () => {
            if (currentView === 'calendar') {
                renderCalendarView();
            }
        });
    }

    document.getElementById('btn-export').addEventListener('click', exportToCSV);
    document.getElementById('btn-refresh').addEventListener('click', async () => {
        await loadData();
        refresh();
    });
    document.getElementById('btn-confirm-delete').addEventListener('click', handleDeleteConfirm);

    // Reply modal
    document.getElementById('btn-confirm-reply').addEventListener('click', handleReplyConfirm);

    // Settings modal
    document.getElementById('btn-show-settings').addEventListener('click', showSettingsModal);
    document.getElementById('btn-save-settings').addEventListener('click', handleSaveSettings);
    document.getElementById('settings-month').addEventListener('change', (e) => {
        loadSettingsForMonth(e.target.value);
    });

    // Load data and render
    await loadData();
    refresh();
}

function initAdminPage() {
    // Login button event listener
    document.getElementById('btn-login').addEventListener('click', handleLogin);

    // Enter key to login
    document.getElementById('login-password').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleLogin();
        }
    });
    document.getElementById('login-id').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('login-password').focus();
        }
    });

    // Check if already logged in
    if (isLoggedIn()) {
        showDashboard();
        initDashboard();
    } else {
        showLoginScreen();
    }
}

// Expose functions globally
window.confirmRequest = confirmRequest;
window.showDeleteModal = showDeleteModal;
window.closeDeleteModal = closeDeleteModal;
window.closeReplyModal = closeReplyModal;
window.closeSettingsModal = closeSettingsModal;
window.logout = logout;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', initAdminPage);
