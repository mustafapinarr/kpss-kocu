/* Uyarlanabilir program motoru.
   Plan her acilista bugunden konu bitisine kadar yeniden hesaplanir;
   bu yuzden bir gun kacirilsa da program kendini otomatik toparlar. */

const Scheduler = (() => {
  const D = () => Store.data;
  const C = () => Store.config;

  /** restDay haric, iki tarih arasindaki calisma gunleri */
  function studyDays(from, to, restDay) {
    const out = [];
    let d = from;
    while (Dates.diff(d, to) >= 0) {
      if (Dates.dow(d) !== restDay) out.push(d);
      d = Dates.add(d, 1);
    }
    return out;
  }

  function restDays(from, to, restDay) {
    const out = [];
    let d = from;
    while (Dates.diff(d, to) >= 0) {
      if (Dates.dow(d) === restDay) out.push(d);
      d = Dates.add(d, 1);
    }
    return out;
  }

  const watchDk = (dk) => dk / C().speed;
  const workDk = (dk) => watchDk(dk) * (1 + C().soruRatio);

  /** Tekrar (1-7-21 gun) borclari */
  function tekrarPlan() {
    const map = {};
    D().subjects.forEach((sub) => {
      sub.topics.forEach((topic, ti) => {
        if (topic.videos.every((v) => v.kind === 'intro')) return;
        const done = Store.topicDoneDate(sub.key, topic);
        if (!done) return;
        [1, 7, 21].forEach((gap) => {
          const date = Dates.add(done, gap);
          const id = `tekrar:${sub.key}:${ti}:${gap}`;
          (map[date] || (map[date] = [])).push({
            type: 'tekrar', id, subject: sub.key, topic: topic.name, gap, dk: 8,
          });
        });
      });
    });
    return map;
  }

  /** Gecmis gunlerden kalmis, hala yapilmamis tekrarlar */
  function tekrarBorc(map, today) {
    const out = [];
    Object.keys(map).forEach((date) => {
      if (Dates.diff(date, today) > 0) {
        map[date].forEach((t) => {
          if (!Store.task(date, t.id)) out.push({ ...t, dueDate: date });
        });
      }
    });
    return out.sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  }

  function build(today = Dates.today()) {
    const cfg = C();
    const konuBitis = cfg.konuBitis;
    const budget = Math.max(60, cfg.dailyMinutes - cfg.reserveMinutes);

    const days = studyDays(today, konuBitis, cfg.restDay);
    const N = days.length;

    /* Her ders icin kumulatif hedef: dersin penceresi boyunca izleme suresi
       dogrusal ilerler. Uzun videolu dersler bazi gunler atlanir, boylece
       payindan fazlasini alip erken bitmez. */
    const subs = D().subjects.map((sub) => {
      const rem = Store.remaining(sub.key);
      const startIdx = Math.max(0, Math.min(N - 1, Math.floor(sub.window[0] * N)));
      const endIdx = Math.max(startIdx, Math.min(N - 1, Math.ceil(sub.window[1] * N) - 1));
      return {
        sub, queue: rem, taken: 0, startIdx, endIdx,
        span: Math.max(1, endIdx - startIdx + 1),
        totalWatch: rem.reduce((a, v) => a + watchDk(v.dk), 0),
      };
    });

    const totalWork = subs.reduce((a, x) => a + x.totalWatch * (1 + cfg.soruRatio), 0);
    const capacity = N * budget;
    const fits = totalWork <= capacity;

    const plan = [];
    const guncelBaslangic = cfg.examDate.slice(0, 4) + '-09-01';

    for (let i = 0; i < N; i++) {
      const date = days[i];
      const items = [];
      const picks = subs.map(() => []);

      subs.forEach((x, k) => {
        if (i < x.startIdx || !x.queue.length) return;
        const prog = Math.min(1, (i - x.startIdx + 1) / x.span);
        const target = x.totalWatch * prog;
        while (x.queue.length && x.taken < target - 0.01) {
          const v = x.queue.shift();
          picks[k].push(v);
          x.taken += watchDk(v.dk);
        }
      });

      // gun tasarsa en yuklu dersten bir videoyu yarina devret
      if (fits && i < N - 1) {
        const pw = (k) => picks[k].reduce((a, v) => a + workDk(v.dk), 0);
        for (let guard = 0; guard < 80; guard++) {
          if (picks.reduce((a, _, k) => a + pw(k), 0) <= budget * 1.12) break;
          const dolu = picks.filter((p) => p.length).length;
          let bi = -1, worst = -Infinity;
          picks.forEach((p, k) => {
            if (!p.length || (p.length === 1 && dolu <= 2)) return;
            const o = pw(k);
            if (o > worst) { worst = o; bi = k; }
          });
          if (bi < 0) break;
          const v = picks[bi].pop();
          subs[bi].queue.unshift(v);
          subs[bi].taken -= watchDk(v.dk);
        }
      }

      subs.forEach((x, k) => {
        if (!picks[k].length) return;
        let used = 0;
        picks[k].forEach((v) => {
          used += watchDk(v.dk);
          items.push({
            type: 'video', subject: x.sub.key, no: v.no, id: v.id,
            title: v.title, topic: v.topic, kind: v.kind, note: v.note,
            dk: Math.round(watchDk(v.dk)),
          });
        });
        const soruDk = Math.round(used * cfg.soruRatio);
        if (soruDk >= 5) {
          items.push({
            type: 'soru', id: `soru:${x.sub.key}`, subject: x.sub.key, dk: soruDk,
            soru: Math.max(5, Math.round(soruDk / x.sub.dkPerSoru)),
            konular: [...new Set(picks[k].map((v) => v.topic))],
          });
        }
      });

      if (Dates.diff(guncelBaslangic, date) >= 0) {
        items.push({ type: 'guncel', id: 'guncel', dk: 10 });
      }

      plan.push({
        date, idx: i, kind: 'konu', items,
        dk: items.reduce((a, x) => a + x.dk, 0),
      });
    }

    // Pazar (izin gunu) = yarim gun deneme
    restDays(today, konuBitis, cfg.restDay).forEach((date) => {
      const i = Dates.diff(today, date);
      plan.push({
        date, idx: -1, kind: 'deneme', dk: cfg.sundayDenemeMinutes,
        items: [
          { type: 'deneme', id: 'deneme:brans', mode: 'brans', dk: 60,
            label: 'Branş denemesi (bu hafta işlenen 2 ders)' },
          { type: 'analiz', id: 'analiz', dk: 60,
            label: 'Yanlış analizi + hata defterine işleme' },
          { type: 'haftalik', id: 'haftalik', dk: 60,
            label: 'Haftanın konu tekrarı (bilgi kartları / özet)' },
        ],
        _order: i,
      });
    });

    plan.sort((a, b) => (a.date < b.date ? -1 : 1));

    // tekrarlari gunlere yerlestir
    const tmap = tekrarPlan();
    plan.forEach((day) => {
      const t = (tmap[day.date] || []).slice(0, 3);
      t.forEach((x) => { day.items.push(x); day.dk += x.dk; });
    });

    const yerlesmeyen = subs.reduce((a, x) => a + x.queue.length, 0);

    return {
      days: plan,
      byDate: Object.fromEntries(plan.map((d) => [d.date, d])),
      tekrarMap: tmap,
      tekrarBorc: tekrarBorc(tmap, today),
      denemeFazi: denemeFazi(),
      stats: {
        studyDayCount: N,
        totalWork,
        capacity,
        fits,
        yerlesmeyen,
        eksikDk: Math.max(0, totalWork - capacity),
        neededDaily: N ? totalWork / N : 0,
        budget,
        doluluk: capacity ? totalWork / capacity : 0,
      },
    };
  }

  /** Son 20 gun: deneme + full tekrar fazi */
  function denemeFazi() {
    const cfg = C();
    const start = Dates.add(cfg.konuBitis, 1);
    const end = Dates.add(cfg.examDate, -1);
    const out = [];
    let d = start;
    let j = 0;
    while (Dates.diff(d, end) >= 0) {
      const kalan = Dates.diff(d, cfg.examDate);
      let items;
      if (kalan <= 2) {
        items = [
          { label: 'Sadece bilgi kartları ve kendi hata defterin — yeni konu YOK', dk: 90 },
          { label: 'Sınav çantası: kimlik, 2 kalem, silgi, su, şeker', dk: 15 },
          { label: 'Erken yat, uyku düzenini tahmini sınav saatine ayarla (10.15)', dk: 0 },
        ];
      } else if (j % 2 === 0) {
        items = [
          { label: 'TAM DENEME — 120 soru, 130 dakika, kronometre açık, telefon uzakta', dk: 130 },
          { label: 'Emin olmadığını boş bırak — 4 yanlış 1 doğruyu siler', dk: 0 },
          { label: 'Yanlış + boş analizi: her soruyu neden kaçırdın?', dk: 70 },
          { label: 'Analizden çıkan 2 zayıf konunun videosunu/özetini tekrar et', dk: 100 },
        ];
      } else {
        items = [
          { label: 'Branş denemesi: Türkçe + Matematik (60 soru, 65 dk)', dk: 65 },
          { label: 'Branş denemesi: Tarih + Coğrafya + Vatandaşlık (54 soru, 55 dk)', dk: 55 },
          { label: 'Hata defteri turu — geçmiş yanlışları yeniden çöz', dk: 60 },
          { label: 'Güncel bilgiler + Atatürk İlkeleri/İnkılapları hızlı tekrar', dk: 30 },
        ];
      }
      out.push({ date: d, kalan, items, dk: items.reduce((a, x) => a + x.dk, 0) });
      d = Dates.add(d, 1);
      j++;
    }
    return out;
  }

  /** Plana gore onde mi geride mi */
  function pace(today = Dates.today()) {
    const cfg = C();
    const start = Store.state.createdAt;
    const total = studyDays(start, cfg.konuBitis, cfg.restDay).length;
    // bugun henuz bitmedi: sadece tamamlanmis gunler beklentiye sayilir
    const elapsed = Math.max(0, studyDays(start, today, cfg.restDay).length - 1);

    let toplamIs = 0, yapilanIs = 0;
    D().subjects.forEach((sub) => {
      const w = Store.state.watched[sub.key];
      sub.topics.forEach((t) => t.videos.forEach((v) => {
        if (w[v.no] === 'baslangic') return;
        toplamIs += workDk(v.dk);
        if (w[v.no]) yapilanIs += workDk(v.dk);
      }));
    });

    const beklenen = toplamIs * (elapsed / total);
    const farkDk = yapilanIs - beklenen;
    const gunluk = Math.max(60, cfg.dailyMinutes - cfg.reserveMinutes);
    return {
      yapilanIs, beklenen, farkDk,
      farkGun: farkDk / gunluk,
      pct: toplamIs ? yapilanIs / toplamIs : 0,
      beklenenPct: toplamIs ? beklenen / toplamIs : 0,
    };
  }

  return { build, studyDays, restDays, pace, denemeFazi, watchDk, workDk };
})();

/* P94 puan tahmini.
   Formul, ÖSYM net-puan tablolarina dogrusal regresyonla oturtuldu:
   P94 ≈ 54.775 + 0.3162*GY_net + 0.4772*GK_net
   GK'da 1 net, GY'deki 1 netin ~1.5 kati puan getirir. */
const Score = (() => {
  const S = () => Store.data.scoring;

  function net(dogru, yanlis) {
    return Math.max(0, (dogru || 0) - (yanlis || 0) / 4);
  }
  function fromNets(gy, gk) {
    const s = S();
    return s.base + s.gyPerNet * gy + s.gkPerNet * gk;
  }
  const GY = ['turkce', 'matematik'];
  const GK = ['tarih', 'cografya', 'vatandaslik', 'guncel'];

  function evaluate(nets) {
    const gy = GY.reduce((a, k) => a + (nets[k] || 0), 0);
    const gk = GK.reduce((a, k) => a + (nets[k] || 0), 0);
    return { gy, gk, toplam: gy + gk, puan: fromNets(gy, gk) };
  }

  function hedef() {
    const nets = {};
    Store.data.subjects.forEach((s) => { nets[s.key] = s.hedefNet; });
    nets.guncel = S().guncelHedefNet;
    return { nets, ...evaluate(nets) };
  }

  /** 1 net kac puan getirir - hangi derse yatirim daha karli */
  function netDegeri(key) {
    return GY.includes(key) ? S().gyPerNet : S().gkPerNet;
  }

  return { net, fromNets, evaluate, hedef, netDegeri, GY, GK };
})();
