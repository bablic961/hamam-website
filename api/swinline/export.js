'use strict';

const {
    KEYS,
    REPORT_OWNER_KEY,
    isCloudConfigured,
    getSessionUser,
    hgetallJSON,
    isVotingClosed,
    buildResultsTxt,
    sendJSON
} = require('../_lib/store');

module.exports = async function handler(req, res) {
    if (req.method !== 'GET') {
        return sendJSON(res, 405, { error: 'Method not allowed' });
    }
    if (!isCloudConfigured()) {
        return sendJSON(res, 503, { error: 'Серверное хранилище не подключено.' });
    }

    try {
        const session = await getSessionUser(req);
        if (!session) {
            return sendJSON(res, 401, { error: 'Требуется вход в аккаунт Losok_Shirokiy.' });
        }

        if (session.userKey !== REPORT_OWNER_KEY) {
            return sendJSON(res, 403, { error: 'Файл с результатами доступен только пользователю Losok_Shirokiy.' });
        }

        if (!isVotingClosed()) {
            return sendJSON(res, 403, { error: 'Голосование ещё не закончилось. Файл будет доступен после окончания таймера.' });
        }

        const votesMap = await hgetallJSON(KEYS.votes);
        const usersMap = await hgetallJSON(KEYS.users);
        const txt = buildResultsTxt(votesMap, usersMap);

        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="swinline-klei-2026-results.txt"');
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).end(txt);
    } catch (err) {
        return sendJSON(res, 500, { error: 'Ошибка формирования отчёта: ' + err.message });
    }
};
