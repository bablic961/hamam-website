'use strict';

const {
    KEYS,
    NOMINATIONS,
    isCloudConfigured,
    getSessionUser,
    hsetJSON,
    hgetallJSON,
    isVotingClosed,
    buildResultsSummary,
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
        if (isVotingClosed()) {
            return sendJSON(res, 403, { error: 'Голосование уже завершено.' });
        }

        const session = await getSessionUser(req);
        if (!session) {
            return sendJSON(res, 401, { error: 'Сначала войдите или зарегистрируйтесь.' });
        }

        const body = parseBody(req);
        const choices = body.choices || {};
        const validatedChoices = {};

        for (let i = 0; i < NOMINATIONS.length; i++) {
            const nom = NOMINATIONS[i];
            const selected = choices[nom.id];
            if (!selected || !nom.nominees.includes(selected)) {
                return sendJSON(res, 400, {
                    error: 'Не выбран корректный номинант в категории «' + nom.title + '».'
                });
            }
            validatedChoices[nom.id] = selected;
        }

        const voteRecord = {
            choices: validatedChoices,
            updatedAt: new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })
        };

        await hsetJSON(KEYS.votes, session.userKey, voteRecord);
        const votesMap = await hgetallJSON(KEYS.votes);
        const results = buildResultsSummary(votesMap);

        return sendJSON(res, 200, {
            ok: true,
            vote: voteRecord,
            totalVoters: results.totalVoters,
            results: results
        });
    } catch (err) {
        return sendJSON(res, 500, { error: 'Ошибка сохранения голоса: ' + err.message });
    }
};
