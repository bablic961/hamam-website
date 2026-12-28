'use strict';

const {
    KEYS,
    VOTING_DEADLINE_ISO,
    REPORT_OWNER_KEY,
    isCloudConfigured,
    hgetJSON,
    verifyPassword,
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
        const password = String(body.password || '');
        const userKey = username.toLowerCase();

        const userRecord = await hgetJSON(KEYS.users, userKey);
        if (!userRecord || !verifyPassword(password, userRecord.passwordHash)) {
            return sendJSON(res, 401, { error: 'Неверный логин или пароль.' });
        }

        const token = await createSession(userKey);
        setSessionCookie(req, res, token);

        const vote = await hgetJSON(KEYS.votes, userKey);
        const closed = isVotingClosed();
        return sendJSON(res, 200, {
            user: {
                username: userRecord.username,
                userKey: userKey
            },
            vote: vote,
            deadline: VOTING_DEADLINE_ISO,
            closed: closed,
            canDownloadReport: closed && userKey === REPORT_OWNER_KEY
        });
    } catch (err) {
        return sendJSON(res, 500, { error: 'Ошибка входа: ' + err.message });
    }
};
