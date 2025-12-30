/* =============================================
   Visitation Scheduling App - JavaScript
   ============================================= */

// =============================================
// Utility Functions
// =============================================

// Format date for display (Japanese style)
function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'short'
    };
    return date.toLocaleDateString('ja-JP', options);
}

// Format date short
function formatDateShort(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}/${date.getDate()}`;
}

// Get day of week
function getDayOfWeek(dateStr) {
    if (!dateStr) return '';
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const date = new Date(dateStr);
    return days[date.getDay()];
}

// Get current month's date range (min and max dates)
function getCurrentMonthRange() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    // Today as minimum date
    const minDate = now.toISOString().split('T')[0];

    // Last day of current month as maximum date
    const lastDay = new Date(year, month + 1, 0);
    const maxDate = lastDay.toISOString().split('T')[0];

    return { minDate, maxDate, yearMonth: `${year}-${String(month + 1).padStart(2, '0')}` };
}

// Set date inputs to current month only
function setDateRestrictions() {
    const { minDate, maxDate } = getCurrentMonthRange();
    const dateInputs = document.querySelectorAll('input[type="date"]');
    dateInputs.forEach(input => {
        input.min = minDate;
        input.max = maxDate;
    });
}

// =============================================
// Modal Functions
// =============================================

// Show success modal
function showModal() {
    const modal = document.getElementById('success-modal');
    if (modal) {
        modal.classList.add('show');
    }
}

// Close modal
function closeModal() {
    const modal = document.getElementById('success-modal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// =============================================
// Form Handling (API Mode)
// =============================================

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();

    // Check API configuration
    if (!isAPIConfigured()) {
        alert('システムが設定されていません。管理者にお問い合わせください。');
        return;
    }

    const form = e.target;
    const formData = new FormData(form);
    const submitBtn = form.querySelector('button[type="submit"]');

    // Disable button during submission
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="btn-icon">⏳</span> 送信中...';

    const request = {
        visitorName: formData.get('visitorName'),
        residentName: formData.get('residentName'),
        relationship: formData.get('relationship'),
        preferences: [
            { rank: 1, date: formData.get('date1'), time: formData.get('time1') },
            { rank: 2, date: formData.get('date2'), time: formData.get('time2') },
            { rank: 3, date: formData.get('date3'), time: formData.get('time3') }
        ],
        notes: formData.get('notes')
    };

    try {
        await addRequestToAPI(request);
        form.reset();
        showModal();
    } catch (error) {
        alert('予約の送信に失敗しました。\n\n' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span class="btn-icon">📤</span> 予約を送信';
    }
}

// Initialization
// =============================================

// Current resident data (set after search)
let currentResident = null;
let currentNgDays = [];

// Time slots (mapping number to value)
const TIME_SLOTS = {
    '9:20-9:45': { num: 1, period: 'AM' },
    '9:50-10:15': { num: 2, period: 'AM' },
    '10:20-10:45': { num: 3, period: 'AM' },
    '10:50-11:15': { num: 4, period: 'AM' },
    '13:40-14:05': { num: 5, period: 'PM' },
    '14:10-14:35': { num: 6, period: 'PM' },
    '14:40-15:05': { num: 7, period: 'PM' },
    '15:10-15:35': { num: 8, period: 'PM' },
    '15:40-16:05': { num: 9, period: 'PM' }
};

const DAY_MAP = { '日': 0, '月': 1, '火': 2, '水': 3, '木': 4, '金': 5, '土': 6 };

// Initialize form page
function initFormPage() {
    const form = document.getElementById('visitation-form');
    if (form) {
        form.addEventListener('submit', handleFormSubmit);
        form.addEventListener('reset', handleFormReset);
    }

    // Check schedule button
    const checkBtn = document.getElementById('btn-check-schedule');
    if (checkBtn) {
        checkBtn.addEventListener('click', handleCheckSchedule);
    }

    // Date change listeners
    ['date1', 'date2', 'date3'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener('change', () => updateTimeOptionsForDate(id));
        }
    });

    // Update month display
    updateMonthDisplay();

    // Show warning if API not configured
    if (typeof isAPIConfigured === 'function' && !isAPIConfigured()) {
        console.warn('API URL is not configured. Please set the URL in api.js');
    }
}

// Handle form reset
function handleFormReset() {
    currentResident = null;
    currentNgDays = [];
    document.getElementById('schedule-section').style.display = 'none';
    document.getElementById('resident-info').style.display = 'none';
    document.getElementById('resident-error').style.display = 'none';
}

// Handle check schedule button
async function handleCheckSchedule() {
    const residentName = document.getElementById('resident-name').value.trim();
    const errorEl = document.getElementById('resident-error');
    const infoEl = document.getElementById('resident-info');
    const scheduleSection = document.getElementById('schedule-section');

    if (!residentName) {
        errorEl.textContent = '入居者名を入力してください';
        errorEl.style.display = 'block';
        infoEl.style.display = 'none';
        scheduleSection.style.display = 'none';
        return;
    }

    // Show loading
    const btn = document.getElementById('btn-check-schedule');
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-icon">⏳</span> 確認中...';

    try {
        const result = await searchResidentFromAPI(residentName);

        if (result.error) {
            // 入居者が見つからない場合は新規利用者として受け入れ
            currentResident = { name: residentName, bathDays: '', bathTime: '' };
            currentNgDays = [];

            // エラーを表示せず、新規の方として受け入れ
            errorEl.style.display = 'none';
            infoEl.style.display = 'flex';

            const bathInfo = document.getElementById('resident-bath-info');
            bathInfo.textContent = '';

            // 確認バッジを「新規の方として受付」に変更
            const infoBadge = infoEl.querySelector('.info-badge');
            if (infoBadge) {
                infoBadge.textContent = '📝 新規の方として受付';
            }

            // Show schedule section
            scheduleSection.style.display = 'block';
            setDateRestrictions();
        } else {
            currentResident = result.resident;
            currentNgDays = result.ngDays || [];

            // Show resident info
            errorEl.style.display = 'none';
            infoEl.style.display = 'flex';

            // 確認バッジを元に戻す
            const infoBadge = infoEl.querySelector('.info-badge');
            if (infoBadge) {
                infoBadge.textContent = '✅ 入居者確認済み';
            }

            const bathInfo = document.getElementById('resident-bath-info');
            if (currentResident.bathDays) {
                bathInfo.textContent = `入浴日: ${currentResident.bathDays}曜日 ${currentResident.bathTime || ''}`;
            } else {
                bathInfo.textContent = '';
            }

            // Show schedule section
            scheduleSection.style.display = 'block';
            setDateRestrictions();

            // Apply restrictions to existing date inputs
            ['date1', 'date2', 'date3'].forEach(id => {
                updateTimeOptionsForDate(id);
            });
        }
    } catch (error) {
        errorEl.textContent = '通信エラーが発生しました。もう一度お試しください。';
        errorEl.style.display = 'block';
        infoEl.style.display = 'none';
        scheduleSection.style.display = 'none';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span class="btn-icon">🔍</span> 日程を確認';
    }
}

// Update time options based on selected date
function updateTimeOptionsForDate(dateInputId) {
    const dateInput = document.getElementById(dateInputId);
    const timeInputId = dateInputId.replace('date', 'time');
    const timeSelect = document.getElementById(timeInputId);

    if (!dateInput.value || !timeSelect) return;

    const selectedDate = new Date(dateInput.value);
    const dayOfWeek = selectedDate.getDay();  // 0=Sun, 1=Mon, etc.
    const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
    const selectedDayName = dayNames[dayOfWeek];

    // Get disabled time slots
    const disabledSlots = getDisabledTimeSlots(dateInput.value, selectedDayName);

    // Update options
    const options = timeSelect.querySelectorAll('option');
    options.forEach(option => {
        if (option.value && TIME_SLOTS[option.value]) {
            const slotNum = TIME_SLOTS[option.value].num;
            const slotPeriod = TIME_SLOTS[option.value].period;

            if (disabledSlots.nums.includes(slotNum) || disabledSlots.periods.includes(slotPeriod)) {
                option.disabled = true;
                option.style.color = '#ccc';
            } else {
                option.disabled = false;
                option.style.color = '';
            }
        }
    });
}

// Get disabled time slots based on bath days and NG days
function getDisabledTimeSlots(dateStr, dayName) {
    const disabled = { nums: [], periods: [] };

    if (!currentResident) return disabled;

    // Check bath days
    if (currentResident.bathDays) {
        const bathDays = currentResident.bathDays.split(',').map(d => d.trim());
        if (bathDays.includes(dayName)) {
            const bathTime = currentResident.bathTime || '';
            if (bathTime.includes('午前') || bathTime === 'AM') {
                disabled.periods.push('AM');
            } else if (bathTime.includes('午後') || bathTime === 'PM') {
                disabled.periods.push('PM');
            }
        }
    }

    // Check NG days
    currentNgDays.forEach(ng => {
        if (ng.date === dateStr) {
            const ngTime = ng.time || '';

            if (ngTime === '終日' || ngTime === '') {
                disabled.periods.push('AM', 'PM');
            } else if (ngTime.includes('午前')) {
                disabled.periods.push('AM');
            } else if (ngTime.includes('午後')) {
                disabled.periods.push('PM');
            } else {
                // Check for specific slot numbers (①②③④ format)
                for (let i = 1; i <= 9; i++) {
                    const circledNum = String.fromCharCode(0x2460 + i - 1);  // ① is 0x2460
                    if (ngTime.includes(circledNum) || ngTime.includes(String(i))) {
                        disabled.nums.push(i);
                    }
                }
            }
        }
    });

    return disabled;
}

// Update month display
function updateMonthDisplay() {
    const monthDisplay = document.getElementById('current-month-display');
    if (monthDisplay) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;
        monthDisplay.textContent = `📅 ${year}年${month}月`;
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', initFormPage);

// Expose closeModal globally
window.closeModal = closeModal;
