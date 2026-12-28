'use strict';

const crypto = require('crypto');

const VOTING_DEADLINE_ISO = '2026-12-29T11:50:00+03:00';
const VOTING_DEADLINE_MS = Date.parse(VOTING_DEADLINE_ISO);
const REPORT_OWNER_KEY = 'losok_shirokiy';
const SESSION_COOKIE_NAME = 'hamam_swinline_session';

const KEYS = {
    users: 'swinline:2026:users',
    votes: 'swinline:2026:votes',
    sessions: 'swinline:2026:sessions'
};

const NOMINATIONS = [
    {
        id: 'klei_king',
        title: 'klei king',
        description: '',
        nominees: ['Лёша', 'изумруд', 'гриб', 'Марк', 'Losok_Shirokiy', 'птенчик', 'Егор']
    },
    {
        id: 'klei_quin',
        title: 'klei quin',
        description: '',
        nominees: ['Марк']
    },
    {
        id: 'pidrilla_goda',
        title: 'Пидрилла года',
        description: '',
        nominees: ['Марк', 'птенчик', 'Losok_Shirokiy', 'Егор', 'Лёша']
    },
    {
        id: 'dom_goda',
        title: 'Дом года',
        description: '',
        nominees: ['дом марка', 'дом Егора', 'мерия', 'дом гриба', 'база Лёши']
    },
    {
        id: 'igra_goda',
        title: 'Игра года',
        description: '',
        nominees: ['factorio', 'peak', 'minecraft', 'white knucle']
    },
    {
        id: 'samy_iniciativny',
        title: 'Самый инициативный',
        description: '',
        nominees: ['изумруд', 'Losok_Shirokiy', 'Марк', 'гриб']
    },
    {
        id: 'event_goda',
        title: 'Ивент года',
        description: '',
        nominees: ['сервер факторио', 'сервер minecraft', 'напряжение ёлки']
    },
    {
        id: 'pupsik_goda',
        title: 'Пупсик года',
        description: 'Пояснение: эта номинация посвящена самому доброму человеку года.',
        nominees: ['Лёша', 'изумруд', 'Марк', 'Losok_Shirokiy']
    }
];

function getRedisConfig() {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    return { url: url.replace(/\/+$/, ''), token };
}

function isCloudConfigured() {
    return Boolean(getRedisConfig());
}

async function redisCommand(args) {
    const config = getRedisConfig();
    if (!config) {
        const err = new Error('Storage is not configured');
        err.code = 'STORAGE_UNCONFIGURED';
        throw err;
    }

    const res = await fetch(config.url, {
        method: 'POST',
        headers: {
            Authorization: 'Bearer ' + config.token,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(args)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
        throw new Error(data.error || ('Redis REST error: ' + res.status));
    }
    return data.result;
}

async function hgetJSON(hashKey, field) {
    const raw = await redisCommand(['HGET', hashKey, field]);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (_) {
        return null;
    }
}

async function hsetJSON(hashKey, field, value) {
    return redisCommand(['HSET', hashKey, field, JSON.stringify(value)]);
}

async function hgetallJSON(hashKey) {
    const raw = await redisCommand(['HGETALL', hashKey]);
    const out = {};
    if (Array.isArray(raw)) {
        for (let i = 0; i < raw.length; i += 2) {
            try {
                out[raw[i]] = JSON.parse(raw[i + 1]);
            } catch (_) {
                // ignore malformed entry
            }
        }
    }
    return out;
}

async function hdel(hashKey, field) {
    return redisCommand(['HDEL', hashKey, field]);
}

async function hlen(hashKey) {
    const result = await redisCommand(['HLEN', hashKey]);
    return Number(result) || 0;
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return salt + ':' + derived;
}

function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const parts = storedHash.split(':');
    const salt = parts[0];
    const originalHex = parts[1];
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
}

function parseCookies(req) {
    const header = req.headers.cookie || '';
    const out = {};
    header.split(';').forEach(function (pair) {
        const idx = pair.indexOf('=');
        if (idx === -1) return;
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (k) out[k] = decodeURIComponent(v);
    });
    return out;
}

function setSessionCookie(req, res, token) {
    const isSecure = req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
    const parts = [
        SESSION_COOKIE_NAME + '=' + encodeURIComponent(token),
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        'Max-Age=' + (60 * 60 * 24 * 30)
    ];
    if (isSecure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', SESSION_COOKIE_NAME + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

async function createSession(userKey) {
    const token = crypto.randomBytes(32).toString('hex');
    await hsetJSON(KEYS.sessions, token, {
        userKey: userKey,
        createdAt: new Date().toISOString()
    });
    return token;
}

async function getSessionUser(req) {
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) return null;

    const session = await hgetJSON(KEYS.sessions, token);
    if (!session || !session.userKey) return null;

    const user = await hgetJSON(KEYS.users, session.userKey);
    if (!user) return null;

    return {
        token: token,
        userKey: session.userKey,
        user: user
    };
}

function isVotingClosed(nowMs) {
    return (typeof nowMs === 'number' ? nowMs : Date.now()) >= VOTING_DEADLINE_MS;
}

function parseBody(req) {
    if (!req.body) return {};
    if (typeof req.body === 'string') {
        try {
            return JSON.parse(req.body);
        } catch (_) {
            return {};
        }
    }
    return req.body;
}

function sendJSON(res, status, payload) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(status).end(JSON.stringify(payload));
}

function buildResultsSummary(votesMap) {
    const entries = Object.values(votesMap);
    const totalVoters = entries.length;
    const nominations = NOMINATIONS.map(function (nom) {
        const counts = {};
        nom.nominees.forEach(function (n) { counts[n] = 0; });
        entries.forEach(function (entry) {
            const choice = entry.choices && entry.choices[nom.id];
            if (choice && Object.prototype.hasOwnProperty.call(counts, choice)) {
                counts[choice]++;
            }
        });
        return {
            id: nom.id,
            title: nom.title,
            description: nom.description,
            counts: counts
        };
    });
    return {
        totalVoters: totalVoters,
        nominations: nominations
    };
}

function buildResultsTxt(votesMap, usersMap) {
    const entries = Object.entries(votesMap);
    const totalVoters = entries.length;
    const lines = [
        '====================================================',
        '  РЕЗУЛЬТАТЫ ГОЛОСОВАНИЯ SWINLINE KLEI 2026',
        '  Сообщество «Хамам»',
        '====================================================',
        'Дедлайн голосования: ' + VOTING_DEADLINE_ISO,
        'Дата выгрузки: ' + new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' }) + ' (МСК)',
        'Всего проголосовало: ' + totalVoters,
        ''
    ];

    NOMINATIONS.forEach(function (nom, idx) {
        const counts = {};
        nom.nominees.forEach(function (n) { counts[n] = 0; });
        entries.forEach(function (pair) {
            const choice = pair[1].choices && pair[1].choices[nom.id];
            if (choice && Object.prototype.hasOwnProperty.call(counts, choice)) {
                counts[choice]++;
            }
        });

        const sorted = nom.nominees.slice().sort(function (a, b) {
            return counts[b] - counts[a];
        });
        const maxVotes = sorted.length ? counts[sorted[0]] : 0;

        lines.push((idx + 1) + '. ' + nom.title);
        if (nom.description) {
            lines.push('   (' + nom.description + ')');
        }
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
            const userKey = pair[0];
            const vote = pair[1];
            const userName = (usersMap && usersMap[userKey] && usersMap[userKey].username) || userKey;
            lines.push('Участник: ' + userName + ' (' + (vote.updatedAt || '') + ')');
            NOMINATIONS.forEach(function (nom) {
                const choice = (vote.choices && vote.choices[nom.id]) || '—';
                lines.push('   • ' + nom.title + ': ' + choice);
            });
            lines.push('');
        });
    }

    return lines.join('\r\n');
}

module.exports = {
    VOTING_DEADLINE_ISO,
    VOTING_DEADLINE_MS,
    REPORT_OWNER_KEY,
    KEYS,
    NOMINATIONS,
    isCloudConfigured,
    hgetJSON,
    hsetJSON,
    hgetallJSON,
    hdel,
    hlen,
    hashPassword,
    verifyPassword,
    setSessionCookie,
    clearSessionCookie,
    createSession,
    getSessionUser,
    isVotingClosed,
    parseBody,
    sendJSON,
    buildResultsSummary,
    buildResultsTxt
};
