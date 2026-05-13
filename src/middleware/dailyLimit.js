const fs = require("fs");
const path = require("path");

const LIMIT_PER_DAY = 3;
const STORE_PATH = path.join(__dirname, "../../data/daily-limit.json");

function ensureStoreFile() {
    const dir = path.dirname(STORE_PATH);

    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, {
            recursive: true
        });
    }

    if (!fs.existsSync(STORE_PATH)) {
        fs.writeFileSync(STORE_PATH, JSON.stringify({}, null, 2));
    }
}

function readStore() {
    ensureStoreFile();

    try {
        return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
    } catch {
        return {};
    }
}

function writeStore(store) {
    ensureStoreFile();
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
}

function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
}

function getClientIp(req) {
    const forwarded = req.headers["x-forwarded-for"];

    if (forwarded) {
        return forwarded.split(",")[0].trim();
    }

    return req.ip || req.socket.remoteAddress || "unknown";
}

function dailyLimitMiddleware(req, res, next) {
    const store = readStore();

    const today = getTodayKey();
    const ip = getClientIp(req);

    if (!store[today]) {
        store[today] = {};
    }

    const currentUsage = store[today][ip] || 0;

    if (currentUsage >= LIMIT_PER_DAY) {
        return res.status(429).json({
            success: false,
            error: "Limite quotidienne atteinte. Tu peux analyser 3 vidéos par jour.",
            limit: LIMIT_PER_DAY,
            used: currentUsage,
            remaining: 0,
        });
    }

    store[today][ip] = currentUsage + 1;

    for (const day of Object.keys(store)) {
        if (day !== today) {
            delete store[day];
        }
    }

    writeStore(store);

    req.dailyLimit = {
        limit: LIMIT_PER_DAY,
        used: store[today][ip],
        remaining: LIMIT_PER_DAY - store[today][ip],
    };

    next();
}

module.exports = {
    dailyLimitMiddleware,
};