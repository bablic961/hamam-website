'use strict';

const {
    VOTING_DEADLINE_ISO,
    VOTING_DEADLINE_MS,
    KEYS,
    isCloudConfigured,
    hlen,
    isVotingClosed,
    sendJSON
} = require('../_lib/store');

module.exports = async function handler(req, res) {
    if (req.method !== 'GET') {
        return sendJSON(res, 405, { error: 'Method not allowed' });
    }

    const now = Date.now();
    if (!isCloudConfigured()) {
        return sendJSON(res, 503, {
            mode: 'unconfigured',
            deadline: VOTING_DEADLINE_ISO,
            deadlineMs: VOTING_DEADLINE_MS,
            serverTimeMs: now,
            closed: isVotingClosed(now)
        });
    }

    try {
        const totalVoters = await hlen(KEYS.votes);
        return sendJSON(res, 200, {
            mode: 'cloud',
            deadline: VOTING_DEADLINE_ISO,
            deadlineMs: VOTING_DEADLINE_MS,
            serverTimeMs: now,
            closed: isVotingClosed(now),
            totalVoters: totalVoters
        });
    } catch (err) {
        return sendJSON(res, 500, { error: 'Ошибка сервера: ' + err.message });
    }
};
