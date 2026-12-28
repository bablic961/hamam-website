(function () {
    'use strict';

    const VOTING_DEADLINE_ISO = '2026-12-29T11:50:00+03:00';
    const REPORT_OWNER_KEY = 'losok_shirokiy';

    const STORAGE_KEYS = {
        users: 'hamam_users',
        currentUser: 'hamam_current_user',
        votes: 'hamam_swinline_2026_votes'
    };

    const NOMINEE_AVATARS = {
        'изумруд': 'images/izumrud.png',
        'гриб': 'images/grib.png',
        'марк': 'images/mark.png',
        'losok_shirokiy': 'images/losok.png'
    };

    const NOMINATIONS = [
        {
            id: 'klei_king',
            title: 'klei king',
            icon: '👑',
            description: '',
            nominees: ['Лёша', 'изумруд', 'гриб', 'Марк', 'Losok_Shirokiy', 'птенчик', 'Егор']
        },
        {
            id: 'klei_quin',
            title: 'klei quin',
            icon: '👸',
            description: '',
            nominees: ['Марк']
        },
        {
            id: 'pidrilla_goda',
            title: 'Пидрилла года',
            icon: '🎭',
            description: '',
            nominees: ['Марк', 'птенчик', 'Losok_Shirokiy', 'Егор', 'Лёша']
        },
        {
            id: 'dom_goda',
            title: 'Дом года',
            icon: '🏠',
            description: '',
            nominees: ['дом марка', 'дом Егора', 'мерия', 'дом гриба', 'база Лёши']
        },
        {
            id: 'igra_goda',
            title: 'Игра года',
            icon: '🎮',
            description: '',
            nominees: ['factorio', 'peak', 'minecraft', 'white knucle']
        },
        {
            id: 'samy_iniciativny',
            title: 'Самый инициативный',
            icon: '🚀',
            description: '',
            nominees: ['изумруд', 'Losok_Shirokiy', 'Марк', 'гриб']
        },
        {
            id: 'event_goda',
            title: 'Ивент года',
            icon: '🎉',
            description: '',
            nominees: ['сервер факторио', 'сервер minecraft', 'напряжение ёлки']
        },
        {
            id: 'pupsik_goda',
            title: 'Пупсик года',
            icon: '💖',
            description: 'Пояснение: эта номинация посвящена самому доброму человеку года.',
            nominees: ['Лёша', 'изумруд', 'Марк', 'Losok_Shirokiy']
        }
    ];

    const state = {
        mode: 'local', // 'cloud' | 'local'
        deadlineMs: Date.parse(VOTING_DEADLINE_ISO),
        clockOffsetMs: 0,
        closed: false,
        user: null, // { username, userKey }
        vote: null, // { choices, updatedAt }
        totalVoters: 0,
        results: null, // { totalVoters, nominations: [{ id, counts }] }
        showingResults: false,
        timerId: null
    };

    const els = {};

    document.addEventListener('DOMContentLoaded', init);

    async function init() {
        els.votersBadge = document.getElementById('voters-count-badge');
        els.storageBadge = document.getElementById('storage-mode-badge');
        els.countdownBox = document.getElementById('countdown-box');
        els.countdownLabel = document.getElementById('countdown-label');
        els.countdownTimer = document.getElementById('countdown-timer');
        els.closedBanner = document.getElementById('closed-banner');
        els.ownerExportBox = document.getElementById('owner-export-box');
        els.downloadTxtBtn = document.getElementById('download-txt-btn');
        els.resultsDownloadTxtBtn = document.getElementById('results-download-txt-btn');

        els.userPanel = document.getElementById('user-panel');
        els.userInitial = document.getElementById('user-initial');
        els.currentUsername = document.getElementById('current-username');
        els.userVoteStatus = document.getElementById('user-vote-status');
        els.toggleResultsBtn = document.getElementById('toggle-results-btn');
        els.logoutBtn = document.getElementById('logout-btn');

        els.authSection = document.getElementById('auth-section');
        els.authNote = document.getElementById('auth-note');
        els.authTabs = document.querySelectorAll('.auth-tab');
        els.authError = document.getElementById('auth-error');
        els.authSuccess = document.getElementById('auth-success');
        els.registerForm = document.getElementById('register-form');
        els.loginForm = document.getElementById('login-form');

        els.votingSection = document.getElementById('voting-section');
        els.votingForm = document.getElementById('voting-form');
        els.nominationsContainer = document.getElementById('nominations-container');
        els.progressText = document.getElementById('progress-text');
        els.progressFill = document.getElementById('progress-fill');
        els.voteAlert = document.getElementById('vote-alert');
        els.resetBallotBtn = document.getElementById('reset-ballot-btn');

        els.resultsSection = document.getElementById('results-section');
        els.resultsSubtitle = document.getElementById('results-subtitle');
        els.resultsContainer = document.getElementById('results-container');
        els.backToVoteBtn = document.getElementById('back-to-vote-btn');

        bindEvents();
        renderNominations();
        await loadInitialState();
        startCountdown();
        refreshUI();
    }

    function bindEvents() {
        els.authTabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                switchAuthTab(tab.dataset.tab);
            });
        });

        els.registerForm.addEventListener('submit', handleRegister);
        els.loginForm.addEventListener('submit', handleLogin);
        els.logoutBtn.addEventListener('click', handleLogout);

        els.votingForm.addEventListener('submit', handleVoteSubmit);
        els.resetBallotBtn.addEventListener('click', handleResetBallot);

        els.toggleResultsBtn.addEventListener('click', function () {
            if (state.closed) return;
            state.showingResults = !state.showingResults;
            refreshUI();
        });

        els.backToVoteBtn.addEventListener('click', function () {
            if (state.closed) return;
            state.showingResults = false;
            refreshUI();
            window.scrollTo({ top: els.votingSection.offsetTop - 90, behavior: 'smooth' });
        });

        els.downloadTxtBtn.addEventListener('click', handleDownloadTxt);
        els.resultsDownloadTxtBtn.addEventListener('click', handleDownloadTxt);
    }

    function nowMs() {
        return Date.now() + state.clockOffsetMs;
    }

    function updateCountdown() {
        const diff = state.deadlineMs - nowMs();
        const wasClosed = state.closed;

        if (diff <= 0) {
            state.closed = true;
            els.countdownBox.classList.add('closed');
            els.countdownLabel.textContent = 'Статус:';
            els.countdownTimer.textContent = 'ЗАВЕРШЕНО';
            if (!wasClosed) {
                state.showingResults = true;
                if (state.mode === 'cloud') {
                    loadInitialState().then(refreshUI);
                } else {
                    refreshUI();
                }
            }
            return;
        }

        state.closed = false;
        els.countdownBox.classList.remove('closed');
        els.countdownLabel.textContent = 'До конца голосования:';

        const totalSec = Math.floor(diff / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const minutes = Math.floor((totalSec % 3600) / 60);
        const seconds = totalSec % 60;

        const hh = String(hours).padStart(2, '0');
        const mm = String(minutes).padStart(2, '0');
        const ss = String(seconds).padStart(2, '0');
        els.countdownTimer.textContent = days > 0 ? days + 'д ' + hh + ':' + mm + ':' + ss : hh + ':' + mm + ':' + ss;
    }

    function startCountdown() {
        updateCountdown();
        if (state.timerId) clearInterval(state.timerId);
        state.timerId = setInterval(updateCountdown, 1000);
    }

    async function apiFetch(url, options) {
        const opts = Object.assign({ credentials: 'same-origin' }, options || {});
        if (opts.body && typeof opts.body === 'object') {
            opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
            opts.body = JSON.stringify(opts.body);
        }
        const res = await fetch(url, opts);
        let data = null;
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            data = await res.json().catch(function () { return {}; });
        }
        return { res: res, data: data };
    }

    async function loadInitialState() {
        // Проверяем, подключён ли серверный API на Vercel
        try {
            const result = await apiFetch('/api/swinline/me');
            if (result.res.ok && result.data && result.data.mode === 'cloud') {
                state.mode = 'cloud';
                state.deadlineMs = result.data.deadlineMs || state.deadlineMs;
                if (typeof result.data.serverTimeMs === 'number') {
                    state.clockOffsetMs = result.data.serverTimeMs - Date.now();
                }
                state.closed = Boolean(result.data.closed);
                state.user = result.data.user || null;
                state.vote = result.data.vote || null;
                state.totalVoters = result.data.totalVoters || 0;
                state.results = result.data.results || null;
                if (state.closed || state.vote) {
                    state.showingResults = true;
                }
                return;
            }
        } catch (err) {
            // API недоступен (например, локальный файл или ещё не подключено хранилище)
        }

        // Резервный локальный режим
        state.mode = 'local';
        state.closed = nowMs() >= state.deadlineMs;
        syncFromLocalStorage();
    }

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function getLocalUsers() {
        return readJSON(STORAGE_KEYS.users, {});
    }

    function getLocalVotes() {
        return readJSON(STORAGE_KEYS.votes, {});
    }

    function buildLocalResults(votesMap) {
        const entries = Object.values(votesMap);
        return {
            totalVoters: entries.length,
            nominations: NOMINATIONS.map(function (nom) {
                const counts = {};
                nom.nominees.forEach(function (n) { counts[n] = 0; });
                entries.forEach(function (entry) {
                    const choice = entry.choices && entry.choices[nom.id];
                    if (choice && Object.prototype.hasOwnProperty.call(counts, choice)) {
                        counts[choice]++;
                    }
                });
                return { id: nom.id, title: nom.title, description: nom.description, counts: counts };
            })
        };
    }

    function syncFromLocalStorage() {
        const users = getLocalUsers();
        const votes = getLocalVotes();
        const currentKey = localStorage.getItem(STORAGE_KEYS.currentUser);
        if (currentKey && users[currentKey]) {
            state.user = { username: users[currentKey].username, userKey: currentKey };
            state.vote = votes[currentKey] || null;
        } else {
            state.user = null;
            state.vote = null;
        }
        state.results = buildLocalResults(votes);
        state.totalVoters = state.results.totalVoters;
        if (state.closed || state.vote) {
            state.showingResults = true;
        }
    }

    async function hashPasswordLocal(password) {
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
            try {
                const encoded = new TextEncoder().encode(password);
                const digest = await window.crypto.subtle.digest('SHA-256', encoded);
                return Array.from(new Uint8Array(digest))
                    .map(function (b) { return b.toString(16).padStart(2, '0'); })
                    .join('');
            } catch (err) {
                // fallback
            }
        }
        let hash = 5381;
        for (let i = 0; i < password.length; i++) {
            hash = ((hash << 5) + hash) ^ password.charCodeAt(i);
        }
        return 'fb_' + (hash >>> 0).toString(16);
    }

    function switchAuthTab(tabName) {
        clearAuthMessages();
        els.authTabs.forEach(function (btn) {
            const isActive = btn.dataset.tab === tabName;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        els.registerForm.classList.toggle('hidden', tabName !== 'register');
        els.loginForm.classList.toggle('hidden', tabName !== 'login');
    }

    function showAuthError(msg) {
        els.authSuccess.classList.add('hidden');
        els.authError.textContent = msg;
        els.authError.classList.remove('hidden');
    }

    function showAuthSuccess(msg) {
        els.authError.classList.add('hidden');
        els.authSuccess.textContent = msg;
        els.authSuccess.classList.remove('hidden');
    }

    function clearAuthMessages() {
        els.authError.classList.add('hidden');
        els.authSuccess.classList.add('hidden');
    }

    async function handleRegister(e) {
        e.preventDefault();
        clearAuthMessages();

        const username = document.getElementById('reg-username').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-password').value;
        const confirmPassword = document.getElementById('reg-password-confirm').value;

        if (username.length < 2) {
            showAuthError('Никнейм должен содержать минимум 2 символа.');
            return;
        }
        if (password.length < 4) {
            showAuthError('Пароль должен содержать минимум 4 символа.');
            return;
        }
        if (password !== confirmPassword) {
            showAuthError('Пароли не совпадают.');
            return;
        }

        if (state.mode === 'cloud') {
            try {
                const resObj = await apiFetch('/api/swinline/register', {
                    method: 'POST',
                    body: { username: username, email: email, password: password }
                });
                if (!resObj.res.ok) {
                    showAuthError((resObj.data && resObj.data.error) || 'Ошибка регистрации.');
                    return;
                }
                els.registerForm.reset();
                await loadInitialState();
                state.showingResults = state.closed;
                refreshUI();
            } catch (err) {
                showAuthError('Не удалось связаться с сервером.');
            }
            return;
        }

        const key = username.toLowerCase();
        const users = getLocalUsers();
        if (users[key]) {
            showAuthError('Пользователь с таким логином уже зарегистрирован. Перейдите во вкладку «Вход».');
            return;
        }
        users[key] = {
            username: username,
            email: email,
            passwordHash: await hashPasswordLocal(password),
            createdAt: new Date().toISOString()
        };
        writeJSON(STORAGE_KEYS.users, users);
        localStorage.setItem(STORAGE_KEYS.currentUser, key);
        els.registerForm.reset();
        state.showingResults = state.closed;
        syncFromLocalStorage();
        refreshUI();
    }

    async function handleLogin(e) {
        e.preventDefault();
        clearAuthMessages();

        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;

        if (state.mode === 'cloud') {
            try {
                const resObj = await apiFetch('/api/swinline/login', {
                    method: 'POST',
                    body: { username: username, password: password }
                });
                if (!resObj.res.ok) {
                    showAuthError((resObj.data && resObj.data.error) || 'Неверный логин или пароль.');
                    return;
                }
                els.loginForm.reset();
                await loadInitialState();
                state.showingResults = state.closed || Boolean(state.vote);
                refreshUI();
            } catch (err) {
                showAuthError('Не удалось связаться с сервером.');
            }
            return;
        }

        const key = username.toLowerCase();
        const users = getLocalUsers();
        const user = users[key];
        if (!user) {
            showAuthError('Пользователь не найден. Сначала зарегистрируйтесь.');
            return;
        }
        if (user.passwordHash !== await hashPasswordLocal(password)) {
            showAuthError('Неверный пароль.');
            return;
        }
        localStorage.setItem(STORAGE_KEYS.currentUser, key);
        els.loginForm.reset();
        syncFromLocalStorage();
        state.showingResults = state.closed || Boolean(state.vote);
        refreshUI();
    }

    async function handleLogout() {
        if (state.mode === 'cloud') {
            try {
                await apiFetch('/api/swinline/logout', { method: 'POST' });
            } catch (err) {
                // ignore
            }
        } else {
            localStorage.removeItem(STORAGE_KEYS.currentUser);
        }
        state.user = null;
        state.vote = null;
        state.showingResults = state.closed;
        clearAuthMessages();
        showAuthSuccess('Вы вышли из аккаунта.');
        refreshUI();
    }

    function renderNominations() {
        els.nominationsContainer.innerHTML = '';

        NOMINATIONS.forEach(function (nom, index) {
            const card = document.createElement('div');
            card.className = 'nomination-card';
            card.dataset.nominationId = nom.id;

            const titleRow = document.createElement('div');
            titleRow.className = 'nomination-title-row';

            const heading = document.createElement('h4');
            const badge = document.createElement('span');
            badge.className = 'nomination-number';
            badge.textContent = String(index + 1);
            heading.appendChild(badge);
            heading.appendChild(document.createTextNode(nom.title));

            const status = document.createElement('span');
            status.className = 'nomination-status';
            status.textContent = 'Не выбрано';

            titleRow.appendChild(heading);
            titleRow.appendChild(status);
            card.appendChild(titleRow);

            if (nom.description) {
                const desc = document.createElement('p');
                desc.className = 'nomination-description';
                desc.textContent = nom.description;
                card.appendChild(desc);
            }

            const grid = document.createElement('div');
            grid.className = 'nominees-grid';

            nom.nominees.forEach(function (nominee) {
                const label = document.createElement('label');
                label.className = 'nominee-option';

                const input = document.createElement('input');
                input.type = 'radio';
                input.name = nom.id;
                input.value = nominee;
                input.addEventListener('change', function () {
                    updateSelectionVisuals(card, status);
                    updateProgress();
                    els.voteAlert.classList.add('hidden');
                });

                label.appendChild(input);

                const avatarSrc = NOMINEE_AVATARS[nominee.toLowerCase()];
                if (avatarSrc) {
                    const img = document.createElement('img');
                    img.src = avatarSrc;
                    img.alt = nominee;
                    img.className = 'nominee-avatar';
                    label.appendChild(img);
                } else {
                    const icon = document.createElement('span');
                    icon.className = 'nominee-icon';
                    icon.textContent = nom.icon;
                    label.appendChild(icon);
                }

                const nameSpan = document.createElement('span');
                nameSpan.className = 'nominee-name';
                nameSpan.textContent = nominee;
                label.appendChild(nameSpan);

                const check = document.createElement('span');
                check.className = 'nominee-check';
                label.appendChild(check);

                grid.appendChild(label);
            });

            card.appendChild(grid);
            els.nominationsContainer.appendChild(card);
        });
    }

    function updateSelectionVisuals(card, statusEl) {
        const options = card.querySelectorAll('.nominee-option');
        let checkedValue = '';
        options.forEach(function (opt) {
            const radio = opt.querySelector('input[type="radio"]');
            const selected = radio.checked;
            opt.classList.toggle('selected', selected);
            if (selected) checkedValue = radio.value;
        });
        card.classList.toggle('answered', Boolean(checkedValue));
        card.classList.remove('missing');
        statusEl.textContent = checkedValue ? 'Выбрано: ' + checkedValue : 'Не выбрано';
    }

    function updateProgress() {
        let count = 0;
        NOMINATIONS.forEach(function (nom) {
            if (els.votingForm.querySelector('input[name="' + nom.id + '"]:checked')) count++;
        });
        const total = NOMINATIONS.length;
        els.progressText.textContent = count + ' из ' + total;
        els.progressFill.style.width = Math.round((count / total) * 100) + '%';
    }

    function restoreBallot() {
        const userVote = (state.vote && state.vote.choices) || {};
        NOMINATIONS.forEach(function (nom) {
            const card = els.nominationsContainer.querySelector('[data-nomination-id="' + nom.id + '"]');
            if (!card) return;
            const statusEl = card.querySelector('.nomination-status');
            card.querySelectorAll('input[type="radio"]').forEach(function (radio) {
                radio.checked = radio.value === (userVote[nom.id] || '');
            });
            updateSelectionVisuals(card, statusEl);
        });
        updateProgress();
    }

    function handleResetBallot() {
        els.votingForm.querySelectorAll('input[type="radio"]').forEach(function (r) { r.checked = false; });
        NOMINATIONS.forEach(function (nom) {
            const card = els.nominationsContainer.querySelector('[data-nomination-id="' + nom.id + '"]');
            if (card) updateSelectionVisuals(card, card.querySelector('.nomination-status'));
        });
        els.voteAlert.classList.add('hidden');
        updateProgress();
    }

    async function handleVoteSubmit(e) {
        e.preventDefault();
        if (state.closed) {
            refreshUI();
            return;
        }
        if (!state.user) {
            refreshUI();
            return;
        }

        const choices = {};
        let firstMissingCard = null;

        NOMINATIONS.forEach(function (nom) {
            const checked = els.votingForm.querySelector('input[name="' + nom.id + '"]:checked');
            const card = els.nominationsContainer.querySelector('[data-nomination-id="' + nom.id + '"]');
            if (checked) {
                choices[nom.id] = checked.value;
                if (card) card.classList.remove('missing');
            } else {
                if (card) card.classList.add('missing');
                if (!firstMissingCard) firstMissingCard = card;
            }
        });

        if (firstMissingCard) {
            els.voteAlert.textContent = 'Пожалуйста, выберите номинанта в каждой номинации перед отправкой голоса.';
            els.voteAlert.classList.remove('hidden');
            firstMissingCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        if (state.mode === 'cloud') {
            try {
                const resObj = await apiFetch('/api/swinline/vote', {
                    method: 'POST',
                    body: { choices: choices }
                });
                if (!resObj.res.ok) {
                    els.voteAlert.textContent = (resObj.data && resObj.data.error) || 'Ошибка сохранения голоса.';
                    els.voteAlert.classList.remove('hidden');
                    return;
                }
                state.vote = resObj.data.vote;
                state.totalVoters = resObj.data.totalVoters;
                state.results = resObj.data.results;
            } catch (err) {
                els.voteAlert.textContent = 'Не удалось отправить голос. Проверьте соединение.';
                els.voteAlert.classList.remove('hidden');
                return;
            }
        } else {
            const votes = getLocalVotes();
            votes[state.user.userKey] = {
                choices: choices,
                updatedAt: new Date().toLocaleString('ru-RU')
            };
            writeJSON(STORAGE_KEYS.votes, votes);
            syncFromLocalStorage();
        }

        state.showingResults = true;
        refreshUI();
        window.scrollTo({ top: els.resultsSection.offsetTop - 90, behavior: 'smooth' });
    }

    function canCurrentUserDownloadReport() {
        return Boolean(state.closed && state.user && state.user.userKey === REPORT_OWNER_KEY);
    }

    function buildLocalTxtReport() {
        const votesMap = getLocalVotes();
        const usersMap = getLocalUsers();
        const entries = Object.entries(votesMap);
        const totalVoters = entries.length;
        const lines = [
            '====================================================',
            '  РЕЗУЛЬТАТЫ ГОЛОСОВАНИЯ SWINLINE KLEI 2026',
            '  Сообщество «Хамам»',
            '====================================================',
            'Дедлайн голосования: ' + VOTING_DEADLINE_ISO,
            'Дата выгрузки: ' + new Date().toLocaleString('ru-RU'),
            'Всего проголосовало: ' + totalVoters,
            ''
        ];

        NOMINATIONS.forEach(function (nom, idx) {
            const counts = {};
            nom.nominees.forEach(function (n) { counts[n] = 0; });
            entries.forEach(function (pair) {
                const choice = pair[1].choices && pair[1].choices[nom.id];
                if (choice && Object.prototype.hasOwnProperty.call(counts, choice)) counts[choice]++;
            });
            const sorted = nom.nominees.slice().sort(function (a, b) { return counts[b] - counts[a]; });
            const maxVotes = sorted.length ? counts[sorted[0]] : 0;

            lines.push((idx + 1) + '. ' + nom.title);
            if (nom.description) lines.push('   (' + nom.description + ')');
            sorted.forEach(function (nominee) {
                const count = counts[nominee];
                const pct = totalVoters > 0 ? Math.round((count / totalVoters) * 100) : 0;
                const mark = maxVotes > 0 && count === maxVotes ? ' [ЛИДЕР]' : '';
                lines.push('   - ' + nominee + ': ' + count + ' (' + pct + '%)' + mark);
            });
            lines.push('');
        });

        lines.push('----------------------------------------------------');
        lines.push('ПОДРОБНО ПО ПРОГОЛОСОВАВШИМ:');
        lines.push('----------------------------------------------------');
        if (entries.length === 0) {
            lines.push('Никто ещё не проголосовал.');
        } else {
            entries.forEach(function (pair) {
                const userName = (usersMap[pair[0]] && usersMap[pair[0]].username) || pair[0];
                lines.push('Участник: ' + userName + ' (' + (pair[1].updatedAt || '') + ')');
                NOMINATIONS.forEach(function (nom) {
                    const choice = (pair[1].choices && pair[1].choices[nom.id]) || '—';
                    lines.push('   • ' + nom.title + ': ' + choice);
                });
                lines.push('');
            });
        }
        return lines.join('\r\n');
    }

    function handleDownloadTxt() {
        if (!canCurrentUserDownloadReport()) return;

        if (state.mode === 'cloud') {
            window.location.href = '/api/swinline/export';
            return;
        }

        const txt = buildLocalTxtReport();
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'swinline-klei-2026-results.txt';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    function renderResults() {
        const results = state.results || { totalVoters: 0, nominations: [] };
        const totalVoters = results.totalVoters || 0;
        const userChoices = (state.vote && state.vote.choices) || {};
        const modeText = state.mode === 'cloud'
            ? 'Общие итоги со всех устройств.'
            : 'Локальные итоги этого браузера (для общего голосования подключите Redis/KV в Vercel).';

        els.resultsSubtitle.textContent = 'Проголосовало аккаунтов: ' + totalVoters + '. ' + modeText;
        els.resultsContainer.innerHTML = '';

        NOMINATIONS.forEach(function (nom, idx) {
            const nomResult = (results.nominations || []).find(function (r) { return r.id === nom.id; });
            const counts = {};
            nom.nominees.forEach(function (n) {
                counts[n] = (nomResult && nomResult.counts && nomResult.counts[n]) || 0;
            });

            const maxVotes = Math.max.apply(null, Object.values(counts).concat([0]));
            const sortedNominees = nom.nominees.slice().sort(function (a, b) {
                return counts[b] - counts[a];
            });

            const card = document.createElement('div');
            card.className = 'result-card';

            const title = document.createElement('h4');
            title.textContent = (idx + 1) + '. ' + nom.title;
            card.appendChild(title);

            if (nom.description) {
                const desc = document.createElement('p');
                desc.className = 'result-desc';
                desc.textContent = nom.description;
                card.appendChild(desc);
            }

            sortedNominees.forEach(function (nominee) {
                const count = counts[nominee];
                const percent = totalVoters > 0 ? Math.round((count / totalVoters) * 100) : 0;

                const row = document.createElement('div');
                row.className = 'result-row' + (maxVotes > 0 && count === maxVotes ? ' leader' : '');

                const top = document.createElement('div');
                top.className = 'result-row-top';

                const labelSpan = document.createElement('span');
                labelSpan.className = 'result-nominee-label';
                labelSpan.textContent = nominee;

                if (userChoices[nom.id] === nominee) {
                    const pill = document.createElement('span');
                    pill.className = 'your-vote-pill';
                    pill.textContent = 'Ваш выбор';
                    labelSpan.appendChild(pill);
                }

                const statSpan = document.createElement('span');
                statSpan.textContent = count + ' (' + percent + '%)';

                top.appendChild(labelSpan);
                top.appendChild(statSpan);

                const track = document.createElement('div');
                track.className = 'result-bar-track';

                const fill = document.createElement('div');
                fill.className = 'result-bar-fill';
                fill.style.width = percent + '%';

                track.appendChild(fill);
                row.appendChild(top);
                row.appendChild(track);
                card.appendChild(row);
            });

            els.resultsContainer.appendChild(card);
        });
    }

    function refreshUI() {
        els.votersBadge.textContent = '👥 Проголосовало: ' + state.totalVoters;
        els.storageBadge.textContent = state.mode === 'cloud'
            ? '☁️ Общее голосование'
            : '💾 Локальный режим';

        els.authNote.innerHTML = state.mode === 'cloud'
            ? 'Чтобы проголосовать в премии <strong>Swinline Klei 2026</strong>, создайте аккаунт или войдите. Голоса сохраняются на сервере и общие для всех устройств.'
            : 'Чтобы проголосовать в премии <strong>Swinline Klei 2026</strong>, создайте аккаунт или войдите. Сейчас активен локальный режим: для общего голосования подключите Redis/KV в Vercel Storage.';

        const showExport = canCurrentUserDownloadReport();
        els.closedBanner.classList.toggle('hidden', !state.closed);
        els.ownerExportBox.classList.toggle('hidden', !showExport);
        els.resultsDownloadTxtBtn.classList.toggle('hidden', !showExport);

        if (!state.user) {
            els.userPanel.classList.add('hidden');
            els.votingSection.classList.add('hidden');
            els.authSection.classList.remove('hidden');
            if (state.closed && state.results) {
                els.resultsSection.classList.remove('hidden');
                els.backToVoteBtn.classList.add('hidden');
                renderResults();
            } else {
                els.resultsSection.classList.add('hidden');
            }
            return;
        }

        els.authSection.classList.add('hidden');
        els.userPanel.classList.remove('hidden');
        els.currentUsername.textContent = state.user.username;
        els.userInitial.textContent = state.user.username.charAt(0).toUpperCase();

        if (state.vote) {
            els.userVoteStatus.textContent = 'Голос учтён (' + state.vote.updatedAt + ')';
            els.userVoteStatus.classList.add('voted');
        } else {
            els.userVoteStatus.textContent = state.closed
                ? 'Голосование завершено (вы не голосовали)'
                : 'Вы ещё не отправили свой голос';
            els.userVoteStatus.classList.remove('voted');
        }

        els.toggleResultsBtn.classList.toggle('hidden', state.closed);
        els.backToVoteBtn.classList.toggle('hidden', state.closed);
        els.toggleResultsBtn.textContent = state.showingResults ? 'К бюллетеню' : 'Результаты';

        if (state.closed || state.showingResults) {
            els.votingSection.classList.add('hidden');
            els.resultsSection.classList.remove('hidden');
            renderResults();
        } else {
            els.resultsSection.classList.add('hidden');
            els.votingSection.classList.remove('hidden');
            restoreBallot();
        }
    }
})();
