const crypto = require('crypto');
const { ADMIN_USER, DEFAULT_PASS, isConfigured, sb, sha256Hex, signToken, verifyToken } = require('./_db');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = body.action || 'login';

    let settingsRow = { id: 'settings', url: '', hash: '', salt: '' };
    if (isConfigured()) {
      const rows = await sb('settings?id=eq.settings&select=*');
      if (rows && rows[0]) settingsRow = rows[0];
    }

    const checkPassword = (pass) => {
      if (settingsRow.hash && settingsRow.salt) {
        return sha256Hex(`${settingsRow.salt}:${pass}`) === settingsRow.hash;
      }
      return pass === DEFAULT_PASS;
    };

    if (action === 'login') {
      const user = String(body.user || '').trim();
      const pass = String(body.pass || '');
      if (user !== ADMIN_USER || !checkPassword(pass)) {
        return res.status(401).json({ error: 'Foydalanuvchi nomi yoki parol noto‘g‘ri.' });
      }
      return res.status(200).json({ ok: true, token: signToken(user) });
    }

    if (action === 'password') {
      const admin = verifyToken(req);
      if (!admin) return res.status(401).json({ error: 'Sessiya tugagan. Qayta kiring.' });
      if (!isConfigured()) return res.status(503).json({ error: 'Supabase ulanmagan.' });

      const oldPass = String(body.old || '');
      const newPass = String(body.pass || '');
      if (!checkPassword(oldPass)) {
        return res.status(400).json({ error: 'Joriy parol noto‘g‘ri.' });
      }
      if (newPass.length < 8 || newPass.length > 100) {
        return res.status(400).json({ error: 'Yangi parol kamida 8 belgidan iborat bo‘lsin.' });
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = sha256Hex(`${salt}:${newPass}`);
      await sb('settings', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: { id: 'settings', url: settingsRow.url || '', hash, salt },
      });

      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Noto‘g‘ri amal.' });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Server xatosi.' });
  }
};
