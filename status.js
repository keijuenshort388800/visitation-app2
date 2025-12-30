/* =============================================
   Status Page - JavaScript (API Version)
   ============================================= */

// =============================================
// Format Functions
// =============================================

function formatDateJPStatus(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    const options = {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    };
    return date.toLocaleDateString('ja-JP', options);
}

function getDayOfWeekJPStatus(dateStr) {
    if (!dateStr) return '';
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const date = new Date(dateStr);
    return days[date.getDay()];
}

function formatDateTimeStatus(isoStr) {
    if (!isoStr) return '-';
    const date = new Date(isoStr);
    return date.toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusInfo(status) {
    const statusMap = {
        'pending': { text: '確認待ち', class: 'pending', icon: '⏳' },
        'confirmed': { text: '確定済み', class: 'confirmed', icon: '✅' },
        'cancelled': { text: 'キャンセル', class: 'cancelled', icon: '❌' }
    };
    return statusMap[status] || statusMap['pending'];
}

function escapeHtmlStatus(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

// =============================================
// Search & Render
// =============================================

async function searchReservations(visitorName, residentName) {
    if (!isAPIConfigured()) {
        alert('システムが設定されていません。管理者にお問い合わせください。');
        return [];
    }

    showLoading(true);
    try {
        const requests = await getRequestsFromAPI();

        // Filter by matching names (partial match, case insensitive)
        return requests.filter(r => {
            const matchVisitor = !visitorName ||
                r.visitorName.toLowerCase().includes(visitorName.toLowerCase());
            const matchResident = !residentName ||
                r.residentName.toLowerCase().includes(residentName.toLowerCase());
            return matchVisitor && matchResident;
        });
    } catch (error) {
        showAPIError(error.message);
        return [];
    } finally {
        showLoading(false);
    }
}

function renderResults(results) {
    const container = document.getElementById('results-container');
    const resultsSection = document.getElementById('search-results');
    const noResults = document.getElementById('no-results');

    if (results.length === 0) {
        resultsSection.style.display = 'none';
        noResults.style.display = 'block';
        return;
    }

    resultsSection.style.display = 'block';
    noResults.style.display = 'none';

    // Sort by submission date (newest first)
    results.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

    container.innerHTML = results.map(r => {
        const statusInfo = getStatusInfo(r.status);
        const hasReply = r.adminReply && r.adminReply.trim() !== '';

        return `
            <div class="result-card">
                <div class="result-header">
                    <div class="result-names">
                        <span class="visitor-name">👤 ${escapeHtmlStatus(r.visitorName)}</span>
                        <span class="arrow">→</span>
                        <span class="resident-name">🏠 ${escapeHtmlStatus(r.residentName)}</span>
                    </div>
                    <span class="status-badge ${statusInfo.class}">
                        ${statusInfo.icon} ${statusInfo.text}
                    </span>
                </div>
                
                <div class="result-body">
                    <div class="result-info">
                        <div class="info-label">📅 申込日時</div>
                        <div class="info-value">${formatDateTimeStatus(r.submittedAt)}</div>
                    </div>
                    
                    <div class="result-preferences">
                        <div class="info-label">希望日時</div>
                        <div class="preference-list">
                            ${r.preferences ? r.preferences.map(p => `
                                <div class="preference-item">
                                    <span class="pref-rank">第${p.rank}希望</span>
                                    <span class="pref-date">
                                        ${p.date ? `${formatDateJPStatus(p.date)}(${getDayOfWeekJPStatus(p.date)})` : '-'}
                                    </span>
                                    <span class="pref-time">${p.time || '-'}</span>
                                </div>
                            `).join('') : ''}
                        </div>
                    </div>
                    
                    ${hasReply ? `
                        <div class="admin-reply">
                            <div class="reply-header">
                                <span class="reply-icon">💬</span>
                                施設からの返信
                            </div>
                            <div class="reply-content">${escapeHtmlStatus(r.adminReply)}</div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

// =============================================
// Event Handlers
// =============================================

async function handleSearch() {
    const visitorName = document.getElementById('search-visitor').value.trim();
    const residentName = document.getElementById('search-resident').value.trim();

    if (!visitorName && !residentName) {
        alert('訪問者名または入居者名を入力してください');
        return;
    }

    const results = await searchReservations(visitorName, residentName);
    renderResults(results);
}

// =============================================
// Initialize
// =============================================

function initStatusPage() {
    const searchBtn = document.getElementById('btn-search');
    if (searchBtn) {
        searchBtn.addEventListener('click', handleSearch);
    }

    // Also search on Enter key
    const inputs = document.querySelectorAll('#search-visitor, #search-resident');
    inputs.forEach(input => {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleSearch();
            }
        });
    });
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', initStatusPage);
