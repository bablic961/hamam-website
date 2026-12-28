'use strict';

const {
    KEYS,
    isCloudConfigured,
    getSessionUser,
    hdel,
    clearSessionCookie,
    sendJSON
} = require('../_lib/store');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return sendJSON(res, 405, { error: 'Method not allowed' });
    }

    try {
        if (isCloudConfigured()) {
            const session = await getSessionUser(req);
            if (session && session.token) {
                await hdel(KEYS.sessions, session.token);
            }
        }
        clearSessionCookie(res);
        return sendJSON(res, 200, { ok: true });
    } catch (err) {
        clearSessionCookie(res);
        return sendJSON(res, 200, { ok: true });
    }
};
