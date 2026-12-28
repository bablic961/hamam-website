'use strict';

const {
    KEYS,
    VOTING_DEADLINE_ISO,
    REPORT_OWNER_KEY,
    isCloudConfigured,
    hgetJSON,
    hsetJSON,
    hashPassword,
    createSession,
    setSessionCookie,
    isVotingClosed,
    parseBody,
    sendJSON
} = require('../_lib/store');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return sendJSON(res, 405, { error: 'Method not allowed' });
    }
    if (!isCloudConfigured()) {
        return sendJSON(res, 503, { error: 'Серверное хранилище не подключено.' });
    }

    try {
        const body = parseBody(req);
        const username = String(body.username || '').trim();
        const email = String(body.email || '').trim().slice(0, 64);
        const password = String(body.password || '');

        if (username.length < 2 || username.length > 32) {
            return sendJSON(res, 400, { error: 'Никнейм должен быть от 2 до 32 символов.' });
        }
        if (password.length < 4 || password.length > 128) {
            return sendJSON(res, 400, { error: 'Пароль должен содержать минимум 4 символа.' });
        }

        const userKey = username.toLowerCase();
        const existing = await hgetJSON(KEYS.users, userKey);
        if (existing) {
            return sendJSON(res, 409, { error: 'Пользователь с таким логином уже зарегистрирован. Перейдите во вкладку «Вход».' });
        }

        const userRecord = {
            username: username,
            email: email,
            passwordHash: hashPassword(password),
            createdAt: new Date().toISOString()
        };

        await hsetJSON(KEYS.users, userKey, userRecord);
        const token = await createSession(userKey);
        setSessionCookie(req, res, token);

        const closed = isVotingClosed();
        return sendJSON(res, 201, {
            user: {
                username: userRecord.username,
                userKey: userKey
            },
            vote: null,
            deadline: VOTING_DEADLINE_ISO,
            closed: closed,
            canDownloadReport: closed && userKey === REPORT_OWNER_KEY
        });
    } catch (err) {
        return sendJSON(res, 500, { error: 'Ошибка регистрации: ' + err.message });
    }
};
