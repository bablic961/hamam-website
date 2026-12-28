(function () {
    'use strict';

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
        showingResults: false
    };

    const els = {};

    document.addEventListener('DOMContentLoaded', init);

    function init() {
        els.votersBadge = document.getElementById('voters-count-badge');
        els.userPanel = document.getElementById('user-panel');
        els.userInitial = document.getElementById('user-initial');
        els.currentUsername = document.getElementById('current-username');
        els.userVoteStatus = document.getElementById('user-vote-status');
        els.toggleResultsBtn = document.getElementById('toggle-results-btn');
        els.logoutBtn = document.getElementById('logout-btn');

        els.authSection = document.getElementById('auth-section');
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
            state.showingResults = !state.showingResults;
            refreshUI();
        });

        els.backToVoteBtn.addEventListener('click', function () {
            state.showingResults = false;
            refreshUI();
            window.scrollTo({ top: els.votingSection.offsetTop - 90, behavior: 'smooth' });
        });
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

    function getUsers() {
        return readJSON(STORAGE_KEYS.users, {});
    }

    function getVotes() {
        return readJSON(STORAGE_KEYS.votes, {});
    }

    function getCurrentUserKey() {
        const current = localStorage.getItem(STORAGE_KEYS.currentUser);
        if (!current) return null;
        const users = getUsers();
        return users[current] ? current : null;
    }

    async function hashPassword(password) {
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
            try {
                const encoded = new TextEncoder().encode(password);
                const digest = await window.crypto.subtle.digest('SHA-256', encoded);
                return Array.from(new Uint8Array(digest))
                    .map(function (b) { return b.toString(16).padStart(2, '0'); })
                    .join('');
            } catch (err) {
                // Fallback below
            }
        }
        // Fallback hash для открытия через file:// без subtle crypto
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

        if (tabName === 'register') {
            els.registerForm.classList.remove('hidden');
            els.loginForm.classList.add('hidden');
        } else {
            els.registerForm.classList.add('hidden');
            els.loginForm.classList.remove('hidden');
        }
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

        const key = username.toLowerCase();
        const users = getUsers();

        if (users[key]) {
            showAuthError('Пользователь с таким логином уже зарегистрирован. Перейдите во вкладку «Вход».');
            return;
        }

        const passwordHash = await hashPassword(password);
        users[key] = {
            username: username,
            email: email,
            passwordHash: passwordHash,
            createdAt: new Date().toISOString()
        };

        writeJSON(STORAGE_KEYS.users, users);
        localStorage.setItem(STORAGE_KEYS.currentUser, key);
        els.registerForm.reset();
        state.showingResults = false;
        refreshUI();
    }

    async function handleLogin(e) {
        e.preventDefault();
        clearAuthMessages();

        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        const key = username.toLowerCase();
        const users = getUsers();
        const user = users[key];

        if (!user) {
            showAuthError('Пользователь не найден. Сначала зарегистрируйтесь.');
            return;
        }

        const passwordHash = await hashPassword(password);
        if (user.passwordHash !== passwordHash) {
            showAuthError('Неверный пароль.');
            return;
        }

        localStorage.setItem(STORAGE_KEYS.currentUser, key);
        els.loginForm.reset();
        const votes = getVotes();
        state.showingResults = Boolean(votes[key]);
        refreshUI();
    }

    function handleLogout() {
        localStorage.removeItem(STORAGE_KEYS.currentUser);
        state.showingResults = false;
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
            if (selected) {
                checkedValue = radio.value;
            }
        });

        card.classList.toggle('answered', Boolean(checkedValue));
        card.classList.remove('missing');
        statusEl.textContent = checkedValue ? 'Выбрано: ' + checkedValue : 'Не выбрано';
    }

    function updateProgress() {
        let count = 0;
        NOMINATIONS.forEach(function (nom) {
            if (els.votingForm.querySelector('input[name="' + nom.id + '"]:checked')) {
                count++;
            }
        });

        const total = NOMINATIONS.length;
        els.progressText.textContent = count + ' из ' + total;
        els.progressFill.style.width = Math.round((count / total) * 100) + '%';
    }

    function restoreBallotForUser(userKey) {
        const votes = getVotes();
        const userVote = votes[userKey] ? votes[userKey].choices : {};

        NOMINATIONS.forEach(function (nom) {
            const card = els.nominationsContainer.querySelector('[data-nomination-id="' + nom.id + '"]');
            if (!card) return;
            const statusEl = card.querySelector('.nomination-status');
            const radios = card.querySelectorAll('input[type="radio"]');
            const savedChoice = userVote[nom.id] || '';

            radios.forEach(function (radio) {
                radio.checked = radio.value === savedChoice;
            });

            updateSelectionVisuals(card, statusEl);
        });

        updateProgress();
    }

    function handleResetBallot() {
        const radios = els.votingForm.querySelectorAll('input[type="radio"]');
        radios.forEach(function (radio) {
            radio.checked = false;
        });

        NOMINATIONS.forEach(function (nom) {
            const card = els.nominationsContainer.querySelector('[data-nomination-id="' + nom.id + '"]');
            if (!card) return;
            updateSelectionVisuals(card, card.querySelector('.nomination-status'));
        });

        els.voteAlert.classList.add('hidden');
        updateProgress();
    }

    function handleVoteSubmit(e) {
        e.preventDefault();
        const userKey = getCurrentUserKey();
        if (!userKey) {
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

        const votes = getVotes();
        votes[userKey] = {
            choices: choices,
            updatedAt: new Date().toLocaleString('ru-RU')
        };
        writeJSON(STORAGE_KEYS.votes, votes);

        state.showingResults = true;
        refreshUI();
        window.scrollTo({ top: els.resultsSection.offsetTop - 90, behavior: 'smooth' });
    }

    function renderResults(userKey) {
        const votes = getVotes();
        const voteEntries = Object.values(votes);
        const totalVoters = voteEntries.length;
        const userChoices = votes[userKey] ? votes[userKey].choices : {};

        els.resultsSubtitle.textContent = totalVoters === 1
            ? 'Проголосовал 1 аккаунт (данные хранятся локально в этом браузере).'
            : 'Проголосовало аккаунтов: ' + totalVoters + ' (данные хранятся локально в этом браузере).';

        els.resultsContainer.innerHTML = '';

        NOMINATIONS.forEach(function (nom, idx) {
            const counts = {};
            nom.nominees.forEach(function (n) { counts[n] = 0; });

            voteEntries.forEach(function (entry) {
                const choice = entry.choices && entry.choices[nom.id];
                if (choice && Object.prototype.hasOwnProperty.call(counts, choice)) {
                    counts[choice]++;
                }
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
        const users = getUsers();
        const votes = getVotes();
        const totalVoters = Object.keys(votes).length;
        els.votersBadge.textContent = '👥 Проголосовало: ' + totalVoters;

        const userKey = getCurrentUserKey();

        if (!userKey) {
            els.userPanel.classList.add('hidden');
            els.votingSection.classList.add('hidden');
            els.resultsSection.classList.add('hidden');
            els.authSection.classList.remove('hidden');
            return;
        }

        const user = users[userKey];
        const userVote = votes[userKey];

        els.authSection.classList.add('hidden');
        els.userPanel.classList.remove('hidden');
        els.currentUsername.textContent = user.username;
        els.userInitial.textContent = user.username.charAt(0).toUpperCase();

        if (userVote) {
            els.userVoteStatus.textContent = 'Голос учтён (' + userVote.updatedAt + ')';
            els.userVoteStatus.classList.add('voted');
        } else {
            els.userVoteStatus.textContent = 'Вы ещё не отправили свой голос';
            els.userVoteStatus.classList.remove('voted');
        }

        els.toggleResultsBtn.textContent = state.showingResults ? 'К бюллетеню' : 'Результаты';

        if (state.showingResults) {
            els.votingSection.classList.add('hidden');
            els.resultsSection.classList.remove('hidden');
            renderResults(userKey);
        } else {
            els.resultsSection.classList.add('hidden');
            els.votingSection.classList.remove('hidden');
            restoreBallotForUser(userKey);
        }
    }
})();
