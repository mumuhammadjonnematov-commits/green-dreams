const { isConfigured, sb, verifyToken } = require('./_db');

const clean = (x, n) => String(x ?? '').trim().slice(0, n);
const safePic = (x) => (/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(x || '') && x.length < 250000 ? x : '');

module.exports = async function handler(req, res) {
  if (!isConfigured()) {
    return res.status(503).json({
      configured: false,
      error: 'Supabase ulanmagan. Vercel Environment Variables bo‘limini tekshiring.',
    });
  }

  try {
    if (req.method === 'GET') {
      const admin = verifyToken(req);
      const [classes, students, plants, settingsRows] = await Promise.all([
        sb('classes?select=*&order=name.asc'),
        sb('students?select=*&order=first.asc'),
        sb('plants?select=*&order=name.asc'),
        sb('settings?id=eq.settings&select=url'),
      ]);

      const mappedStudents = (students || []).map((s) => {
        const isPublic = !!s.public;
        if (!admin && !isPublic) {
          return {
            id: s.id,
            first: 'Biriktirilgan',
            last: '',
            classId: s.class_id || '',
            photo: '',
            public: false,
          };
        }
        return {
          id: s.id,
          first: s.first,
          last: s.last,
          classId: s.class_id || '',
          photo: s.photo || '',
          public: isPublic,
        };
      });

      const mappedPlants = (plants || []).map((p) => ({
        id: p.id,
        name: p.name,
        code: p.code,
        studentId: p.student_id || '',
        photo: p.photo || '',
        about: p.about || '',
        care: p.care || '',
        place: p.place || '',
        supervisor: p.supervisor || '',
        demo: !!p.demo,
      }));

      return res.status(200).json({
        configured: true,
        class: classes || [],
        student: mappedStudents,
        plant: mappedPlants,
        settings: {
          url: (settingsRows && settingsRows[0] && settingsRows[0].url) || '',
        },
      });
    }

    if (req.method === 'POST') {
      const admin = verifyToken(req);
      if (!admin) {
        return res.status(401).json({ error: 'Ruxsat yo‘q. Administrator sifatida qayta kiring.' });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const { kind, row, del } = body;

      if (kind === 'settings') {
        const existing = await sb('settings?id=eq.settings&select=*');
        const cur = (existing && existing[0]) || { id: 'settings', url: '', hash: '', salt: '' };
        await sb('settings', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates,return=representation',
          body: {
            id: 'settings',
            url: clean(row?.url, 260),
            hash: cur.hash || '',
            salt: cur.salt || '',
          },
        });
        return res.status(200).json({ ok: true });
      }

      if (!row || !row.id) {
        return res.status(400).json({ error: 'Yozuv ID si ko‘rsatilmagan.' });
      }

      const tableMap = { class: 'classes', student: 'students', plant: 'plants' };
      const table = tableMap[kind];
      if (!table) {
        return res.status(400).json({ error: 'Noto‘g‘ri jadval turi.' });
      }

      if (del) {
        await sb(`${table}?id=eq.${encodeURIComponent(row.id)}`, { method: 'DELETE' });
        return res.status(200).json({ ok: true });
      }

      let dbRow;
      if (kind === 'class') {
        dbRow = {
          id: clean(row.id, 48),
          name: clean(row.name, 28),
        };
      } else if (kind === 'student') {
        dbRow = {
          id: clean(row.id, 48),
          first: clean(row.first, 50),
          last: clean(row.last, 50),
          class_id: clean(row.classId, 48) || null,
          photo: safePic(row.photo),
          public: !!row.public,
        };
      } else if (kind === 'plant') {
        dbRow = {
          id: clean(row.id, 48),
          name: clean(row.name, 65),
          code: clean(row.code, 32).toUpperCase(),
          student_id: clean(row.studentId, 48) || null,
          photo: safePic(row.photo),
          about: clean(row.about, 900),
          care: clean(row.care, 900),
          place: clean(row.place, 70),
          supervisor: clean(row.supervisor, 70),
          demo: !!row.demo,
        };
      }

      await sb(table, {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: dbRow,
      });

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Server xatosi.' });
  }
};
