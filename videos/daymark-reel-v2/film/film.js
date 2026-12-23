// Daymark POV Cinema Reel v2 — 46s @ 124 BPM (95 beats), 1080x1920 vertical.
// Dark-first chaos-to-calm story, diagonal card deck tour, real 1,144+ Embarko visits milestone,
// Airplane Mode offline sync demo, radiant obsidian-emerald #DeployWithEmbarko finale.
(() => {
  const C = window.C;
  const { el, reg, put, scene, sp, spHit, seg, ease, lerp, clamp, noise1 } = C;

  C.fonts = [
    '700 130px Display',
    '650 96px Display',
    '500 32px UI',
    '600 32px UI',
    '700 32px UI',
  ];

  const TX = 80;
  const SAFE_W = 880;
  const jitter = noise1(771);

  const logoSVG = (size, uid = '0') => `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="dm2_${uid}" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="60%" stop-color="#0d9488"/>
          <stop offset="100%" stop-color="#047857"/>
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dm2_${uid})"/>
      <path d="M9.5 16.6L13.9 21L22.5 11.4" stroke="white" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="22.5" cy="21" r="2.1" fill="#fde68a"/>
    </svg>`;

  const checkSVG = (size = 20, color = '#ffffff') =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17l-5-5" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const planeSVG = (size = 30, color = '#fbbf24') =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.2-1.1.7l-.3.8 5.9 3.6-2.4 2.4-2.5-.6-1 1 2.7 1.7L7.8 18.5l1-1-.6-2.5 2.4-2.4 3.6 5.9.8-.3c.5-.2.8-.6.7-1.1z"/></svg>`;

  const hideLine = (L) => L.words.forEach((w) => put(w, { hide: true, y: 0 }));

  function phoneFrame(parent, x, y, w, h, dark = true) {
    const outer = el('div', {
      class: 'abs',
      style: `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:50px;padding:13px;background:${dark ? '#1b2232' : '#181a20'};border:2px solid ${dark ? '#313c54' : '#2d313d'};box-shadow:0 40px 88px -20px rgba(0,0,0,0.72);transform-origin:50% 50%;`,
    }, parent);
    const screen = el('div', {
      style: `position:relative;width:100%;height:100%;border-radius:37px;overflow:hidden;background:${dark ? '#090b0f' : '#f7f7f3'};`,
    }, outer);
    el('div', {
      style: 'position:absolute;top:12px;left:50%;transform:translateX(-50%);width:15px;height:15px;border-radius:999px;background:#000;z-index:20;opacity:0.75;',
    }, screen);
    return { outer: reg(outer), screen };
  }

  // ==================================================================
  // SCENE 1: CHAOS HOOK (beats 0 -> 14, 0.0–6.8s)
  // ==================================================================
  scene({
    name: 'chaos',
    from: 'chaos',
    to: 'shift',
    build(root, S) {
      el('div', { class: 'bg-chaos' }, root);
      el('div', { class: 'grid-dark' }, root);

      S.tag = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:220px;padding:10px 22px;border-radius:999px;background:rgba(244,63,94,0.16);border:2px solid rgba(244,63,94,0.45);color:#fda4af;font-size:24px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;`,
      }, root, 'POV: Productivity Fatigue'));

      S.h1 = TYPE.line(root, 'Your to-do app', { x: TX, y: 300, size: 96, color: '#fff1f2' });
      S.h2 = TYPE.line(root, 'is stressing', { x: TX, y: 406, size: 96, color: '#fb7185' });
      S.h3 = TYPE.line(root, 'you out.', { x: TX, y: 512, size: 96, color: '#fff1f2' });

      const cards = [
        { beat: 'c_card1', x: 86, y: 710, rot: -4, badge: 'OVERDUE', color: '#fb7185', title: '47 unfinished tasks from last month' },
        { beat: 'c_card2', x: 168, y: 856, rot: 3.2, badge: 'BOARDS', color: '#fbbf24', title: '12 kanban columns nobody checks' },
        { beat: 'c_card3', x: 96, y: 1004, rot: -2.4, badge: 'TABS', color: '#fb923c', title: '38 open reminders & ping alerts' },
        { beat: 'c_card4', x: 152, y: 1152, rot: 2.8, badge: '99+ UNREAD', color: '#f43f5e', title: 'Zero clarity on what matters today' },
      ];
      S.cards = cards.map((c) => {
        const box = el('div', {
          class: 'chaos-card',
          style: `left:${c.x}px;top:${c.y}px;width:790px;`,
        }, root, `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <span style="padding:6px 14px;border-radius:999px;background:rgba(244,63,94,0.18);color:${c.color};font-size:19px;font-weight:800;letter-spacing:0.04em;">${c.badge}</span>
            <span style="font-size:20px;color:#fda4af;font-weight:700;">!</span>
          </div>
          <div style="font-size:30px;font-weight:700;letter-spacing:-0.02em;">${c.title}</div>`);
        return { el: reg(box), spec: c };
      });

      S.stamp = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1376px;width:${SAFE_W}px;text-align:left;font-size:44px;font-weight:800;letter-spacing:-0.03em;color:#fbbf24;`,
      }, root, 'And you still didn’t start.'));
    },
    run(t, b, S) {
      put(S.tag, { y: lerp(16, 0, spHit(t, -0.25, 'snappy')) });
      TYPE.rise(t, S.h1, -0.45, null, { preset: 'heavy', stagger: 0.08 });
      TYPE.rise(t, S.h2, -0.05, null, { preset: 'heavy', stagger: 0.1 });
      TYPE.rise(t, S.h3, 0.35, null, { preset: 'heavy', stagger: 0.1 });

      // Chaotic subtle tremor building into beat 14!
      const stress = seg(t, 'c_card5', 'shift');
      S.cards.forEach((c, i) => {
        const ce = spHit(t, c.spec.beat, 'snappy');
        const shakeX = stress * jitter(t * 14 + i * 3.7) * 14;
        const shakeY = stress * jitter(t * 11 + i * 5.3) * 8;
        put(c.el, {
          y: lerp(90, 0, ce) + shakeY,
          x: shakeX,
          s: lerp(0.84, 1, ce) * (1 - 0.06 * seg(t, 12.6, 'shift')),
          r: c.spec.rot + jitter(t * 8 + i) * 1.4 * stress,
          o: clamp(ce * 1.5),
        });
      });

      const se = spHit(t, 'c_card5', 'heavy');
      put(S.stamp, { y: lerp(28, 0, se), s: lerp(0.92, 1, se), o: clamp(se * 1.5) });
    },
  });

  // ==================================================================
  // SCENE 2: THE SHIFT — DAYLIGHT BREATH (beats 14 -> 28, 6.8–13.6s)
  // ==================================================================
  scene({
    name: 'shift',
    from: 'shift',
    to: 'tour',
    build(root, S) {
      el('div', { class: 'bg-paper' }, root);
      el('div', { class: 'grid-light' }, root);

      S.lock = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:220px;display:inline-flex;align-items:center;gap:18px;padding:12px 26px 12px 12px;border-radius:999px;background:#ffffff;border:2px solid #d1fae5;box-shadow:0 12px 28px -12px rgba(5,150,105,0.22);`,
      }, root, `${logoSVG(46, 'sh')}<span style="font-size:30px;font-weight:750;letter-spacing:-0.02em;color:#141619;">Daymark</span>`));

      S.h1 = TYPE.line(root, 'So I built', { x: TX, y: 332, size: 100, color: '#141619' });
      S.h2 = TYPE.line(root, 'one calm screen.', { x: TX, y: 440, size: 96, color: '#141619', accent: [1, 2] });
      S.h2.words[1].style.color = '#059669';
      S.h2.words[2].style.color = '#059669';

      S.sub = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:568px;width:${SAFE_W}px;font-size:32px;font-weight:550;color:#4b5059;line-height:1.38;`,
      }, root, 'Designed for students, devs &amp; busy minds who just want three clear wins a day.'));

      const ph = phoneFrame(root, 270, 686, 504, 792, false);
      S.phone = ph.outer;
      el('img', {
        src: '../assets/cap/today_top.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen);

      S.badge = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1508px;padding:15px 28px;border-radius:999px;background:#059669;color:#ffffff;font-size:26px;font-weight:700;box-shadow:0 16px 34px -10px rgba(5,150,105,0.48);`,
      }, root, 'Top 3 Priorities Only'));
    },
    run(t, b, S) {
      const le = spHit(t, 'shift_logo', 'snappy');
      put(S.lock, { y: lerp(22, 0, le), s: lerp(0.88, 1, le), o: clamp(le * 1.5) });
      TYPE.rise(t, S.h1, 14.0, null, { preset: 'heavy', stagger: 0.08 });
      TYPE.rise(t, S.h2, 14.35, null, { preset: 'heavy', stagger: 0.1 });
      put(S.sub, { y: lerp(18, 0, sp(t, 15.6, 'default')), o: clamp(sp(t, 15.6, 'snappy')) });

      const pe = spHit(t, 'shift_phone', 'default');
      put(S.phone, {
        y: lerp(90, 0, pe) - 16 * seg(t, 'shift_phone', 'tour'),
        s: lerp(0.9, 1, pe) * (1 + 0.03 * seg(t, 'shift_phone', 'tour')),
        r: lerp(2.5, -0.8, pe),
      });
      const be = spHit(t, 20.0, 'snappy');
      put(S.badge, { y: lerp(24, 0, be), s: lerp(0.88, 1, be), o: clamp(be * 1.5) });
    },
  });

  // ==================================================================
  // SCENE 3: CINEMATIC CARD DECK TOUR (beats 28 -> 46, 13.6–22.3s)
  // ==================================================================
  scene({
    name: 'tour',
    from: 'tour',
    to: 'embarko',
    build(root, S) {
      el('div', { class: 'bg-cinema' }, root);
      el('div', { class: 'grid-dark' }, root);

      // Giant ambient step number behind cards
      S.bigNum = reg(el('div', {
        class: 'abs display',
        style: `left:618px;top:186px;font-size:256px;color:rgba(52,211,153,0.13);letter-spacing:-0.06em;`,
      }, root, '01'));

      S.titles = [
        { b0: 28.0, b1: 32.5, L1: TYPE.line(root, 'Top 3 focus.', { x: TX, y: 274, size: 96, color: '#f4f7fb' }), L2: TYPE.line(root, 'Carry the rest.', { x: TX, y: 382, size: 78, color: '#34d399' }), num: '01' },
        { b0: 33.0, b1: 37.5, L1: TYPE.line(root, 'Habit streaks.', { x: TX, y: 274, size: 96, color: '#f4f7fb' }), L2: TYPE.line(root, 'Timezone-safe.', { x: TX, y: 382, size: 78, color: '#fbbf24' }), num: '02' },
        { b0: 38.0, b1: 41.5, L1: TYPE.line(root, 'Quick inbox.', { x: TX, y: 274, size: 96, color: '#f4f7fb' }), L2: TYPE.line(root, 'One-tap Today.', { x: TX, y: 382, size: 78, color: '#34d399' }), num: '03' },
        { b0: 42.0, b1: 999,  L1: TYPE.line(root, '30-day review.', { x: TX, y: 274, size: 92, color: '#f4f7fb' }), L2: TYPE.line(root, 'Moods & wins.', { x: TX, y: 382, size: 78, color: '#38bdf8' }), num: '04' },
      ];

      // Phone deck — 4 real live screenshots sliding diagonally!
      const ph = phoneFrame(root, 260, 524, 536, 980, true);
      S.phone = ph.outer;
      S.imgs = [
        '../assets/cap/today_full.png',
        '../assets/cap/habits_top.png',
        '../assets/cap/inbox_top.png',
        '../assets/cap/history_top.png',
      ].map((src) =>
        reg(el('img', {
          src,
          style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
        }, ph.screen))
      );

      // Clean progress bar at top inside safe zone
      const track = el('div', {
        class: 'abs',
        style: `left:${TX}px;top:218px;width:320px;height:6px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;`,
      }, root);
      S.bar = reg(el('div', { style: 'height:100%;width:100%;background:linear-gradient(90deg,#10b981,#fbbf24);transform-origin:0 50%;' }, track));
    },
    run(t, b, S) {
      put(S.bar, { sx: clamp(seg(t, 'tour', 'embarko'), 0.05, 1) });

      let activeIdx = 0;
      if (b >= 42.0) activeIdx = 3;
      else if (b >= 38.0) activeIdx = 2;
      else if (b >= 33.0) activeIdx = 1;

      put(S.bigNum, { text: S.titles[activeIdx].num });

      S.titles.forEach((item, i) => {
        if (i === activeIdx) {
          const out = i < 3 ? item.b1 : null;
          TYPE.rise(t, item.L1, item.b0, out, { preset: 'heavy', stagger: 0.09, exit: 0.25 });
          TYPE.rise(t, item.L2, item.b0 + 0.22, out, { preset: 'heavy', stagger: 0.09, exit: 0.25 });
        } else {
          hideLine(item.L1);
          hideLine(item.L2);
        }
      });

      const tilt = activeIdx % 2 === 0 ? -1.4 : 1.4;
      put(S.phone, {
        r: tilt * 0.6,
        y: lerp(40, 0, spHit(t, 'tour', 'default')),
        s: 1 + 0.03 * seg(t, 'tour', 'embarko'),
      });

      const s1 = sp(t, 't_habits', 'default');
      const s2 = sp(t, 't_inbox', 'default');
      const s3 = sp(t, 't_history', 'default');

      // Gentle vertical scroll on first screenshot + seamless horizontal swipe matching inner screen width (506px)
      put(S.imgs[0], { y: -920 * ease.inOut(seg(t, 28.5, 32.8)), x: -506 * s1 });
      put(S.imgs[1], { x: 506 * (1 - s1) - 506 * s2 });
      put(S.imgs[2], { x: 506 * (1 - s2) - 506 * s3 });
      put(S.imgs[3], { x: 506 * (1 - s3) });
    },
  });

  // ==================================================================
  // SCENE 4: EMBARKO SPLIT + 1,144+ VISITS (beats 46 -> 64, 22.3–31.0s)
  // ==================================================================
  scene({
    name: 'embarko',
    from: 'embarko',
    to: 'wow',
    build(root, S) {
      el('div', { class: 'bg-cinema' }, root);
      el('div', { class: 'grid-dark' }, root);

      S.tag = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:218px;padding:10px 22px;border-radius:999px;background:rgba(16,185,129,0.16);border:2px solid rgba(52,211,153,0.4);color:#6ee7b7;font-size:23px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;`,
      }, root, 'Shipped on Embarko'));

      S.h1 = TYPE.line(root, 'Zero Dockerfiles.', { x: TX, y: 294, size: 88, color: '#f4f7fb' });
      S.h2 = TYPE.line(root, 'Live in minutes.', { x: TX, y: 396, size: 88, color: '#34d399' });

      // Top card: Embarko prompt
      S.promptCard = reg(el('div', {
        class: 'glass-card',
        style: `left:${TX}px;top:546px;width:${SAFE_W}px;padding:36px;`,
      }, root));
      el('div', { style: 'display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap;' }, S.promptCard, `
        <span style="padding:8px 18px;border-radius:999px;background:rgba(16,185,129,0.16);color:#6ee7b7;font-size:20px;font-weight:700;">No Dockerfile</span>
        <span style="padding:8px 18px;border-radius:999px;background:rgba(251,191,36,0.16);color:#fde68a;font-size:20px;font-weight:700;">No signup</span>
        <span style="padding:8px 18px;border-radius:999px;background:rgba(56,189,248,0.16);color:#bae6fd;font-size:20px;font-weight:700;">No API key</span>`);
      el('div', {
        style: 'background:#0b0e15;border:2px solid #252f44;border-radius:20px;padding:26px;font-size:28px;font-weight:550;line-height:1.48;color:#e2e8f0;',
      }, S.promptCard, `“Put this online with <strong style="color:#34d399;">Embarko</strong>… Read <span style="color:#fde68a;">embarko.ai/docs/quickstart.md</span> and follow it.”`);

      // Bottom card: Real deployment + LIVE status + 1,144+ visits counter!
      S.liveCard = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:928px;width:${SAFE_W}px;padding:42px;border-radius:34px;background:linear-gradient(135deg,#064e3b 0%,#0f766e 100%);border:2px solid rgba(52,211,153,0.45);box-shadow:0 34px 74px -20px rgba(5,150,105,0.55);color:#ffffff;`,
      }, root));
      const lr = el('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;' }, S.liveCard);
      S.status = reg(el('span', {
        style: 'padding:10px 22px;border-radius:999px;background:rgba(255,255,255,0.18);font-size:22px;font-weight:700;',
      }, lr, '● Deploying…'));
      el('span', { style: 'font-size:21px;font-weight:600;opacity:0.86;' }, lr, 'SQLite · DATA_DIR · HTTPS');
      el('div', { style: 'font-size:42px;font-weight:800;letter-spacing:-0.025em;margin-bottom:28px;' }, S.liveCard, 'daymark-app.embarko.app');

      const metrics = el('div', { style: 'display:flex;align-items:flex-end;gap:20px;padding-top:24px;border-top:2px solid rgba(255,255,255,0.18);' }, S.liveCard);
      S.visitCount = reg(el('div', {
        class: 'display',
        style: 'font-size:88px;color:#fde68a;font-variant-numeric:tabular-nums;line-height:0.95;',
      }, metrics, '0'));
      el('div', { style: 'padding-bottom:8px;font-size:28px;font-weight:600;color:#d1fae5;line-height:1.25;' }, metrics, 'visits this week<br/><span style="font-size:22px;opacity:0.82;">Claimed &amp; permanently live</span>');
    },
    run(t, b, S) {
      put(S.tag, { y: lerp(14, 0, spHit(t, 'embarko', 'snappy')) });
      TYPE.rise(t, S.h1, 46.0, null, { preset: 'heavy', stagger: 0.1 });
      TYPE.rise(t, S.h2, 46.4, null, { preset: 'heavy', stagger: 0.1 });

      const pe = spHit(t, 'e_prompt', 'default');
      put(S.promptCard, { y: lerp(42, 0, pe), s: lerp(0.95, 1, pe), o: clamp(pe * 1.4) });

      const le = spHit(t, 'e_build', 'default');
      put(S.liveCard, { y: lerp(54, 0, le), s: lerp(0.94, 1, le) * (1 + 0.02 * seg(t, 'e_live', 'wow')), o: clamp(le * 1.4) });

      const live = b >= C.beatOf('e_live') - 0.08;
      put(S.status, {
        text: live ? '● Live & permanent' : '● Building…',
        css: live ? { backgroundColor: '#10b981', color: '#052e20' } : { backgroundColor: 'rgba(255,255,255,0.18)', color: '#ffffff' },
      });

      // Smooth count-up from 0 -> 1,144+ landing right ON the e_visits pop cue (b60.5), holding 1.7s!
      const prog = ease.out(seg(t, 'e_live', 'e_visits'));
      const num = Math.round(1144 * prog);
      put(S.visitCount, { text: live ? `${num.toLocaleString('en-US')}${prog > 0.99 ? '+' : ''}` : '—' });
    },
  });

  // ==================================================================
  // SCENE 5: THE WOW FACTOR — OFFLINE ANDROID (beats 64 -> 82, 31.0–39.7s)
  // ==================================================================
  scene({
    name: 'wow',
    from: 'wow',
    to: 'finale',
    build(root, S) {
      el('div', { class: 'bg-cinema' }, root);
      el('div', { class: 'grid-dark' }, root);

      S.tag = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:218px;padding:10px 22px;border-radius:999px;background:rgba(251,191,36,0.16);border:2px solid rgba(251,191,36,0.45);color:#fde68a;font-size:23px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;`,
      }, root, 'The Wow Factor'));

      S.h1 = TYPE.line(root, 'Airplane Mode?', { x: TX, y: 294, size: 92, color: '#f4f7fb' });
      S.h2 = TYPE.line(root, 'Still works offline.', { x: TX, y: 396, size: 84, color: '#34d399' });

      // Airplane Mode toggle bar
      S.air = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:526px;width:${SAFE_W}px;display:flex;align-items:center;justify-content:space-between;padding:22px 28px;border-radius:26px;background:#141a26;border:2px solid #2b354b;`,
      }, root));
      const al = el('div', { style: 'display:flex;align-items:center;gap:16px;' }, S.air, `
        ${planeSVG(32, '#fbbf24')}
        <div>
          <div style="font-size:26px;font-weight:700;">Android Offline Mode</div>
          <div class="sub" style="font-size:20px;color:#98a2b3;">Online · Connected</div>
        </div>`);
      S.airSub = reg(al.querySelector('.sub'));
      S.swTrack = reg(el('div', { style: 'width:86px;height:46px;border-radius:999px;background:#10b981;padding:5px;' }, S.air));
      S.swKnob = reg(el('div', { style: 'width:36px;height:36px;border-radius:999px;background:#fff;' }, S.swTrack));

      // Offline capture modal
      S.cap = reg(el('div', {
        class: 'glass-card',
        style: `left:${TX}px;top:676px;width:${SAFE_W}px;padding:38px;`,
      }, root));
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;' }, S.cap, `
        <span style="font-size:26px;font-weight:700;">IndexedDB Outbox Queue</span>
        <span style="padding:8px 18px;border-radius:999px;background:rgba(251,191,36,0.2);color:#fde68a;font-size:20px;font-weight:700;">Offline · Queued</span>`);
      const field = el('div', { style: 'background:#0a0e15;border:2px solid #273145;border-radius:20px;padding:28px;font-size:36px;font-weight:600;min-height:94px;display:flex;align-items:center;' }, S.cap);
      S.typed = reg(el('span', {}, field));
      S.caret = reg(el('span', { style: 'display:inline-block;width:4px;height:36px;background:#34d399;margin-left:4px;' }, field));
      el('div', { style: 'margin-top:20px;font-size:23px;color:#98a2b3;' }, S.cap, 'Tasks, habits &amp; evening reviews stay saved on your phone.');

      // Dark mode phone scrolling cleanly
      const ph = phoneFrame(root, 272, 668, 496, 728, true);
      S.darkPhone = ph.outer;
      S.darkImg = reg(el('img', {
        src: '../assets/cap/today_dark_full.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));

      // Synced confirmation pill
      S.toast = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1432px;width:${SAFE_W}px;display:flex;align-items:center;justify-content:center;gap:14px;padding:22px 30px;border-radius:24px;background:#10b981;color:#052e20;font-size:29px;font-weight:800;box-shadow:0 22px 46px -12px rgba(16,185,129,0.55);`,
      }, root, `${checkSVG(28, '#052e20')}<span>Reconnected — auto-synced every change</span>`));
    },
    run(t, b, S) {
      put(S.tag, { y: lerp(14, 0, spHit(t, 'wow', 'snappy')) });
      TYPE.rise(t, S.h1, 64.0, null, { preset: 'heavy', stagger: 0.1 });
      TYPE.rise(t, S.h2, 64.35, null, { preset: 'heavy', stagger: 0.1 });
      put(S.air, { y: lerp(28, 0, spHit(t, 64.2, 'default')) });

      const offlineOn = b >= C.beatOf('w_air') && b < C.beatOf('w_sync') - 0.6;
      const knobU = offlineOn ? sp(t, 'w_air', 'snappy') : b >= C.beatOf('w_sync') - 0.6 ? 1 - sp(t, C.beatOf('w_sync') - 0.6, 'snappy') : 0;
      put(S.swKnob, { x: lerp(0, 40, knobU) });
      put(S.swTrack, { css: { backgroundColor: knobU > 0.5 ? '#f59e0b' : '#10b981' } });
      put(S.airSub, { text: offlineOn ? '0 signal · Local IndexedDB active' : b >= C.beatOf('w_sync') - 0.6 ? 'Reconnected · Synced' : 'Online · Connected' });

      const swap = sp(t, 'w_dark', 'default');
      put(S.cap, { x: -1020 * swap, o: clamp(1 - swap * 1.4), hide: swap > 0.9 });
      TYPE.type(t, S.typed, 'Ship Daymark v2', 'w_type0', 'w_type1', S.caret, 73.8);

      put(S.darkPhone, { x: 1020 * (1 - swap), o: clamp(swap * 1.5), hide: swap < 0.02 });
      put(S.darkImg, { y: -1180 * ease.inOut(seg(t, 74.2, 81.2)) });

      const st = spHit(t, 'w_sync', 'snappy');
      put(S.toast, { y: lerp(38, 0, st), s: lerp(0.92, 1, st), o: clamp(st * 1.5) });
    },
  });

  // ==================================================================
  // SCENE 6: CINEMA FINALE (beats 82 -> 95, 39.7–46.0s)
  // ==================================================================
  scene({
    name: 'finale',
    from: 'finale',
    to: 'done',
    build(root, S) {
      el('div', { class: 'bg-cinema' }, root);
      el('div', { class: 'grid-dark' }, root);

      S.aura = reg(el('div', {
        class: 'abs',
        style: 'left:120px;top:400px;width:840px;height:840px;border-radius:999px;background:radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 66%);',
      }, root));

      S.lock = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:490px;display:flex;align-items:center;gap:28px;`,
      }, root, logoSVG(120, 'fin')));

      S.word = TYPE.line(root, 'Daymark', { x: TX + 154, y: 484, size: 138, color: '#f4f7fb' });

      S.tag = TYPE.line(root, 'Ditch the noise. Keep the wins.', { x: TX, y: 668, size: 52, color: '#b5bcc9' });
      S.tag.el.style.fontWeight = '550';
      S.tag.el.style.letterSpacing = '-0.025em';

      S.urlBtn = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:814px;display:inline-flex;align-items:center;gap:20px;padding:30px 46px;border-radius:999px;background:linear-gradient(135deg,#10b981 0%,#14b8a6 100%);color:#052e20;font-size:44px;font-weight:800;letter-spacing:-0.015em;box-shadow:0 24px 60px -12px rgba(16,185,129,0.55);`,
      }, root, `<span>daymark-app.embarko.app</span><span style="font-size:40px;">→</span>`));

      S.stats = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:978px;font-size:28px;font-weight:600;color:#98a2b3;`,
      }, root, '1,144+ visits this week · Free · Offline Android PWA'));

      S.hash = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1168px;display:inline-flex;align-items:center;padding:28px 46px;border-radius:28px;background:#ffffff;color:#090b0f;font-size:56px;font-weight:800;letter-spacing:-0.03em;box-shadow:0 26px 56px -14px rgba(0,0,0,0.65);`,
      }, root, `<span style="color:#059669;">#</span><span>DeployWithEmbarko</span>`));

      S.endSub = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1314px;font-size:27px;font-weight:500;color:#98a2b3;`,
      }, root, 'Deployed permanently with Embarko.'));
    },
    run(t, b, S) {
      const push = 1 + 0.032 * seg(t, 'finale', 'done');
      put(S.aura, { s: 0.92 + 0.16 * seg(t, 'finale', 'done') });

      const le = spHit(t, 'finale', 'heavy');
      put(S.lock, { y: lerp(42, 0, le), s: lerp(0.84, 1, le) * push });
      TYPE.rise(t, S.word, 82.12, null, { preset: 'heavy' });
      put(S.word.el, { s: push });

      TYPE.rise(t, S.tag, 83.6, null, { preset: 'heavy', stagger: 0.08 });

      const ue = spHit(t, 'f_url', 'snappy');
      put(S.urlBtn, { y: lerp(34, 0, ue), s: lerp(0.9, 1, ue) * (1 + 0.025 * seg(t, 'f_url', 'done')), o: clamp(ue * 1.4) });
      put(S.stats, { y: lerp(18, 0, sp(t, 87.2, 'default')), o: clamp(sp(t, 87.2, 'snappy')) });

      const he = spHit(t, 'f_hash', 'heavy');
      put(S.hash, { y: lerp(42, 0, he), s: lerp(0.86, 1, he) * (1 + 0.024 * seg(t, 'f_hash', 'done')), o: clamp(he * 1.4) });
      put(S.endSub, { y: lerp(16, 0, sp(t, 90.2, 'default')), o: clamp(sp(t, 90.2, 'snappy')) });
    },
  });

  C.start();
})();
