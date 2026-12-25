// MANDALA élmény – Art Deco minták lassan forgó, lélegző tükörképe, hangtálzenével. © Bánky András – Kaleidoszkóp
// Homokmandala-szertartás (mandalaSöprés): a minta kimerevedik → hangtálütés, elsöprés középre → üresség → újraépülés középről kifelé.
// Használat: new window.Mandala(canvas, () => ({ want, paused, P, pats: [{ src, tile, name }] }))
(function () {
  if (window.Mandala) return;
  const PAIRS = {   // [rajzolat színe, háttér színe]
    'arany–fekete': ['#D4AF37', '#0B0B0C'],
    'arany–éjkék': ['#D4AF37', '#0E1A3A'],
    'ezüst–fekete': ['#C9CED6', '#0B0B0C'],
    'elefántcsont–bordó': ['#F2EAD8', '#5A1022'],
  };
  const TRACKS = {   // sorban egymás után (váltakozó), vagy bármelyik kiválasztható
    'Ancient Ritual Flame': 'mandala/01-ancient-ritual-flame.mp3', 'Dreamcatcher': 'mandala/02-dreamcatcher.mp3',
    'Ritual Ambient Folk 1': 'mandala/03-ritual-ambient-folk-1.mp3', 'Ritual Ambient Folk 2': 'mandala/04-ritual-ambient-folk-2.mp3',
    'Ritual of the Ancients': 'mandala/05-ritual-of-the-ancients.mp3', 'Slow Morning Ritual': 'mandala/06-slow-morning-ritual.mp3',
    'Whirling Silence': 'mandala/07-whirling-silence.mp3' }, ORDER = Object.keys(TRACKS);
  const VORDER = ['Soft Piano 1', 'Soft Piano 2', 'Yoga Nidra', 'Yoga', 'Mao'];   // 2026-12-20: a Lótusz saját zenéi (Pixabay; licenclap a lotusz-zene mappában)
  Object.assign(TRACKS, { 'Soft Piano 1': '../lotusz-zene/V-01.mp3', 'Soft Piano 2': '../lotusz-zene/V-02.mp3', 'Yoga Nidra': '../lotusz-zene/V-03.mp3', 'Yoga': '../lotusz-zene/V-04.mp3', 'Mao': '../lotusz-zene/V-05.mp3' });
  const DORDER = ['Crystal Bowls', 'Tibetan Bowls', 'Handpan', 'Calm Piano', 'Flow', 'Crystal Night'];   // 2026-12-21: a Dália saját zenéi (Pixabay; dalia-zene mappa)
  DORDER.forEach((n, i) => TRACKS[n] = '../dalia-zene/D-0' + (i + 1) + '.mp3');
  const PORDER = ['Whirling Silence', 'Slow Morning Ritual', 'Soft Piano 2', 'Yoga Nidra', 'Handpan'];   // 2026-12-25 (András): a Pitypang válogatása a meglévő zenékből
  const XF = 5;   // zenei áttűnés (mp) – menüből váltáskor
  const FO = 4, CS = 2, FI = 0.3;   // 2026-12-20 (András): zeneváltás átfedés nélkül – a régi 4 mp alatt elhalkul, 2 mp csend, aztán az új rögtön, teljes hangerővel indul (0,3 mp csak a kattanás ellen)
  const HOLD = 3.5, SWEEP = 16.5, EMPTY = 2, BUILD = 21;   // a szertartás szakaszai (mp)
  const eio = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')'; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const num = (v, d) => { const n = +v; return Number.isFinite(n) ? n : d; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  class Mandala {
    constructor(cv, host) {
      this.cv = cv; this.host = host; this.op = 0; this.t = 0; this.last = performance.now(); this.want = true;
      this.imgs = {}; this.tiles = {}; this.src = document.createElement('canvas'); this.snap = null; this.snapA = 0; this.cur = null;
      this.left = 0; this.drawnOnce = false; this.run = false;
      const tick = now => { try { this.frame(now); } catch (e) { console.error(e); } this.raf = requestAnimationFrame(tick); };
      this.raf = requestAnimationFrame(tick);
    }
    // ---------- élmény-felület (mint MEDITÁCIÓ / ÁLOM) ----------
    start() { if (this.run) return; this.run = true; if (this.want) this.audio(); }
    stop() { if (!this.run) return; this.run = false; this.mute(); if (this.ac) { try { this.master.gain.cancelScheduledValues(0); this.master.gain.value = 0; } catch (e) {} this.ac.suspend(); } }   // háttérbe kerülve azonnal csend (a telefon az időzítőket ilyenkor leállítja)
    setWant(on) { if (on === this.want) return; this.want = on; if (!this.run) return; if (on) this.audio(); else this.mute(); }
    locked() { return !!(this.run && this.want && this.ac && this.ac.state !== 'running'); }
    destroy() { this.stop(); cancelAnimationFrame(this.raf); if (this.ac) this.ac.close(); }

    // ---------- kép ----------
    load(p) {
      if (this.imgs[p.src]) return this.imgs[p.src].ok ? this.imgs[p.src].im : null;
      const o = this.imgs[p.src] = { im: new Image(), ok: false }; o.im.onload = () => { o.ok = true; this.key = null; }; o.im.src = p.src; return null;
    }
    choose(P, pats, keep) {
      const sel = String(P['mandalaMinta'] ?? 'véletlen');
      const hist = this.hist || (this.hist = []);   // az utolsó néhány mintát nem ismétli
      let list = pats.filter(p => p.name === sel); if (!list.length) list = pats.filter(p => !hist.includes(p.src)); if (!list.length) list = pats.filter(p => !this.cur || p.src !== this.cur.pat.src); if (!list.length) list = pats;
      const pat = keep || pick(list);
      const sz = String(P['mandalaSzín'] ?? 'arany–fekete'), pair = PAIRS[sz] ? sz : pick(Object.keys(PAIRS));
      const tm = String(P['mandalaTükör'] ?? '8'), mir = tm === 'nincs' ? 0 : ['6', '8', '12'].includes(tm) ? +tm : pick([6, 8, 8, 12]);
      this.cur = { pat, pair, mir, dir: Math.random() < .5 ? 1 : -1 }; hist.push(pat.src); if (hist.length > Math.min(4, pats.length - 1)) hist.shift(); this.key = null; this.load(pat);
    }
    next() {
      if (!this.run || this.op < 0.5) return false;
      if (this.rit) return true;   // szertartás közben a koppintás nem vált
      const st = this.host() || {}; this.snapshot(); this.choose(st.P || {}, st.pats || []); this.t += 20 + Math.random() * 60;
      this.left = Math.max(0.25, num((st.P || {})['mandalaVáltásPerc'], 1)) * 60; return true;
    }
    tile(dpr) {   // átszínezett csempe a kiválasztott színpárral
      const c = this.cur, im = this.load(c.pat); if (!im) return null;
      const T = Math.max(64, Math.round((c.pat.tile || 420) * dpr)), k = c.pat.src + '|' + c.pair + '|' + T;
      if (this.tiles[k]) return this.tiles[k];
      const [ink, bg] = PAIRS[c.pair].map(hex), t = document.createElement('canvas'); t.width = t.height = T;
      const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, T, T);
      const id = x.getImageData(0, 0, T, T), d = id.data;
      for (let i = 0; i < d.length; i += 4) { const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; for (let j = 0; j < 3; j++) d[i + j] = Math.round(ink[j] * (1 - l) + bg[j] * l); d[i + 3] = 255; }
      x.putImageData(id, 0, 0);
      this.tiles = { [k]: t }; return t;   // csak az aktuálisat tartjuk meg
    }
    snapshot() { const cv = this.cv; if (!cv.width || !this.drawnOnce) return; if (!this.snap) this.snap = document.createElement('canvas'); this.snap.width = cv.width; this.snap.height = cv.height; this.snap.getContext('2d').drawImage(cv, 0, 0); this.snapA = 1; }
    frame(now) {
      const st = this.host() || {}, P = st.P || {}, pats = st.pats || [];
      let dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; dt *= (window.__seb || 1) * (window.__allj || window.__mAll ? 0 : 1);   // 2026-12-15: teszt-gyorsítás (5×, 10×)
      if (st.paused) dt = 0;
      const want = st.want && pats.length ? 1 : 0;
      if (!this._pre && pats.length) { this._pre = true; pats.forEach(p => this.load(p)); }   // minden minta előre betöltve
      if (want && !this.cur) { this.choose(P, pats); this.left = Math.max(0.25, num(P['mandalaVáltásPerc'], 1)) * 60; }
      if (!want) { if (this.rit) this.duck(1, 0.5); this.rit = null; this.grains = []; }
      this.op += (want - this.op) * Math.min(1, dt * 0.8 + (st.paused ? 0 : 0.002)); if (want === 0 && this.op < 0.01) this.op = 0; if (want === 1 && this.op > 0.995) this.op = 1;
      if (this.cv._op !== this.op) { this.cv.style.opacity = this.op.toFixed(3); this.cv._op = this.op; }
      if (this.ac && this.run) this.music(P);
      if (this.op <= 0) { this.drawnOnce = false; return; }
      const pk = ['mandalaMinta', 'mandalaSzín', 'mandalaTükör'].map(q => P[q]).join('|');
      if (this.pk != null && pk !== this.pk && this.drawnOnce) { this.snapshot(); const keep = this.pkMinta === P['mandalaMinta'] ? this.cur.pat : null; this.choose(P, pats, keep); } this.pk = pk; this.pkMinta = P['mandalaMinta'];
      const per = Math.max(0.25, num(P['mandalaSöprésPerc'], 3)) * 60, vPer = Math.max(0.25, num(P['mandalaVáltásPerc'], 1)) * 60;
      const swOn = P['mandalaSöprés'] !== false && P['mandalaVáltás'] !== false;
      if (this.sweepLeft == null || this.pkS !== per) { this.sweepLeft = this.sweepLeft == null ? per : Math.min(this.sweepLeft, per); this.pkS = per; }
      const KOR = P['mandalaKör'] === true;
      if (KOR) { if (this.rit) { this.rit = null; this.grains = []; this.duck(1, 0.5); } if (want && dt > 0) this.korStep(dt, P, pats); }
      if (want && !this.rit && !KOR) {
        if (swOn) { this.sweepLeft -= dt; if (this.sweepLeft <= 0) this.ritual(); }
        if (!this.rit && P['mandalaVáltás'] !== false) { this.left -= dt; if (this.left <= 0) { if (swOn && this.sweepLeft < 25) this.left = vPer; else this.next(); } }   // söprés előtt nincs áttűnés
      }
      let ts = 1;
      if (this.rit && dt > 0) ts = this.ritStep(dt, P, pats, per, vPer); else if (this.rit) ts = this.rit.ph === 'build' ? 1 : 0;
      if (st.paused && this.drawnOnce) return;
      this.t += dt * ts; this.render(dt, P);
    }
    render(dt, P) {
      const cv = this.cv, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr); if (!W || !H) return;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; this.key = null; }
      const R0 = this.rit; if (R0 && (R0.ph === 'sweep' || R0.ph === 'empty')) { this.renderSweep(dt, W, H, dpr); this.drawnOnce = true; return; }
      const sc = Math.max(0.45, Math.min(1, Math.min(cv.clientWidth, cv.clientHeight) / 720));   // telefonon kisebb csempe: távolabbról látszik a minta, mint nagy képernyőn
      const tl = this.tile(dpr * sc), c = this.cur, x = cv.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = PAIRS[c.pair][1]; x.fillRect(0, 0, W, H);
      if (!tl) { if (this.snap && this.snapA > 0) x.drawImage(this.snap, 0, 0, W, H); return; }   // amíg az új minta töltődik, a régi kép marad (nincs fekete villanás)
      const breath = P['mandalaLélegzés'] !== false ? 1 + 0.07 * Math.sin(this.t * Math.PI * 2 / 11) : 1;
      const zoom = breath, spin = num(P['mandalaForgás'], 0.6), Rr = Math.hypot(W, H) / 2;
      const need = Math.min(3600, Math.ceil(2 * (Rr / 0.9 + 40)));
      const key = tl.width + '|' + need + '|' + c.pat.src + c.pair;
      if (this.key !== key) { this.key = key; const S = this.src; S.width = S.height = need; const s = S.getContext('2d'); s.fillStyle = s.createPattern(tl, 'repeat'); s.fillRect(0, 0, need, need); }
      const KR = P['mandalaKör'] === true ? this.korGeo(P, W, H) : null; const zk = (KR ? KR.k : 1) * Math.max(0.2, num(P['mandalaNagyítás'], 100) / 100);
      const S = this.src, n = c.mir, a = Math.PI * 2 / (n || 1), cx = W / 2, cy = H / 2, ang = this.t * spin * 0.025 * c.dir + (KR ? KR.rot * c.dir : 0);
      if (!n) { x.save(); x.translate(cx, cy); x.scale(zoom * zk, zoom * zk); x.rotate(ang); x.drawImage(S, -S.width / 2, -S.height / 2); x.restore(); }
      for (let i = 0; n && i < n; i++) {
        x.save(); x.translate(cx, cy);
        if (i % 2) { x.rotate((i + 1) * a); x.scale(1, -1); } else x.rotate(i * a);
        x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, Rr + 4, -0.002, a + 0.002); x.closePath(); x.clip();
        x.scale(zoom * zk, zoom * zk); x.rotate(ang); x.drawImage(S, -S.width / 2, -S.height / 2); x.restore();
      }
      if (this.snapA > 0 && this.snap) { x.globalAlpha = this.snapA; x.drawImage(this.snap, 0, 0, W, H); x.globalAlpha = 1; this.snapA = Math.max(0, this.snapA - dt / 4); }
      if (R0 && R0.ph === 'build') this.buildMask(dt, W, H, dpr);
      if (KR) this.korMask(dt, KR, W, H, dpr, P);
      this.drawnOnce = true;
    }

    // ---------- KÖR-mandala: kör alakú, nagyot lélegzik; 2–4 lélegzetenként pontig zsugorodik (meghal) → üresség → újjászületik ----------
    korNeed(P) { const lo = Math.max(1, Math.round(num(P['körVáltásMin'], 2))), hi = Math.max(lo, Math.round(num(P['körVáltásMax'], 4))); return lo + Math.floor(Math.random() * (hi - lo + 1)); }
    korStep(dt, P, pats) {
      const b = this.kb || (this.kb = { ph: 'born', t: 0, n: 0, need: this.korNeed(P), deaths: 0 });
      const L = this.korLeg(P).L, D = Math.max(1, num(P['körHalálMp'], 7)), E = Math.max(0, num(P['körÜresMp'], 2)), B = Math.max(1, num(P['körSzületésMp'], 8));
      b.t += dt;
      if (b.force && b.ph === 'breathe') { b.force = false; b.ph = 'die'; b.t = 0; b.deaths++; this.grains = []; return; }
      if (b.ph === 'breathe' && b.t >= L) {
        b.t -= L; b.n++;
        if (b.n >= b.need) {
          b.n = 0; b.need = this.korNeed(P);
          if (P['körCsakEgyszer'] === true && b.deaths >= 1) { this.snapshot(); this.choose(P, pats); }   // ingyenes: a spirálos halál csak egyszer, utána áttűnés
          else { b.ph = 'die'; b.t = 0; b.deaths++; this.grains = []; }
        }
      } else if (b.ph === 'die' && b.t >= D) { b.ph = 'empty'; b.t = 0; this.korBowl(P); b.ext = 0; if (this.onEmpty) try { b.ext = Math.max(0, +this.onEmpty() || 0); } catch (e) {} }   // onEmpty: a csendben megjelenő mondat; ennyi mp-cel hosszabb a szünet
      else if (b.ph === 'empty' && b.t >= E + (b.ext || 0)) { b.bgFrom = this.cur ? PAIRS[this.cur.pair][1] : null; this.choose(P, pats); this.t += 20 + Math.random() * 60; b.ph = 'born'; b.t = 0; }
      else if (b.ph === 'born' && b.t >= B) { b.ph = 'breathe'; b.t = 0; b.n = 0; if (this.onReborn && b.deaths) try { this.onReborn(); } catch (e) {} }
    }
    korLeg(P) {   // a légzés négy szakasza (mp): belégzés, benntartás, kilégzés, kinntartás
      const be = Math.max(1, num(P['körBe'], 6)), bent = Math.max(0, num(P['körBent'], 4)), ki = Math.max(1, num(P['körKi'], 8)), kint = Math.max(0, num(P['körKint'], 2));
      const prep = [be, bent, ki, kint].filter(x => x > 0).length;   // szakaszonként 1 mp felkészülés a felirat után
      return { be, bent, ki, kint, L: be + bent + ki + kint + prep };
    }
    korNow() { const b = this.kb; if (b) b.force = true; }
    korGeo(P, W, H) {
      const b = this.kb || { ph: 'born', t: 0 }, r0 = Math.min(W, H) / 2 * Math.max(0.2, num(P['körMéret'], 50) / 100), rd = Math.hypot(W, H) / 2;
      // a kör legnagyobb mérete: alapból kör marad a képernyőn belül (a rövidebb oldal adott %-a); „kitölti a képernyőt” módban éppen befedi a képernyőt
      const rf = P['körKitölt'] === true ? rd + r0 * 0.02 : Math.max(r0, Math.min(W, H) / 2 * Math.max(0.2, num(P['körMax'], 94) / 100)), turns = num(P['körSpirál'], 1.2) * Math.PI * 2;
      const D = Math.max(1, num(P['körHalálMp'], 7)), B = Math.max(1, num(P['körSzületésMp'], 8));
      this.korLbl = ''; this.korMarad = 0;
      if (b.ph === 'breathe') {
        // Minden szakasz előtt 1 mp FELKÉSZÜLÉS: a felirat már látszik, a mandala még az előző állapotában áll, szám nincs.
        // Utána indul a mozgás és a teljes visszaszámlálás (pl. BELÉGZÉS → 1 mp → 6, 5, 4, 3, 2, 1).
        const g = this.korLeg(P); let t = b.t, R = r0, lb = 'be', rem = -1;
        const sor = [['be', g.be], ['bent', g.bent], ['ki', g.ki], ['kint', g.kint]];
        let allas = r0;   // a mandala mérete a szakasz elején
        for (const [k, d] of sor) {
          if (d <= 0) continue;
          if (t < 1) { lb = k; rem = -1; R = allas; break; }   // felkészülés
          t -= 1;
          if (t < d) {
            lb = k; rem = d - t; const e = eio(t / d);
            R = k === 'be' ? r0 + (rf - r0) * e : k === 'ki' ? rf - (rf - r0) * e : allas; break;
          }
          t -= d; allas = k === 'be' ? rf : k === 'ki' ? r0 : allas; R = allas;
        }
        this.korLbl = lb; this.korMarad = rem;
        return { R, rot: 0, k: 1, rf, r0, ph: b.ph };
      }
      if (b.ph === 'die') { const e = eio(Math.min(1, b.t / D)); return { R: r0 * (1 - e), rot: turns * e * e, k: 1 - 0.45 * e, rf, r0, ph: b.ph, e }; }
      if (b.ph === 'empty') return { R: 0, rot: 0, k: 0.55, rf, r0, ph: b.ph };
      const e = eio(Math.min(1, b.t / B)); return { R: r0 * e, rot: -turns * (1 - e) * (1 - e), k: 0.55 + 0.45 * e, rf, r0, ph: b.ph, e };
    }
    korMask(dt, g, W, H, dpr, P) {
      const x = this.cv.getContext('2d'), cx = W / 2, cy = H / 2, R = g.R, rd = Math.hypot(W, H) / 2, ink = PAIRS[this.cur.pair][0];
      let bg = PAIRS[this.cur.pair][1]; const kb = this.kb;
      if (kb && kb.bgFrom && (g.ph === 'born' || g.ph === 'breathe')) {   // újjászületéskor a háttér a minta kibomlásával együtt mosódik át az új színbe
        const e = g.ph === 'born' ? Math.min(1, g.e || 0) : 1, f = hex(kb.bgFrom), t = hex(bg);
        bg = '#' + f.map((v, i) => Math.round(v + (t[i] - v) * e).toString(16).padStart(2, '0')).join('');
        if (e >= 1) kb.bgFrom = null;
      }
      const [a, b, c] = hex(bg);
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
      if (R < rd) {
        x.fillStyle = bg; x.beginPath(); x.rect(0, 0, W, H); x.arc(cx, cy, Math.max(0, R), 0, Math.PI * 2, true); x.fill('evenodd');
        if (R > 1) { const w = Math.max(2, g.r0 * 0.05), gr = x.createRadialGradient(cx, cy, Math.max(0, R - w), cx, cy, R); gr.addColorStop(0, `rgba(${a},${b},${c},0)`); gr.addColorStop(1, `rgba(${a},${b},${c},1)`); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, R + 1, 0, Math.PI * 2); x.fill(); }
        if (P['körPerem'] === true && R > 2) { x.strokeStyle = ink; x.globalAlpha = 0.45 * Math.min(1, R / (g.r0 * 0.3)); x.lineWidth = 1.5 * dpr; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1; }
      }
      const G = this.grains || (this.grains = []), dir = this.cur.dir || 1;
      if (P['körHomok'] !== false && g.ph === 'die') {   // a peremről befelé pergő homok
        const n = Math.min(400, Math.round(dt * 900 * (0.3 + R / g.r0)));
        for (let i = 0; i < n && G.length < 4000; i++) G.push({ r: R * (0.95 + Math.random() * 0.1), a: Math.random() * Math.PI * 2, v: 0.12 + Math.random() * 0.25, w: (0.4 + Math.random() * 0.8) * dir, s: (0.8 + Math.random() * 1.4) * dpr });
      }
      if (G.length) {
        const pr = g.ph === 'die' ? g.r0 * 0.05 * Math.sqrt(g.e || 0) : 0;
        x.fillStyle = ink; x.globalAlpha = 0.85;
        for (let i = G.length - 1; i >= 0; i--) { const q = G[i]; q.r -= q.v * g.r0 * dt; q.a += q.w * dt; if (q.r < pr * 0.6 || q.r <= 0 || (g.ph !== 'die' && Math.random() < dt * 2.5)) { G.splice(i, 1); continue; } x.fillRect(cx + Math.cos(q.a) * q.r, cy + Math.sin(q.a) * q.r, q.s, q.s); }
        x.globalAlpha = 1;
      }
    }
    korBowl(P) { const v = Math.max(0, num(P['körÜtés'], 60)) / 100; if (!v) return; const ac = this.ac; if (!ac || ac.state !== 'running' || !this.want || !this.vg) return; this.strike(ac.currentTime + 0.02, false, v * 1.4); }

    // ---------- homokmandala-szertartás ----------
    ritual() { this.rit = { ph: 'hold', t: 0 }; this.snapA = 0; this.grains = []; this.duck(0, 3); }   // a jelek alatt a zene elhallgat
    duck(v, sec) { this.duckTo = v; const ac = this.ac, g = this.mg; if (!ac || !g) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + sec); }
    ritStep(dt, P, pats, per, vPer) {
      const r = this.rit; r.t += dt;
      if (r.ph === 'hold') {   // lassan megáll, majd kimerevedik
        if (r.t >= HOLD) { this.freeze(); r.ph = 'sweep'; r.t = 0; this.bowl(true); }
        return Math.max(0, 1 - r.t / 1.6);
      }
      if (r.ph === 'sweep') { if (r.t >= SWEEP) { r.ph = 'empty'; r.t = 0; this.choose(P, pats); this.t += 20 + Math.random() * 60; r.bg1 = PAIRS[this.cur.pair][1]; } return 0; }
      if (r.ph === 'empty') { if (r.t >= EMPTY) { r.ph = 'build'; r.t = 0; this.grains = []; this.bowl(false); } return 0; }
      if (r.t >= 9 && !r.up) { r.up = true; this.duck(1, 9); }   // a halk jel lecsengése után a zene lassan visszajön
      if (r.t >= BUILD) { this.rit = null; this.grains = []; this.left = vPer; this.sweepLeft = per; if (this.onReborn) try { this.onReborn(); } catch (e) {} }   // jelzés: újjászületett
      return 1;
    }
    freeze() {
      const cv = this.cv, r = this.rit; if (!this.frz) this.frz = document.createElement('canvas');
      this.frz.width = cv.width; this.frz.height = cv.height; this.frz.getContext('2d').drawImage(cv, 0, 0);
      r.ink = PAIRS[this.cur.pair][0]; r.bg0 = r.bg1 = PAIRS[this.cur.pair][1]; r.dir = this.cur.dir; r.pile = 0;
    }
    renderSweep(dt, W, H, dpr) {
      const cv = this.cv, x = cv.getContext('2d'), r = this.rit, R = Math.hypot(W, H) / 2, cx = W / 2, cy = H / 2, m = Math.min(W, H);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
      const bg = r.ph === 'empty' ? mix(r.bg0, r.bg1, eio(Math.min(1, r.t / EMPTY))) : r.bg0;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const G = this.grains || (this.grains = []);
      if (r.ph === 'sweep') {
        const e = eio(Math.min(1, r.t / SWEEP)), rad = R * (1 - e);
        if (rad > 1 && this.frz) {   // a megmaradt rész összefelé csavarodik
          x.save(); x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.clip();
          x.translate(cx, cy); x.rotate(e * 0.8 * (r.dir || 1)); const k = 1 - 0.2 * e; x.scale(k, k); x.drawImage(this.frz, -W / 2, -H / 2, W, H); x.restore();
          const g = x.createRadialGradient(cx, cy, Math.max(0, rad - R * 0.06), cx, cy, rad), [a, b, c] = hex(r.bg0);
          g.addColorStop(0, `rgba(${a},${b},${c},0)`); g.addColorStop(1, `rgba(${a},${b},${c},1)`);
          x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad + 1, 0, Math.PI * 2); x.fill();
        }
        const n = Math.min(500, Math.round(dt * 1000 * (0.4 + rad / R)));   // homokszemek a söprés peremén
        for (let i = 0; i < n && G.length < 5000; i++) G.push({ r: rad * (0.94 + Math.random() * 0.1), a: Math.random() * Math.PI * 2, v: 0.1 + Math.random() * 0.22, w: (0.3 + Math.random() * 0.6) * (r.dir || 1), s: (0.8 + Math.random() * 1.4) * dpr });
        r.pile = e;
      } else r.pile = Math.max(0, 1 - r.t / (EMPTY * 0.6));   // a kupac elfogy, utána csend
      const pr = m * 0.055 * Math.sqrt(Math.max(0, r.pile));
      x.fillStyle = r.ink; x.globalAlpha = 0.85;
      for (let i = G.length - 1; i >= 0; i--) {
        const g = G[i]; g.r -= g.v * R * dt; g.a += g.w * dt;
        if (g.r < pr * 0.6 || r.ph === 'empty' && Math.random() < dt * 3) { G.splice(i, 1); continue; }
        x.fillRect(cx + Math.cos(g.a) * g.r, cy + Math.sin(g.a) * g.r, g.s, g.s);
      }
      x.globalAlpha = 1;
      if (pr > 0.5) {   // a középre gyűlt homok
        const [a, b, c] = hex(r.ink), g = x.createRadialGradient(cx, cy, 0, cx, cy, pr);
        g.addColorStop(0, `rgba(${a},${b},${c},0.95)`); g.addColorStop(0.55, `rgba(${a},${b},${c},0.6)`); g.addColorStop(1, `rgba(${a},${b},${c},0)`);
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, pr, 0, Math.PI * 2); x.fill();
      }
    }
    buildMask(dt, W, H, dpr) {   // az új minta középről kifelé épül fel, a peremén homokszórással
      const x = this.cv.getContext('2d'), r = this.rit, R = Math.hypot(W, H) / 2, cx = W / 2, cy = H / 2;
      const e = eio(Math.min(1, r.t / BUILD)), rad = R * 1.08 * e, bg = PAIRS[this.cur.pair][1], ink = PAIRS[this.cur.pair][0], [a, b, c] = hex(bg);
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
      x.fillStyle = bg; x.beginPath(); x.rect(0, 0, W, H); x.arc(cx, cy, rad, 0, Math.PI * 2, true); x.fill('evenodd');
      if (rad > 1) { const g = x.createRadialGradient(cx, cy, Math.max(0, rad - R * 0.07), cx, cy, rad); g.addColorStop(0, `rgba(${a},${b},${c},0)`); g.addColorStop(1, `rgba(${a},${b},${c},1)`); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad + 1, 0, Math.PI * 2); x.fill(); }
      const G = this.grains || (this.grains = []), n = Math.min(300, Math.round(dt * 1000 * (1 - e * 0.5)));
      for (let i = 0; i < n && G.length < 3000 && e < 0.97; i++) G.push({ r: rad * (0.9 + Math.random() * 0.12), a: Math.random() * Math.PI * 2, v: 0.008 + Math.random() * 0.02, l: 0.9 + Math.random() * 1.1, s: (0.8 + Math.random() * 1.3) * dpr });
      x.fillStyle = ink;
      for (let i = G.length - 1; i >= 0; i--) { const g = G[i]; g.l -= dt; if (g.l <= 0) { G.splice(i, 1); continue; } g.r += g.v * R * dt; x.globalAlpha = Math.min(1, g.l * 1.6) * 0.8; x.fillRect(cx + Math.cos(g.a) * g.r, cy + Math.sin(g.a) * g.r, g.s, g.s); }
      x.globalAlpha = 1;
    }
    bowl(strong) {   // jel: erős = két mély, dobbanásszerű ütés a söprés indításához; halk = szolid tál az újraépülés előtt
      const ac = this.ac; if (!ac || ac.state !== 'running' || !this.want || !this.vg) return;
      const t0 = ac.currentTime + 0.02;
      if (strong) { this.strike(t0, true, 1); this.strike(t0 + 6.5, true, 0.8); } else this.strike(t0, false, 1);
    }
    strike(t0, strong, k) {
      const ac = this.ac, out = ac.createGain(); out.gain.value = (strong ? 0.38 : 0.24) * k; out.connect(this.vg);
      const f0 = strong ? 98 + Math.random() * 14 : 250 + Math.random() * 40, att = strong ? 0.004 : 0.03;
      const parts = strong ? [[1, 1, 24], [2.76, 0.42, 13], [5.4, 0.16, 6], [8.93, 0.06, 2.5]] : [[1, 1, 16], [2.76, 0.35, 8], [5.4, 0.12, 4]];
      for (const [mm, amp, dec] of parts)
        for (const det of [0, 0.4 + Math.random() * 1]) {
          const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f0 * mm + det * mm;
          g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(amp * 0.5, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
          o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dec + 0.1);
        }
      if (strong) {   // dobbanás: lefelé csúszó mély szinusz, mint egy nagydob a tál alatt
        const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
        o.frequency.setValueAtTime(130, t0); o.frequency.exponentialRampToValueAtTime(46, t0 + 0.22);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(1.6, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 1.7);
      }
      const L = Math.round(ac.sampleRate * (strong ? 0.06 : 0.03)), nb = ac.createBuffer(1, L, ac.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3);
      const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain(); s.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = strong ? 260 : f0 * 5; bp.Q.value = 1.2; ng.gain.value = strong ? 0.6 : 0.12;
      s.connect(bp); bp.connect(ng); ng.connect(out); s.start(t0);
    }

    // ---------- hang: hangtálzene, hézagmentes áttűnéssel ismételve ----------
    audio() {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        try { this.ac = new AC({ sampleRate: 32000 }); } catch (e) { this.ac = new AC(); }   // kisebb memória a hosszú zenékhez
        this.master = this.ac.createGain(); this.master.gain.value = 0; this.master.connect(this.ac.destination);
        this.bufs = {}; this.pend = {};   // a zenék csak akkor töltődnek, amikor sorra kerülnek (egyszerre legfeljebb kettő a memóriában)
      }
      if (this.run && this.want) { this.ac.resume(); this.master.gain.cancelScheduledValues(this.ac.currentTime); this.master.gain.setTargetAtTime(1, this.ac.currentTime, 1.2); }
    }
    mute() { if (!this.ac) return; const t = this.ac.currentTime; this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(0, t, 0.4); clearTimeout(this._sus); this._sus = setTimeout(() => { if (!this.run || !this.want) this.ac.suspend(); }, 1500); }
    music(P) {
      const ac = this.ac; if (ac.state !== 'running' || !this.want) return;
      let z = String(P['mandalaZene'] ?? 'váltakozó'); if (z !== 'ki' && z !== 'váltakozó' && !TRACKS[z]) z = 'váltakozó'; const vol = Math.max(0, Math.min(100, num(P['mandalaHangerő'], 70))) / 100;
      if (this._vol !== vol) { this._vol = vol; if (this.vg) this.vg.gain.setTargetAtTime(vol, ac.currentTime, 0.3); }
      if (!this.vg) { this.vg = ac.createGain(); this.vg.gain.value = vol; this.vg.connect(this.master); }
      if (!this.mg) { this.mg = ac.createGain(); this.mg.gain.value = this.duckTo ?? 1; const mz = ac.createGain(); mz.gain.value = 0.5; this.mg.connect(mz); mz.connect(this.vg); }   // a zene fele hangerővel (−6 dB); a söprés ütései változatlanok   // csak a zene útja (a hangtáljelek nem ezen mennek)
      if (z === 'ki') { if (this.voice) { this.endVoice(this.voice, ac.currentTime, 2); this.voice = null; } return; }
      const ORD = P['mandalaZeneSor'] === 'virag' ? VORDER : P['mandalaZeneSor'] === 'dalia' ? DORDER : P['mandalaZeneSor'] === 'pitypang' ? PORDER : ORDER.filter(n => !VORDER.includes(n) && !DORDER.includes(n));   // a Lótusz a saját zenéit játssza, a többi minta a régieket
      if (this.ord !== ORD.join()) { this.ord = ORD.join(); this.first = null; if (this.voice && z === 'váltakozó' && !ORD.includes(this.voice.name)) { this.endVoice(this.voice, ac.currentTime, 1.5); this.voice = null; this.csend = ac.currentTime + 1.5; } }
      const want = z === 'váltakozó' ? null : z;
      if (this.voice && want && this.voice.name !== want) { this.endVoice(this.voice, ac.currentTime, 1.5); this.voice = null; this.csend = ac.currentTime + 1.5; }
      const now = ac.currentTime;
      const el = this.voice ? this.voice.name : this.utolso, nextName = want || (el && ORD.includes(el) ? ORD[(ORD.indexOf(el) + 1) % ORD.length] : (this.first ??= ORD[Math.floor(Math.random() * ORD.length)]));   // az első zene véletlenszerű, onnan körkörösen sorban (András, 12-21: a Dáliánál is)
      if (!this.voice || now >= this.voice.end - 90) this.need(nextName);   // a következő zene másfél perccel előre töltődik
      if (this.voice && !this.voice.fo && now >= this.voice.end - FO) { this.voice.fo = 1; this.endVoice(this.voice, now, Math.max(0.3, this.voice.end - now)); }   // a zene vége elhalkul
      if (this.voice && now >= this.voice.end) { this.utolso = this.voice.name; this.voice = null; this.csend = now + CS; }   // utána csend; a következő a sorban utána jövő
      if (!this.voice) {
        const name = nextName, buf = this.bufs[name]; if (!buf) return;
        const indulhat = !this.volt || now >= (this.csend || 0);   // az első zene azonnal; a többi a 2 mp csend után (András: az 5 mp-es csend kínosan hosszú – a zene úgysincs a mozgáshoz igazítva)
        if (!indulhat) return;
        this.trim([name]); const t0 = now + 0.05;
        const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.connect(g); g.connect(this.mg);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + (this.volt ? FI : XF));
        s.start(t0); this.volt = 1;
        this.voice = { s, g, name, end: t0 + buf.duration };
      }
    }
    need(name) {
      if (!name || this.bufs[name] || this.pend[name]) return; const h = (this.hiba ||= {}); if (h[name] && performance.now() - h[name] < 15000) return; this.pend[name] = true;   // 2026-12-20: sikertelen betöltés után 15 mp-ig nem próbálja újra
      fetch(TRACKS[name]).then(r => { if (!r.ok) throw new Error('zene ' + r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => { const p = this.ac.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(() => {}); })).then(buf => { this.bufs[name] = buf; delete h[name]; }).catch(() => { h[name] = performance.now(); }).finally(() => { this.pend[name] = false; });
    }
    trim(keep) { for (const k in this.bufs) if (!keep.includes(k)) delete this.bufs[k]; }
    endVoice(v, t, d) { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + d); v.s.stop(t + d + 0.1); } catch (e) {} }
  }
  window.Mandala = Mandala;
})();
