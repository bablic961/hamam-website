'use strict';

const {
    KEYS,
    VOTING_DEADLINE_ISO,
    VOTING_DEADLINE_MS,
    REPORT_OWNER_KEY,
    isCloudConfigured,
    getSessionUser,
    hlen,
    hgetJSON,
    isVotingClosed,
    sendJSON
} = require('../_lib/store');

module.exports = async function handler(req, res) {
    if (req.method !== 'GET') {
        return sendJSON(res, 405, { error: 'Method not allowed' });
    }
    if (!isCloudConfigured()) {
        return sendJSON(res, 503, { mode: 'unconfigured' });
    }

    try {
        const now = Date.now();
        const closed = isVotingClosed(now);
        const session = await getSessionUser(req);
        const totalVoters = await hlen(KEYS.votes);

        if (!session) {
            return sendJSON(res, 200, {
                mode: 'cloud',
                user: null,
                vote: null,
                deadline: VOTING_DEADLINE_ISO,
                deadlineMs: VOTING_DEADLINE_MS,
                serverTimeMs: now,
                closed: closed,
                canDownloadReport: false,
                totalVoters: totalVoters
            });
        }

        const userVote = await hgetJSON(KEYS.votes, session.userKey);
        return sendJSON(res, 200, {
            mode: 'cloud',
            user: {
                username: session.user.username,
                userKey: session.userKey
            },
            vote: userVote,
            deadline: VOTING_DEADLINE_ISO,
            deadlineMs: VOTING_DEADLINE_MS,
            serverTimeMs: now,
            closed: closed,
            canDownloadReport: closed && session.userKey === REPORT_OWNER_KEY,
            totalVoters: totalVoters
        });
    } catch (err) {
        return sendJSON(res, 500, { error: 'Ошибка сервера: ' + err.message });
    }
};
