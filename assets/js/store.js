/* Tarih yardimcilari + kalici durum (localStorage) */

const Dates = {
  iso(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },
  parse(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  },
  today() {
    return Dates.iso(new Date());
  },
  add(s, n) {
    const d = Dates.parse(s);
    d.setDate(d.getDate() + n);
    return Dates.iso(d);
  },
  diff(a, b) {
    return Math.round((Dates.parse(b) - Dates.parse(a)) / 86400000);
  },
  dow(s) {
    return Dates.parse(s).getDay();
  },
  GUN: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'],
  GUN_KISA: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  AY: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  AY_KISA: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  fmt(s) {
    const d = Dates.parse(s);
    return `${d.getDate()} ${Dates.AY[d.getMonth()]}`;
  },
  fmtLong(s) {
    const d = Dates.parse(s);
    return `${Dates.GUN[d.getDay()]}, ${d.getDate()} ${Dates.AY[d.getMonth()]} ${d.getFullYear()}`;
  },
  fmtShort(s) {
    const d = Dates.parse(s);
    return `${Dates.GUN_KISA[d.getDay()]} ${d.getDate()} ${Dates.AY_KISA[d.getMonth()]}`;
  },
};

const fmtDk = (dk) => {
  dk = Math.round(dk);
  const h = Math.floor(dk / 60);
  const m = dk % 60;
  if (h === 0) return `${m} dk`;
  if (m === 0) return `${h} sa`;
  return `${h} sa ${m} dk`;
};

const Store = (() => {
  const KEY = 'kpss-koc-state-v1';
  const D = window.KPSS_DATA;
  let s = null;
  const listeners = [];

  function fresh() {
    const watched = {};
    D.subjects.forEach((sub) => {
      watched[sub.key] = {};
      for (let n = 1; n <= sub.initialDone; n++) watched[sub.key][n] = 'baslangic';
    });
    return {
      version: 1,
      createdAt: Dates.today(),
      config: { ...D.defaults, examDate: D.meta.examDate, konuBitis: D.meta.konuBitis },
      watched,
      tasks: {},
      minutes: {},
      denemeler: [],
      hatalar: [],
      notes: { guncel: '' },
    };
  }

  function loadConfig(defaults, saved) {
    const cfg = { ...defaults, ...saved };
    if (cfg.examDate === '2026-10-25') {
      // Eski dönemde seçilen konu bitişinin sınava uzaklığını koru.
      if (cfg.konuBitis < cfg.examDate) {
        cfg.konuBitis = Dates.add(defaults.examDate, Dates.diff(cfg.examDate, cfg.konuBitis));
      }
      cfg.examDate = defaults.examDate;
    }
    return cfg;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      s = raw ? JSON.parse(raw) : fresh();
    } catch (e) {
      s = fresh();
    }
    // eksik alanlari tamamla (surum yukseltmelerinde bozulmasin)
    const base = fresh();
    s = { ...base, ...s };
    s.config = loadConfig(base.config, s.config);
    D.subjects.forEach((sub) => {
      if (!s.watched[sub.key]) s.watched[sub.key] = base.watched[sub.key];
    });
    return s;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {
      console.warn('kayit basarisiz', e);
    }
    listeners.forEach((fn) => fn());
  }

  return {
    get data() { return D; },
    get state() { return s || load(); },
    get config() { return this.state.config; },
    init: load,
    onChange(fn) { listeners.push(fn); },
    save,

    subject(key) { return D.subjects.find((x) => x.key === key); },

    isWatched(key, no) { return !!this.state.watched[key][no]; },

    toggleVideo(key, no, on) {
      const w = this.state.watched[key];
      if (on === undefined) on = !w[no];
      if (on) w[no] = new Date().toISOString();
      else delete w[no];
      save();
    },

    /** Bir konunun tum videolarini isaretle / kaldir */
    toggleTopic(key, topic, on) {
      topic.videos.forEach((v) => {
        if (on) this.state.watched[key][v.no] = new Date().toISOString();
        else delete this.state.watched[key][v.no];
      });
      save();
    },

    task(date, id) { return !!(this.state.tasks[date] || {})[id]; },
    toggleTask(date, id, on) {
      const t = this.state.tasks[date] || (this.state.tasks[date] = {});
      if (on === undefined) on = !t[id];
      if (on) t[id] = true; else delete t[id];
      save();
    },

    addMinutes(date, dk) {
      this.state.minutes[date] = (this.state.minutes[date] || 0) + dk;
      save();
    },
    minutesOf(date) { return this.state.minutes[date] || 0; },

    /** Ders bazli ilerleme: izlenen video / toplam video ve dakika */
    progress(key) {
      const sub = this.subject(key);
      const w = this.state.watched[key];
      let done = 0, doneDk = 0, total = 0, totalDk = 0;
      sub.topics.forEach((t) => t.videos.forEach((v) => {
        total++; totalDk += v.dk;
        if (w[v.no]) { done++; doneDk += v.dk; }
      }));
      return { done, total, doneDk, totalDk, pct: total ? done / total : 0, dkPct: totalDk ? doneDk / totalDk : 0 };
    },

    /** Sirasi gelmis, henuz izlenmemis videolar */
    remaining(key) {
      const sub = this.subject(key);
      const w = this.state.watched[key];
      const out = [];
      sub.topics.forEach((t) => t.videos.forEach((v) => {
        if (!w[v.no]) out.push({ ...v, topic: t.name, subject: key });
      }));
      return out;
    },

    /** Konu tamamlanma tarihi (son videosunun isaretlendigi gun) */
    topicDoneDate(key, topic) {
      const w = this.state.watched[key];
      let last = null;
      for (const v of topic.videos) {
        const t = w[v.no];
        if (!t) return null;
        if (t !== 'baslangic' && (!last || t > last)) last = t;
      }
      return last ? last.slice(0, 10) : this.state.createdAt;
    },

    /** Ust uste kac gun calisilmis */
    streak() {
      let n = 0;
      let d = Dates.today();
      const active = (day) => {
        if (this.state.minutes[day]) return true;
        if (Object.keys(this.state.tasks[day] || {}).length) return true;
        return Object.values(this.state.watched).some((w) =>
          Object.values(w).some((t) => typeof t === 'string' && t.startsWith(day)));
      };
      if (!active(d)) d = Dates.add(d, -1);
      while (active(d) && n < 400) { n++; d = Dates.add(d, -1); }
      return n;
    },

    addDeneme(rec) {
      rec.id = Date.now();
      this.state.denemeler.unshift(rec);
      save();
    },
    removeDeneme(id) {
      this.state.denemeler = this.state.denemeler.filter((x) => x.id !== id);
      save();
    },
    addHata(rec) {
      rec.id = Date.now();
      this.state.hatalar.unshift(rec);
      save();
    },
    removeHata(id) {
      this.state.hatalar = this.state.hatalar.filter((x) => x.id !== id);
      save();
    },

    setConfig(patch) {
      Object.assign(this.state.config, patch);
      save();
    },
    setNote(k, v) {
      this.state.notes[k] = v;
      save();
    },

    exportJSON() { return JSON.stringify(this.state, null, 1); },
    importJSON(text) {
      const obj = JSON.parse(text);
      if (!obj.watched || !obj.config) throw new Error('Dosya tanınmadı');
      s = obj;
      const base = fresh();
      s = { ...base, ...s };
      s.config = loadConfig(base.config, s.config);
      save();
    },
    reset() { s = fresh(); save(); },
  };
})();
