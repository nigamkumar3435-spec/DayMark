// Daymark #DeployWithEmbarko Vertical Showcase Reel — 48s @ 120 BPM (96 beats), 1080x1920.
// Covers all 6 required parts: Intro, Live App Tour, Embarko Experience, Hosting Live, Offline Wow Factor, URL + #DeployWithEmbarko.
(() => {
  const C = window.C;
  const { el, reg, put, scene, sp, spHit, seg, ease, lerp, clamp } = C;

  C.fonts = [
    '650 120px Display',
    '700 80px Display',
    '400 32px UI',
    '500 32px UI',
    '600 32px UI',
    '700 32px UI',
  ];

  const TX = 80;
  const SAFE_W = 880; // stays comfortably out of 9:16 right-edge platform UI zone!

  const logoSVG = (size, uid = '0') => `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="dmlg_${uid}" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#059669"/>
          <stop offset="62%" stop-color="#0d9488"/>
          <stop offset="100%" stop-color="#047857"/>
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dmlg_${uid})"/>
      <path d="M9.5 16.6L13.9 21L22.5 11.4" stroke="white" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="22.5" cy="21" r="2.1" fill="#fde68a"/>
    </svg>`;

  const checkSVG = (size = 20, color = '#ffffff') =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17l-5-5" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const planeSVG = (size = 28, color = '#f59e0b') =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.2-1.1.7l-.3.8 5.9 3.6-2.4 2.4-2.5-.6-1 1 2.7 1.7L7.8 18.5l1-1-.6-2.5 2.4-2.4 3.6 5.9.8-.3c.5-.2.8-.6.7-1.1z"/></svg>`;

  const cursorSVG = () =>
    `<svg width="46" height="46" viewBox="0 0 28 28" fill="none"><path d="M5 3.5l17.5 10.2-7.8 1.9-3.6 7.4L5 3.5z" fill="#141619" stroke="#ffffff" stroke-width="2.1" stroke-linejoin="round"/></svg>`;

  function partPill(root, num, label, dark = false) {
    return reg(el('div', {
      class: 'abs',
      style: `left:${TX}px;top:198px;display:inline-flex;align-items:center;gap:12px;padding:10px 22px;border-radius:999px;font-size:23px;font-weight:700;letter-spacing:-0.01em;border:2px solid ${dark ? 'rgba(52,211,153,0.32)' : '#d1fae5'};background:${dark ? 'rgba(16,185,129,0.14)' : '#ffffff'};color:${dark ? '#6ee7b7' : '#047857'};box-shadow:0 8px 20px -12px rgba(0,0,0,0.12);`,
    }, root, `<span style="width:9px;height:9px;border-radius:999px;background:${dark ? '#34d399' : '#059669'};"></span><span>Part ${num} · ${label}</span>`));
  }

  function phoneFrame(parent, x, y, w, h, dark = false) {
    const outer = el('div', {
      class: 'abs',
      style: `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:52px;padding:14px;background:${dark ? '#1e2433' : '#181a20'};box-shadow:0 36px 80px -22px rgba(0,0,0,${dark ? '0.78' : '0.32'}),0 4px 12px rgba(0,0,0,0.12);border:2px solid ${dark ? '#323b50' : '#2d313d'};transform-origin:50% 50%;`,
    }, parent);
    const screen = el('div', {
      style: `position:relative;width:100%;height:100%;border-radius:38px;overflow:hidden;background:${dark ? '#0c0d10' : '#f7f7f3'};`,
    }, outer);
    // Punch-hole camera dot
    el('div', {
      style: 'position:absolute;top:12px;left:50%;transform:translateX(-50%);width:16px;height:16px;border-radius:999px;background:#000;z-index:20;opacity:0.78;',
    }, screen);
    return { outer: reg(outer), screen };
  }

  function arcCursor(t, p0, p1, b0, b1) {
    const u = ease.inOut(seg(t, b0, b1));
    const mx = (p0.x + p1.x) / 2;
    const my = (p0.y + p1.y) / 2;
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const cx = mx - dy * 0.16;
    const cy = my + dx * 0.16;
    const omt = 1 - u;
    return {
      x: omt * omt * p0.x + 2 * omt * u * cx + u * u * p1.x,
      y: omt * omt * p0.y + 2 * omt * u * cy + u * u * p1.y,
    };
  }

  function clickPulse(t, beat) {
    const d = C.beatAt(t) - C.beatOf(beat);
    if (d < 0 || d > 0.7) return { o: 0, s: 0.4 };
    const u = d / 0.7;
    return { o: (1 - u) * 0.9, s: 0.5 + ease.out(u) * 1.45 };
  }

  // ==================================================================
  // PART 1: INTRO (beats 0 -> 14, 0.0–7.0s)
  // ==================================================================
  scene({
    name: 'part1',
    from: 'p1',
    to: 'p2',
    build(root, S) {
      el('div', { class: 'ambient-light' }, root);
      el('div', { class: 'dot-grid' }, root);

      S.pill = partPill(root, 1, 'Intro');

      S.a1 = TYPE.line(root, 'I built Daymark', { x: TX, y: 274, size: 88 });
      S.a2 = TYPE.line(root, 'for calm focus.', { x: TX, y: 374, size: 88, accent: [2] });

      S.b1 = TYPE.line(root, 'One quiet screen.', { x: TX, y: 274, size: 88 });
      S.b2 = TYPE.line(root, 'Your whole day.', { x: TX, y: 374, size: 88, accent: [2] });

      S.sub = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:492px;width:${SAFE_W}px;font-size:30px;font-weight:500;color:#4b5059;line-height:1.35;`,
      }, root, 'Built for students, devs & professionals tired of bloated planners.'));

      // Floating Daymark brand chip on top-left next to phone with clean breathing room
      const ph = phoneFrame(root, 290, 616, 510, 940);
      S.phone = ph.outer;
      S.imgLanding = reg(el('img', {
        src: '../assets/cap/landing.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));
      S.imgToday = reg(el('img', {
        src: '../assets/cap/today_top.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));

      S.chip = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:690px;display:flex;align-items:center;gap:12px;padding:10px 20px 10px 10px;background:#ffffff;border:2px solid #e3e3dc;border-radius:999px;box-shadow:0 16px 36px -14px rgba(0,0,0,0.18);`,
      }, root, `${logoSVG(38, 'p1')}<span style="font-size:24px;font-weight:700;color:#141619;">Daymark</span>`));
    },
    run(t, b, S) {
      put(S.pill, { y: lerp(14, 0, spHit(t, -0.3, 'snappy')) });

      TYPE.rise(t, S.a1, [-0.5, -0.38, -0.22], 6.55, { preset: 'heavy', exit: 0.28 });
      TYPE.rise(t, S.a2, [-0.1, 0.05, 0.22], 6.55, { preset: 'heavy', exit: 0.28 });

      if (b >= 6.5) {
        TYPE.rise(t, S.b1, [7.0, 7.12, 7.24], null, { preset: 'heavy' });
        TYPE.rise(t, S.b2, [7.35, 7.48, 7.62], null, { preset: 'heavy' });
      } else {
        S.b1.words.forEach((w) => put(w, { hide: true }));
        S.b2.words.forEach((w) => put(w, { hide: true }));
      }

      put(S.sub, { y: lerp(18, 0, sp(t, 0.5, 'default')), o: clamp(sp(t, 0.3, 'snappy')) });

      const pe = spHit(t, 0.15, 'default');
      put(S.phone, {
        y: lerp(70, 0, pe) - 14 * seg(t, 0, 'p2'),
        s: lerp(0.92, 1, pe) * (1 + 0.03 * seg(t, 0, 'p2')),
        r: lerp(-1.5, 0.3, pe),
      });

      // Slide real Today screenshot in smoothly over Landing on swap!
      const sw = sp(t, 'p1_swap', 'default');
      put(S.imgLanding, { x: lerp(0, -520, sw) });
      put(S.imgToday, { x: lerp(520, 0, sw) });

      const ce = spHit(t, 0.8, 'snappy');
      put(S.chip, { y: lerp(26, 0, ce), s: lerp(0.88, 1, ce), o: clamp(ce * 1.4) });
    },
  });

  // ==================================================================
  // PART 2: WHAT I BUILT — LIVE APP TOUR (beats 14 -> 38, 7.0–19.0s)
  // Scrolls real today_full.png, taps task, swipes to Habits, Inbox, History!
  // ==================================================================
  scene({
    name: 'part2',
    from: 'p2',
    to: 'p3',
    build(root, S) {
      el('div', { class: 'ambient-light' }, root);
      el('div', { class: 'dot-grid' }, root);

      S.pill = partPill(root, 2, 'What I built');

      // Sequential headlines matching each screen!
      S.t1 = TYPE.line(root, 'Top 3 & daily view.', { x: TX, y: 274, size: 78, accent: [1] });
      S.t2 = TYPE.line(root, 'Real 7-day streaks.', { x: TX, y: 274, size: 78, accent: [1] });
      S.t3 = TYPE.line(root, 'Quick-capture inbox.', { x: TX, y: 274, size: 78, accent: [1] });
      S.t4 = TYPE.line(root, '30-day history.', { x: TX, y: 274, size: 78, accent: [0] });

      S.sub = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:376px;width:${SAFE_W}px;font-size:29px;font-weight:500;color:#4b5059;`,
      }, root, 'Live screen recording from daymark-app.embarko.app'));

      // Big crisp Android phone mockup right in center safe zone
      const ph = phoneFrame(root, 268, 444, 544, 1050);
      S.phone = ph.outer;

      S.sToday = reg(el('img', {
        src: '../assets/cap/today_full.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));
      S.sHabits = reg(el('img', {
        src: '../assets/cap/habits_top.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));
      S.sInbox = reg(el('img', {
        src: '../assets/cap/inbox_top.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));
      S.sHistory = reg(el('img', {
        src: '../assets/cap/history_top.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));

      // Tap ripple ring + hand cursor inside phone screen
      S.ripple = reg(el('div', {
        style: 'position:absolute;left:0;top:0;width:72px;height:72px;border-radius:999px;border:5px solid #059669;background:rgba(16,185,129,0.18);pointer-events:none;z-index:25;',
      }, ph.screen));
      S.cursor = reg(el('div', { class: 'cursor' }, ph.screen, cursorSVG()));

      // Subtle route chip at bottom-left of frame
      S.routeChip = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1480px;padding:12px 24px;border-radius:999px;background:#141619;color:#ffffff;font-size:24px;font-weight:700;box-shadow:0 12px 26px -10px rgba(0,0,0,0.3);`,
      }, root, '/today'));
    },
    run(t, b, S) {
      put(S.pill, { y: lerp(14, 0, spHit(t, 'p2', 'snappy')) });
      put(S.sub, { o: clamp(sp(t, 14.3, 'snappy')), y: lerp(12, 0, sp(t, 14.3, 'default')) });

      // Sequential screen titles (single start beat + explicit hide outside window -> zero lingering words!)
      const hideLine = (L) => L.words.forEach((w) => put(w, { hide: true, y: 0 }));
      if (b < 22.0) TYPE.rise(t, S.t1, 14.0, 21.4, { preset: 'heavy', exit: 0.25, stagger: 0.08 });
      else hideLine(S.t1);

      if (b >= 21.75 && b < 28.0) TYPE.rise(t, S.t2, 22.0, 27.4, { preset: 'heavy', exit: 0.25, stagger: 0.09 });
      else hideLine(S.t2);

      if (b >= 27.75 && b < 33.0) TYPE.rise(t, S.t3, 28.0, 32.4, { preset: 'heavy', exit: 0.25, stagger: 0.1 });
      else hideLine(S.t3);

      if (b >= 32.75) TYPE.rise(t, S.t4, 33.0, null, { preset: 'heavy', stagger: 0.1 });
      else hideLine(S.t4);

      const pe = spHit(t, 14.05, 'default');
      put(S.phone, { y: lerp(56, 0, pe), s: lerp(0.95, 1, pe) * (1 + 0.025 * seg(t, 'p2', 'p3')) });

      // Scroll real today_full.png smoothly (natural height at w=532px is ~3114px, visible ~1072px -> max scroll ~1800px)
      const scrollY = -1480 * ease.inOut(seg(t, 17.2, 21.4));
      const swHabits = sp(t, 'p2_habits', 'default');
      const swInbox = sp(t, 'p2_inbox', 'default');
      const swHistory = sp(t, 'p2_history', 'default');

      put(S.sToday, { y: scrollY, x: -560 * swHabits });
      put(S.sHabits, { x: 560 * (1 - swHabits) - 560 * swInbox });
      put(S.sInbox, { x: 560 * (1 - swInbox) - 560 * swHistory });
      put(S.sHistory, { x: 560 * (1 - swHistory) });

      // Update live route chip
      const route = b < 21.9 ? '/today' : b < 27.9 ? '/habits' : b < 32.9 ? '/inbox' : '/history';
      put(S.routeChip, { text: route });

      // Animated arc cursor tapping Task 1 on /today and Habit 2 on /habits
      let curX = 360, curY = 780, curO = 0;
      if (b >= 14.8 && b < 17.5) {
        const p = arcCursor(t, { x: 380, y: 840 }, { x: 84, y: 825 }, 15.0, 'p2_tap1');
        curX = p.x; curY = p.y; curO = 1;
      } else if (b >= 22.8 && b < 25.8) {
        const p = arcCursor(t, { x: 360, y: 760 }, { x: 74, y: 748 }, 23.0, 'p2_tap2');
        curX = p.x; curY = p.y; curO = 1;
      }
      put(S.cursor, { x: curX, y: curY, o: curO });

      // Ripple pulse on clicks
      const r1 = clickPulse(t, 'p2_tap1');
      const r2 = clickPulse(t, 'p2_tap2');
      if (r1.o > 0.01) put(S.ripple, { x: 48, y: 789, s: r1.s, o: r1.o });
      else if (r2.o > 0.01) put(S.ripple, { x: 38, y: 712, s: r2.s, o: r2.o });
      else put(S.ripple, { o: 0 });
    },
  });

  // ==================================================================
  // PART 3: EMBARKO EXPERIENCE (beats 38 -> 52, 19.0–26.0s) — DARK FOCUS
  // ==================================================================
  scene({
    name: 'part3',
    from: 'p3',
    to: 'p4',
    build(root, S) {
      el('div', { class: 'ambient-dark' }, root);
      el('div', { class: 'dot-grid-dark' }, root);

      S.pill = partPill(root, 3, 'Using Embarko', true);

      S.h1 = TYPE.line(root, 'Shipping it felt', { x: TX, y: 274, size: 90, color: '#f4f6fa' });
      S.h2 = TYPE.line(root, 'effortless.', { x: TX, y: 374, size: 96, color: '#34d399' });

      // 3 crisp benefit pills
      const chipWrap = el('div', { class: 'abs', style: `left:${TX}px;top:526px;width:${SAFE_W}px;display:flex;gap:14px;flex-wrap:wrap;` }, root);
      S.chips = ['No Dockerfile', 'No signup', 'No API key'].map((label) =>
        reg(el('div', {
          style: 'display:inline-flex;align-items:center;gap:12px;padding:18px 28px;border-radius:999px;background:#161b26;border:2px solid #2b344a;color:#f4f6fa;font-size:28px;font-weight:700;',
        }, chipWrap, `<span style="display:flex;width:30px;height:30px;border-radius:999px;background:rgba(16,185,129,0.2);align-items:center;justify-content:center;">${checkSVG(18, '#34d399')}</span><span>${label}</span>`))
      );

      // Embarko prompt card
      S.card = reg(el('div', {
        class: 'ui-card-dark',
        style: `left:${TX}px;top:748px;width:${SAFE_W}px;padding:42px;`,
      }, root));
      el('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;' }, S.card, `
        <span style="font-size:22px;font-weight:700;color:#6ee7b7;letter-spacing:0.04em;text-transform:uppercase;">Embarko Prompt</span>
        <span style="padding:8px 18px;border-radius:999px;background:#1e2534;font-size:20px;font-weight:600;color:#98a2b3;">Copy &amp; paste</span>`);
      el('div', {
        style: 'background:#0b0e14;border:2px solid #252c3e;border-radius:22px;padding:30px;font-size:30px;font-weight:500;line-height:1.48;color:#e5e9f0;',
      }, S.card, `“Put this online with <span style="color:#34d399;font-weight:700;">Embarko</span> and give me the link to share.<br/><br/>Read <span style="color:#fde68a;font-weight:600;">embarko.ai/docs/quickstart.md</span> and follow it. Nothing to install.”`);

      S.sub = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1218px;width:${SAFE_W}px;font-size:31px;font-weight:500;color:#b5bcc9;line-height:1.4;`,
      }, root, 'One prompt gave my AI everything — persistent SQLite via DATA_DIR, HTTPS, and a live shareable link.'));
    },
    run(t, b, S) {
      put(S.pill, { y: lerp(14, 0, spHit(t, 'p3', 'snappy')) });
      TYPE.rise(t, S.h1, [38.0, 38.12, 38.22], null, { preset: 'heavy' });
      TYPE.rise(t, S.h2, [38.38], null, { preset: 'heavy' });

      const beats = ['p3_chip1', 'p3_chip2', 'p3_chip3'];
      S.chips.forEach((c, i) => {
        const ce = spHit(t, beats[i], 'snappy');
        put(c, { y: lerp(26, 0, ce), s: lerp(0.86, 1, ce), o: clamp(ce * 1.4) });
      });

      const pr = spHit(t, 'p3_prompt', 'default');
      put(S.card, { y: lerp(54, 0, pr), s: lerp(0.95, 1, pr) * (1 + 0.03 * seg(t, 'p3_prompt', 'p4')), o: clamp(pr * 1.3) });
      put(S.sub, { y: lerp(18, 0, sp(t, 47.0, 'default')), o: clamp(sp(t, 47.0, 'snappy')) });
    },
  });

  // ==================================================================
  // PART 4: HOSTING IT LIVE (beats 52 -> 68, 26.0–34.0s)
  // ==================================================================
  scene({
    name: 'part4',
    from: 'p4',
    to: 'p5',
    build(root, S) {
      el('div', { class: 'ambient-dark' }, root);
      el('div', { class: 'dot-grid-dark' }, root);

      S.pill = partPill(root, 4, 'Going live', true);

      S.h1 = TYPE.line(root, 'Paste into AI.', { x: TX, y: 274, size: 90, color: '#f4f6fa' });
      S.h2 = TYPE.line(root, 'Watch it go live.', { x: TX, y: 374, size: 90, color: '#f4f6fa' });
      S.h2.words[2].style.color = '#34d399';
      S.h2.words[3].style.color = '#34d399';

      // Sleek AI deploy terminal card
      S.term = reg(el('div', {
        class: 'ui-card-dark',
        style: `left:${TX}px;top:526px;width:${SAFE_W}px;overflow:hidden;`,
      }, root));
      const bar = el('div', { style: 'display:flex;align-items:center;justify-content:space-between;padding:22px 30px;background:#181c26;border-bottom:2px solid #252b3b;' }, S.term);
      el('div', { style: 'display:flex;align-items:center;gap:10px;' }, bar, `
        <span style="width:14px;height:14px;border-radius:999px;background:#fb7185;"></span>
        <span style="width:14px;height:14px;border-radius:999px;background:#fbbf24;"></span>
        <span style="width:14px;height:14px;border-radius:999px;background:#34d399;"></span>
        <span style="margin-left:12px;font-size:21px;font-weight:600;color:#98a2b3;">Deploy · Daymark</span>`);
      S.statusPill = reg(el('div', {
        style: 'display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:rgba(245,158,11,0.16);border:2px solid rgba(245,158,11,0.4);color:#fde68a;font-size:20px;font-weight:700;',
      }, bar, '● Building…'));

      const body = el('div', { style: 'padding:34px 32px;font-family:"UI",sans-serif;font-size:27px;line-height:1.65;' }, S.term);
      const promptRow = el('div', { style: 'color:#e5e9f0;font-weight:600;margin-bottom:24px;min-height:44px;' }, body);
      S.typed = reg(el('span', {}, promptRow));
      S.caret = reg(el('span', { style: 'display:inline-block;width:4px;height:28px;background:#34d399;margin-left:4px;' }, promptRow));

      const steps = [
        ['p4_step1', 'Read quickstart.md & data.md'],
        ['p4_step2', 'Packed full Next.js app (195 KB)'],
        ['p4_step3', 'Wired SQLite to DATA_DIR'],
        ['p4_live', 'HTTP 202 Accepted → Ready in 1.1s'],
      ];
      S.stepEls = steps.map(([beat, txt]) => ({
        beat,
        el: reg(el('div', {
          style: 'display:flex;align-items:center;gap:14px;padding:12px 0;color:#b5bcc9;font-weight:500;',
        }, body, `<span style="display:flex;width:28px;height:28px;border-radius:999px;background:rgba(16,185,129,0.2);align-items:center;justify-content:center;flex-shrink:0;">${checkSVG(16, '#34d399')}</span><span>${txt}</span>`)),
      }));

      // Live URL pop card below terminal!
      S.urlCard = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1100px;width:${SAFE_W}px;padding:34px;border-radius:30px;background:linear-gradient(135deg,#059669 0%,#0d9488 100%);box-shadow:0 28px 60px -18px rgba(5,150,105,0.55);color:#ffffff;`,
      }, root, `
        <div style="font-size:21px;font-weight:600;opacity:0.88;margin-bottom:8px;">● Live &amp; shareable right now</div>
        <div style="font-size:38px;font-weight:750;letter-spacing:-0.02em;">daymark-app.embarko.app</div>
        <div style="margin-top:16px;font-size:23px;font-weight:500;opacity:0.9;">Includes a free claim link to keep it permanently.</div>`));
    },
    run(t, b, S) {
      put(S.pill, { y: lerp(14, 0, spHit(t, 'p4', 'snappy')) });
      TYPE.rise(t, S.h1, [52.0, 52.12, 52.24], null, { preset: 'heavy' });
      TYPE.rise(t, S.h2, [52.36, 52.48, 52.58, 52.68], null, { preset: 'heavy' });

      put(S.term, { y: lerp(50, 0, spHit(t, 52.1, 'default')), s: lerp(0.95, 1, spHit(t, 52.1, 'default')) });
      TYPE.type(t, S.typed, '> "Put Daymark online with Embarko"', 53.0, 55.6, S.caret, 67.5);

      S.stepEls.forEach(({ beat, el: sEl }) => {
        const se = spHit(t, beat, 'snappy');
        put(sEl, { y: lerp(16, 0, se), o: clamp(se * 1.5) });
      });

      const isLive = b >= C.beatOf('p4_live') - 0.08;
      put(S.statusPill, {
        text: isLive ? '● Live' : '● Building…',
        s: isLive ? lerp(1.16, 1, sp(t, 'p4_live', 'snappy')) : 1,
        css: isLive
          ? { backgroundColor: 'rgba(16,185,129,0.22)', borderColor: '#34d399', color: '#6ee7b7' }
          : { backgroundColor: 'rgba(245,158,11,0.16)', borderColor: 'rgba(245,158,11,0.4)', color: '#fde68a' },
      });

      const ue = spHit(t, 'p4_url', 'heavy');
      put(S.urlCard, { y: lerp(42, 0, ue), s: lerp(0.92, 1, ue) * (1 + 0.025 * seg(t, 'p4_url', 'p5')), o: clamp(ue * 1.4) });
    },
  });

  // ==================================================================
  // PART 5: THE WOW FACTOR — OFFLINE ANDROID + DARK MODE (beats 68 -> 84)
  // ==================================================================
  scene({
    name: 'part5',
    from: 'p5',
    to: 'p6',
    build(root, S) {
      el('div', { class: 'ambient-dark' }, root);
      el('div', { class: 'dot-grid-dark' }, root);

      S.pill = partPill(root, 5, 'The wow factor', true);

      S.h1 = TYPE.line(root, 'Zero signal?', { x: TX, y: 274, size: 92, color: '#f4f6fa' });
      S.h2 = TYPE.line(root, 'Still works offline.', { x: TX, y: 374, size: 84, color: '#f4f6fa' });
      S.h2.words[2].style.color = '#34d399';

      // Interactive Airplane Mode bar
      S.airBar = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:508px;width:${SAFE_W}px;display:flex;align-items:center;justify-content:space-between;padding:20px 28px;border-radius:26px;background:#141924;border:2px solid #283044;`,
      }, root));
      const airLeft = el('div', { style: 'display:flex;align-items:center;gap:16px;' }, S.airBar, `
        ${planeSVG(32, '#f59e0b')}
        <div>
          <div style="font-size:26px;font-weight:700;color:#f4f6fa;">Airplane Mode</div>
          <div class="airSub" style="font-size:20px;color:#98a2b3;">Online · Connected</div>
        </div>`);
      S.airSub = reg(airLeft.querySelector('.airSub'));
      S.toggle = reg(el('div', {
        style: 'width:84px;height:46px;border-radius:999px;background:#2f384e;padding:5px;position:relative;',
      }, S.airBar));
      S.knob = reg(el('div', {
        style: 'width:36px;height:36px;border-radius:999px;background:#ffffff;',
      }, S.toggle));

      // Offline capture card (beats 68 -> 76.5)
      S.capCard = reg(el('div', {
        class: 'ui-card-dark',
        style: `left:${TX}px;top:656px;width:${SAFE_W}px;padding:38px;`,
      }, root));
      const ch = el('div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;' }, S.capCard, `
        <span style="font-size:26px;font-weight:700;color:#f4f6fa;">Quick Capture · Ctrl + K</span>`);
      S.queueBadge = reg(el('span', {
        style: 'padding:8px 18px;border-radius:999px;background:rgba(245,158,11,0.2);border:2px solid rgba(245,158,11,0.45);color:#fde68a;font-size:20px;font-weight:700;',
      }, ch, 'Offline · Queued'));
      const box = el('div', { style: 'background:#0c0f15;border:2px solid #283044;border-radius:20px;padding:28px;font-size:36px;font-weight:600;color:#f4f6fa;min-height:96px;display:flex;align-items:center;' }, S.capCard);
      S.capText = reg(el('span', {}, box));
      S.capCaret = reg(el('span', { style: 'display:inline-block;width:4px;height:36px;background:#34d399;margin-left:4px;' }, box));
      el('div', { style: 'margin-top:22px;font-size:23px;color:#98a2b3;' }, S.capCard, 'Saved locally in IndexedDB with FIFO outbox sync.');

      // Dark mode live phone screenshot scrolling (beats 76.5 -> 84)
      const ph = phoneFrame(root, 268, 646, 504, 756, true);
      S.darkPhone = ph.outer;
      S.darkImg = reg(el('img', {
        src: '../assets/cap/today_dark_full.png',
        style: 'position:absolute;left:0;top:0;width:100%;height:auto;display:block;',
      }, ph.screen));

      // Reconnected Sync toast!
      S.syncToast = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1442px;width:${SAFE_W}px;display:flex;align-items:center;justify-content:center;gap:14px;padding:22px 30px;border-radius:24px;background:#10b981;color:#052e20;font-size:29px;font-weight:800;box-shadow:0 20px 44px -12px rgba(16,185,129,0.55);`,
      }, root, `${checkSVG(28, '#052e20')}<span>Back online — synced all offline changes</span>`));
    },
    run(t, b, S) {
      put(S.pill, { y: lerp(14, 0, spHit(t, 'p5', 'snappy')) });
      TYPE.rise(t, S.h1, [68.0, 68.14], null, { preset: 'heavy' });
      TYPE.rise(t, S.h2, [68.26, 68.38, 68.5], null, { preset: 'heavy' });

      put(S.airBar, { y: lerp(30, 0, spHit(t, 68.2, 'default')) });

      // Airplane mode toggles ON at 70.5, OFF at 80.0!
      const isOff = b >= C.beatOf('p5_air_on') && b < C.beatOf('p5_air_off');
      const sw = isOff ? sp(t, 'p5_air_on', 'snappy') : b >= C.beatOf('p5_air_off') ? 1 - sp(t, 'p5_air_off', 'snappy') : 0;
      put(S.knob, { x: lerp(0, 38, sw) });
      put(S.toggle, { css: { backgroundColor: sw > 0.5 ? '#f59e0b' : '#10b981' } });
      put(S.airSub, {
        text: isOff ? 'No signal · Local IndexedDB active' : b >= C.beatOf('p5_air_off') ? 'Reconnected · Auto-syncing' : 'Online · Connected',
      });

      // Capture card -> Dark live phone cross-swap at beat 76.5
      const toDark = sp(t, 'p5_dark', 'default');
      put(S.capCard, { x: lerp(0, -1040, toDark), o: clamp(1 - toDark * 1.4), hide: toDark > 0.9 });
      TYPE.type(t, S.capText, 'Book Saturday dinner', 'p5_type0', 'p5_type1', S.capCaret, 76.2);
      put(S.queueBadge, { s: isOff ? lerp(0.9, 1, sp(t, 'p5_air_on', 'snappy')) : 1 });

      put(S.darkPhone, {
        x: lerp(1040, 0, toDark),
        s: lerp(0.94, 1, toDark),
        o: clamp(toDark * 1.5),
        hide: toDark < 0.02,
      });
      // Scroll real dark screenshot down to Evening Review!
      put(S.darkImg, { y: -1150 * ease.inOut(seg(t, 76.6, 82.8)) });

      const st = spHit(t, 'p5_synced', 'snappy');
      put(S.syncToast, { y: lerp(40, 0, st), s: lerp(0.9, 1, st), o: clamp(st * 1.5) });
    },
  });

  // ==================================================================
  // PART 6: LIVE LINK + #DeployWithEmbarko (beats 84 -> 96, 42.0–48.0s)
  // ==================================================================
  scene({
    name: 'part6',
    from: 'p6',
    to: 'done',
    build(root, S) {
      el('div', { class: 'ambient-light' }, root);
      el('div', { class: 'dot-grid' }, root);

      S.pill = partPill(root, 6, 'Try it live');

      S.lock = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:490px;display:flex;align-items:center;gap:28px;`,
      }, root, `${logoSVG(118, 'p6')}`));

      S.word = TYPE.line(root, 'Daymark', { x: TX + 150, y: 484, size: 136 });

      S.tag = TYPE.line(root, 'Your calm daily command center.', {
        x: TX,
        y: 668,
        size: 52,
        cls: 'display',
        color: '#4b5059',
      });
      S.tag.el.style.fontWeight = '550';
      S.tag.el.style.letterSpacing = '-0.025em';

      S.urlBtn = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:804px;display:inline-flex;align-items:center;gap:20px;padding:30px 46px;border-radius:999px;background:linear-gradient(135deg,#059669 0%,#0d9488 100%);color:#ffffff;font-size:44px;font-weight:750;letter-spacing:-0.015em;box-shadow:0 20px 48px -12px rgba(5,150,105,0.52);`,
      }, root, `<span>daymark-app.embarko.app</span><span style="font-size:40px;">→</span>`));

      S.features = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:960px;font-size:29px;font-weight:600;color:#525866;`,
      }, root, 'Free to try · Offline Android PWA · SQLite + Light/Dark'));

      // Bold required #DeployWithEmbarko closing lockup!
      S.hashtag = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1148px;display:inline-flex;align-items:center;padding:28px 46px;border-radius:28px;background:#141619;color:#ffffff;font-size:56px;font-weight:750;letter-spacing:-0.03em;box-shadow:0 24px 50px -16px rgba(20,22,25,0.4);`,
      }, root, `<span style="color:#34d399;">#</span><span>DeployWithEmbarko</span>`));

      S.subEnd = reg(el('div', {
        class: 'abs',
        style: `left:${TX}px;top:1294px;font-size:27px;font-weight:500;color:#6e7480;`,
      }, root, 'Built &amp; deployed live with no Dockerfile and no signup.'));
    },
    run(t, b, S) {
      const push = 1 + 0.032 * seg(t, 'p6', 'done');
      put(S.pill, { y: lerp(14, 0, spHit(t, 'p6', 'snappy')) });

      const le = spHit(t, 'p6', 'heavy');
      put(S.lock, { y: lerp(40, 0, le), s: lerp(0.84, 1, le) * push });
      TYPE.rise(t, S.word, [84.12], null, { preset: 'heavy' });
      put(S.word.el, { s: push });

      TYPE.rise(t, S.tag, [85.6, 85.72, 85.84, 85.96, 86.08], null, { preset: 'heavy' });

      const ue = spHit(t, 'p6_url', 'snappy');
      put(S.urlBtn, { y: lerp(32, 0, ue), s: lerp(0.9, 1, ue) * (1 + 0.025 * seg(t, 'p6_url', 'done')), o: clamp(ue * 1.4) });
      put(S.features, { y: lerp(16, 0, sp(t, 88.2, 'default')), o: clamp(sp(t, 88.2, 'snappy')) });

      const he = spHit(t, 'p6_hash', 'heavy');
      put(S.hashtag, { y: lerp(44, 0, he), s: lerp(0.88, 1, he) * (1 + 0.022 * seg(t, 'p6_hash', 'done')), o: clamp(he * 1.4) });
      put(S.subEnd, { y: lerp(16, 0, sp(t, 91.2, 'default')), o: clamp(sp(t, 91.2, 'snappy')) });
    },
  });

  C.start();
})();
