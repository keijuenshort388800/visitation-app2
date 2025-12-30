/* =============================================
   API Module - Google Sheets Integration
   ============================================= */

// ★★★ ここにApps ScriptのデプロイURLを設定してください ★★★
const API_URL = 'https://script.google.com/macros/s/AKfycbzhqGThf0umMFE8eJxC7cChU_Ou0KHLXvuKgxsIKF3Jse1zm1ehKwoAL2Mca898b5aK/exec';

// ★★★ 管理者用APIキー（google_apps_script.jsのADMIN_API_KEYと同じ値に設定）★★★
const ADMIN_API_KEY = 'your-secret-api-key-2024';

// API呼び出しの共通処理
async function apiCall(action, method = 'GET', data = null, useAdminKey = false) {
    let url = `${API_URL}?action=${action}`;

    // 管理者キーが必要な場合はURLに追加
    if (useAdminKey) {
        url += `&apiKey=${encodeURIComponent(ADMIN_API_KEY)}`;
    }

    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
        mode: 'cors'
    };

    if (method === 'POST' && data) {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(url, options);
        const result = await response.json();

        if (result.error) {
            console.error('API Error:', result.error);
            throw new Error(result.error);
        }

        return result;
    } catch (error) {
        console.error('Network Error:', error);
        throw error;
    }
}

// =============================================
// 予約データ操作
// =============================================

// 予約一覧取得（管理者用）
async function getRequestsFromAPI() {
    return await apiCall('getRequests', 'GET', null, true);
}

// 予約追加（一般ユーザー用 - キー不要）
async function addRequestToAPI(request) {
    return await apiCall('addRequest', 'POST', request, false);
}

// 予約更新（管理者用）
async function updateRequestInAPI(id, status, adminReply = null) {
    return await apiCall('updateRequest', 'POST', { id, status, adminReply }, true);
}

// 予約削除（管理者用）
async function deleteRequestFromAPI(id) {
    return await apiCall('deleteRequest', 'POST', { id }, true);
}

// =============================================
// 月別設定操作
// =============================================

// 月別設定取得（管理者用）
async function getSettingsFromAPI() {
    return await apiCall('getSettings', 'GET', null, true);
}

// 月別設定保存（管理者用）
async function saveSettingsToAPI(yearMonth, visitLimit) {
    return await apiCall('saveSettings', 'POST', { yearMonth, visitLimit }, true);
}

// =============================================
// 入居者操作
// =============================================

// 入居者検索（一般ユーザー用 - キー不要）
async function searchResidentFromAPI(name) {
    return await apiCall(`searchResident&name=${encodeURIComponent(name)}`, 'GET', null, false);
}

// 全入居者取得（管理者用）
async function getResidentsFromAPI() {
    return await apiCall('getResidents', 'GET', null, true);
}

// =============================================
// NG日操作
// =============================================

// NG日取得（管理者用）
async function getNgDaysFromAPI(residentName = null) {
    let action = 'getNgDays';
    if (residentName) {
        action += `&residentName=${encodeURIComponent(residentName)}`;
    }
    return await apiCall(action, 'GET', null, true);
}

// NG日追加（管理者用）
async function addNgDayToAPI(residentName, date, time, reason) {
    return await apiCall('addNgDay', 'POST', { residentName, date, time, reason }, true);
}

// NG日削除（管理者用）
async function deleteNgDayFromAPI(id) {
    return await apiCall('deleteNgDay', 'POST', { id }, true);
}

// =============================================
// API設定チェック
// =============================================

function isAPIConfigured() {
    return API_URL && API_URL !== 'YOUR_APPS_SCRIPT_URL_HERE';
}

// ローディング表示
function showLoading(show = true) {
    let loader = document.getElementById('api-loader');
    if (!loader && show) {
        loader = document.createElement('div');
        loader.id = 'api-loader';
        loader.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; 
                        background: rgba(255,255,255,0.8); z-index: 9999;
                        display: flex; align-items: center; justify-content: center;">
                <div style="text-align: center;">
                    <div style="font-size: 2rem; margin-bottom: 1rem;">⏳</div>
                    <div>読み込み中...</div>
                </div>
            </div>
        `;
        document.body.appendChild(loader);
    } else if (loader && !show) {
        loader.remove();
    }
}

// エラー表示
function showAPIError(message) {
    alert('通信エラー: ' + message + '\n\nページを再読み込みしてください。');
}
