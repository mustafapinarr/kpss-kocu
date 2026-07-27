/* Arayuz */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (t) => String(t == null ? '' : t)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
};

const KIND_ETIKET = {
  tekrar: ['TEKRAR', '#f59e0b'],
  kart: ['BİLGİ KARTI', '#22d3ee'],
  sorukart: ['SORU KARTI', '#a855f7'],
  intro: ['GİRİŞ', '#64708c'],
};

let PLAN = null;
let TODAY = Dates.today();

/* Uzun listeler (70 gunluk plan, 352 video) telefonu yavaslatmasin diye
   accordion icerikleri ilk acilista uretilir. */
const LAZY = {};

function lazyFill(det) {
  const key = det && det.dataset.k;
  if (!key || det.dataset.filled || !LAZY[key]) return;
  det.querySelector('.inner').innerHTML = LAZY[key]();
  det.dataset.filled = '1';
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('on'), 2200);
}

const subOf = (k) => Store.subject(k);
const subName = (k) => (k === 'guncel' ? 'Güncel Bilgiler' : subOf(k) ? subOf(k).name : k);
const subColor = (k) => (k === 'guncel' ? '#eab308' : subOf(k) ? subOf(k).color : '#64708c');

/* ============================ GERİ SAYIM ============================ */

function tickCountdown() {
  const cfg = Store.config;
  const [hh, mm] = (cfg.examTime || '10:15').split(':').map(Number);
  const exam = Dates.parse(cfg.examDate);
  exam.setHours(hh, mm, 0, 0);
  const diff = Math.max(0, exam - new Date());

  const g = Math.floor(diff / 86400000);
  const s = Math.floor(diff / 3600000) % 24;
  const d = Math.floor(diff / 60000) % 60;
  const sn = Math.floor(diff / 1000) % 60;
  const vals = [g, s, d, sn];
  $$('#countdown b').forEach((b, i) => { b.textContent = vals[i]; });

  $('#exam-date').textContent =
    `${Dates.fmtLong(cfg.examDate)} · saat ${cfg.examTime || '10:15'}`;

  const kb = Dates.diff(TODAY, cfg.konuBitis);
  const box = $('#konu-countdown');
  if (kb >= 0) {
    box.innerHTML = `Konuların bitmesine <b>${kb} gün</b> · ardından
      <b>${Dates.diff(cfg.konuBitis, cfg.examDate)} gün</b> deneme + full tekrar`;
  } else {
    box.innerHTML = `<b>DENEME &amp; TEKRAR FAZI</b> — yeni konu yok, sadece deneme ve hata analizi`;
  }
}

/* ============================ BUGÜN ============================ */

function renderUyari() {
  const st = PLAN.stats;
  const box = $('#uyari-alani');
  if (st.fits) { box.innerHTML = ''; return; }

  const eksikSaat = (st.eksikDk / 60).toFixed(1);
  const gerekli = Math.ceil(st.neededDaily);
  const hizli = Store.config.speed < 1.25;
  box.innerHTML = `
    <div class="card" style="border-color:rgba(239,68,68,.4);background:rgba(239,68,68,.09)">
      <div class="card-h"><h3 style="color:#fca5a5">Program sığmıyor</h3>
        <span class="pill bad">${eksikSaat} saat açık</span></div>
      <div class="sub">Mevcut ayarlarla konular ${Dates.fmt(Store.config.konuBitis)} tarihine kadar bitmiyor.
      Günlük <b>${fmtDk(gerekli)}</b> gerekiyor, ayarlı süre <b>${fmtDk(st.budget)}</b>.</div>
      <div class="hr"></div>
      <div class="sub"><b>Çözüm önerileri:</b><br>
      ${hizli ? '• Video hızını 1.25x yap — bu tek başına ~%20 zaman kazandırır.<br>' : ''}
      • Günlük süreyi ${fmtDk(gerekli + 15)} seviyesine çıkar.<br>
      • Ya da soru çözme oranını 0.6x'e düşür (konuyu bitir, soruyu deneme fazına kaydır).</div>
    </div>`;
}

function renderBugunOzet() {
  const pace = Scheduler.pace(TODAY);
  const streak = Store.streak();
  const bugun = PLAN.byDate[TODAY];
  const cfg = Store.config;

  let paceTxt, paceCls;
  const fg = pace.farkGun;
  if (fg >= 0.4) { paceTxt = `${fg.toFixed(1)} gün önde`; paceCls = 'ok'; }
  else if (fg > -0.4) { paceTxt = 'Tam planda'; paceCls = 'ok'; }
  else if (fg > -2) { paceTxt = `${Math.abs(fg).toFixed(1)} gün geride`; paceCls = 'warn'; }
  else { paceTxt = `${Math.abs(fg).toFixed(1)} gün geride`; paceCls = 'bad'; }

  const toplamPct = Math.round(pace.pct * 100);
  const r = 44, c = 2 * Math.PI * r;

  $('#bugun-ozet').innerHTML = `
    <div class="card-h">
      <div><h3>${Dates.fmtLong(TODAY)}</h3>
        <div class="sub2">${bugun ? (bugun.kind === 'deneme' ? 'Deneme ve tekrar günü' : 'Konu günü') : 'İzin günü'}</div>
      </div>
      <span class="pill ${paceCls}">${paceTxt}</span>
    </div>
    <div style="display:flex;gap:16px;align-items:center">
      <svg class="ring" width="104" height="104" viewBox="0 0 104 104">
        <circle class="bgc" cx="52" cy="52" r="${r}"/>
        <circle class="fg" cx="52" cy="52" r="${r}" stroke-dasharray="${c}"
          stroke-dashoffset="${c * (1 - pace.pct)}" transform="rotate(-90 52 52)"/>
        <text x="52" y="50" text-anchor="middle" fill="#fff" font-size="21" font-weight="700">${toplamPct}%</text>
        <text x="52" y="66" text-anchor="middle" fill="#93a0bd" font-size="9.5">konu bitti</text>
      </svg>
      <div style="flex:1">
        <div class="stat-row" style="margin-bottom:8px">
          <div class="stat"><b>${streak}</b><span>gün seri</span></div>
          <div class="stat"><b>${bugun ? fmtDk(bugun.dk) : '—'}</b><span>bugünün yükü</span></div>
        </div>
        <div class="stat-row">
          <div class="stat"><b>${fmtDk(cfg.dailyMinutes)}</b><span>hedef süre</span></div>
          <div class="stat"><b>${PLAN.stats.studyDayCount}</b><span>kalan çalışma günü</span></div>
        </div>
      </div>
    </div>`;
}

function taskRow(day, it) {
  const done = it.type === 'video'
    ? Store.isWatched(it.subject, it.no)
    : Store.task(day.date, it.id);

  const col = it.subject ? subColor(it.subject) : '#8b93a7';
  let title = '', meta = '', right = '';

  if (it.type === 'video') {
    const et = KIND_ETIKET[it.kind];
    title = esc(it.title);
    meta = `<span class="tag" style="background:${col}22;color:${col}">${esc(subOf(it.subject).short)}</span>
      <span class="badge-dk">${it.dk} dk · ${esc(it.topic)}</span>
      ${et ? `<span class="tag" style="background:${et[1]}22;color:${et[1]}">${et[0]}</span>` : ''}`;
    const url = `https://www.youtube.com/watch?v=${it.id}&list=${subOf(it.subject).playlistId}`;
    right = `<a class="play" href="${url}" target="_blank" rel="noopener">${ICON.play}</a>`;
  } else if (it.type === 'soru') {
    title = `${subName(it.subject)} soru bankası — ~${it.soru} soru`;
    meta = `<span class="tag" style="background:${col}22;color:${col}">SORU</span>
      <span class="badge-dk">${it.dk} dk · ${esc(it.konular.slice(0, 2).join(', '))}</span>`;
  } else if (it.type === 'tekrar') {
    title = `Tekrar: ${esc(it.topic)}`;
    meta = `<span class="tag" style="background:${col}22;color:${col}">${esc(subOf(it.subject).short)}</span>
      <span class="badge-dk">${it.gap}. gün tekrarı · ${it.dk} dk</span>`;
  } else if (it.type === 'guncel') {
    title = 'Güncel bilgiler — gündem taraması';
    meta = `<span class="tag" style="background:#eab30822;color:#eab308">GÜNCEL</span>
      <span class="badge-dk">${it.dk} dk · ödüller, atamalar, spor, ülke/başkent gündemi</span>`;
  } else {
    title = esc(it.label);
    meta = `<span class="badge-dk">${it.dk ? it.dk + ' dk' : ''}</span>`;
  }

  return `<div class="task ${done ? 'done' : ''}">
    <button class="chk ${done ? 'on' : ''}" data-date="${day.date}"
      data-kind="${it.type}" data-sub="${it.subject || ''}" data-no="${it.no || ''}"
      data-id="${esc(it.id || '')}">${ICON.check}</button>
    <div class="t-body"><div class="t-title">${title}</div>
      <div class="t-meta">${meta}</div>
      ${it.note ? `<div class="t-note">${esc(it.note)}</div>` : ''}
    </div>${right}</div>`;
}

function renderBugunGorevler() {
  const day = PLAN.byDate[TODAY];
  const box = $('#bugun-gorevler');
  if (!day || !day.items.length) {
    box.innerHTML = `<div class="card-h"><h3>Bugünün planı</h3></div>
      <div class="empty">Bugün için görev yok. Konular bitmiş olabilir — Plan sekmesindeki deneme fazına bak.</div>`;
    return;
  }

  const dagilim = {};
  day.items.forEach((it) => {
    const k = it.subject || (it.type === 'guncel' ? 'guncel' : 'diger');
    dagilim[k] = (dagilim[k] || 0) + it.dk;
  });
  const chips = Object.entries(dagilim).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
    `<span class="pill" style="background:${subColor(k)}1f;color:${subColor(k)}">${esc(subName(k))} ${fmtDk(v)}</span>`).join(' ');

  const bitti = day.items.filter((it) => it.type === 'video'
    ? Store.isWatched(it.subject, it.no) : Store.task(day.date, it.id)).length;

  box.innerHTML = `
    <div class="card-h"><h3>Bugünün planı</h3>
      <span class="pill ${bitti === day.items.length ? 'ok' : 'acc'}">${bitti}/${day.items.length}</span></div>
    <div class="bar thin" style="margin-bottom:10px"><i style="width:${100 * bitti / day.items.length}%;
      background:linear-gradient(90deg,#6366f1,#22d3ee)"></i></div>
    <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:4px">${chips}</div>
    <div>${day.items.map((it) => taskRow(day, it)).join('')}</div>`;
}

function renderTekrarBorc() {
  const box = $('#tekrar-borc');
  const borc = PLAN.tekrarBorc.slice(0, 6);
  if (!borc.length) { box.style.display = 'none'; return; }
  box.style.display = '';
  box.innerHTML = `<div class="card-h"><h3>Gecikmiş tekrarlar</h3>
      <span class="pill warn">${PLAN.tekrarBorc.length}</span></div>
    <div class="sub" style="margin-bottom:6px">Aralıklı tekrar puanın en sessiz kaynağı. Günde 2-3 tanesini kapat, birikmesin.</div>
    ${borc.map((t) => `<div class="task">
      <button class="chk" data-date="${t.dueDate}" data-kind="tekrar" data-id="${esc(t.id)}">${ICON.check}</button>
      <div class="t-body"><div class="t-title">${esc(t.topic)}</div>
      <div class="t-meta"><span class="tag" style="background:${subColor(t.subject)}22;color:${subColor(t.subject)}">${esc(subOf(t.subject).short)}</span>
      <span class="badge-dk">${Dates.fmt(t.dueDate)} · ${t.gap}. gün tekrarı</span></div></div></div>`).join('')}`;
}

function renderIlerlemeOzet() {
  const rows = Store.data.subjects.map((s) => {
    const p = Store.progress(s.key);
    const kalanDk = Scheduler.watchDk(p.totalDk - p.doneDk);
    return `<div class="dersrow">
      <div class="top"><i class="dot" style="background:${s.color}"></i>
        <span class="nm">${esc(s.name)}</span>
        <span class="pc">${p.done}/${p.total} video · ${Math.round(p.pct * 100)}%</span></div>
      <div class="bar"><i style="width:${p.pct * 100}%;background:${s.color}"></i></div>
      <div class="sub2" style="margin-top:4px">Kalan ${fmtDk(kalanDk)} video · sınavda ${s.soru} soru · hedef ${s.hedefNet} net</div>
    </div>`;
  }).join('');
  $('#ilerleme-ozet').innerHTML = `<div class="card-h"><h3>Genel ilerleme</h3></div>${rows}`;
}

/* ============================ PLAN ============================ */

function renderPlan() {
  const st = PLAN.stats;
  const cfg = Store.config;

  $('#plan-pill').textContent = st.fits
    ? `%${Math.round(st.doluluk * 100)} doluluk` : 'yeniden ayarla';

  $('#plan-ozet').innerHTML = `
    Bugünden <b>${Dates.fmt(cfg.konuBitis)}</b> tarihine kadar <b>${st.studyDayCount} çalışma günü</b> var
    (haftanın ${Dates.GUN[cfg.restDay] || '—'} günü deneme/izin).
    Kalan konu yükü <b>${fmtDk(st.totalWork)}</b> (${cfg.speed}x hız, ${cfg.soruRatio}x soru payı dahil),
    kapasite <b>${fmtDk(st.capacity)}</b>. Günlük ortalama gereken: <b>${fmtDk(st.neededDaily)}</b>.
    <br><br>Bu plan her açılışta yeniden hesaplanır — bir gün kaçırsan kalan günlere otomatik dağıtılır.`;

  // faz ozeti: haftalik yuk
  const haftalar = {};
  PLAN.days.forEach((d) => {
    const wk = haftaBasi(d.date);
    (haftalar[wk] || (haftalar[wk] = [])).push(d);
  });
  const fazRows = Object.entries(haftalar).map(([wk, ds], i) => {
    const dk = ds.reduce((a, d) => a + d.dk, 0);
    const dersler = {};
    ds.forEach((d) => d.items.forEach((it) => {
      if (it.type === 'video') dersler[it.subject] = (dersler[it.subject] || 0) + it.dk;
    }));
    const top = Object.entries(dersler).sort((a, b) => b[1] - a[1]);
    return `<div class="dersrow">
      <div class="top"><span class="nm">${i + 1}. hafta · ${Dates.fmt(wk)} – ${Dates.fmt(ds[ds.length - 1].date)}</span>
        <span class="pc">${fmtDk(dk)}</span></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">${top.map(([k, v]) =>
      `<span class="pill" style="background:${subColor(k)}1f;color:${subColor(k)}">${esc(subOf(k).short)} ${fmtDk(v)}</span>`).join('')}</div>
    </div>`;
  }).join('');
  $('#faz-ozet').innerHTML = `<div class="card-h"><h3>Haftalık yük dağılımı</h3></div>${fazRows}
    <div class="hr"></div>${takvimHtml()}`;

  // gun gun plan (icerik ilk acilista uretilir)
  const gunBlok = (d) => `
    <div style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;
        padding:7px 0;border-bottom:1px solid var(--line);margin-bottom:2px">
        <b style="font-size:13px">${Dates.fmtShort(d.date)}${d.date === TODAY ? ' · BUGÜN' : ''}</b>
        <span class="sub2">${d.kind === 'deneme' ? 'DENEME GÜNÜ · ' : ''}${fmtDk(d.dk)}</span>
      </div>
      ${d.items.map((it) => taskRow(d, it)).join('') || '<div class="empty">—</div>'}
    </div>`;

  $('#plan-liste').innerHTML = Object.entries(haftalar).map(([wk, ds], i) => {
    const dk = ds.reduce((a, d) => a + d.dk, 0);
    const key = `w:${i}`;
    LAZY[key] = () => ds.map(gunBlok).join('');
    const acik = i === 0;
    return `<details class="acc" data-k="${key}" ${acik ? 'open data-filled="1"' : ''}>
      <summary>${i + 1}. hafta — ${Dates.fmt(wk)} / ${Dates.fmt(ds[ds.length - 1].date)}
        <span class="sub2">${fmtDk(dk)}</span>${ICON.chev}</summary>
      <div class="inner">${acik ? LAZY[key]() : ''}</div></details>`;
  }).join('');

  // deneme fazi
  const df = PLAN.denemeFazi;
  $('#deneme-fazi').innerHTML = `<div class="card-h"><h3>Son ${df.length} gün: deneme + full tekrar</h3>
      <span class="pill acc">${Dates.fmt(df[0].date)} → ${Dates.fmt(df[df.length - 1].date)}</span></div>
    <div class="sub" style="margin-bottom:8px">Bu fazda yeni konu yok. Amaç: hız, dayanıklılık ve hata avı.
      Toplam <b>${df.filter((d) => d.items.some((i) => i.label.includes('TAM DENEME'))).length} tam deneme</b>.</div>
    ${df.map((d) => `<div class="dersrow">
      <div class="top"><span class="nm">${Dates.fmtShort(d.date)}</span>
        <span class="pc">sınava ${d.kalan} gün · ${fmtDk(d.dk)}</span></div>
      <div class="sub2">${d.items.map((i) => '• ' + esc(i.label)).join('<br>')}</div></div>`).join('')}`;

  $('#taktikler').innerHTML = taktiklerHtml();
}

function haftaBasi(iso) {
  const dow = Dates.dow(iso);
  return Dates.add(iso, -((dow + 6) % 7));
}

function takvimHtml() {
  const cfg = Store.config;
  const cells = [];
  let d = haftaBasi(TODAY);
  const son = cfg.examDate;
  while (Dates.diff(d, son) >= 0) {
    const gecmis = Dates.diff(d, TODAY) > 0;
    let cls = 'c', bg = '';
    if (d === cfg.examDate) cls += ' exam';
    else if (gecmis) bg = 'background:rgba(255,255,255,.03);color:#3f4a63';
    else if (Dates.diff(cfg.konuBitis, d) > 0) bg = 'background:rgba(239,68,68,.18);color:#fca5a5';
    else if (Dates.dow(d) === cfg.restDay) bg = 'background:rgba(245,158,11,.18);color:#fcd34d';
    else bg = 'background:rgba(99,102,241,.2);color:#c7d2fe';
    if (d === TODAY) cls += ' today';
    cells.push(`<div class="${cls}" style="${bg}">${Dates.parse(d).getDate()}</div>`);
    d = Dates.add(d, 1);
  }
  return `<div class="sub" style="margin-bottom:6px">Takvim</div>
    <div class="cal">${Dates.GUN_KISA.slice(1).concat(Dates.GUN_KISA[0])
      .map((g) => `<div class="hd">${g}</div>`).join('')}${cells.join('')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
      <span class="pill acc">konu günü</span>
      <span class="pill warn">deneme / izin</span>
      <span class="pill bad">deneme fazı</span></div>`;
}

function taktiklerHtml() {
  const h = Score.hedef();
  return `<div class="card-h"><h3>80+ için taktikler</h3></div>
  <ul class="tips">
    <li><b>Genel Kültür neti, Genel Yetenek netinden 1.5 kat değerli.</b> Puan formülünde GY neti 0.32,
      GK neti 0.48 puan getiriyor. Yani Vatandaşlık ve Coğrafya'da yapılan 1 net, Matematik'te yapılan
      1.5 nete bedel. Zaman sıkışırsa GK'yı asla feda etme.</li>
    <li><b>Vatandaşlık sınavın en kârlı dersi.</b> Sadece ${fmtDk(subOf('vatandaslik').totalDk)} video ve
      9 soru; 7-8 neti garantiye almak birkaç haftalık iş. O yüzden programda ilk sırada bitiyor.</li>
    <li><b>4 yanlış 1 doğruyu siler.</b> Emin olmadığın soruda iki şık eleyebiliyorsan işaretle,
      hiçbir fikrin yoksa boş bırak. Deneme çözerken bu refleksi kazanmak tek başına 3-4 net kazandırır.</li>
    <li><b>Paragraf her gün.</b> 30 Türkçe sorusunun büyük kısmı paragraf ve sözel mantık; bunlar bilgi değil
      alışkanlık işidir. Günde 10-15 paragraf, iki ay sonra hız olarak geri döner.</li>
    <li><b>Matematikte panik yok.</b> Türev, integral, logaritma çıkmıyor. Temel kavramlar, problemler,
      sayısal mantık ve grafik yorumlama toplam 30 sorunun neredeyse tamamı.</li>
    <li><b>Tarihte ağırlık merkezi son 100 yıl.</b> Kurtuluş Savaşı, Atatürk İlke ve İnkılapları,
      Cumhuriyet dönemi blokları 27 sorunun yaklaşık yarısını veriyor. Bu bloklar iki kez tekrar edilmeli.</li>
    <li><b>Coğrafyayı harita ile çalış.</b> Yanında dilsiz Türkiye haritası olmadan izlenen coğrafya videosu
      yarım verim. Dağ, ova, akarsu ve maden sorularının çoğu harita bilgisiyle çözülüyor.</li>
    <li><b>Hata defteri şart.</b> Yanlış yapılan her soru, konusuyla birlikte deftere yazılır ve
      haftada bir yeniden çözülür. Aynı hatayı ikinci kez yapmamak, yeni konu öğrenmekten daha hızlı puan getirir.</li>
    <li><b>Denemeyi sınav gibi çöz.</b> 120 soru, 130 dakika, tek oturuş, telefon başka odada.
      Parça parça çözülen deneme, zaman yönetimini ölçmediği için işe yaramaz.</li>
    <li><b>Başvuruyu kaçırma:</b> 27 Ağustos – 8 Eylül 2026 (geç başvuru 15-16 Eylül).
      Bu tarihler dışında sınava girmek mümkün değil.</li>
    <li><b>Hedef net karnesi (${h.puan.toFixed(0)} puan):</b>
      Türkçe ${h.nets.turkce}, Matematik ${h.nets.matematik}, Tarih ${h.nets.tarih},
      Coğrafya ${h.nets.cografya}, Vatandaşlık ${h.nets.vatandaslik}, Güncel ${h.nets.guncel}
      → toplam ${h.toplam} net. 80 puan için ~65 net yeterli, buradaki karne payla birlikte hesaplandı.</li>
  </ul>`;
}

/* ============================ DERSLER ============================ */

function renderDersler() {
  $('#ders-ozet').innerHTML = Store.data.subjects.map((s) => {
    const p = Store.progress(s.key);
    return `<div class="dersrow">
      <div class="top"><i class="dot" style="background:${s.color}"></i>
        <span class="nm">${esc(s.name)}</span><span class="pc">${Math.round(p.pct * 100)}%</span></div>
      <div class="bar"><i style="width:${p.pct * 100}%;background:${s.color}"></i></div></div>`;
  }).join('');

  $('#ders-liste').innerHTML = Store.data.subjects.map((s) => {
    const p = Store.progress(s.key);

    LAZY[`s:${s.key}`] = () => {
      const topics = s.topics.map((t, ti) => {
        const tw = t.videos.filter((v) => Store.isWatched(s.key, v.no)).length;
        const tam = tw === t.videos.length;
        const tkey = `t:${s.key}:${ti}`;
        LAZY[tkey] = () => t.videos.map((v) => {
          const w = Store.isWatched(s.key, v.no);
          const et = KIND_ETIKET[v.kind];
          return `<div class="task ${w ? 'done' : ''}">
            <button class="chk ${w ? 'on' : ''}" data-kind="video" data-sub="${s.key}" data-no="${v.no}">${ICON.check}</button>
            <div class="t-body"><div class="t-title">${esc(v.title)}</div>
              <div class="t-meta"><span class="badge-dk">#${v.no} · ${Math.round(Scheduler.watchDk(v.dk))} dk</span>
              ${et ? `<span class="tag" style="background:${et[1]}22;color:${et[1]}">${et[0]}</span>` : ''}</div>
              ${v.note ? `<div class="t-note">${esc(v.note)}</div>` : ''}</div>
            <a class="play" href="https://www.youtube.com/watch?v=${v.id}&list=${s.playlistId}"
              target="_blank" rel="noopener">${ICON.play}</a></div>`;
        }).join('');

        return `<details class="acc" data-k="${tkey}" style="background:rgba(0,0,0,.18)">
          <summary>
            <button class="chk ${tam ? 'on' : ''}" data-kind="topic" data-sub="${s.key}"
              data-ti="${ti}" style="width:22px;height:22px">${ICON.check}</button>
            <span style="flex:1">${esc(t.name)}</span>
            <span class="sub2">${tw}/${t.videos.length} · ${fmtDk(Scheduler.watchDk(t.dk))}</span>${ICON.chev}
          </summary><div class="inner"></div></details>`;
      }).join('');

      return `<div class="sub" style="margin-bottom:10px">${esc(s.author)} · ${s.videoCount} video ·
          ${fmtDk(Scheduler.watchDk(s.totalDk))}<br>
          <span style="color:#fcd34d">${esc(s.kitapNot)}</span></div>
        <a class="btn sm" href="https://www.youtube.com/playlist?list=${s.playlistId}"
          target="_blank" rel="noopener">Playlist'i YouTube'da aç</a>
        <div class="hr"></div>${topics}`;
    };

    return `<details class="acc" data-k="s:${s.key}">
      <summary><i class="dot" style="background:${s.color}"></i>
        <span style="flex:1">${esc(s.name)}</span>
        <span class="sub2">${p.done}/${p.total}</span>${ICON.chev}</summary>
      <div class="inner"></div></details>`;
  }).join('');
}

/* ============================ DENEME ============================ */

const DN_KEYS = () => [...Store.data.subjects.map((s) => s.key), 'guncel'];

function dnSoru(k) {
  return k === 'guncel' ? Store.data.scoring.guncelSoru : subOf(k).soru;
}

function renderDenemeForm() {
  if (!$('#dn-date').value) $('#dn-date').value = TODAY;
  $('#dn-grid').innerHTML = `
    <div class="hd" style="text-align:left">Ders</div><div class="hd">Doğru</div><div class="hd">Yanlış</div><div class="hd">Net</div>
    ${DN_KEYS().map((k) => `
      <div class="lb"><i class="dot" style="background:${subColor(k)}"></i>${esc(subName(k))}
        <span class="sub2">${dnSoru(k)}</span></div>
      <input type="number" min="0" max="${dnSoru(k)}" data-dn="d" data-k="${k}" inputmode="numeric">
      <input type="number" min="0" max="${dnSoru(k)}" data-dn="y" data-k="${k}" inputmode="numeric">
      <div class="nt" data-nt="${k}">0</div>`).join('')}`;
  $$('#dn-grid input').forEach((i) => i.addEventListener('input', dnHesapla));
  dnHesapla();
}

function dnOku() {
  const nets = {}, raw = {};
  DN_KEYS().forEach((k) => {
    const d = +($(`#dn-grid input[data-dn=d][data-k=${k}]`).value || 0);
    const y = +($(`#dn-grid input[data-dn=y][data-k=${k}]`).value || 0);
    raw[k] = { d, y };
    nets[k] = Score.net(d, y);
  });
  return { nets, raw };
}

function dnHesapla() {
  const { nets } = dnOku();
  DN_KEYS().forEach((k) => { $(`[data-nt="${k}"]`).textContent = nets[k].toFixed(2).replace(/\.00$/, ''); });
  const r = Score.evaluate(nets);
  const bos = r.toplam <= 0;
  const fark = r.puan - 80;
  $('#dn-sonuc').innerHTML = `
    <div class="stat"><b>${r.gy.toFixed(1)}</b><span>GY net</span></div>
    <div class="stat"><b>${r.gk.toFixed(1)}</b><span>GK net</span></div>
    <div class="stat"><b>${r.toplam.toFixed(1)}</b><span>toplam net</span></div>
    <div class="stat" style="background:${bos ? '' : fark >= 0 ? 'rgba(34,197,94,.16)' : 'rgba(245,158,11,.14)'}">
      <b>${bos ? '—' : r.puan.toFixed(1)}</b><span>tahmini P94</span></div>`;
}

function renderPuanOzet() {
  const h = Score.hedef();
  const dn = Store.state.denemeler.filter((x) => x.type === 'tam');
  const son = dn[0];
  const en = dn.reduce((a, x) => (!a || x.puan > a.puan ? x : a), null);

  $('#puan-ozet').innerHTML = `
    <div class="card-h"><h3>Puan durumu</h3><span class="pill acc">hedef 80+</span></div>
    <div class="stat-row" style="margin-bottom:10px">
      <div class="stat"><b>${son ? son.puan.toFixed(1) : '—'}</b><span>son deneme</span></div>
      <div class="stat"><b>${en ? en.puan.toFixed(1) : '—'}</b><span>en iyi</span></div>
      <div class="stat"><b>${dn.length}</b><span>tam deneme</span></div>
    </div>
    <div class="sub" style="margin-bottom:6px">Hedef net karnesi — toplam ${h.toplam} net ≈ <b>${h.puan.toFixed(1)} puan</b></div>
    ${DN_KEYS().map((k) => {
      const hedef = h.nets[k];
      const sonNet = son ? (son.nets[k] || 0) : 0;
      const pct = hedef ? Math.min(1, sonNet / hedef) : 0;
      return `<div class="dersrow"><div class="top">
        <i class="dot" style="background:${subColor(k)}"></i>
        <span class="nm">${esc(subName(k))}</span>
        <span class="pc">${son ? sonNet.toFixed(1) : '–'} / ${hedef} net</span></div>
        <div class="bar thin"><i style="width:${pct * 100}%;background:${subColor(k)}"></i></div></div>`;
    }).join('')}
    <div class="hr"></div>
    <div class="sub2">Puan tahmini, ÖSYM'nin yayımlanmış net–puan tablolarına oturtulmuş
      doğrusal yaklaşımdır (P94 ≈ 54.8 + 0.32×GY + 0.48×GK). Gerçek puan standart sapmaya göre ±2 puan sapabilir.</div>`;
}

function renderDenemeGrafik() {
  const dn = [...Store.state.denemeler].filter((x) => x.type === 'tam').reverse();
  const box = $('#deneme-grafik');
  if (dn.length < 2) {
    box.innerHTML = `<div class="card-h"><h3>Puan gelişimi</h3></div>
      <div class="empty">En az 2 tam deneme girince grafik burada çıkacak.</div>`;
    return;
  }
  const W = 320, H = 140, pad = 24;
  const min = Math.min(60, ...dn.map((x) => x.puan)) - 2;
  const max = Math.max(90, ...dn.map((x) => x.puan)) + 2;
  const X = (i) => pad + (W - pad * 2) * (dn.length === 1 ? .5 : i / (dn.length - 1));
  const Y = (v) => H - pad - (H - pad * 2) * ((v - min) / (max - min));
  const pts = dn.map((x, i) => `${X(i)},${Y(x.puan)}`).join(' ');
  box.innerHTML = `<div class="card-h"><h3>Puan gelişimi</h3>
      <span class="pill ${dn[dn.length - 1].puan >= 80 ? 'ok' : 'warn'}">${dn[dn.length - 1].puan.toFixed(1)}</span></div>
    <svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <line x1="${pad}" x2="${W - pad}" y1="${Y(80)}" y2="${Y(80)}" stroke="#22c55e" stroke-dasharray="4 4" stroke-width="1"/>
      <text x="${W - pad}" y="${Y(80) - 4}" fill="#22c55e" font-size="9" text-anchor="end">80 hedef</text>
      <polyline points="${pts}" fill="none" stroke="url(#rg)" stroke-width="2.5" stroke-linejoin="round"/>
      ${dn.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.puan)}" r="3.5" fill="#22d3ee"/>`).join('')}
    </svg>`;
}

function renderDenemeListe() {
  const dn = Store.state.denemeler;
  const box = $('#deneme-liste');
  if (!dn.length) {
    box.innerHTML = `<div class="card-h"><h3>Deneme geçmişi</h3></div>
      <div class="empty">Henüz deneme kaydı yok.</div>`;
    return;
  }
  box.innerHTML = `<div class="card-h"><h3>Deneme geçmişi</h3><span class="pill">${dn.length}</span></div>
    ${dn.map((x) => `<div class="dersrow"><div class="top">
      <span class="nm">${Dates.fmtShort(x.date)}
        <span class="tag" style="background:#6366f122;color:#c7d2fe">${x.type === 'tam' ? 'TAM' : 'BRANŞ'}</span></span>
      <span class="pc">${x.type === 'tam' ? x.puan.toFixed(1) + ' puan · ' : ''}${x.toplam.toFixed(1)} net</span>
      <button class="btn sm dang" data-del-dn="${x.id}" style="margin-left:8px">sil</button></div>
      <div class="sub2">${DN_KEYS().filter((k) => x.nets[k]).map((k) =>
      `${esc(subOf(k) ? subOf(k).short : 'GÜN')} ${x.nets[k].toFixed(1)}`).join(' · ')}
      ${x.note ? '<br>' + esc(x.note) : ''}</div></div>`).join('')}`;
}

function renderHataDefteri() {
  const hs = Store.state.hatalar;
  $('#hata-defteri').innerHTML = `<div class="card-h"><h3>Hata defteri</h3>
      <span class="pill ${hs.length ? 'warn' : ''}">${hs.length}</span></div>
    <div class="sub" style="margin-bottom:10px">Yanlış yapılan her soruyu konusuyla yaz. Haftada bir bu listeyi baştan çöz.</div>
    <div style="display:flex;gap:7px;margin-bottom:8px">
      <select id="ht-sub" style="flex:0 0 130px">${DN_KEYS().map((k) =>
      `<option value="${k}">${esc(subName(k))}</option>`).join('')}</select>
      <input id="ht-text" placeholder="Konu / hatanın sebebi" style="flex:1">
      <button class="btn sm pri" id="ht-add">Ekle</button></div>
    ${hs.length ? hs.map((x) => `<div class="task">
      <div class="t-body"><div class="t-title">${esc(x.text)}</div>
        <div class="t-meta"><span class="tag" style="background:${subColor(x.subject)}22;color:${subColor(x.subject)}">${esc(subName(x.subject))}</span>
        <span class="badge-dk">${Dates.fmt(x.date)}</span></div></div>
      <button class="btn sm dang" data-del-ht="${x.id}">sil</button></div>`).join('')
      : '<div class="empty">Henüz kayıt yok.</div>'}`;
}

/* ============================ AYARLAR ============================ */

function renderAyarlar() {
  const c = Store.config;
  $('#cf-daily').value = c.dailyMinutes;
  $('#cf-reserve').value = c.reserveMinutes;
  $('#cf-speed').value = String(c.speed);
  $('#cf-ratio').value = String(c.soruRatio);
  $('#cf-rest').value = String(c.restDay);
  $('#cf-konubitis').value = c.konuBitis;

  $('#cf-ilerleme').innerHTML = Store.data.subjects.map((s) => {
    const p = Store.progress(s.key);
    return `<label class="fld"><span><i class="dot" style="background:${s.color};display:inline-block;margin-right:6px"></i>
      ${esc(s.name)} — şu an ${p.done}/${p.total} video izlendi</span>
      <input type="number" min="0" max="${p.total}" value="${p.done}" data-seek="${s.key}"></label>`;
  }).join('') + '<button class="btn full" id="cf-seek">İlerlemeyi uygula</button>';

  const d = Store.data.meta;
  $('#kaynak-bilgi').innerHTML = `<div class="card-h"><h3>Kaynaklar ve tarihler</h3></div>
    <ul class="tips">
      <li>Sınav: <b>${Dates.fmtLong(d.examDate)}</b>, saat ${c.examTime}</li>
      <li>Başvuru: <b>${Dates.fmt(d.basvuru.start)} – ${Dates.fmt(d.basvuru.end)} 2026</b>
        (geç başvuru ${Dates.fmt(d.basvuru.gec)})</li>
      <li>Sonuç: ${Dates.fmtLong(d.sonuc)}</li>
      <li>Soru dağılımı: Türkçe 30, Matematik 30, Tarih 27, Coğrafya 18, Vatandaşlık 9, Güncel 6
        — toplam 120 soru / 130 dakika</li>
      ${Store.data.subjects.map((s) => `<li>${esc(s.name)}: ${esc(s.author)} ·
        ${s.videoCount} video · ${fmtDk(s.totalDk)}</li>`).join('')}
    </ul>
    <div class="sub2" style="margin-top:8px">Veri ${d.generatedAt.slice(0, 10)} tarihinde playlist'lerden çekildi.
      Playlist'e video eklenirse <code>tools/fetch_playlists.py</code> ve
      <code>tools/build_plan.py</code> yeniden çalıştırılır.</div>`;
}

/* ============================ OLAYLAR ============================ */

function rerender() {
  // acik bolumler ve kaydirma konumu korunur, yoksa her tikta liste kapaniyor
  const acik = $$('details.acc[open]').map((d) => d.dataset.k).filter(Boolean);
  const sy = window.scrollY;

  TODAY = Dates.today();
  PLAN = Scheduler.build(TODAY);
  renderUyari();
  renderBugunOzet();
  renderBugunGorevler();
  renderTekrarBorc();
  renderIlerlemeOzet();
  renderPlan();
  renderDersler();
  renderPuanOzet();
  renderDenemeGrafik();
  renderDenemeListe();
  renderHataDefteri();
  renderAyarlar();
  tickCountdown();

  acik.forEach((k) => {
    const d = document.querySelector(`details.acc[data-k="${k}"]`);
    if (!d) return;
    d.open = true;
    lazyFill(d);
  });
  window.scrollTo(0, sy);
}

document.addEventListener('click', (e) => {
  const chk = e.target.closest('.chk');
  if (chk) {
    e.preventDefault();
    const k = chk.dataset.kind;
    if (k === 'video') Store.toggleVideo(chk.dataset.sub, +chk.dataset.no);
    else if (k === 'topic') {
      const sub = Store.subject(chk.dataset.sub);
      Store.toggleTopic(sub.key, sub.topics[+chk.dataset.ti], !chk.classList.contains('on'));
    } else Store.toggleTask(chk.dataset.date, chk.dataset.id);
    return;
  }
  const dd = e.target.closest('[data-del-dn]');
  if (dd) { Store.removeDeneme(+dd.dataset.delDn); return; }
  const dh = e.target.closest('[data-del-ht]');
  if (dh) { Store.removeHata(+dh.dataset.delHt); return; }

  const sum = e.target.closest('summary');
  if (sum) lazyFill(sum.parentElement);
});

const TABS = ['bugun', 'plan', 'dersler', 'deneme', 'ayarlar'];

function showTab(tab, scroll = true) {
  if (!TABS.includes(tab)) tab = 'bugun';
  $$('#tabbar button').forEach((x) => x.classList.toggle('on', x.dataset.tab === tab));
  $$('.page').forEach((p) => p.classList.toggle('on', p.id === 'p-' + tab));
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
}

$('#tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  // hash sayesinde telefonun geri hareketi sekmeler arasinda calisir
  location.hash = b.dataset.tab === 'bugun' ? '' : '#' + b.dataset.tab;
  showTab(b.dataset.tab);
});

window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));

$('#dn-save').addEventListener('click', () => {
  const { nets, raw } = dnOku();
  const r = Score.evaluate(nets);
  if (r.toplam <= 0) { toast('Önce doğru/yanlış sayılarını gir'); return; }
  Store.addDeneme({
    date: $('#dn-date').value || TODAY,
    type: $('#dn-type').value,
    nets, raw, note: $('#dn-note').value.trim(),
    gy: r.gy, gk: r.gk, toplam: r.toplam, puan: r.puan,
  });
  $$('#dn-grid input').forEach((i) => { i.value = ''; });
  $('#dn-note').value = '';
  dnHesapla();
  toast('Deneme kaydedildi');
});

$('#cf-save').addEventListener('click', () => {
  Store.setConfig({
    dailyMinutes: +$('#cf-daily').value || 330,
    reserveMinutes: +$('#cf-reserve').value || 0,
    speed: +$('#cf-speed').value,
    soruRatio: +$('#cf-ratio').value,
    restDay: +$('#cf-rest').value,
    konuBitis: $('#cf-konubitis').value || Store.data.meta.konuBitis,
  });
  toast('Program yeniden hesaplandı');
});

document.addEventListener('click', (e) => {
  if (e.target.id === 'cf-seek') {
    $$('[data-seek]').forEach((inp) => {
      const key = inp.dataset.seek;
      const n = Math.max(0, +inp.value || 0);
      const w = Store.state.watched[key];
      Store.subject(key).topics.forEach((t) => t.videos.forEach((v) => {
        if (v.no <= n) { if (!w[v.no]) w[v.no] = 'baslangic'; }
        else delete w[v.no];
      }));
    });
    Store.save();
    toast('İlerleme güncellendi');
  }
  if (e.target.id === 'ht-add') {
    const txt = $('#ht-text').value.trim();
    if (!txt) { toast('Hatayı yaz'); return; }
    Store.addHata({ date: TODAY, subject: $('#ht-sub').value, text: txt });
  }
  if (e.target.id === 'bk-export') {
    const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kpss-yedek-${TODAY}.json`;
    a.click();
    toast('Yedek indirildi');
  }
  if (e.target.id === 'bk-import') $('#bk-file').click();
  if (e.target.id === 'bk-reset') {
    if (confirm('Tüm ilerleme, denemeler ve notlar silinecek. Emin misin?')) {
      Store.reset();
      toast('Sıfırlandı');
    }
  }
});

$('#bk-file').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try { Store.importJSON(r.result); toast('Yedek geri yüklendi'); }
    catch (err) { toast('Dosya okunamadı'); }
  };
  r.readAsText(f);
});

/* ============================ BAŞLAT ============================ */

Store.init();
Store.onChange(rerender);
rerender();
renderDenemeForm();
showTab(location.hash.slice(1), false);
setInterval(tickCountdown, 1000);
setInterval(() => {
  if (Dates.today() !== TODAY) rerender();
}, 60000);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
