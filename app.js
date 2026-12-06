/* ============================================================
   FLOE — 浮屿
   全屏沉浸式音乐空间 · 纯静态三文件实现
   ------------------------------------------------------------
   1. 全屏门禁 + Fullscreen API 降级
   2. Web Audio 实时合成的四首原创演示曲目
   3. 沉浸歌词、动态配色、频谱、队列、本地导入
   4. 汽水音乐「自建桥」扫码授权 / 搜索 / 播放适配层
   ============================================================ */

(() => {
  "use strict";

  /* ============================================================
     SECTION 0 · Utilities
     ============================================================ */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const reduceMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false, addEventListener: () => {} };

  const pad2 = (value) => String(value).padStart(2, "0");

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const total = Math.floor(seconds + 0.0001);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hours > 0) return `${hours}:${pad2(minutes)}:${pad2(secs)}`;
    return `${minutes}:${pad2(secs)}`;
  }

  function hashString(value) {
    const input = String(value ?? "");
    let hash = 2166136261;
    for (let index = 0; index < input.length; index += 1) {
      hash ^= input.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function mulberry32(seed) {
    let state = seed >>> 0;
    return function random() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const normalized = String(hex || "").replace("#", "").trim();
    const full =
      normalized.length === 3
        ? normalized.split("").map((char) => char + char).join("")
        : normalized;
    const value = Number.parseInt(full, 16);
    if (!Number.isFinite(value)) return [255, 255, 255];
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  function rgbTuple(hex) {
    return hexToRgb(hex).join(", ");
  }

  function rgba(hex, alpha) {
    return `rgba(${rgbTuple(hex)}, ${alpha})`;
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  const storage = {
    get(key, fallback = null, session = false) {
      try {
        const bucket = session ? window.sessionStorage : window.localStorage;
        const raw = bucket.getItem(key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value, session = false) {
      try {
        const bucket = session ? window.sessionStorage : window.localStorage;
        bucket.setItem(key, JSON.stringify(value));
      } catch (error) {
        /* storage can be unavailable in private/file contexts */
      }
    },
    remove(key, session = false) {
      try {
        const bucket = session ? window.sessionStorage : window.localStorage;
        bucket.removeItem(key);
      } catch (error) {
        /* noop */
      }
    },
  };

  function setStyleProperty(node, property, value) {
    if (!node || value === undefined || value === null) return;
    node.style.setProperty(property, value);
  }

  function createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function replaceIconUse(svg, symbolId) {
    if (!svg) return;
    svg.innerHTML = `<use href="#${symbolId}"></use>`;
  }

  function isImageSource(value) {
    return (
      typeof value === "string" &&
      (/^https?:\/\//i.test(value) || /^data:image\//i.test(value) || /^blob:/i.test(value))
    );
  }

  function normalizeMediaUrl(value) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!/^https?:\/\//i.test(trimmed) && !/^blob:/i.test(trimmed)) return "";
    return trimmed;
  }

  function artistLabel(raw) {
    if (!raw) return "未知艺术家";
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) {
      return raw
        .map((item) => (typeof item === "string" ? item : item?.name || item?.nickname || ""))
        .filter(Boolean)
        .join(" / ");
    }
    return raw.name || raw.nickname || raw.artistName || "未知艺术家";
  }

  function parseNumber(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const number = Number.parseFloat(value);
      if (Number.isFinite(number)) return number;
    }
    return 0;
  }

  function readDuration(raw) {
    if (!raw) return 0;
    if (Number.isFinite(raw.duration)) {
      return raw.duration > 1000 ? raw.duration / 1000 : raw.duration;
    }
    if (Number.isFinite(raw.durationMs)) return raw.durationMs / 1000;
    if (Number.isFinite(raw.duration_ms)) return raw.duration_ms / 1000;
    if (Number.isFinite(raw.dt)) return raw.dt / 1000;
    return 0;
  }

  /* ============================================================
     SECTION 1 · Palettes, covers and demo catalogue
     ============================================================ */

  const PALETTES = {
    neon: {
      accent: "#ff8a6b",
      accent2: "#8d7bff",
      bg: "#0a0914",
      ink: "#fff6ea",
    },
    rain: {
      accent: "#f1bd80",
      accent2: "#63b9b1",
      bg: "#060f10",
      ink: "#f7f0e4",
    },
    stellar: {
      accent: "#bca3ff",
      accent2: "#72d9ff",
      bg: "#070817",
      ink: "#f4f0ff",
    },
    morning: {
      accent: "#f2a78b",
      accent2: "#f2d08a",
      bg: "#100d0b",
      ink: "#fff6ec",
    },
  };

  const COVER_PALETTE_KEYS = Object.keys(PALETTES);

  function paletteForTrack(track) {
    if (track && track.palette) return track.palette;
    const seed = hashString(track?.title || "untitled");
    return PALETTES[COVER_PALETTE_KEYS[seed % COVER_PALETTE_KEYS.length]];
  }

  function splitCoverTitle(title) {
    const chars = Array.from(String(title || "未命名").trim() || "未命名");
    if (chars.length <= 9) return [chars.join("")];
    const splitAt = Math.ceil(chars.length / 2);
    const first = chars.slice(0, splitAt).join("");
    const second = chars.slice(splitAt, splitAt + 14).join("");
    return [first, second];
  }

  function coverArtwork(track) {
    const palette = paletteForTrack(track);
    const style = track.coverStyle || COVER_PALETTE_KEYS[hashString(track.title) % 4];
    const seed = (track.seed || hashString(track.title + track.artist)) >>> 0;
    const random = mulberry32(seed);
    const titleLines = splitCoverTitle(track.title);
    const longestLine = Math.max(...titleLines.map((line) => Array.from(line).length), 1);
    const titleSize = clamp(Math.floor(560 / Math.max(4, longestLine)), 36, 74);
    const baseY = titleLines.length > 1 ? 648 : 672;
    const titleMarkup = titleLines
      .map(
        (line, index) =>
          `<text x="48" y="${baseY + index * (titleSize + 8)}" fill="${palette.ink}" font-family="'Songti SC','Noto Serif SC','STSong','SimSun',serif" font-size="${titleSize}" font-weight="500" letter-spacing="1">${escapeXml(line)}</text>`
      )
      .join("");
    const artistY = baseY + (titleLines.length - 1) * (titleSize + 8) + 34;
    const indexLabel = escapeXml(track.no || "01");
    const label = escapeXml(track.coverLabel || "FLOE SESSION");
    const artist = escapeXml(track.artist || "FLOE");
    const accent = palette.accent;
    const accent2 = palette.accent2;
    const bg = palette.bg;

    const defs = `
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stop-color="${bg}"/>
          <stop offset="55%" stop-color="${bg}"/>
          <stop offset="100%" stop-color="#050508"/>
        </linearGradient>
        <radialGradient id="glowA" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.95"/>
          <stop offset="55%" stop-color="${accent}" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="glowB" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${accent2}" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="${accent2}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="sun" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="${accent}" stop-opacity="1"/>
          <stop offset="100%" stop-color="${accent2}" stop-opacity="0.45"/>
        </linearGradient>
        <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${bg}" stop-opacity="0"/>
          <stop offset="100%" stop-color="${bg}" stop-opacity="0.98"/>
        </linearGradient>
        <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="30"/>
        </filter>
        <filter id="softSmall" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8"/>
        </filter>
        <filter id="noise" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch"/>
          <feColorMatrix type="saturate" values="0"/>
        </filter>
      </defs>`;

    const texture = `
      <rect width="800" height="800" filter="url(#noise)" opacity="0.075"/>
      <rect x="28" y="28" width="744" height="744" fill="none" stroke="${palette.ink}" stroke-opacity="0.12"/>
      <text x="48" y="76" fill="${palette.ink}" opacity="0.68" font-family="'SFMono-Regular','Cascadia Mono',monospace" font-size="12" letter-spacing="4">FLOE / ${indexLabel}</text>
      <text x="752" y="76" fill="${palette.ink}" opacity="0.4" text-anchor="end" font-family="'SFMono-Regular','Cascadia Mono',monospace" font-size="10" letter-spacing="3">${label}</text>
      <line x1="48" y1="104" x2="752" y2="104" stroke="${palette.ink}" stroke-opacity="0.16"/>
      <text x="48" y="${artistY}" fill="${palette.ink}" opacity="0.56" font-family="'SFMono-Regular','Cascadia Mono',monospace" font-size="15" letter-spacing="2">${artist}</text>
      <text x="752" y="748" text-anchor="end" fill="${palette.ink}" opacity="0.32" font-family="'SFMono-Regular','Cascadia Mono',monospace" font-size="10" letter-spacing="3">FLOE SESSION</text>
    `;

    let artwork = "";

    if (style === "neon") {
      const bars = Array.from({ length: 13 }, (_, index) => {
        const x = 70 + index * 52 + (random() - 0.5) * 8;
        const height = 80 + random() * 250;
        return `<line x1="${x.toFixed(1)}" y1="${(575 - height).toFixed(1)}" x2="${x.toFixed(1)}" y2="575" stroke="${accent}" stroke-opacity="${(0.14 + random() * 0.38).toFixed(2)}" stroke-width="${(1 + random() * 2).toFixed(1)}"/>`;
      }).join("");
      artwork = `
        <circle cx="556" cy="314" r="280" fill="url(#glowA)" filter="url(#soft)" opacity="0.55"/>
        <circle cx="556" cy="314" r="196" fill="url(#sun)"/>
        <circle cx="556" cy="314" r="196" fill="none" stroke="${palette.ink}" stroke-opacity="0.22"/>
        <g>${bars}</g>
        <rect x="0" y="560" width="800" height="240" fill="${bg}" opacity="0.45"/>
        <path d="M0 575 H800" stroke="${palette.ink}" stroke-opacity="0.28"/>
        <path d="M0 601 H800 M0 626 H800 M0 660 H800 M0 704 H800" stroke="${accent}" stroke-opacity="0.13"/>
        <path d="M60 698 C180 660 260 728 372 690 C486 651 590 704 740 660" fill="none" stroke="${accent2}" stroke-opacity="0.38" stroke-width="1.4"/>
        <circle cx="180" cy="644" r="3" fill="${palette.ink}" opacity="0.66"/>
        <circle cx="636" cy="584" r="2" fill="${palette.ink}" opacity="0.55"/>
        <circle cx="410" cy="226" r="320" fill="url(#glowB)" filter="url(#soft)" opacity="0.32"/>
        <rect width="800" height="800" fill="url(#haze)" opacity="0.4"/>
      `;
    } else if (style === "rain") {
      const streaks = Array.from({ length: 46 }, () => {
        const x = random() * 800;
        const y = 90 + random() * 520;
        const length = 40 + random() * 180;
        return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 14).toFixed(1)}" y2="${(y + length).toFixed(1)}" stroke="${palette.ink}" stroke-opacity="${(0.06 + random() * 0.2).toFixed(2)}" stroke-width="${(0.7 + random()).toFixed(1)}"/>`;
      }).join("");
      const lights = Array.from({ length: 7 }, (_, index) => {
        const x = 80 + index * 108 + random() * 30;
        const y = 430 + random() * 120;
        const radius = 42 + random() * 88;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="url(#glowA)" filter="url(#soft)" opacity="${(0.16 + random() * 0.3).toFixed(2)}"/>`;
      }).join("");
      artwork = `
        <rect width="800" height="800" fill="url(#bg)"/>
        <circle cx="606" cy="238" r="180" fill="url(#glowB)" filter="url(#soft)" opacity="0.6"/>
        <circle cx="606" cy="238" r="98" fill="${accent2}" opacity="0.18"/>
        <circle cx="606" cy="238" r="62" fill="none" stroke="${palette.ink}" stroke-opacity="0.18"/>
        ${lights}
        <path d="M0 520 C130 486 190 548 312 512 C430 478 520 530 640 498 C710 480 760 494 800 510 V800 H0Z" fill="#040a0b" opacity="0.74"/>
        <path d="M0 560 C120 526 208 588 324 552 C446 516 542 574 664 538 C730 518 770 530 800 548" fill="none" stroke="${accent}" stroke-opacity="0.3" stroke-width="1.2"/>
        ${streaks}
        <rect width="800" height="800" fill="url(#haze)" opacity="0.35"/>
      `;
    } else if (style === "stellar") {
      const stars = Array.from({ length: 90 }, () => {
        const x = random() * 800;
        const y = 110 + random() * 540;
        const radius = random() > 0.88 ? 1.6 + random() * 1.6 : 0.5 + random() * 1.1;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" fill="${palette.ink}" opacity="${(0.18 + random() * 0.7).toFixed(2)}"/>`;
      }).join("");
      artwork = `
        <circle cx="542" cy="346" r="300" fill="url(#glowB)" filter="url(#soft)" opacity="0.48"/>
        <circle cx="542" cy="346" r="174" fill="url(#sun)" opacity="0.76"/>
        <circle cx="542" cy="346" r="174" fill="none" stroke="${palette.ink}" stroke-opacity="0.28"/>
        <ellipse cx="542" cy="346" rx="292" ry="112" fill="none" stroke="${accent}" stroke-opacity="0.33" transform="rotate(-18 542 346)"/>
        <ellipse cx="542" cy="346" rx="356" ry="154" fill="none" stroke="${palette.ink}" stroke-opacity="0.12" transform="rotate(12 542 346)"/>
        ${stars}
        <circle cx="270" cy="228" r="58" fill="url(#glowA)" filter="url(#softSmall)" opacity="0.75"/>
        <circle cx="270" cy="228" r="6" fill="${palette.ink}" opacity="0.8"/>
        <path d="M0 550 C150 500 250 610 410 566 C560 526 668 606 800 560 V800 H0Z" fill="#050611" opacity="0.72"/>
        <rect width="800" height="800" fill="url(#haze)" opacity="0.28"/>
      `;
    } else {
      const hills = `
        <path d="M0 566 C130 512 214 596 342 552 C470 510 556 590 694 548 C738 534 772 540 800 552 V800 H0Z" fill="${bg}" opacity="0.52"/>
        <path d="M0 628 C174 558 268 668 420 618 C552 574 660 660 800 606 V800 H0Z" fill="#080706" opacity="0.64"/>
        <path d="M0 698 C190 640 330 724 486 678 C610 642 714 694 800 666 V800 H0Z" fill="#050505" opacity="0.74"/>
      `;
      const hazeLines = Array.from({ length: 7 }, (_, index) => {
        const y = 430 + index * 22;
        return `<line x1="${70 + index * 16}" y1="${y}" x2="${(700 - index * 24).toFixed(1)}" y2="${y}" stroke="${palette.ink}" stroke-opacity="${(0.06 + random() * 0.06).toFixed(2)}"/>`;
      }).join("");
      artwork = `
        <circle cx="568" cy="262" r="300" fill="url(#glowA)" filter="url(#soft)" opacity="0.5"/>
        <circle cx="568" cy="262" r="144" fill="url(#sun)" opacity="0.86"/>
        <circle cx="568" cy="262" r="144" fill="none" stroke="${palette.ink}" stroke-opacity="0.22"/>
        ${hills}
        ${hazeLines}
        <path d="M0 512 H800" stroke="${accent2}" stroke-opacity="0.2"/>
        <rect width="800" height="800" fill="url(#haze)" opacity="0.24"/>
      `;
    }

    const footer = `
      <g>
        ${titleMarkup}
      </g>
      ${texture}
    `;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">${defs}<rect width="800" height="800" fill="url(#bg)"/>${artwork}${footer}</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function makeLocalPalette(seed) {
    const base = PALETTES[COVER_PALETTE_KEYS[seed % COVER_PALETTE_KEYS.length]];
    return {
      ...base,
      accent: base.accent,
      accent2: base.accent2,
    };
  }

  const DEMO_TRACKS = [
    {
      uid: "demo-neon",
      id: "neon",
      type: "demo",
      no: "01",
      title: "霓虹泡影",
      artist: "浮屿合成器",
      album: "夜航手记",
      year: "2026",
      coverTag: "SYNTH DEMO",
      coverLabel: "ORIGINAL SYNTH",
      coverStyle: "neon",
      palette: PALETTES.neon,
      bpm: 96,
      bars: 64,
      root: 57,
      scale: [0, 2, 3, 5, 7, 8, 10],
      chords: [
        [0, 3, 7, 10],
        [-4, 0, 3, 7],
        [3, 7, 10, 14],
        [-2, 2, 5, 9],
      ],
      kind: "neon",
      seed: 1087,
      swing: 0,
      lyricSource: "原创演示词作 · FLOE SESSION",
      lyrics: [
        { t: 14, text: "城市把夜色 调成了蓝", tr: "The city tunes the night to blue" },
        { t: 23, text: "你的名字 在霓虹里转弯", tr: "Your name turns a corner in neon" },
        { t: 32, text: "我沿着光的边缘 慢慢走", tr: "I walk slowly along the edge of light" },
        { t: 41, text: "怕惊动 这易碎的温柔", tr: "Afraid to wake this fragile tenderness" },
        { t: 50, text: "泡影浮起 又落下", tr: "Bubbles rise, then fall" },
        { t: 59, text: "像一句 没说完的话", tr: "Like a sentence left unsaid" },
        { t: 68, text: "如果天亮 就会遗忘", tr: "If dawn makes us forget" },
        { t: 77, text: "让我再 多看你一眼", tr: "Let me look at you once more" },
        { t: 87, text: "风穿过 空荡的街", tr: "Wind slips through the empty street" },
        { t: 96, text: "把心跳 吹成了音节", tr: "Turning heartbeats into syllables" },
        { t: 106, text: "我们站在 世界背面", tr: "We stand on the far side of the world" },
        { t: 115, text: "等一场 不会来的雪", tr: "Waiting for snow that never comes" },
        { t: 126, text: "泡影浮起 又落下", tr: "Bubbles rise, then fall" },
        { t: 135, text: "像一句 没说完的话", tr: "Like a sentence left unsaid" },
        { t: 145, text: "天亮以后 各自走远", tr: "After dawn, we drift apart" },
        { t: 154, text: "留一盏 不熄灭的灯", tr: "Leave a lamp burning through the night" },
      ],
    },
    {
      uid: "demo-rain",
      id: "rain",
      type: "demo",
      no: "02",
      title: "雨落长街",
      artist: "深夜电台",
      album: "零点以后",
      year: "2026",
      coverTag: "LO-FI DEMO",
      coverLabel: "MIDNIGHT RADIO",
      coverStyle: "rain",
      palette: PALETTES.rain,
      bpm: 72,
      bars: 45,
      root: 53,
      scale: [0, 2, 4, 5, 7, 9, 11],
      chords: [
        [0, 4, 7, 11],
        [-1, 3, 6, 10],
        [-3, 1, 4, 8],
        [-5, 0, 4, 7],
      ],
      kind: "lofi",
      seed: 7341,
      swing: 0.038,
      lyricSource: "原创演示词作 · FLOE SESSION",
      lyrics: [
        { t: 14, text: "雨落在 无人长街", tr: "Rain falls on the empty street" },
        { t: 23, text: "路灯把影子 拉得好远", tr: "Streetlights stretch our shadows far" },
        { t: 32, text: "便利店的玻璃 起了雾", tr: "The storefront glass fogs over" },
        { t: 41, text: "我写下 没寄出的祝福", tr: "I write a blessing I never send" },
        { t: 50, text: "风把旧唱片 吹得沙沙响", tr: "Wind crackles through the old record" },
        { t: 59, text: "咖啡凉了 夜色还长", tr: "Coffee's cold, the night is long" },
        { t: 68, text: "我们像 两班错过的车", tr: "We're two trains that missed each other" },
        { t: 77, text: "在同一站台 各自沉默", tr: "Silent on the same platform" },
        { t: 87, text: "雨落长街 灯影摇晃", tr: "Rain on the long street, lamplight sways" },
        { t: 96, text: "谁的伞下 藏着月光", tr: "Whose umbrella hides the moonlight" },
        { t: 105, text: "如果重逢 只是想象", tr: "If reunion is only in the mind" },
        { t: 114, text: "就让雨声 替我讲", tr: "Let the rain speak for me" },
        { t: 126, text: "风把旧唱片 吹得沙沙响", tr: "Wind crackles through the old record" },
        { t: 135, text: "咖啡凉了 夜色还长", tr: "Coffee's cold, the night is long" },
        { t: 141, text: "等雨停 等天微亮", tr: "Wait for the rain to stop, for dawn" },
      ],
    },
    {
      uid: "demo-stellar",
      id: "stellar",
      type: "demo",
      no: "03",
      title: "星海漫游",
      artist: "无人舰队",
      album: "缓慢宇宙",
      year: "2026",
      coverTag: "AMBIENT DEMO",
      coverLabel: "SLOW UNIVERSE",
      coverStyle: "stellar",
      palette: PALETTES.stellar,
      bpm: 60,
      bars: 36,
      root: 50,
      scale: [0, 2, 4, 6, 7, 9, 11],
      chords: [
        [0, 4, 7, 11, 14],
        [-3, 0, 3, 7],
        [5, 9, 12, 16],
        [7, 12, 14, 17],
      ],
      kind: "ambient",
      seed: 4491,
      swing: 0,
      lyricSource: "原创演示词作 · FLOE SESSION",
      lyrics: [
        { t: 18, text: "从一颗星 到另一颗星", tr: "From one star to another" },
        { t: 28, text: "我们沿着 光年漂流", tr: "We drift across the light-years" },
        { t: 38, text: "没有坐标 也没有尽头", tr: "No coordinates, no end" },
        { t: 48, text: "只有宇宙 轻轻地呼吸", tr: "Only the universe, breathing slow" },
        { t: 59, text: "我把你的名字 写进星图", tr: "I write your name into the stars" },
        { t: 70, text: "每一夜 都亮起一次", tr: "It lights up once every night" },
        { t: 81, text: "穿过尘埃 穿过寂静", tr: "Through dust, through silence" },
        { t: 92, text: "听见时间 缓慢回音", tr: "Hear time's slow echo" },
        { t: 103, text: "如果宇宙 也会遗忘", tr: "If the universe forgets too" },
        { t: 114, text: "就让星光 记得我们", tr: "Let starlight remember us" },
        { t: 125, text: "我们沿着 光年漂流", tr: "We drift across the light-years" },
        { t: 135, text: "在无尽的夜里 相拥", tr: "Held close in the endless night" },
      ],
    },
    {
      uid: "demo-morning",
      id: "morning",
      type: "demo",
      no: "04",
      title: "晨雾车站",
      artist: "早班列车",
      album: "六点零七分",
      year: "2026",
      coverTag: "INDIE DEMO",
      coverLabel: "MORNING TRAIN",
      coverStyle: "morning",
      palette: PALETTES.morning,
      bpm: 84,
      bars: 49,
      root: 55,
      scale: [0, 2, 4, 7, 9, 11],
      chords: [
        [0, 4, 7, 11],
        [5, 9, 12, 16],
        [9, 12, 16, 19],
        [7, 12, 14, 17],
      ],
      kind: "morning",
      seed: 9902,
      swing: 0.012,
      lyricSource: "原创演示词作 · FLOE SESSION",
      lyrics: [
        { t: 12, text: "晨雾漫过 旧站台", tr: "Morning mist spills over the platform" },
        { t: 21, text: "第一班车 还没来", tr: "The first train hasn't come" },
        { t: 30, text: "你把围巾 分我一半", tr: "You share half your scarf with me" },
        { t: 39, text: "风就忽然 变得柔软", tr: "Suddenly the wind turns soft" },
        { t: 48, text: "铁轨延伸 向远方", tr: "The rails stretch into the distance" },
        { t: 57, text: "像没写完的 诗行", tr: "Like lines of an unfinished poem" },
        { t: 66, text: "我们不说 再见", tr: "We don't say goodbye" },
        { t: 75, text: "只把清晨 留在照片", tr: "We leave the morning in a photograph" },
        { t: 85, text: "车铃响起 穿过薄雾", tr: "The bell rings through the thin mist" },
        { t: 94, text: "有人出发 有人停驻", tr: "Some depart, some stay" },
        { t: 103, text: "如果明天 还能遇见", tr: "If we meet again tomorrow" },
        { t: 112, text: "就在这一站 说早安", tr: "Say good morning at this stop" },
        { t: 123, text: "铁轨延伸 向远方", tr: "The rails stretch into the distance" },
        { t: 132, text: "像没写完的 诗行", tr: "Like lines of an unfinished poem" },
      ],
    },
  ];

  function finalizeDemoTracks() {
    return DEMO_TRACKS.map((track) => {
      const duration = (track.bars * 4 * 60) / track.bpm;
      return {
        ...track,
        duration,
        coverTag: track.coverTag || "SYNTH DEMO",
        lyricSource: track.lyricSource || "原创演示词作",
        cover: coverArtwork(track),
        palette: { ...track.palette },
      };
    });
  }

  /* ============================================================
     SECTION 2 · Lyrics parsing / normalization
     ============================================================ */

  function normalizeLyrics(input) {
    if (!input) return [];
    let list = [];

    if (typeof input === "string") {
      list = parseLrc(input);
    } else if (Array.isArray(input)) {
      list = input
        .map((item) => {
          if (typeof item === "string") {
            const parsed = parseLrc(item);
            return parsed[0] || null;
          }
          if (!item || typeof item !== "object") return null;
          const time = parseNumber(item.t ?? item.time ?? item.start ?? item.startTime ?? item.timestamp);
          const text = String(item.text ?? item.line ?? item.content ?? item.lyric ?? "").trim();
          if (!text || !Number.isFinite(time)) return null;
          const tr = String(item.tr ?? item.translation ?? item.sub ?? "").trim();
          return { t: time, text, tr: tr || undefined };
        })
        .filter(Boolean);
    } else if (typeof input === "object") {
      if (Array.isArray(input.lines)) return normalizeLyrics(input.lines);
      if (typeof input.lrc === "string") return parseLrc(input.lrc);
    }

    return list
      .filter((line) => Number.isFinite(line.t) && line.text)
      .sort((a, b) => a.t - b.t)
      .reduce((result, line) => {
        const previous = result[result.length - 1];
        if (previous && Math.abs(previous.t - line.t) < 0.02 && !previous.tr) {
          previous.tr = line.text;
          return result;
        }
        if (previous && Math.abs(previous.t - line.t) < 0.02) {
          previous.text = `${previous.text} ${line.text}`;
          return result;
        }
        result.push({ ...line });
        return result;
      }, []);
  }

  function parseLrc(text) {
    const result = [];
    const rows = String(text ?? "").split(/\r?\n/);
    const timeTag = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

    rows.forEach((row) => {
      const tags = Array.from(row.matchAll(timeTag));
      if (!tags.length) return;
      const content = row
        .replace(timeTag, "")
        .replace(/<[^>]+>/g, "")
        .trim();
      if (!content) return;

      tags.forEach((tag) => {
        const minutes = Number.parseInt(tag[1], 10);
        const seconds = Number.parseInt(tag[2], 10);
        const fractionRaw = tag[3] || "0";
        const fraction = Number.parseInt(fractionRaw.padEnd(3, "0").slice(0, 3), 10) / 1000;
        const t = minutes * 60 + seconds + fraction;
        if (Number.isFinite(t)) result.push({ t, text: content });
      });
    });

    return result.sort((a, b) => a.t - b.t);
  }

  /* ============================================================
     SECTION 3 · Track normalization (local / Qishui)
     ============================================================ */

  function createLocalTrack(file, lyrics, indexSeed) {
    const rawName = file.name.replace(/\.[^.]+$/, "");
    const parts = rawName.split(/\s*[-–—]\s*/);
    const artist = parts.length > 1 ? parts[0].trim() : "本地音乐";
    const title = parts.length > 1 ? parts.slice(1).join(" - ").trim() : rawName.trim();
    const seed = hashString(title + file.name) + indexSeed;
    const palette = makeLocalPalette(seed);
    const track = {
      uid: `local-${seed}-${Date.now()}`,
      id: `local-${seed}`,
      type: "local",
      no: "L",
      title: title || "未命名音频",
      artist,
      album: "本地音乐库",
      year: "",
      coverTag: "LOCAL FILE",
      coverLabel: "LOCAL LIBRARY",
      coverStyle: COVER_PALETTE_KEYS[seed % 4],
      palette,
      duration: 0,
      lyrics: lyrics || [],
      lyricSource: lyrics?.length ? "本地 LRC 歌词" : "本地音频 · 暂无歌词",
      objectUrl: URL.createObjectURL(file),
      file,
    };
    state.objectUrls.push(track.objectUrl);
    track.cover = coverArtwork(track);
    return track;
  }

  function looksLikeTrack(value) {
    if (!value || typeof value !== "object") return false;
    const hasTitle = Boolean(value.title || value.name || value.songName || value.song_name || value.trackName);
    const hasId = Boolean(
      value.id || value.trackId || value.track_id || value.songId || value.song_id || value.vid
    );
    return hasTitle && hasId;
  }

  function collectTrackArrays(payload, limit = 6) {
    const arrays = [];
    let visited = 0;

    function visit(value, depth) {
      if (!value || depth > 4 || visited > 600 || arrays.length >= limit) return;
      visited += 1;
      if (Array.isArray(value)) {
        if (value.length && looksLikeTrack(value[0])) arrays.push(value);
        return;
      }
      if (typeof value !== "object") return;
      const keys = [
        "tracks",
        "songs",
        "items",
        "list",
        "medias",
        "media",
        "data",
        "result",
        "results",
        "mix",
        "mixed",
        "feed",
        "records",
        "resources",
      ];
      keys.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(value, key)) visit(value[key], depth + 1);
      });
      Object.values(value).forEach((child) => {
        if (child && typeof child === "object" && !Array.isArray(child)) visit(child, depth + 1);
      });
    }

    visit(payload, 0);
    return arrays;
  }

  function normalizeRemoteTrack(raw, sourceMeta = {}) {
    if (!raw || typeof raw !== "object") return null;
    const nested = raw.track || raw.song || raw.media || raw.resource || {};
    const id =
      raw.trackId ??
      raw.track_id ??
      raw.songId ??
      raw.song_id ??
      raw.id ??
      raw.vid ??
      nested.trackId ??
      nested.id;
    if (id === undefined || id === null || id === "") return null;

    const title = String(
      raw.title ??
        raw.name ??
        raw.songName ??
        raw.song_name ??
        raw.trackName ??
        nested.title ??
        nested.name ??
        "未命名歌曲"
    ).trim();
    const artist = artistLabel(
      raw.artist ??
        raw.artists ??
        raw.author ??
        raw.singer ??
        raw.singerName ??
        nested.artist ??
        nested.artists
    );
    const albumRaw = raw.album ?? nested.album;
    const album =
      typeof albumRaw === "string"
        ? albumRaw
        : albumRaw?.name || albumRaw?.title || raw.albumName || raw.album_name || sourceMeta.album || "";
    const coverCandidate =
      raw.cover ||
      raw.coverUrl ||
      raw.cover_url ||
      raw.coverLarge ||
      raw.albumCover ||
      raw.album_cover ||
      raw.pic ||
      raw.picUrl ||
      raw.image ||
      nested.cover ||
      albumRaw?.cover ||
      albumRaw?.picUrl ||
      albumRaw?.pic ||
      sourceMeta.cover ||
      "";
    const cover = isImageSource(coverCandidate) ? coverCandidate : "";
    const duration = readDuration(raw) || readDuration(nested) || parseNumber(sourceMeta.duration);
    const lyricsRaw =
      raw.lyrics ?? raw.lyric ?? raw.lrc ?? raw.lyricText ?? nested.lyrics ?? nested.lyric ?? sourceMeta.lyrics;
    const seed = hashString(`${id}-${title}`);
    const palette = makeLocalPalette(seed);
    const track = {
      uid: `qishui-${id}`,
      id: String(id),
      type: "qishui",
      no: "Q",
      title,
      artist,
      album: album || "汽水音乐",
      year: String(raw.year || raw.releaseYear || ""),
      coverTag: "QISHUI",
      coverLabel: "QISHUI MUSIC",
      coverStyle: COVER_PALETTE_KEYS[seed % 4],
      palette,
      duration,
      lyrics: normalizeLyrics(lyricsRaw),
      lyricSource: normalizeLyrics(lyricsRaw).length ? "汽水音乐 · 歌词由桥提供" : "汽水音乐 · 暂无歌词",
      raw,
      sourceMeta: { ...sourceMeta },
    };
    track.cover = cover;
    track.fallbackCover = coverArtwork(track);
    return track;
  }

  function extractRemoteTracks(payload) {
    const arrays = collectTrackArrays(payload);
    for (const array of arrays) {
      const tracks = array
        .map((item) => normalizeRemoteTrack(item))
        .filter(Boolean)
        .filter((track, index, collection) => collection.findIndex((entry) => entry.id === track.id) === index);
      if (tracks.length) return tracks;
    }
    return [];
  }

  function extractPlaylists(payload) {
    const arrays = [];
    let visited = 0;
    function visit(value, depth) {
      if (!value || depth > 4 || visited > 400 || arrays.length >= 4) return;
      visited += 1;
      if (Array.isArray(value)) {
        if (
          value.length &&
          value[0] &&
          typeof value[0] === "object" &&
          (value[0].id || value[0].playlist_id || value[0].playlistId) &&
          (value[0].name || value[0].title || value[0].playlist_name)
        ) {
          arrays.push(value);
        }
        return;
      }
      if (typeof value !== "object") return;
      ["playlists", "list", "items", "data", "result", "records"].forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(value, key)) visit(value[key], depth + 1);
      });
      Object.values(value).forEach((child) => {
        if (child && typeof child === "object" && !Array.isArray(child)) visit(child, depth + 1);
      });
    }
    visit(payload, 0);
    const source = arrays.find(Boolean) || [];
    return source
      .map((raw) => {
        const id = raw.id ?? raw.playlist_id ?? raw.playlistId;
        if (!id) return null;
        const name = String(raw.name ?? raw.title ?? raw.playlist_name ?? "未命名歌单").trim();
        const coverCandidate =
          raw.cover || raw.coverUrl || raw.cover_url || raw.pic || raw.picUrl || raw.image || "";
        return {
          id: String(id),
          name,
          cover: isImageSource(coverCandidate) ? coverCandidate : "",
          trackCount: parseNumber(raw.trackCount ?? raw.track_count ?? raw.count ?? raw.total),
        };
      })
      .filter(Boolean)
      .slice(0, 12);
  }

  /* ============================================================
     SECTION 4 · Web Audio synthesizer
     ============================================================ */

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  const midiToFrequency = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  const DRUM_PATTERNS = {
    neon: {
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      hat: [2, 6, 10, 14],
      openHat: [14],
    },
    lofi: {
      kick: [0, 7, 10],
      snare: [4, 12],
      hat: [0, 2, 4, 6, 8, 10, 12, 14],
      ghost: [15],
    },
    morning: {
      kick: [0, 8],
      snare: [4, 12],
      hat: [2, 6, 10, 14],
      shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    },
    ambient: {
      kick: [],
      snare: [],
      hat: [],
    },
  };

  const MELODY_RHYTHMS = {
    neon: [
      [{ at: 0, len: 3 }, { at: 4, len: 2 }, { at: 8, len: 3 }, { at: 12, len: 2 }],
      [{ at: 0, len: 2 }, { at: 3, len: 3 }, { at: 8, len: 2 }, { at: 11, len: 4 }],
      [{ at: 2, len: 3 }, { at: 6, len: 2 }, { at: 10, len: 4 }],
      [{ at: 0, len: 4 }, { at: 6, len: 2 }, { at: 9, len: 2 }, { at: 12, len: 3 }],
    ],
    lofi: [
      [{ at: 0, len: 5 }, { at: 8, len: 4 }],
      [{ at: 2, len: 3 }, { at: 7, len: 5 }],
      [{ at: 0, len: 4 }, { at: 6, len: 2 }, { at: 10, len: 4 }],
    ],
    ambient: [
      [{ at: 0, len: 10 }],
      [{ at: 4, len: 8 }],
      [{ at: 0, len: 6 }, { at: 8, len: 7 }],
    ],
    morning: [
      [{ at: 0, len: 2 }, { at: 4, len: 3 }, { at: 8, len: 2 }, { at: 12, len: 2 }],
      [{ at: 2, len: 3 }, { at: 6, len: 2 }, { at: 10, len: 3 }],
      [{ at: 0, len: 3 }, { at: 4, len: 2 }, { at: 7, len: 2 }, { at: 10, len: 4 }],
    ],
  };

  class SynthPlayer {
    constructor(track, options = {}) {
      if (!AudioContextClass) {
        throw new Error("当前浏览器不支持 Web Audio API");
      }
      this.track = track;
      this.volume = clamp(options.volume ?? 0.78, 0, 1);
      this.onEnded = typeof options.onEnded === "function" ? options.onEnded : null;
      this.duration = Number(track.duration) || 160;
      this.position = 0;
      this.playing = false;
      this.records = new Set();
      this.schedulerTimer = null;
      this.ctx = null;
      this.analyser = null;
      this.master = null;
      this.reverbSend = null;
      this.delaySend = null;
      this._build();
    }

    _build() {
      const context = new AudioContextClass({ latencyHint: "interactive" });
      this.ctx = context;

      this.master = context.createGain();
      this.master.gain.value = this.volume;

      this.compressor = context.createDynamicsCompressor();
      this.compressor.threshold.value = -20;
      this.compressor.knee.value = 24;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.24;

      this.analyser = context.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;

      this.master.connect(this.compressor);
      this.compressor.connect(this.analyser);
      this.analyser.connect(context.destination);

      this.reverb = context.createConvolver();
      this.reverb.buffer = this._buildImpulse(
        this.track.kind === "lofi" ? 1.8 : this.track.kind === "ambient" ? 3.8 : 2.6,
        this.track.kind === "ambient" ? 2.2 : 2.8
      );
      this.reverbSend = context.createGain();
      this.reverbSend.gain.value = 0.9;
      this.reverbReturn = context.createGain();
      this.reverbReturn.gain.value = this.track.kind === "ambient" ? 0.7 : 0.48;
      this.reverbSend.connect(this.reverb);
      this.reverb.connect(this.reverbReturn);
      this.reverbReturn.connect(this.master);

      this.delay = context.createDelay(2);
      this.delay.delayTime.value = Math.min(1.2, (60 / this.track.bpm) * 0.75);
      this.delayFeedback = context.createGain();
      this.delayFeedback.gain.value = 0.24;
      this.delayFilter = context.createBiquadFilter();
      this.delayFilter.type = "lowpass";
      this.delayFilter.frequency.value = 3000;
      this.delaySend = context.createGain();
      this.delaySend.gain.value = 1;
      this.delaySend.connect(this.delay);
      this.delay.connect(this.delayFilter);
      this.delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delay);
      this.delayFilter.connect(this.master);

      this.noiseBuffer = this._buildNoiseBuffer(2.4);
      this.crackleBuffer = this._buildCrackleBuffer(5.2);

      this.bpm = this.track.bpm;
      this.beatDuration = 60 / this.bpm;
      this.barDuration = this.beatDuration * 4;
      this.stepDuration = this.beatDuration / 4;
      this.totalSteps = this.track.bars * 16;
    }

    _buildImpulse(seconds, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(rate * seconds));
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel);
        for (let index = 0; index < length; index += 1) {
          const envelope = Math.pow(1 - index / length, decay);
          data[index] = (Math.random() * 2 - 1) * envelope;
        }
      }
      return impulse;
    }

    _buildNoiseBuffer(seconds) {
      const rate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(rate * seconds));
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        data[index] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _buildCrackleBuffer(seconds) {
      const rate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(rate * seconds));
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      const clickCount = Math.floor(seconds * 16);
      for (let index = 0; index < clickCount; index += 1) {
        const offset = Math.floor(Math.random() * (length - 80));
        const strength = Math.random() * 0.14 + 0.02;
        for (let sample = 0; sample < 80; sample += 1) {
          data[offset + sample] += (Math.random() * 2 - 1) * strength * Math.pow(1 - sample / 80, 3);
        }
      }
      return buffer;
    }

    async play() {
      if (this.playing) return;
      if (!this.ctx || this.ctx.state === "closed") this._build();
      await this.ctx.resume();
      if (this.position >= this.duration - 0.12) this.position = 0;
      this._ctxStart = this.ctx.currentTime - this.position;
      this._nextStep = Math.ceil(this.position / this.stepDuration);
      this.playing = true;
      this._startAtmosphere();
      if (this.position > 0.2 && this.position % this.barDuration > 0.18) {
        this._anchorBar();
      }
      this._scheduler();
      this.schedulerTimer = window.setInterval(() => this._scheduler(), 40);
    }

    pause() {
      if (!this.playing) return;
      this.position = this.getTime();
      this.playing = false;
      if (this.schedulerTimer) {
        window.clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
      this._stopAllSources();
    }

    seek(seconds) {
      const wasPlaying = this.playing;
      const target = clamp(seconds, 0, Math.max(0, this.duration - 0.08));
      if (wasPlaying) this.pause();
      this.position = target;
      if (wasPlaying) return this.play();
      return Promise.resolve();
    }

    getTime() {
      if (!this.playing || !this.ctx) return this.position;
      const time = this.ctx.currentTime - this._ctxStart;
      return clamp(time, 0, this.duration);
    }

    getDuration() {
      return this.duration;
    }

    getFrequencyData(target) {
      if (!this.analyser) return null;
      this.analyser.getByteFrequencyData(target);
      return target;
    }

    setVolume(value) {
      const next = clamp(value, 0, 1);
      this.volume = next;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(next, this.ctx.currentTime, 0.03);
      }
    }

    async destroy() {
      this.pause();
      if (this.ctx && this.ctx.state !== "closed") {
        try {
          await this.ctx.close();
        } catch (error) {
          /* already closed */
        }
      }
      this.ctx = null;
      this.analyser = null;
    }

    _anchorBar() {
      const position = this.position;
      const bar = Math.floor(position / this.barDuration);
      const remaining = Math.max(0.3, this.barDuration - (position % this.barDuration));
      const now = this.ctx.currentTime + 0.03;
      this._playPad(bar, now, { attack: 0.14, duration: Math.min(remaining, 1.6), gainScale: 0.55 });
      this._playBass(bar, now, 0.7);
    }

    _scheduler() {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const horizon = now + 0.42;
      let guard = 0;
      while (guard < 800) {
        guard += 1;
        if (this._nextStep >= this.totalSteps) break;
        const absoluteTime = this._ctxStart + this._nextStep * this.stepDuration;
        if (absoluteTime > horizon) break;
        if (absoluteTime >= now - 0.08) {
          this._scheduleStep(this._nextStep, absoluteTime);
        }
        this._nextStep += 1;
      }
    }

    _scheduleStep(step, when) {
      const tick = step % 16;
      const bar = Math.floor(step / 16);
      const track = this.track;
      const mainSection = bar >= 2 && bar < track.bars - 2;
      const lateSection = bar >= 6;

      if (tick === 0) {
        this._playPad(bar, when);
        this._scheduleMelody(bar, when);
      }

      const shiftedWhen = when + (tick % 2 === 1 ? (track.swing || 0) * this.beatDuration : 0);

      if (mainSection) {
        this._scheduleDrums(bar, tick, shiftedWhen);
      }

      if (mainSection && lateSection) {
        this._scheduleArp(bar, tick, shiftedWhen);
      }

      if (track.kind !== "ambient") {
        this._scheduleBassPulse(bar, tick, when);
      }
    }

    _chordNotes(bar) {
      const chord = this.track.chords[bar % this.track.chords.length];
      return chord.map((offset) => this.track.root + offset);
    }

    _playPad(bar, when, options = {}) {
      const track = this.track;
      const chord = this._chordNotes(bar);
      const kind = track.kind;
      const isAmbient = kind === "ambient";
      const attack = options.attack ?? (isAmbient ? 0.9 : kind === "lofi" ? 0.55 : 0.4);
      const duration = options.duration ?? this.barDuration * 0.96;
      const gainScale = options.gainScale ?? 1;
      const baseGain = (isAmbient ? 0.019 : kind === "lofi" ? 0.016 : 0.014) * gainScale;
      const filterFrequency = isAmbient ? 1400 : kind === "lofi" ? 780 : 1100;

      chord.forEach((note, index) => {
        const type = index % 3 === 0 ? "sawtooth" : "triangle";
        this._tone({
          type,
          frequency: midiToFrequency(note),
          when: when + index * 0.012,
          duration,
          attack,
          release: isAmbient ? 2.1 : 1.15,
          sustain: 0.7,
          gain: baseGain,
          filterType: "lowpass",
          filterFrequency: filterFrequency + index * 90,
          wet: isAmbient ? 0.72 : kind === "lofi" ? 0.45 : 0.36,
          pan: (index - (chord.length - 1) / 2) * 0.18,
          detune: index % 2 === 0 ? -5 : 5,
        });
      });

      if (!isAmbient) {
        this._tone({
          type: "sine",
          frequency: midiToFrequency(chord[0] - 12),
          when,
          duration,
          attack: attack * 0.8,
          release: 1.1,
          sustain: 0.6,
          gain: baseGain * 0.55,
          filterType: "lowpass",
          filterFrequency: 420,
          wet: 0.16,
        });
      }

      if (kind === "neon" && bar % 4 === 0) {
        this._tone({
          type: "sine",
          frequency: midiToFrequency(chord[chord.length - 1] + 12),
          when: when + 0.04,
          duration: this.barDuration * 0.5,
          attack: 0.35,
          release: 1.4,
          sustain: 0.4,
          gain: 0.008,
          wet: 0.7,
          pan: 0.25,
        });
      }
    }

    _scheduleBassPulse(bar, tick, when) {
      const track = this.track;
      const chord = this._chordNotes(bar);
      let root = chord[0];
      if (track.kind === "neon") {
        const pattern = [0, 3, 6, 8, 11, 14];
        if (!pattern.includes(tick)) return;
        if (tick === 6 || tick === 14) root += 12;
      } else if (track.kind === "lofi") {
        if (![0, 7, 10].includes(tick)) return;
      } else if (track.kind === "morning") {
        if (![0, 8, 14].includes(tick)) return;
      } else {
        return;
      }
      this._playBassPulse(bar, when, root);
    }

    _playBass(bar, when, duration = 0.55) {
      const chord = this._chordNotes(bar);
      this._playBassPulse(bar, when, chord[0], duration);
    }

    _playBassPulse(bar, when, note, duration = 0.5) {
      const track = this.track;
      const frequency = midiToFrequency(note - 24);
      const short = track.kind === "lofi";
      this._tone({
        type: "sine",
        frequency,
        when,
        duration: short ? duration * 1.2 : duration * 0.72,
        attack: short ? 0.03 : 0.008,
        release: short ? 0.4 : 0.18,
        sustain: 0.55,
        gain: short ? 0.12 : 0.16,
        filterType: "lowpass",
        filterFrequency: 380,
        wet: 0.05,
      });
      if (track.kind === "neon") {
        this._tone({
          type: "triangle",
          frequency: midiToFrequency(note - 12),
          when: when + 0.01,
          duration: duration * 0.45,
          attack: 0.006,
          release: 0.15,
          sustain: 0.4,
          gain: 0.032,
          filterType: "lowpass",
          filterFrequency: 900,
          wet: 0.12,
        });
      }
    }

    _scheduleDrums(bar, tick, when) {
      const pattern = DRUM_PATTERNS[this.track.kind] || DRUM_PATTERNS.neon;
      if (pattern.kick.includes(tick)) {
        this._playKick(when, this.track.kind === "lofi" ? 0.25 : 0.34);
      }
      if (pattern.snare.includes(tick)) {
        this._playSnare(when, this.track.kind === "lofi" ? 0.09 : 0.11);
      }
      if (pattern.hat.includes(tick)) {
        this._playHat(when, this.track.kind === "lofi" ? 0.022 : 0.026, pattern.openHat && pattern.openHat.includes(tick));
      }
      if (pattern.ghost && pattern.ghost.includes(tick)) {
        this._playSnare(when + 0.02, 0.032);
      }
      if (pattern.shaker && pattern.shaker.includes(tick)) {
        this._playShaker(when);
      }
      if (bar % 8 === 7 && tick === 15) {
        this._playSnare(when, 0.06);
      }
    }

    _playKick(when, gain) {
      this._tone({
        type: "sine",
        frequency: 145,
        glideTo: 43,
        when,
        duration: 0.26,
        attack: 0.003,
        release: 0.1,
        sustain: 0.35,
        gain,
        pan: 0,
        wet: 0.03,
      });
      this._noise({
        when,
        duration: 0.018,
        attack: 0.001,
        release: 0.01,
        gain: gain * 0.1,
        filterType: "lowpass",
        filterFrequency: 1800,
        pan: 0,
      });
    }

    _playSnare(when, gain) {
      this._noise({
        when,
        duration: 0.13,
        attack: 0.002,
        release: 0.1,
        gain,
        filterType: "bandpass",
        filterFrequency: 1850,
        q: 0.8,
        wet: 0.12,
        pan: -0.04,
      });
      this._tone({
        type: "triangle",
        frequency: 185,
        when,
        duration: 0.08,
        attack: 0.002,
        release: 0.07,
        sustain: 0.2,
        gain: gain * 0.28,
        wet: 0.04,
      });
    }

    _playHat(when, gain, open = false) {
      this._noise({
        when,
        duration: open ? 0.18 : 0.035,
        attack: 0.001,
        release: open ? 0.2 : 0.03,
        gain,
        filterType: "highpass",
        filterFrequency: 7600,
        q: 0.6,
        pan: 0.18,
        wet: 0.04,
      });
    }

    _playShaker(when) {
      this._noise({
        when,
        duration: 0.03,
        attack: 0.003,
        release: 0.035,
        gain: 0.012,
        filterType: "highpass",
        filterFrequency: 5200,
        q: 0.4,
        pan: -0.2,
        wet: 0.08,
      });
    }

    _scheduleArp(bar, tick, when) {
      const kind = this.track.kind;
      let steps;
      if (kind === "neon") steps = [0, 2, 4, 6, 8, 10, 12, 14];
      else if (kind === "lofi") steps = [2, 6, 10, 14];
      else if (kind === "morning") steps = [0, 2, 4, 6, 8, 10, 12, 14];
      else steps = [0, 6, 12];
      if (!steps.includes(tick)) return;

      const chord = this._chordNotes(bar);
      const patternIndex = [0, 1, 2, 3, 2, 1, 2, 0][(tick / 2 + bar) % 8];
      const note = chord[patternIndex % chord.length] + (kind === "neon" ? 24 : 12);
      const gain =
        kind === "neon" ? 0.020 : kind === "lofi" ? 0.012 : kind === "ambient" ? 0.014 : 0.016;

      this._tone({
        type: kind === "morning" ? "triangle" : "sine",
        frequency: midiToFrequency(note),
        when,
        duration: kind === "lofi" ? 0.5 : 0.26,
        attack: kind === "lofi" ? 0.06 : 0.006,
        release: kind === "lofi" ? 0.5 : 0.22,
        sustain: kind === "lofi" ? 0.35 : 0.18,
        gain,
        filterType: "lowpass",
        filterFrequency: kind === "lofi" ? 1800 : 4300,
        delay: kind === "neon" ? 0.2 : 0.08,
        wet: kind === "ambient" ? 0.6 : 0.28,
        pan: tick % 4 === 0 ? -0.28 : 0.28,
      });
    }

    _scheduleMelody(bar, when) {
      const track = this.track;
      const kind = track.kind;
      const isIntro = bar < 4;
      const isOutro = bar >= track.bars - 3;
      const rng = mulberry32((track.seed || 1) * 7919 + bar * 104729);

      if (kind === "ambient") {
        if (bar % 2 !== 0 || isIntro) return;
        const chord = this._chordNotes(bar);
        const note = chord[Math.floor(rng() * chord.length)] + 24;
        this._playBell(note, when, this.barDuration * 1.4, 0.05);
        if (bar % 6 === 0) {
          this._playBell(chord[0] + 31, when + this.beatDuration * 2, this.barDuration, 0.03);
        }
        return;
      }

      if (isIntro && rng() > 0.36) return;
      if (isOutro && rng() > 0.25) return;
      if (!isIntro && !isOutro && rng() > 0.78) return;

      const chord = this._chordNotes(bar);
      const rhythms = MELODY_RHYTHMS[kind] || MELODY_RHYTHMS.neon;
      const rhythm = rhythms[Math.floor(rng() * rhythms.length)];
      const chordHigh = chord.map((note) => note + 24);
      const scaleHigh = track.scale.map((offset) => track.root + 24 + offset);

      rhythm.forEach((event, index) => {
        let midi;
        if (index === 0) {
          midi = chordHigh[(bar + index) % chordHigh.length];
        } else if (rng() < 0.72) {
          midi = chordHigh[Math.floor(rng() * chordHigh.length)];
        } else {
          midi = scaleHigh[Math.floor(rng() * scaleHigh.length)];
        }
        if (rng() > 0.84) midi -= 12;
        if (rng() > 0.92) midi += 12;

        const noteWhen = when + event.at * this.stepDuration;
        const noteDuration = Math.max(0.24, event.len * this.stepDuration);

        if (kind === "neon") {
          this._playLead(midi, noteWhen, noteDuration, 0.055);
        } else if (kind === "lofi") {
          this._playKeys(midi, noteWhen, noteDuration * 1.25, 0.04);
        } else if (kind === "morning") {
          this._playPluck(midi, noteWhen, noteDuration, 0.045);
        }
      });
    }

    _playLead(note, when, duration, gain) {
      this._tone({
        type: "triangle",
        frequency: midiToFrequency(note),
        when,
        duration,
        attack: 0.08,
        release: 0.7,
        sustain: 0.62,
        gain,
        filterType: "lowpass",
        filterFrequency: 3600,
        wet: 0.5,
        delay: 0.22,
        pan: -0.05,
      });
      this._tone({
        type: "sine",
        frequency: midiToFrequency(note + 12),
        when: when + 0.015,
        duration: duration * 0.7,
        attack: 0.12,
        release: 0.9,
        sustain: 0.3,
        gain: gain * 0.3,
        wet: 0.7,
        pan: 0.18,
      });
    }

    _playKeys(note, when, duration, gain) {
      this._tone({
        type: "sine",
        frequency: midiToFrequency(note),
        when,
        duration,
        attack: 0.12,
        release: 1.1,
        sustain: 0.3,
        gain,
        filterType: "lowpass",
        filterFrequency: 2200,
        wet: 0.45,
        pan: -0.08,
      });
      this._tone({
        type: "triangle",
        frequency: midiToFrequency(note + 12),
        when: when + 0.02,
        duration: duration * 0.8,
        attack: 0.16,
        release: 0.8,
        sustain: 0.2,
        gain: gain * 0.22,
        wet: 0.5,
        pan: 0.15,
      });
    }

    _playPluck(note, when, duration, gain) {
      this._tone({
        type: "triangle",
        frequency: midiToFrequency(note),
        when,
        duration: Math.min(0.4, duration),
        attack: 0.004,
        release: 0.35,
        sustain: 0.16,
        gain,
        filterType: "lowpass",
        filterFrequency: 3000,
        delay: 0.1,
        wet: 0.28,
        pan: 0.12,
      });
    }

    _playBell(note, when, duration, gain) {
      this._tone({
        type: "sine",
        frequency: midiToFrequency(note),
        when,
        duration,
        attack: 0.5,
        release: 2.5,
        sustain: 0.24,
        gain,
        wet: 0.8,
        pan: -0.22,
      });
      this._tone({
        type: "sine",
        frequency: midiToFrequency(note + 12),
        when: when + 0.08,
        duration: duration * 0.8,
        attack: 0.6,
        release: 2,
        sustain: 0.15,
        gain: gain * 0.26,
        wet: 0.9,
        pan: 0.28,
      });
    }

    _startAtmosphere() {
      const kind = this.track.kind;
      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = kind === "neon" ? 420 : kind === "morning" ? 900 : 700;
      filter.Q.value = 0.4;

      const highpass = this.ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = kind === "stellar" || kind === "ambient" ? 200 : 160;

      const gain = this.ctx.createGain();
      gain.gain.value = kind === "lofi" ? 0.028 : kind === "ambient" ? 0.016 : 0.01;

      source.connect(filter);
      filter.connect(highpass);
      highpass.connect(gain);
      gain.connect(this.master);
      source.start();
      this._registerSource(source, gain);

      if (kind === "lofi") {
        const crackle = this.ctx.createBufferSource();
        crackle.buffer = this.crackleBuffer;
        crackle.loop = true;
        const crackleFilter = this.ctx.createBiquadFilter();
        crackleFilter.type = "highpass";
        crackleFilter.frequency.value = 1200;
        const crackleGain = this.ctx.createGain();
        crackleGain.gain.value = 0.12;
        crackle.connect(crackleFilter);
        crackleFilter.connect(crackleGain);
        crackleGain.connect(this.reverbSend);
        crackleGain.connect(this.master);
        crackle.start();
        this._registerSource(crackle, crackleGain);
      }

      if (kind === "ambient") {
        const air = this.ctx.createBufferSource();
        air.buffer = this.noiseBuffer;
        air.loop = true;
        const airFilter = this.ctx.createBiquadFilter();
        airFilter.type = "bandpass";
        airFilter.frequency.value = 3600;
        airFilter.Q.value = 0.5;
        const airGain = this.ctx.createGain();
        airGain.gain.value = 0.007;
        air.connect(airFilter);
        airFilter.connect(airGain);
        airGain.connect(this.reverbSend);
        air.start();
        this._registerSource(air, airGain);
      }
    }

    _tone(options) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const start = Math.max(options.when ?? now, now + 0.004);
      const attack = Math.max(0.002, options.attack ?? 0.01);
      const duration = Math.max(0.03, options.duration ?? 0.3);
      const release = Math.max(0.02, options.release ?? 0.2);
      const peak = Math.max(0.0002, options.gain ?? 0.05);
      const sustain = clamp(options.sustain ?? 0.55, 0.0001, 1);
      const total = attack + duration + release;
      const stopAt = start + total + 0.06;

      const oscillator = this.ctx.createOscillator();
      oscillator.type = options.type || "sine";
      oscillator.frequency.setValueAtTime(Math.max(16, options.frequency || 220), start);
      if (options.glideTo) {
        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(16, options.glideTo),
          start + Math.max(0.04, duration * 0.6)
        );
      }
      if (options.detune) oscillator.detune.setValueAtTime(options.detune, start);

      let lastNode = oscillator;
      if (options.filterType) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = options.filterType;
        filter.frequency.setValueAtTime(Math.max(80, options.filterFrequency || 2400), start);
        filter.Q.setValueAtTime(options.q ?? 0.4, start);
        lastNode.connect(filter);
        lastNode = filter;
      }

      const envelope = this.ctx.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(peak, start + attack);
      envelope.gain.exponentialRampToValueAtTime(
        Math.max(0.00012, peak * sustain),
        start + attack + duration
      );
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + total);
      lastNode.connect(envelope);
      this._route(envelope, options);
      oscillator.start(start);
      oscillator.stop(stopAt);
      this._registerSource(oscillator, envelope);
    }

    _noise(options) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const start = Math.max(options.when ?? now, now + 0.003);
      const attack = Math.max(0.001, options.attack ?? 0.002);
      const duration = Math.max(0.01, options.duration ?? 0.1);
      const release = Math.max(0.01, options.release ?? 0.05);
      const peak = Math.max(0.00012, options.gain ?? 0.05);
      const total = attack + duration + release;

      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      const offset = Math.random() * Math.max(0.01, this.noiseBuffer.duration - 0.5);

      let lastNode = source;
      const filter = this.ctx.createBiquadFilter();
      filter.type = options.filterType || "highpass";
      filter.frequency.setValueAtTime(options.filterFrequency || 4000, start);
      filter.Q.setValueAtTime(options.q ?? 0.6, start);
      lastNode.connect(filter);
      lastNode = filter;

      const envelope = this.ctx.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(peak, start + attack);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + total);
      lastNode.connect(envelope);
      this._route(envelope, options);
      source.start(start, offset);
      source.stop(start + total + 0.03);
      this._registerSource(source, envelope);
    }

    _route(node, options = {}) {
      let lastNode = node;
      if (typeof this.ctx.createStereoPanner === "function" && options.pan) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = clamp(options.pan, -1, 1);
        lastNode.connect(panner);
        lastNode = panner;
      }
      lastNode.connect(this.master);
      if (options.wet) {
        const send = this.ctx.createGain();
        send.gain.value = clamp(options.wet, 0, 1);
        lastNode.connect(send);
        send.connect(this.reverbSend);
      }
      if (options.delay) {
        const send = this.ctx.createGain();
        send.gain.value = clamp(options.delay, 0, 1);
        lastNode.connect(send);
        send.connect(this.delaySend);
      }
    }

    _registerSource(source, envelope) {
      const record = { source, envelope };
      this.records.add(record);
      source.onended = () => {
        this.records.delete(record);
      };
    }

    _stopAllSources() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.records.forEach((record) => {
        try {
          record.envelope.gain.cancelScheduledValues(now);
          record.envelope.gain.setTargetAtTime(0.0001, now, 0.025);
        } catch (error) {
          /* noop */
        }
        try {
          record.source.stop(now + 0.09);
        } catch (error) {
          /* source may already have ended */
        }
      });
      this.records.clear();
    }
  }

  /* ============================================================
     SECTION 5 · HTML audio player (local files / Qishui bridge)
     ============================================================ */

  class ElementPlayer {
    constructor(src, options = {}) {
      this.audio = new Audio();
      this.audio.preload = "auto";
      this.audio.volume = clamp(options.volume ?? 0.78, 0, 1);
      this.audio.src = src;
      this.onEnded = typeof options.onEnded === "function" ? options.onEnded : null;
      this.onError = typeof options.onError === "function" ? options.onError : null;
      this.onLoaded = typeof options.onLoaded === "function" ? options.onLoaded : null;
      this.destroyed = false;

      this._handleEnded = () => {
        if (this.destroyed) return;
        this.onEnded?.();
      };
      this._handleMetadata = () => {
        if (this.destroyed) return;
        if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
          this.onLoaded?.(this.audio.duration);
        }
      };
      this._handleError = () => {
        if (this.destroyed) return;
        const error = this.audio.error;
        const message =
          error?.code === 4
            ? "音频格式无法播放，或音频地址已失效。"
            : error?.code === 2
              ? "音频网络请求失败，可能是地址过期或跨域限制。"
              : error?.code === 3
                ? "音频解码失败。"
                : "音频加载失败。";
        this.onError?.(new Error(message));
      };

      this.audio.addEventListener("ended", this._handleEnded);
      this.audio.addEventListener("loadedmetadata", this._handleMetadata);
      this.audio.addEventListener("error", this._handleError);
    }

    async play() {
      if (this.destroyed) throw new Error("播放器已被释放");
      await this.audio.play();
    }

    pause() {
      if (this.destroyed) return;
      this.audio.pause();
    }

    getTime() {
      if (this.destroyed) return 0;
      return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
    }

    getDuration() {
      if (this.destroyed) return 0;
      return Number.isFinite(this.audio.duration) && this.audio.duration > 0 ? this.audio.duration : 0;
    }

    getFrequencyData() {
      return null;
    }

    seek(seconds) {
      if (this.destroyed) return;
      const duration = this.getDuration();
      this.audio.currentTime = clamp(seconds, 0, duration > 0 ? duration - 0.05 : seconds);
    }

    setVolume(value) {
      if (this.destroyed) return;
      this.audio.volume = clamp(value, 0, 1);
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      try {
        this.audio.pause();
      } catch (error) {
        /* noop */
      }
      this.audio.removeEventListener("ended", this._handleEnded);
      this.audio.removeEventListener("loadedmetadata", this._handleMetadata);
      this.audio.removeEventListener("error", this._handleError);
      this.audio.removeAttribute("src");
      this.audio.load();
    }
  }

  /* ============================================================
     SECTION 6 · Application state & DOM
     ============================================================ */

  const STORAGE_KEYS = {
    settings: "floe.settings.v1",
    volume: "floe.volume.v1",
    bridgeBase: "floe.bridge.base.v1",
    bridgeSession: "floe.bridge.session.v1",
  };

  function loadSettings() {
    const defaults = {
      fontSize: "m",
      translation: true,
      motion: !reduceMotionQuery.matches,
      focus: false,
    };
    const stored = storage.get(STORAGE_KEYS.settings, {});
    if (!stored || typeof stored !== "object") return defaults;
    return {
      fontSize: ["s", "m", "l"].includes(stored.fontSize) ? stored.fontSize : defaults.fontSize,
      translation: typeof stored.translation === "boolean" ? stored.translation : defaults.translation,
      motion: typeof stored.motion === "boolean" ? stored.motion : defaults.motion,
      focus: typeof stored.focus === "boolean" ? stored.focus : defaults.focus,
    };
  }

  const demoQueue = finalizeDemoTracks();
  const initialVolume = (() => {
    const saved = Number(storage.get(STORAGE_KEYS.volume, 0.78));
    return Number.isFinite(saved) ? clamp(saved, 0, 1) : 0.78;
  })();

  const state = {
    entered: false,
    leavingApp: false,
    guardOpen: false,
    fullscreenMode: "none", // none | pending | fullscreen | fallback
    suppressGuard: false,
    fullscreenSupported: true,
    queue: demoQueue.slice(),
    currentIndex: 0,
    current: demoQueue[0],
    player: null,
    playing: false,
    loading: false,
    loadToken: 0,
    duration: demoQueue[0].duration,
    position: 0,
    endHandled: false,
    shuffle: false,
    repeat: "all",
    volume: initialVolume,
    lastVolume: initialVolume > 0 ? initialVolume : 0.78,
    muted: false,
    settings: loadSettings(),
    lyricLines: [],
    lyricElements: [],
    activeLyricIndex: -2,
    lastUiUpdate: 0,
    lastVizUpdate: 0,
    idleTimer: null,
    toastTimer: null,
    scrubPreview: null,
    scrubbing: false,
    seekPointerId: null,
    palette: demoQueue[0].palette,
    mediaSessionSetup: false,
    objectUrls: [],
    bridge: {
      base: String(storage.get(STORAGE_KEYS.bridgeBase, "") || ""),
      session: String(storage.get(STORAGE_KEYS.bridgeSession, "", true) || ""),
      online: false,
      connecting: false,
      restored: false,
      user: null,
      playlists: [],
      searchBusy: false,
      playlistBusy: false,
    },
    qr: {
      token: "",
      timer: null,
      attempts: 0,
      active: false,
      starting: false,
    },
    lastFocus: null,
    viz: {
      canvas: null,
      context: null,
      width: 0,
      height: 0,
      dpr: 1,
      particles: [],
      freq: null,
      values: [],
      lastDraw: 0,
    },
  };

  const dom = {};

  function cacheDom() {
    const ids = [
      "app",
      "gate",
      "gateBg",
      "gateCover",
      "gateInfoBtn",
      "enterBtn",
      "gateNote",
      "gateFallbackNote",
      "guard",
      "guardEnterBtn",
      "guardLeaveBtn",
      "topbar",
      "brandHome",
      "sourceChip",
      "sourceChipLabel",
      "lyricsModeBtn",
      "settingsBtn",
      "queueBtn",
      "queueBadge",
      "coverImage",
      "coverTag",
      "trackNumber",
      "albumKicker",
      "albumTitle",
      "albumArtist",
      "albumInfo",
      "qualityLabel",
      "translationBtn",
      "lyricsViewport",
      "lyricsList",
      "lyricsEmpty",
      "lyricSource",
      "progress",
      "progressFill",
      "progressBuffer",
      "seekRange",
      "seekTooltip",
      "currentTime",
      "durationTime",
      "miniCover",
      "miniTitle",
      "miniArtist",
      "formatLabel",
      "shuffleBtn",
      "prevBtn",
      "playBtn",
      "playIcon",
      "playLoading",
      "nextBtn",
      "repeatBtn",
      "repeatOne",
      "muteBtn",
      "volumeIcon",
      "volumeRange",
      "sourceBadge",
      "queueBtn2",
      "fullscreenBtn",
      "fullscreenIcon",
      "scrim",
      "drawer",
      "drawerCloseBtn",
      "tabQueue",
      "tabQishui",
      "queuePane",
      "qishuiPane",
      "queueCount",
      "qishuiTabDot",
      "importBtn",
      "fileInput",
      "queueList",
      "queueEmpty",
      "queueDemoBtn",
      "bridgeDisconnected",
      "bridgeBaseInput",
      "bridgeConnectBtn",
      "bridgeHelpBtn",
      "bridgeStatus",
      "bridgeStatusText",
      "qrEntry",
      "qrLoginBtn",
      "sessionInput",
      "sessionSaveBtn",
      "bridgeConnected",
      "accountAvatar",
      "accountName",
      "accountSub",
      "bridgeDisconnectBtn",
      "demoSourceBtn",
      "qishuiSourceBtn",
      "qishuiSearchInput",
      "qishuiSearchBtn",
      "playlistsRefreshBtn",
      "playlistGrid",
      "playlistEmpty",
      "qishuiResultsTitle",
      "qishuiResults",
      "qishuiResultsEmpty",
      "settingsPopover",
      "settingsCloseBtn",
      "fontSizeSegmented",
      "translationSwitch",
      "motionSwitch",
      "focusSwitch",
      "fullscreenStatus",
      "engineLabel",
      "settingsSource",
      "settingsAboutBtn",
      "settingsExitBtn",
      "infoModal",
      "infoCloseBtn",
      "apiSpec",
      "copySpecBtn",
      "qrModal",
      "qrImage",
      "qrPlaceholder",
      "qrStatus",
      "qrCloseBtn",
      "qrCancelBtn",
      "qrRetryBtn",
      "toast",
      "toastText",
      "visualizer",
      "ambientCover",
    ];

    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });

    dom.body = document.body;
    dom.gateCardMeta = {
      first: document.querySelector(".gate-card__meta span:first-child"),
      second: document.querySelector(".gate-card__meta span:last-child"),
    };
    dom.bridgeConnectLabel = dom.bridgeConnectBtn?.querySelector("span");
    dom.qrPlaceholderText = dom.qrPlaceholder?.querySelector("p");
    dom.footer = document.querySelector(".player");
  }

  /* ============================================================
     SECTION 7 · Fullscreen + entry flow
     ============================================================ */

  function getFullscreenElement() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement ||
      null
    );
  }

  function detectFullscreenSupport() {
    const root = document.documentElement;
    return Boolean(
      root.requestFullscreen ||
        root.webkitRequestFullscreen ||
        root.msRequestFullscreen ||
        (document.fullscreenEnabled ?? document.webkitFullscreenEnabled)
    );
  }

  async function requestPageFullscreen() {
    const root = document.documentElement;
    const request =
      root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen;
    if (!request) return false;
    try {
      const result = request.call(root);
      if (result && typeof result.then === "function") await result;
      await wait(90);
      return Boolean(getFullscreenElement());
    } catch (error) {
      return false;
    }
  }

  async function exitPageFullscreen() {
    if (!getFullscreenElement()) return true;
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (!exit) return false;
    try {
      const result = exit.call(document);
      if (result && typeof result.then === "function") await result;
      return true;
    } catch (error) {
      return false;
    }
  }

  function updateFullscreenChrome() {
    const isFullscreen = Boolean(getFullscreenElement());
    if (dom.fullscreenIcon) {
      replaceIconUse(dom.fullscreenIcon, isFullscreen ? "i-compress" : "i-expand");
    }
    if (dom.fullscreenBtn) {
      dom.fullscreenBtn.setAttribute("aria-label", isFullscreen ? "退出全屏" : "进入全屏");
      dom.fullscreenBtn.title = isFullscreen ? "退出全屏" : "进入全屏";
    }
    if (dom.fullscreenStatus) {
      if (!state.entered) {
        dom.fullscreenStatus.textContent = "等待进入";
      } else if (state.fullscreenMode === "fallback") {
        dom.fullscreenStatus.textContent = "沉浸模式";
      } else if (isFullscreen) {
        dom.fullscreenStatus.textContent = "已锁定";
      } else {
        dom.fullscreenStatus.textContent = "已退出";
      }
    }
  }

  function updateGateCopy() {
    state.fullscreenSupported = detectFullscreenSupport();
    if (!state.fullscreenSupported) {
      dom.gateFallbackNote.hidden = false;
      dom.gateNote.hidden = true;
      const label = dom.enterBtn.querySelector(".enter-btn__text");
      if (label) label.textContent = "进入沉浸空间";
    } else {
      dom.gateFallbackNote.hidden = true;
      dom.gateNote.hidden = false;
      const label = dom.enterBtn.querySelector(".enter-btn__text");
      if (label) label.textContent = "进入全屏空间";
    }
  }

  function updateEnterButtonText() {
    const label = dom.enterBtn?.querySelector(".enter-btn__text");
    if (!label) return;
    label.textContent = state.fullscreenSupported ? "进入全屏空间" : "进入沉浸空间";
  }

  async function enterApp() {
    if (state.entered) return;
    state.entered = true;
    state.leavingApp = false;
    state.fullscreenMode = "pending";
    state.endHandled = false;
    updateFullscreenChrome();
    dom.gate.classList.add("is-leaving");
    dom.body.classList.add("is-entered");
    dom.body.classList.remove("is-gate-open");
    syncInertState();
    window.setTimeout(() => {
      if (state.entered) dom.gate.hidden = true;
    }, 900);

    const fullscreenPromise = requestPageFullscreen();

    // Playback is started inside the same user gesture. For the very first
    // visit this initialises the AudioContext while activation is still valid.
    if (state.player) {
      await resumePlayback();
    } else {
      loadTrack(state.currentIndex, { autoplay: true });
    }

    fullscreenPromise
      .then((ok) => {
        if (!state.entered) return;
        state.fullscreenMode = ok ? "fullscreen" : "fallback";
        updateFullscreenChrome();
        if (!ok) {
          showToast(
            state.fullscreenSupported
              ? "浏览器没有授予全屏权限，已切换为铺满视口的沉浸模式。"
              : "当前浏览器不支持网页全屏，已切换为沉浸模式。",
            "info",
            4200
          );
        }
      })
      .catch(() => {
        state.fullscreenMode = "fallback";
        updateFullscreenChrome();
      });
  }

  async function leaveApp() {
    if (state.leavingApp) return;
    state.leavingApp = true;
    state.suppressGuard = true;
    pausePlayback();
    closeGuard();
    closeAllOverlays();
    if (getFullscreenElement()) {
      await exitPageFullscreen();
    }
    state.entered = false;
    state.suppressGuard = false;
    state.fullscreenMode = "none";
    dom.body.classList.remove("is-entered", "is-guard-open", "is-playing", "ui-idle");
    dom.body.classList.add("is-gate-open");
    dom.gate.hidden = false;
    // Force a frame so the entry animation replays cleanly.
    void dom.gate.offsetHeight;
    dom.gate.classList.remove("is-leaving");
    syncInertState();
    updateFullscreenChrome();
    window.setTimeout(() => {
      state.leavingApp = false;
    }, 350);
  }

  function openGuard() {
    if (state.guardOpen || !state.entered) return;
    state.guardOpen = true;
    const wasPlaying = state.playing;
    state.shouldResumeAfterGuard = wasPlaying;
    pausePlayback();
    closeDrawer();
    closeSettings();
    closeInfoModal();
    closeQrModal();
    dom.guard.hidden = false;
    dom.body.classList.add("is-guard-open");
    syncInertState();
    window.setTimeout(() => dom.guardEnterBtn?.focus(), 40);
    updateFullscreenChrome();
  }

  function closeGuard() {
    if (!state.guardOpen) return;
    state.guardOpen = false;
    dom.guard.hidden = true;
    dom.body.classList.remove("is-guard-open");
    syncInertState();
  }

  async function guardReenter() {
    const ok = await requestPageFullscreen();
    if (!ok) {
      showToast(
        state.fullscreenSupported
          ? "无法进入全屏，请再次点击按钮，或检查浏览器是否允许全屏。"
          : "当前浏览器不支持网页全屏。",
        "error",
        4200
      );
      return;
    }
    state.fullscreenMode = "fullscreen";
    closeGuard();
    updateFullscreenChrome();
    if (state.shouldResumeAfterGuard) {
      state.shouldResumeAfterGuard = false;
      await resumePlayback();
    }
  }

  function handleFullscreenChange() {
    const isFullscreen = Boolean(getFullscreenElement());
    if (isFullscreen) {
      if (state.entered) state.fullscreenMode = "fullscreen";
    } else if (
      state.entered &&
      state.fullscreenMode === "fullscreen" &&
      !state.leavingApp &&
      !state.suppressGuard
    ) {
      state.fullscreenMode = "none";
      openGuard();
    }
    updateFullscreenChrome();
  }

  async function toggleFullscreen() {
    if (getFullscreenElement()) {
      state.suppressGuard = false;
      await exitPageFullscreen();
      return;
    }
    if (!state.entered) return;
    const ok = await requestPageFullscreen();
    if (ok) {
      state.fullscreenMode = "fullscreen";
      updateFullscreenChrome();
    } else {
      state.fullscreenMode = "fallback";
      showToast("当前环境无法切换到全屏，已保持沉浸模式。", "info", 3400);
      updateFullscreenChrome();
    }
  }

  /* ============================================================
     SECTION 8 · Toast / overlays
     ============================================================ */

  function syncInertState() {
    if (!dom.app) return;
    const shouldBeInert = !state.entered || state.guardOpen || Boolean(topOverlay());
    dom.app.inert = shouldBeInert;
  }

  function showToast(message, tone = "info", duration = 3200) {
    if (!dom.toast || !dom.toastText) return;
    window.clearTimeout(state.toastTimer);
    dom.toastText.textContent = String(message || "");
    dom.toast.classList.toggle("is-error", tone === "error");
    dom.toast.classList.add("is-visible");
    state.toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, duration);
  }

  function openDrawer(tab = "queue") {
    closeSettings();
    switchDrawerTab(tab);
    dom.scrim.hidden = false;
    dom.drawer.classList.add("is-open");
    dom.drawer.setAttribute("aria-hidden", "false");
    dom.body.classList.add("is-overlay-open");
    clearIdleTimer();
    syncInertState();
    window.setTimeout(() => dom.drawerCloseBtn?.focus(), 60);
    if (tab === "qishui") maybeRestoreBridge();
  }

  function closeDrawer() {
    if (!dom.drawer) return;
    const wasOpen = dom.drawer.classList.contains("is-open");
    dom.drawer.classList.remove("is-open");
    dom.drawer.setAttribute("aria-hidden", "true");
    dom.scrim.hidden = true;
    dom.body.classList.remove("is-overlay-open");
    syncInertState();
    if (wasOpen) restoreFocus();
    scheduleIdle();
  }

  function switchDrawerTab(tab) {
    const isQueue = tab === "queue";
    dom.tabQueue.classList.toggle("is-active", isQueue);
    dom.tabQishui.classList.toggle("is-active", !isQueue);
    dom.tabQueue.setAttribute("aria-selected", String(isQueue));
    dom.tabQishui.setAttribute("aria-selected", String(!isQueue));
    dom.queuePane.hidden = !isQueue;
    dom.qishuiPane.hidden = isQueue;
    if (!isQueue) {
      maybeRestoreBridge();
      updateBridgeUI();
    }
  }

  function openSettings() {
    if (dom.settingsPopover.hidden) {
      state.lastFocus = document.activeElement;
      dom.settingsPopover.hidden = false;
      dom.settingsPopover.setAttribute("aria-hidden", "false");
      requestAnimationFrame(() => dom.settingsPopover.classList.add("is-open"));
      dom.body.classList.add("is-overlay-open");
      clearIdleTimer();
      syncInertState();
      window.setTimeout(() => dom.settingsPopover.querySelector("button")?.focus(), 60);
    } else {
      closeSettings();
    }
  }

  function closeSettings() {
    if (!dom.settingsPopover || dom.settingsPopover.hidden) return;
    dom.settingsPopover.classList.remove("is-open");
    dom.settingsPopover.setAttribute("aria-hidden", "true");
    window.setTimeout(() => {
      if (!dom.settingsPopover.classList.contains("is-open")) {
        dom.settingsPopover.hidden = true;
        syncInertState();
        restoreFocus();
        scheduleIdle();
      }
    }, 220);
    dom.body.classList.remove("is-overlay-open");
  }

  function openOverlay(overlay) {
    if (!overlay) return;
    state.lastFocus = document.activeElement;
    overlay.hidden = false;
    dom.body.classList.add("is-overlay-open");
    clearIdleTimer();
    syncInertState();
    const closeBtn = overlay.querySelector(".icon-btn");
    window.setTimeout(() => closeBtn?.focus(), 50);
  }

  function closeOverlay(overlay) {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    if (dom.infoModal.hidden && dom.qrModal.hidden && !dom.drawer.classList.contains("is-open") && dom.settingsPopover.hidden) {
      dom.body.classList.remove("is-overlay-open");
      scheduleIdle();
    }
    syncInertState();
    restoreFocus();
  }

  function openInfoModal() {
    closeSettings();
    openOverlay(dom.infoModal);
  }

  function closeInfoModal() {
    closeOverlay(dom.infoModal);
  }

  function closeQrModal() {
    if (!dom.qrModal || dom.qrModal.hidden) {
      stopQrPolling();
      state.qr.active = false;
      return;
    }
    stopQrPolling();
    state.qr.active = false;
    closeOverlay(dom.qrModal);
  }

  function restoreFocus() {
    if (!state.lastFocus || state.lastFocus === document.body) return;
    try {
      if (typeof state.lastFocus.focus === "function" && state.lastFocus.isConnected) {
        state.lastFocus.focus({ preventScroll: true });
      }
    } catch (error) {
      /* noop */
    }
  }

  function closeAllOverlays() {
    closeDrawer();
    closeSettings();
    closeInfoModal();
    closeQrModal();
  }

  function topOverlay() {
    if (dom.qrModal && !dom.qrModal.hidden) return dom.qrModal;
    if (dom.infoModal && !dom.infoModal.hidden) return dom.infoModal;
    if (dom.drawer && dom.drawer.classList.contains("is-open")) return dom.drawer;
    if (dom.settingsPopover && !dom.settingsPopover.hidden) return dom.settingsPopover;
    return null;
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    const overlay = topOverlay();
    if (!overlay) return;
    const focusables = $$(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      overlay
    ).filter((node) => node.offsetParent !== null || node === document.activeElement);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ============================================================
     SECTION 9 · Artwork, palette & metadata rendering
     ============================================================ */

  function ensureTrackArtwork(track) {
    if (!track) return "";
    if (!track.palette) track.palette = makeLocalPalette(hashString(track.title || track.uid));
    if (!track.fallbackCover) track.fallbackCover = coverArtwork(track);
    if (!track.cover) track.cover = track.fallbackCover;
    return track.cover || track.fallbackCover;
  }

  function cssImageUrl(value) {
    return `url(${JSON.stringify(String(value))})`;
  }

  function setImageSource(image, source, fallback) {
    if (!image) return;
    const safeSource = isImageSource(source) ? source : fallback;
    const safeFallback = isImageSource(fallback) ? fallback : safeSource;
    if (!safeSource) return;
    image.dataset.fallback = safeFallback || "";
    image.onerror = () => {
      if (image.dataset.fallback && image.src !== image.dataset.fallback) {
        image.onerror = null;
        image.src = image.dataset.fallback;
      }
    };
    image.style.opacity = "0";
    const loader = new Image();
    loader.onload = () => {
      image.src = safeSource;
      image.dataset.loaded = "1";
      requestAnimationFrame(() => {
        image.style.opacity = "1";
      });
    };
    loader.onerror = () => {
      if (safeFallback) {
        image.src = safeFallback;
      }
      image.style.opacity = "1";
    };
    loader.src = safeSource;
  }

  function setArtwork(track) {
    const cover = ensureTrackArtwork(track);
    const fallback = track.fallbackCover || coverArtwork(track);
    setImageSource(dom.coverImage, cover, fallback);
    setImageSource(dom.miniCover, cover, fallback);
    setImageSource(dom.gateCover, cover, fallback);
    if (dom.ambientCover) {
      dom.ambientCover.style.backgroundImage = cssImageUrl(cover);
    }
    if (dom.gateBg) {
      dom.gateBg.style.backgroundImage = cssImageUrl(cover);
    }
    if (dom.coverImage) dom.coverImage.alt = `${track.title} 封面`;
    if (dom.gateCardMeta?.first) {
      dom.gateCardMeta.first.textContent = `${track.no || "01"} / ${track.title}`;
    }
    if (dom.gateCardMeta?.second) {
      dom.gateCardMeta.second.textContent = (track.artist || "FLOE").toUpperCase().slice(0, 24);
    }
  }

  function applyPalette(track) {
    const palette = paletteForTrack(track);
    state.palette = palette;
    const root = document.documentElement;
    root.style.setProperty("--accent", palette.accent);
    root.style.setProperty("--accent-2", palette.accent2);
    root.style.setProperty("--accent-rgb", rgbTuple(palette.accent));
    root.style.setProperty("--accent-2-rgb", rgbTuple(palette.accent2));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", palette.bg || "#07070b");
    state.viz.lastDraw = 0;
  }

  function sourceLabel(track) {
    if (!track) return "DEMO";
    if (track.type === "qishui") return "QISHUI · 汽水音乐";
    if (track.type === "local") return "LOCAL · 本地音频";
    return "DEMO · 浏览器合成";
  }

  function updateSourceChip(track) {
    if (dom.sourceChipLabel) dom.sourceChipLabel.textContent = sourceLabel(track);
    dom.sourceChip?.classList.toggle("is-online", track?.type === "qishui");
    if (dom.settingsSource) {
      dom.settingsSource.textContent =
        track?.type === "qishui" ? "Qishui" : track?.type === "local" ? "Local" : "Demo";
    }
    if (dom.engineLabel) {
      dom.engineLabel.textContent =
        track?.type === "demo"
          ? "Web Audio · 48 kHz"
          : track?.type === "qishui"
            ? "HTMLAudio · Bridge stream"
            : "HTMLAudio · Local file";
    }
  }

  function updateTrackUI(track) {
    if (!track) return;
    ensureTrackArtwork(track);
    applyPalette(track);
    setArtwork(track);
    const type = track.type;
    const isDemo = type === "demo";
    const isLocal = type === "local";
    const isQishui = type === "qishui";

    dom.trackNumber.textContent = isQishui ? "Q" : isLocal ? "L" : String(track.no || "01").padStart(2, "0");
    dom.albumTitle.textContent = track.title || "未命名";
    dom.albumArtist.textContent = track.artist || "未知艺术家";
    dom.miniTitle.textContent = track.title || "未命名";
    dom.miniArtist.textContent = track.artist || "未知艺术家";
    dom.coverTag.textContent = track.coverTag || (isDemo ? "SYNTH DEMO" : isLocal ? "LOCAL FILE" : "QISHUI");
    dom.albumKicker.textContent = isDemo
      ? "FLOE SESSION · ORIGINAL SYNTH"
      : isLocal
        ? "LOCAL LIBRARY · PRIVATE PRESSING"
        : "QISHUI MUSIC · AUTHORIZED BRIDGE";
    dom.albumInfo.textContent =
      isDemo
        ? `${track.album} · ${track.year}`
        : isLocal
          ? "本地文件 · 不会上传"
          : track.album || "汽水音乐";
    dom.qualityLabel.textContent = isDemo ? "实时合成" : isLocal ? "本地播放" : "授权播放";
    dom.formatLabel.textContent = isDemo ? "SYNTH" : isLocal ? "LOCAL" : "STREAM";
    dom.sourceBadge.textContent = isDemo ? "48 kHz · STEREO" : isLocal ? "LOCAL FILE" : "QISHUI STREAM";
    if (dom.lyricSource) {
      dom.lyricSource.textContent = track.lyricSource || (track.lyrics?.length ? "歌词" : "暂无歌词");
    }
    updateSourceChip(track);
    updateMediaSessionMetadata(track);
    document.title = "浮屿 FLOE · 全屏沉浸音乐空间";
  }

  /* ============================================================
     SECTION 10 · Lyrics rendering
     ============================================================ */

  function renderLyrics(track) {
    const lines = normalizeLyrics(track?.lyrics);
    track.lyrics = lines;
    state.lyricLines = lines;
    state.lyricElements = [];
    state.activeLyricIndex = -2;
    if (dom.lyricsList) dom.lyricsList.textContent = "";
    if (!lines.length) {
      if (dom.lyricsList) dom.lyricsList.hidden = true;
      if (dom.lyricsEmpty) dom.lyricsEmpty.hidden = false;
      if (dom.lyricSource) {
        dom.lyricSource.textContent =
          track?.type === "qishui" ? "汽水音乐 · 桥未返回歌词" : "纯音乐 · 暂无歌词";
      }
      updateLyricsAt(state.position, true);
      return;
    }

    if (dom.lyricsList) dom.lyricsList.hidden = false;
    if (dom.lyricsEmpty) dom.lyricsEmpty.hidden = true;
    if (dom.lyricSource) {
      dom.lyricSource.textContent =
        track.lyricSource ||
        (track.type === "qishui" ? "汽水音乐 · 歌词由桥提供" : "原创演示词作");
    }

    const fragment = document.createDocumentFragment();
    lines.forEach((line, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lyric-line";
      button.dataset.index = String(index);
      button.dataset.start = String(line.t);
      button.title = `跳转到 ${formatTime(line.t)}`;

      const main = createElement("span", "lyric-line__main");
      const text = createElement("span", "lyric-line__text", line.text);
      const fill = createElement("span", "lyric-line__fill", line.text);
      fill.setAttribute("aria-hidden", "true");
      main.append(text, fill);
      button.appendChild(main);

      if (line.tr) {
        const translation = createElement("span", "lyric-line__tr", line.tr);
        button.appendChild(translation);
      }

      button.addEventListener("click", () => {
        seekTo(line.t + 0.01);
      });

      fragment.appendChild(button);
      state.lyricElements.push(button);
    });

    dom.lyricsList.appendChild(fragment);
    state.activeLyricIndex = -2;
    updateLyricsAt(state.position, true);
    resetLyricScroll();
  }

  function resetLyricScroll() {
    if (!dom.lyricsList) return;
    dom.lyricsList.style.transition = "none";
    dom.lyricsList.style.transform = "translate3d(0, 0, 0)";
    void dom.lyricsList.offsetHeight;
    dom.lyricsList.style.transition = "";
    window.setTimeout(() => {
      scrollLyricsToIndex(Math.max(0, state.activeLyricIndex), true);
    }, 30);
  }

  function updateLyricsAt(time, force = false) {
    if (!state.lyricLines.length) {
      if (force) {
        state.lyricElements.forEach((element) => {
          element.classList.remove("is-active", "is-past", "is-near");
        });
      }
      return;
    }

    let activeIndex = -1;
    for (let index = 0; index < state.lyricLines.length; index += 1) {
      if (state.lyricLines[index].t <= time + 0.08) activeIndex = index;
      else break;
    }

    if (force || activeIndex !== state.activeLyricIndex) {
      const previous = state.activeLyricIndex;
      state.activeLyricIndex = activeIndex;
      state.lyricElements.forEach((element, index) => {
        element.classList.toggle("is-active", index === activeIndex);
        element.classList.toggle("is-past", index < activeIndex);
        element.classList.toggle(
          "is-near",
          index > activeIndex && index <= activeIndex + 2
        );
      });
      if (previous >= 0 && state.lyricElements[previous]) {
        state.lyricElements[previous].style.setProperty("--pct", "100%");
      }
      if (activeIndex >= 0) {
        scrollLyricsToIndex(activeIndex, false);
      }
    }

    if (activeIndex >= 0) {
      const line = state.lyricLines[activeIndex];
      const next = state.lyricLines[activeIndex + 1];
      const end = next ? next.t : Math.min(state.duration || Infinity, line.t + 6.5);
      const span = Math.max(0.4, end - line.t);
      const percent = clamp(((time - line.t) / span) * 100, 0, 100);
      const element = state.lyricElements[activeIndex];
      if (element) element.style.setProperty("--pct", `${percent.toFixed(2)}%`);
    }
  }

  function scrollLyricsToIndex(index, instant = false) {
    const element = state.lyricElements[index];
    if (!element || !dom.lyricsViewport || !dom.lyricsList) return;
    const viewportHeight = dom.lyricsViewport.clientHeight;
    if (!viewportHeight) return;
    const focusMode = state.settings.focus;
    const ratio = focusMode ? 0.47 : window.innerWidth <= 900 ? 0.44 : 0.4;
    const targetCenter = viewportHeight * ratio;
    const offset = element.offsetTop + element.offsetHeight / 2 - targetCenter;
    if (instant) {
      dom.lyricsList.style.transition = "none";
      dom.lyricsList.style.transform = `translate3d(0, ${-offset}px, 0)`;
      void dom.lyricsList.offsetHeight;
      dom.lyricsList.style.transition = "";
    } else {
      dom.lyricsList.style.transform = `translate3d(0, ${-offset}px, 0)`;
    }
  }

  /* ============================================================
     SECTION 11 · Playback core
     ============================================================ */

  function updatePlayingUI(playing) {
    state.playing = playing;
    dom.body.classList.toggle("is-playing", playing);
    if (dom.playIcon) replaceIconUse(dom.playIcon, playing ? "i-pause" : "i-play");
    if (dom.playBtn) {
      dom.playBtn.setAttribute("aria-label", playing ? "暂停" : "播放");
      dom.playBtn.title = playing ? "暂停 (空格)" : "播放 (空格)";
    }
    updateMediaSessionState();
    if (playing) {
      scheduleIdle();
    } else {
      clearIdleTimer();
    }
  }

  function setLoading(loading) {
    state.loading = loading;
    if (!dom.playLoading || !dom.playBtn) return;
    dom.playLoading.hidden = !loading;
    dom.playBtn.classList.toggle("is-loading", loading);
    dom.playBtn.setAttribute("aria-busy", String(Boolean(loading)));
    if (loading) replaceIconUse(dom.playIcon, "i-play");
  }

  function updateProgress(current, duration, force = false) {
    const total = Number.isFinite(duration) && duration > 0 ? duration : state.duration || 0;
    state.duration = total;
    const position = clamp(Number(current) || 0, 0, total || 0);
    const percentage = total > 0 ? clamp((position / total) * 100, 0, 100) : 0;
    if (dom.progressFill) dom.progressFill.style.width = `${percentage.toFixed(3)}%`;
    if (dom.seekRange && !state.scrubbing) {
      dom.seekRange.value = String(Math.round(percentage * 10));
    }
    if (dom.currentTime) dom.currentTime.textContent = formatTime(position);
    if (dom.durationTime) dom.durationTime.textContent = formatTime(total);
    if (dom.progress) {
      dom.progress.setAttribute("aria-valuenow", String(Math.round(percentage)));
    }
  }

  function updateDurationFromPlayer() {
    if (!state.player) return;
    const duration = state.player.getDuration();
    if (Number.isFinite(duration) && duration > 0) {
      state.duration = duration;
      if (state.current) state.current.duration = duration;
      updateProgress(state.player.getTime(), duration, true);
    }
  }

  function stopCurrentPlayer() {
    const player = state.player;
    state.player = null;
    if (player) {
      try {
        const result = player.destroy();
        if (result && typeof result.catch === "function") result.catch(() => {});
      } catch (error) {
        /* noop */
      }
    }
    updatePlayingUI(false);
  }

  function playerVolume() {
    return state.muted ? 0 : state.volume;
  }

  function attachPlayerCallbacks(player, loadToken) {
    if (!(player instanceof ElementPlayer)) return;
    // ElementPlayer callbacks are passed in its constructor; this function is
    // kept for symmetry and to make the intent explicit.
    return loadToken;
  }

  async function loadTrack(index, { autoplay = true } = {}) {
    if (!state.queue.length) return;
    const safeIndex = ((index % state.queue.length) + state.queue.length) % state.queue.length;
    const track = state.queue[safeIndex];
    if (!track) return;

    const loadToken = ++state.loadToken;
    state.endHandled = false;
    state.currentIndex = safeIndex;
    state.current = track;
    state.position = 0;
    state.duration = Number(track.duration) || 0;
    state.scrubPreview = null;
    stopCurrentPlayer();
    ensureTrackArtwork(track);
    updateTrackUI(track);
    renderLyrics(track);
    renderQueue();
    updateProgress(0, state.duration || 0, true);
    updateLyricsAt(0, true);
    setLoading(false);

    if (track.type === "qishui") {
      setLoading(true);
      try {
        const playback = await resolveQishuiPlayback(track);
        if (loadToken !== state.loadToken) return;
        if (!playback || !playback.url) throw new Error("汽水桥没有返回可播放的音频地址。");
        if (playback.cover && isImageSource(playback.cover)) {
          track.cover = playback.cover;
          track.fallbackCover = track.fallbackCover || coverArtwork(track);
          setArtwork(track);
        }
        if (playback.lyrics) {
          const parsed = normalizeLyrics(playback.lyrics);
          if (parsed.length) {
            track.lyrics = parsed;
            track.lyricSource = "汽水音乐 · 歌词由桥提供";
            renderLyrics(track);
            if (dom.lyricSource) dom.lyricSource.textContent = track.lyricSource;
          }
        }
        if (playback.duration && Number.isFinite(playback.duration)) {
          track.duration = playback.duration;
          state.duration = playback.duration;
        }
        if (loadToken !== state.loadToken) return;
        const player = new ElementPlayer(playback.url, {
          volume: playerVolume(),
          onEnded: () => {
            if (loadToken === state.loadToken) handleTrackEnded();
          },
          onLoaded: (duration) => {
            if (loadToken !== state.loadToken) return;
            state.duration = duration;
            track.duration = duration;
            updateProgress(state.player?.getTime() || 0, duration, true);
            renderQueue();
          },
          onError: (error) => {
            if (loadToken !== state.loadToken) return;
            handlePlaybackError(error);
          },
        });
        state.player = player;
        updateDurationFromPlayer();
        updateSourceChip(track);
      } catch (error) {
        if (loadToken !== state.loadToken) return;
        setLoading(false);
        handlePlaybackError(error);
        return;
      }
    } else if (track.type === "demo") {
      try {
        const player = new SynthPlayer(track, {
          volume: playerVolume(),
          onEnded: () => {},
        });
        state.player = player;
        updateDurationFromPlayer();
      } catch (error) {
        handlePlaybackError(error);
        return;
      }
    } else if (track.type === "local") {
      if (!track.objectUrl) {
        handlePlaybackError(new Error("本地文件已失效，请重新导入。"));
        return;
      }
      const player = new ElementPlayer(track.objectUrl, {
        volume: playerVolume(),
        onEnded: () => {
          if (loadToken === state.loadToken) handleTrackEnded();
        },
        onLoaded: (duration) => {
          if (loadToken !== state.loadToken) return;
          state.duration = duration;
          track.duration = duration;
          updateProgress(state.player?.getTime() || 0, duration, true);
          renderQueue();
        },
        onError: (error) => {
          if (loadToken !== state.loadToken) return;
          handlePlaybackError(error);
        },
      });
      state.player = player;
      updateDurationFromPlayer();
    }

    if (loadToken !== state.loadToken) return;
    state.player?.setVolume(playerVolume());
    setLoading(false);

    if (autoplay) {
      await startPlayback(loadToken);
      if (track.type === "qishui" && loadToken === state.loadToken) {
        maybeLoadQishuiLyrics(track, loadToken);
      }
    } else {
      updatePlayingUI(false);
    }
  }

  async function startPlayback(loadToken = state.loadToken) {
    if (!state.player) return;
    try {
      state.endHandled = false;
      updatePlayingUI(true);
      await state.player.play();
      if (loadToken !== state.loadToken) return;
      updateDurationFromPlayer();
      updatePlayingUI(true);
      updateProgress(state.player.getTime(), state.player.getDuration() || state.duration, true);
    } catch (error) {
      if (loadToken !== state.loadToken) return;
      updatePlayingUI(false);
      handlePlaybackError(error);
    }
  }

  async function resumePlayback() {
    if (!state.player) {
      await loadTrack(state.currentIndex, { autoplay: true });
      return;
    }
    if (state.player.getTime() >= (state.duration || 0) - 0.1) {
      state.player.seek(0);
    }
    await startPlayback(state.loadToken);
  }

  function pausePlayback() {
    if (!state.player) {
      updatePlayingUI(false);
      return;
    }
    try {
      state.player.pause();
    } catch (error) {
      /* noop */
    }
    updatePlayingUI(false);
  }

  async function togglePlayback() {
    if (state.loading) return;
    if (!state.player) {
      await loadTrack(state.currentIndex, { autoplay: true });
      return;
    }
    if (state.playing) {
      pausePlayback();
    } else {
      await resumePlayback();
    }
  }

  function handlePlaybackError(error) {
    const message = error instanceof Error ? error.message : String(error);
    updatePlayingUI(false);
    setLoading(false);
    showToast(message || "播放失败，请稍后重试。", "error", 5000);
  }

  function findNextIndex(manual = false) {
    const length = state.queue.length;
    if (!length) return -1;
    if (state.shuffle && length > 1) {
      let next = state.currentIndex;
      let guard = 0;
      while (next === state.currentIndex && guard < 20) {
        next = Math.floor(Math.random() * length);
        guard += 1;
      }
      return next;
    }
    if (state.currentIndex < length - 1) return state.currentIndex + 1;
    if (manual || state.repeat === "all") return 0;
    return -1;
  }

  function findPreviousIndex(manual = true) {
    const length = state.queue.length;
    if (!length) return -1;
    if (state.shuffle && length > 1) {
      let next = state.currentIndex;
      let guard = 0;
      while (next === state.currentIndex && guard < 20) {
        next = Math.floor(Math.random() * length);
        guard += 1;
      }
      return next;
    }
    if (state.currentIndex > 0) return state.currentIndex - 1;
    return manual || state.repeat === "all" ? length - 1 : -1;
  }

  async function handleTrackEnded() {
    if (state.endHandled) return;
    state.endHandled = true;
    if (state.repeat === "one") {
      seekTo(0);
      state.endHandled = false;
      await resumePlayback();
      return;
    }
    const nextIndex = findNextIndex(false);
    if (nextIndex < 0) {
      updatePlayingUI(false);
      updateProgress(state.duration, state.duration, true);
      return;
    }
    await loadTrack(nextIndex, { autoplay: true });
  }

  async function nextTrack(manual = true) {
    if (!state.queue.length) return;
    const index = findNextIndex(manual);
    if (index < 0) {
      showToast("已经是队列的最后一首。", "info");
      return;
    }
    await loadTrack(index, { autoplay: true });
  }

  async function previousTrack() {
    if (!state.queue.length) return;
    if (state.player && state.player.getTime() > 3) {
      seekTo(0);
      return;
    }
    const index = findPreviousIndex(true);
    if (index < 0) return;
    await loadTrack(index, { autoplay: true });
  }

  function seekTo(seconds) {
    if (!state.player) return;
    const duration = state.player.getDuration() || state.duration || 0;
    const target = clamp(Number(seconds) || 0, 0, Math.max(0, duration - 0.02));
    try {
      const result = state.player.seek(target);
      if (result && typeof result.catch === "function") result.catch(() => {});
    } catch (error) {
      /* noop */
    }
    state.endHandled = false;
    state.position = target;
    updateProgress(target, duration, true);
    updateLyricsAt(target, true);
  }

  function cycleRepeatMode() {
    const order = ["off", "all", "one"];
    const index = order.indexOf(state.repeat);
    state.repeat = order[(index + 1) % order.length];
    updateRepeatUI();
    const labels = { off: "循环关闭", all: "列表循环", one: "单曲循环" };
    showToast(labels[state.repeat], "info", 1600);
  }

  function updateRepeatUI() {
    dom.repeatBtn.classList.toggle("is-active", state.repeat !== "off");
    dom.repeatBtn.setAttribute("aria-pressed", String(state.repeat !== "off"));
    dom.repeatBtn.setAttribute(
      "aria-label",
      state.repeat === "one" ? "循环模式：单曲循环" : state.repeat === "all" ? "循环模式：列表循环" : "循环模式：关闭"
    );
    dom.repeatOne.hidden = state.repeat !== "one";
  }

  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    dom.shuffleBtn.classList.toggle("is-active", state.shuffle);
    dom.shuffleBtn.setAttribute("aria-pressed", String(state.shuffle));
    showToast(state.shuffle ? "随机播放已开启" : "随机播放已关闭", "info", 1600);
  }

  function updateVolumeUI() {
    const value = state.muted ? 0 : state.volume;
    if (dom.volumeRange) {
      dom.volumeRange.value = String(Math.round(value * 100));
      dom.volumeRange.style.setProperty("--volume", `${Math.round(value * 100)}%`);
    }
    if (dom.volumeIcon) {
      replaceIconUse(dom.volumeIcon, value === 0 ? "i-mute" : "i-volume");
    }
    if (dom.muteBtn) {
      const label = value === 0 ? "取消静音" : "静音";
      dom.muteBtn.setAttribute("aria-label", label);
      dom.muteBtn.title = `${label} (M)`;
    }
  }

  function setVolume(value, { persist = true } = {}) {
    const next = clamp(value, 0, 1);
    state.volume = next;
    state.muted = next === 0;
    if (next > 0) state.lastVolume = next;
    state.player?.setVolume(state.muted ? 0 : next);
    updateVolumeUI();
    if (persist) storage.set(STORAGE_KEYS.volume, next);
  }

  function toggleMute() {
    if (state.muted || state.volume === 0) {
      state.muted = false;
      state.volume = state.lastVolume || 0.78;
      state.player?.setVolume(state.volume);
    } else {
      state.lastVolume = state.volume;
      state.muted = true;
      state.player?.setVolume(0);
    }
    updateVolumeUI();
    storage.set(STORAGE_KEYS.volume, state.volume);
  }

  /* ============================================================
     SECTION 12 · Queue rendering
     ============================================================ */

  function renderQueue() {
    if (!dom.queueList) return;
    dom.queueList.textContent = "";
    const fragment = document.createDocumentFragment();

    state.queue.forEach((track, index) => {
      ensureTrackArtwork(track);
      const isActive = index === state.currentIndex;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `queue-item${isActive ? " is-active" : ""}`;
      button.setAttribute("aria-label", `播放 ${track.title} — ${track.artist}`);
      if (isActive) button.setAttribute("aria-current", "true");

      const indexNode = document.createElement("span");
      indexNode.className = "queue-item__index";
      if (isActive) {
        const eq = document.createElement("span");
        eq.className = "queue-eq";
        eq.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
        indexNode.appendChild(eq);
      } else {
        indexNode.textContent = String(index + 1).padStart(2, "0");
      }

      const coverNode = document.createElement("span");
      coverNode.className = "queue-item__cover";
      const coverImage = document.createElement("img");
      coverImage.alt = "";
      coverImage.loading = "lazy";
      coverImage.src = track.cover || track.fallbackCover;
      coverImage.onerror = () => {
        coverImage.src = track.fallbackCover || coverArtwork(track);
      };
      coverNode.appendChild(coverImage);

      const copy = document.createElement("span");
      copy.className = "queue-item__copy";
      const title = document.createElement("span");
      title.className = "queue-item__title";
      title.textContent = track.title || "未命名";
      const artist = document.createElement("span");
      artist.className = "queue-item__artist";
      const typeLabel =
        track.type === "qishui" ? "汽水音乐" : track.type === "local" ? "本地" : "演示";
      artist.textContent = `${track.artist || "未知艺术家"} · ${typeLabel}`;
      copy.append(title, artist);

      const duration = document.createElement("span");
      duration.className = "queue-item__duration";
      duration.textContent = track.duration ? formatTime(track.duration) : "--:--";

      button.append(indexNode, coverNode, copy, duration);
      button.addEventListener("click", () => {
        if (index === state.currentIndex) {
          togglePlayback();
        } else {
          loadTrack(index, { autoplay: true });
        }
      });
      fragment.appendChild(button);
    });

    dom.queueList.appendChild(fragment);
    if (dom.queueCount) dom.queueCount.textContent = String(state.queue.length);
    if (dom.queueBadge) dom.queueBadge.textContent = state.queue.length > 99 ? "99+" : String(state.queue.length);
    if (dom.queueEmpty) dom.queueEmpty.hidden = state.queue.length > 0;
    if (dom.queueList) dom.queueList.hidden = state.queue.length === 0;
  }

  function clearQueueToDemo() {
    const currentDemo = state.queue.find((track) => track.type === "demo");
    state.queue = demoQueue.slice();
    state.currentIndex = 0;
    state.current = state.queue[0];
    renderQueue();
    if (currentDemo) {
      loadTrack(0, { autoplay: true });
    }
  }

  /* ============================================================
     SECTION 13 · Settings / focus / font size
     ============================================================ */

  function applySettings({ persist = true } = {}) {
    const settings = state.settings;
    dom.body.classList.remove("font-s", "font-m", "font-l");
    dom.body.classList.add(`font-${settings.fontSize}`);
    dom.body.classList.toggle("hide-translation", !settings.translation);
    dom.body.classList.toggle("no-motion", !settings.motion);
    dom.body.classList.toggle("is-focus", settings.focus);

    if (dom.translationBtn) {
      dom.translationBtn.textContent = settings.translation ? "译文 ON" : "译文 OFF";
      dom.translationBtn.setAttribute("aria-pressed", String(settings.translation));
    }
    if (dom.translationSwitch) {
      dom.translationSwitch.classList.toggle("is-on", settings.translation);
      dom.translationSwitch.setAttribute("aria-checked", String(settings.translation));
    }
    if (dom.motionSwitch) {
      dom.motionSwitch.classList.toggle("is-on", settings.motion);
      dom.motionSwitch.setAttribute("aria-checked", String(settings.motion));
    }
    if (dom.focusSwitch) {
      dom.focusSwitch.classList.toggle("is-on", settings.focus);
      dom.focusSwitch.setAttribute("aria-checked", String(settings.focus));
    }
    $$("#fontSizeSegmented button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.size === settings.fontSize);
    });
    if (dom.lyricsModeBtn) {
      dom.lyricsModeBtn.classList.toggle("is-active", settings.focus);
      dom.lyricsModeBtn.setAttribute("aria-pressed", String(settings.focus));
    }
    if (dom.playBtn && settings.focus) {
      dom.playBtn.classList.add("in-focus");
    }
    if (persist) storage.set(STORAGE_KEYS.settings, settings);
    window.setTimeout(() => {
      if (state.activeLyricIndex >= 0) scrollLyricsToIndex(state.activeLyricIndex, true);
    }, 260);
    if (!settings.motion) clearVisualizer();
  }

  function setFocusMode(value) {
    state.settings.focus = Boolean(value);
    applySettings();
  }

  function toggleFocusMode() {
    setFocusMode(!state.settings.focus);
    showToast(state.settings.focus ? "专注歌词 · 按 L 返回" : "返回专辑视图", "info", 1600);
  }

  /* ============================================================
     SECTION 14 · Visualizer & ambience
     ============================================================ */

  function setupVisualizer() {
    const canvas = dom.visualizer;
    if (!canvas) return;
    state.viz.canvas = canvas;
    state.viz.context = canvas.getContext("2d");
    state.viz.freq = state.viz.freq || new Uint8Array(128);
    state.viz.values = new Array(64).fill(0);
    resizeVisualizer();
    window.addEventListener("resize", resizeVisualizer, { passive: true });
  }

  function resizeVisualizer() {
    const canvas = state.viz.canvas;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    state.viz.width = width;
    state.viz.height = height;
    state.viz.dpr = dpr;
    const particleCount = width < 700 ? 26 : 54;
    if (state.viz.particles.length !== particleCount) {
      state.viz.particles = Array.from({ length: particleCount }, (_, index) => ({
        x: Math.random() * width,
        y: height * (0.15 + Math.random() * 0.65),
        r: 0.5 + Math.random() * 1.7,
        speed: 0.05 + Math.random() * 0.22,
        drift: (Math.random() - 0.5) * 0.12,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.1 + Math.random() * 0.36,
        index,
      }));
    }
  }

  function clearVisualizer() {
    const ctx = state.viz.context;
    if (!ctx) return;
    ctx.clearRect(0, 0, state.viz.canvas.width, state.viz.canvas.height);
  }

  function drawVisualizer(timestamp) {
    const { canvas, context: ctx } = state.viz;
    if (!canvas || !ctx || !state.entered || !state.settings.motion) return;
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "screen";

    const palette = state.palette || PALETTES.neon;
    const accent = hexToRgb(palette.accent);
    const accent2 = hexToRgb(palette.accent2);

    let data = null;
    if (state.player && typeof state.player.getFrequencyData === "function") {
      data = state.player.getFrequencyData(state.viz.freq);
    }

    const fake = state.playing ? 1 : 0;
    const energy = [];
    for (let index = 0; index < state.viz.values.length; index += 1) {
      let target = 0;
      if (data) {
        target = data[Math.min(data.length - 1, index * 2)] / 255;
      } else if (fake) {
        const time = timestamp * 0.0009;
        target =
          0.18 +
          0.38 *
            Math.abs(
              Math.sin(time + index * 0.32) * 0.5 +
                Math.sin(time * 0.65 + index * 0.15) * 0.5
            );
        target *= 0.65 + 0.35 * Math.abs(Math.sin(index * 0.22 + time * 0.6));
      }
      state.viz.values[index] = state.viz.values[index] * 0.84 + target * 0.16;
      energy.push(state.viz.values[index]);
    }

    // Floating dust.
    const particles = state.viz.particles;
    particles.forEach((particle) => {
      particle.y -= particle.speed * (0.5 + (energy[particle.index % 32] || 0) * 1.4);
      particle.x += particle.drift;
      if (particle.y < -10) {
        particle.y = state.viz.height + 10;
        particle.x = Math.random() * state.viz.width;
      }
      if (particle.x < -10) particle.x = state.viz.width + 10;
      if (particle.x > state.viz.width + 10) particle.x = -10;
      const x = particle.x * state.viz.dpr;
      const y = particle.y * state.viz.dpr;
      const radius = particle.r * state.viz.dpr;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${accent.join(", ")}, ${(particle.alpha * 0.65).toFixed(3)})`;
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Soft spectrum ribbons.
    const baseline = height * 0.7;
    const bars = 64;
    const step = width / (bars - 1);
    const amp = Math.min(height * 0.1, 110 * state.viz.dpr);

    ctx.beginPath();
    for (let index = 0; index < bars; index += 1) {
      const normalized = energy[index] || 0;
      const x = index * step;
      const wave = Math.sin(index * 0.28 + timestamp * 0.00045) * 7 * state.viz.dpr;
      const y = baseline - normalized * amp - wave;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let index = bars - 1; index >= 0; index -= 1) {
      const normalized = energy[index] || 0;
      const x = index * step;
      const wave = Math.sin(index * 0.28 + timestamp * 0.00045) * 7 * state.viz.dpr;
      ctx.lineTo(x, baseline + height * 0.08 + normalized * amp * 0.25 + wave);
    }
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, baseline, 0, height);
    gradient.addColorStop(0, `rgba(${accent.join(", ")}, 0.12)`);
    gradient.addColorStop(0.55, `rgba(${accent2.join(", ")}, 0.04)`);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    for (let index = 0; index < bars; index += 1) {
      const normalized = energy[index] || 0;
      const x = index * step;
      const y =
        baseline -
        normalized * amp -
        Math.sin(index * 0.28 + timestamp * 0.00045) * 7 * state.viz.dpr;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${accent.join(", ")}, 0.26)`;
    ctx.lineWidth = 1.1 * state.viz.dpr;
    ctx.stroke();
  }

  /* ============================================================
     SECTION 15 · Idle UI
     ============================================================ */

  function clearIdleTimer() {
    if (state.idleTimer) {
      window.clearTimeout(state.idleTimer);
      state.idleTimer = null;
    }
    dom.body?.classList.remove("ui-idle");
  }

  function scheduleIdle() {
    clearIdleTimer();
    if (!state.entered || !state.playing) return;
    if (topOverlay()) return;
    state.idleTimer = window.setTimeout(() => {
      if (
        state.entered &&
        state.playing &&
        !topOverlay() &&
        !state.guardOpen &&
        window.innerWidth > 900
      ) {
        dom.body.classList.add("ui-idle");
      }
    }, 4600);
  }

  function wakeUi() {
    if (dom.body.classList.contains("ui-idle")) dom.body.classList.remove("ui-idle");
    if (state.entered && state.playing && !topOverlay()) scheduleIdle();
  }

  /* ============================================================
     SECTION 16 · Media Session
     ============================================================ */

  function setupMediaSession() {
    if (!("mediaSession" in navigator) || state.mediaSessionSetup) return;
    state.mediaSessionSetup = true;
    const actions = {
      play: () => resumePlayback(),
      pause: () => pausePlayback(),
      previoustrack: () => previousTrack(),
      nexttrack: () => nextTrack(true),
      stop: () => pausePlayback(),
      seekbackward: (details) => seekTo((state.player?.getTime() || 0) - (details.seekOffset || 10)),
      seekforward: (details) => seekTo((state.player?.getTime() || 0) + (details.seekOffset || 10)),
      seekto: (details) => {
        if (Number.isFinite(details.seekTime)) seekTo(details.seekTime);
      },
    };
    Object.entries(actions).forEach(([action, handler]) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch (error) {
        /* unsupported action */
      }
    });
  }

  function updateMediaSessionMetadata(track) {
    if (!("mediaSession" in navigator) || !track) return;
    try {
      const artwork = isImageSource(track.cover)
        ? [{ src: track.cover, sizes: "800x800" }]
        : [];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || "未命名",
        artist: track.artist || "浮屿 FLOE",
        album: track.album || "浮屿 FLOE",
        artwork,
      });
    } catch (error) {
      /* metadata may be rejected for data URLs */
    }
  }

  function updateMediaSessionState() {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state.playing ? "playing" : "paused";
    } catch (error) {
      /* noop */
    }
  }

  /* ============================================================
     SECTION 17 · Main loop
     ============================================================ */

  function mainLoop(timestamp) {
    window.requestAnimationFrame(mainLoop);
    if (document.hidden) return;

    if (timestamp - state.lastVizUpdate > 32) {
      state.lastVizUpdate = timestamp;
      if (state.settings.motion) drawVisualizer(timestamp);
    }

    if (!state.entered) return;
    if (timestamp - state.lastUiUpdate < 50) return;
    state.lastUiUpdate = timestamp;

    if (!state.player) return;
    const current = state.player.getTime();
    const duration = state.player.getDuration() || state.duration || 0;
    state.position = current;
    if (duration > 0) state.duration = duration;
    if (!state.scrubbing) {
      updateProgress(current, duration);
      updateLyricsAt(current);
    }
    if (
      state.playing &&
      !state.endHandled &&
      duration > 0 &&
      current >= duration - 0.07
    ) {
      handleTrackEnded();
    }
  }

  /* ============================================================
     SECTION 18 · Qishui bridge adapter
     ------------------------------------------------------------
     The static page never talks to Qishui directly. It talks to a
     user-hosted bridge that performs authorization, signing, media
     resolution/decryption and returns a browser-playable URL.
     ============================================================ */

  function normalizeBridgeBase(value) {
    let raw = String(value || "").trim();
    if (!raw) throw new Error("请先填写汽水桥地址。");
    if (!/^https?:\/\//i.test(raw)) {
      raw = `http://${raw}`;
    }
    let url;
    try {
      url = new URL(raw);
    } catch (error) {
      throw new Error("汽水桥地址格式不正确。");
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("汽水桥地址必须是 http 或 https。");
    }
    return url.href.replace(/\/+$/, "");
  }

  function unwrapApi(payload) {
    if (payload && typeof payload === "object" && payload.data !== undefined) {
      return payload.data;
    }
    return payload;
  }

  function isApiSuccessCode(code) {
    if (code === undefined || code === null) return true;
    if (typeof code === "string" && code.trim() === "") return true;
    const numeric = Number(code);
    return numeric === 0 || numeric === 200;
  }

  function apiErrorMessage(payload, fallback) {
    if (!payload || typeof payload !== "object") return fallback;
    const candidate =
      payload.message ||
      payload.msg ||
      payload.error_description ||
      payload.error?.message ||
      payload.error ||
      payload.detail;
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (payload.code !== undefined && !isApiSuccessCode(payload.code)) {
      return `汽水桥返回错误码 ${payload.code}`;
    }
    return fallback;
  }

  function isAuthStatus(status) {
    return status === 401 || status === 403;
  }

  async function bridgeRequest(path, options = {}) {
    const {
      method = "GET",
      body,
      auth = true,
      timeout = 12000,
    } = options;

    if (!state.bridge.base) {
      throw new Error("还没有填写汽水桥地址。");
    }

    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth && state.bridge.session) {
      headers.Authorization = `Bearer ${state.bridge.session}`;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(`${state.bridge.base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        mode: "cors",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });

      const text = await response.text();
      let payload = {};
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch (error) {
          payload = { message: text.slice(0, 180) };
        }
      }

      if (!response.ok) {
        const error = new Error(
          apiErrorMessage(payload, `汽水桥请求失败（HTTP ${response.status}）`)
        );
        error.status = response.status;
        throw error;
      }

      if (payload && typeof payload === "object" && "code" in payload && !isApiSuccessCode(payload.code)) {
        const error = new Error(apiErrorMessage(payload, "汽水桥返回了业务错误。"));
        error.status = response.status;
        error.payload = payload;
        throw error;
      }

      return payload;
    } catch (error) {
      if (error?.name === "AbortError") {
        throw new Error("连接汽水桥超时，请检查桥是否在线。");
      }
      if (error instanceof TypeError) {
        throw new Error(
          "无法连接汽水桥。请检查：① 地址是否正确；② HTTPS 页面是否连接了 HTTP 桥；③ 桥是否允许本站来源的 CORS。"
        );
      }
      throw error;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  async function checkBridgeHealth() {
    let lastError = null;
    let receivedHttpStatus = false;
    for (const path of ["/health", "/api/capabilities"]) {
      try {
        await bridgeRequest(path, { auth: false, timeout: 7000 });
        return true;
      } catch (error) {
        lastError = error;
        if (error && error.status) {
          receivedHttpStatus = true;
          continue;
        }
        // A CORS/network error will affect every endpoint, so fail early.
        throw error;
      }
    }
    if (receivedHttpStatus) return true;
    throw lastError || new Error("无法连接汽水桥。");
  }

  function setBridgeStatus(message, tone = "") {
    if (!dom.bridgeStatus || !dom.bridgeStatusText) return;
    dom.bridgeStatus.hidden = !message;
    dom.bridgeStatus.classList.remove("is-ok", "is-error");
    if (tone === "ok") dom.bridgeStatus.classList.add("is-ok");
    if (tone === "error") dom.bridgeStatus.classList.add("is-error");
    dom.bridgeStatusText.textContent = message || "";
  }

  function bridgeBaseUrlForDisplay() {
    return state.bridge.base || "未配置";
  }

  function setConnectButtonBusy(busy) {
    if (!dom.bridgeConnectBtn) return;
    dom.bridgeConnectBtn.disabled = Boolean(busy);
    if (dom.bridgeConnectLabel) {
      dom.bridgeConnectLabel.textContent = busy ? "正在连接…" : "检测并连接";
    }
  }

  async function connectBridge({ quiet = false } = {}) {
    if (state.bridge.connecting) return false;
    let base;
    try {
      base = normalizeBridgeBase(dom.bridgeBaseInput?.value || state.bridge.base);
    } catch (error) {
      setBridgeStatus(error.message, "error");
      if (!quiet) showToast(error.message, "error");
      return false;
    }

    state.bridge.base = base;
    state.bridge.connecting = true;
    storage.set(STORAGE_KEYS.bridgeBase, base);
    if (dom.bridgeBaseInput) dom.bridgeBaseInput.value = base;
    setConnectButtonBusy(true);
    setBridgeStatus("正在检测汽水桥…", "");
    updateBridgeUI();

    try {
      await checkBridgeHealth();
      state.bridge.online = true;
      setBridgeStatus("汽水桥已连接，正在确认授权状态…", "ok");
      updateBridgeUI();

      if (state.bridge.session) {
        try {
          await validateBridgeSession();
          await loadBridgePlaylists();
          setBridgeStatus(`已连接：${state.bridge.user?.name || "汽水音乐用户"}`, "ok");
          if (!quiet) showToast("汽水音乐授权已恢复。", "info");
        } catch (error) {
          if (isAuthStatus(error.status)) {
            state.bridge.session = "";
            state.bridge.user = null;
            storage.remove(STORAGE_KEYS.bridgeSession, true);
            setBridgeStatus("授权会话已失效，请重新扫码登录。", "error");
            if (!quiet) showToast("授权会话已失效，请重新扫码登录。", "error");
          } else {
            setBridgeStatus(`桥已连接，但授权验证失败：${error.message}`, "error");
            if (!quiet) showToast(error.message, "error");
          }
        }
      } else {
        setBridgeStatus("汽水桥已连接，可以使用抖音 App 扫码授权。", "ok");
        if (!quiet) showToast("汽水桥连接成功，请扫码授权汽水音乐。");
      }
      await maybeLoadBridgeCapabilities();
      updateBridgeUI();
      return true;
    } catch (error) {
      state.bridge.online = false;
      state.bridge.user = null;
      setBridgeStatus(error.message || "无法连接汽水桥。", "error");
      if (!quiet) showToast(error.message || "无法连接汽水桥。", "error", 5200);
      updateBridgeUI();
      return false;
    } finally {
      state.bridge.connecting = false;
      setConnectButtonBusy(false);
    }
  }

  async function maybeLoadBridgeCapabilities() {
    // Capabilities are optional. They make the UI more honest when the
    // bridge only supports a subset of the contract.
    try {
      const payload = await bridgeRequest("/api/capabilities", { auth: false, timeout: 5000 });
      const capabilities = unwrapApi(payload);
      if (capabilities && typeof capabilities === "object") {
        state.bridge.capabilities = capabilities;
      }
    } catch (error) {
      /* optional endpoint */
    }
  }

  async function fetchBridgeMe() {
    try {
      const payload = await bridgeRequest("/auth/me");
      return unwrapApi(payload);
    } catch (error) {
      if (error.status === 404 || error.status === 405) {
        const payload = await bridgeRequest("/auth/me", {
          method: "POST",
          body: { sessionid: state.bridge.session },
        });
        return unwrapApi(payload);
      }
      throw error;
    }
  }

  function normalizeUser(payload) {
    const source = unwrapApi(payload) || {};
    const user = source.user || source.profile || source.account || source;
    const name =
      user.name ||
      user.nickname ||
      user.nickName ||
      user.username ||
      user.uniqueId ||
      "汽水音乐用户";
    const avatar =
      user.avatar ||
      user.avatarUrl ||
      user.avatar_url ||
      user.avatarLarge ||
      user.pic ||
      user.picUrl ||
      "";
    const uid = user.uid || user.id || user.userId || user.user_id || user.sec_uid || "";
    return {
      name: String(name),
      avatar: isImageSource(avatar) ? avatar : "",
      uid: String(uid || ""),
    };
  }

  async function validateBridgeSession() {
    if (!state.bridge.session) throw new Error("还没有授权会话。");
    const payload = await fetchBridgeMe();
    const user = normalizeUser(payload);
    state.bridge.user = user;
    state.bridge.online = true;
    return user;
  }

  function updateBridgeUI() {
    const connected = Boolean(state.bridge.session && state.bridge.user);
    if (dom.bridgeDisconnected) dom.bridgeDisconnected.hidden = connected;
    if (dom.bridgeConnected) dom.bridgeConnected.hidden = !connected;
    if (dom.qrEntry) dom.qrEntry.hidden = !state.bridge.online || connected;
    if (dom.qishuiTabDot) {
      dom.qishuiTabDot.classList.toggle("is-online", connected);
    }

    if (connected) {
      const user = state.bridge.user || {};
      if (dom.accountName) dom.accountName.textContent = user.name || "汽水音乐用户";
      if (dom.accountSub) {
        dom.accountSub.textContent = user.uid
          ? `汽水音乐 · UID ${user.uid}`
          : "汽水音乐 · 授权会话有效";
      }
      if (dom.accountAvatar) {
        dom.accountAvatar.textContent = "";
        if (user.avatar) {
          const avatar = document.createElement("img");
          avatar.src = user.avatar;
          avatar.alt = "";
          avatar.onerror = () => {
            dom.accountAvatar.textContent = (user.name || "F").slice(0, 1).toUpperCase();
          };
          dom.accountAvatar.appendChild(avatar);
        } else {
          dom.accountAvatar.textContent = (user.name || "F").slice(0, 1).toUpperCase();
        }
      }
      renderBridgePlaylists();
    } else if (dom.accountAvatar) {
      dom.accountAvatar.textContent = "汽";
    }

    const currentType = state.current?.type;
    if (dom.demoSourceBtn) dom.demoSourceBtn.classList.toggle("is-active", currentType !== "qishui");
    if (dom.qishuiSourceBtn) dom.qishuiSourceBtn.classList.toggle("is-active", currentType === "qishui");
    if (dom.qishuiResultsEmpty) {
      if (!state.bridge.online) {
        dom.qishuiResultsEmpty.textContent = "连接你的汽水桥后，搜索结果会显示在这里。";
      } else if (!connected) {
        dom.qishuiResultsEmpty.textContent = "扫码授权后，输入关键词搜索汽水音乐。";
      } else if (!dom.qishuiResults.children.length) {
        dom.qishuiResultsEmpty.textContent = "输入关键词搜索，结果由汽水桥返回。";
      }
    }
  }

  async function maybeRestoreBridge() {
    if (state.bridge.restored) return;
    state.bridge.restored = true;
    if (!state.bridge.base) {
      updateBridgeUI();
      return;
    }
    if (dom.bridgeBaseInput) dom.bridgeBaseInput.value = state.bridge.base;
    setBridgeStatus("检测到已保存的汽水桥地址，正在自动连接…", "");
    connectBridge({ quiet: true });
  }

  function renderBridgePlaylists() {
    if (!dom.playlistGrid) return;
    dom.playlistGrid.textContent = "";
    const playlists = Array.isArray(state.bridge.playlists) ? state.bridge.playlists : [];
    if (!playlists.length) {
      if (dom.playlistEmpty) {
        dom.playlistEmpty.hidden = false;
        dom.playlistEmpty.textContent = state.bridge.user
          ? "桥已连接，但没有返回歌单。部分桥只提供搜索与播放能力。"
          : "授权后，如果桥支持歌单读取，会显示在这里。";
      }
      return;
    }
    if (dom.playlistEmpty) dom.playlistEmpty.hidden = true;

    const fragment = document.createDocumentFragment();
    playlists.forEach((playlist) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "playlist-card";
      button.title = playlist.name;
      const cover = document.createElement("span");
      cover.className = "playlist-card__cover";
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      const fallbackTrack = {
        title: playlist.name,
        artist: "汽水音乐",
        palette: makeLocalPalette(hashString(playlist.id + playlist.name)),
        coverStyle: COVER_PALETTE_KEYS[hashString(playlist.id) % 4],
        no: "Q",
      };
      const fallback = coverArtwork(fallbackTrack);
      image.src = playlist.cover || fallback;
      image.onerror = () => {
        image.onerror = null;
        image.src = fallback;
      };
      cover.appendChild(image);
      const name = createElement("span", "playlist-card__name", playlist.name);
      button.append(cover, name);
      button.addEventListener("click", () => loadBridgePlaylist(playlist));
      fragment.appendChild(button);
    });
    dom.playlistGrid.appendChild(fragment);
  }

  async function loadBridgePlaylists() {
    if (!state.bridge.session) return;
    if (dom.playlistEmpty) {
      dom.playlistEmpty.hidden = false;
      dom.playlistEmpty.textContent = "正在读取歌单…";
    }
    try {
      let payload;
      try {
        payload = await bridgeRequest("/me/playlists", {
          method: "POST",
          body: { sessionid: state.bridge.session },
        });
      } catch (error) {
        if (error.status === 404 || error.status === 405) {
          payload = await bridgeRequest("/me/playlists");
        } else {
          throw error;
        }
      }
      state.bridge.playlists = extractPlaylists(payload);
      renderBridgePlaylists();
    } catch (error) {
      state.bridge.playlists = [];
      if (dom.playlistEmpty) {
        dom.playlistEmpty.hidden = false;
        dom.playlistEmpty.textContent = `歌单读取失败：${error.message}`;
      }
      if (dom.playlistGrid) dom.playlistGrid.textContent = "";
    }
  }

  async function loadBridgePlaylist(playlist) {
    if (!playlist || state.bridge.playlistBusy) return;
    state.bridge.playlistBusy = true;
    showToast(`正在读取歌单「${playlist.name}」…`, "info", 2200);
    try {
      const encoded = encodeURIComponent(playlist.id);
      const endpoints = [
        `/playlist/items?playlist_id=${encoded}`,
        `/playlist/detail?playlist_id=${encoded}`,
      ];
      let tracks = [];
      let lastError = null;
      for (const path of endpoints) {
        try {
          const payload = await bridgeRequest(path, { timeout: 16000 });
          tracks = extractRemoteTracks(payload);
          if (tracks.length) break;
          lastError = new Error("桥返回的歌单里没有可识别的歌曲。");
        } catch (error) {
          lastError = error;
          if (error.status === 401 || error.status === 403) throw error;
          if (error.status === 404 || error.status === 405) continue;
          if (error.status) continue;
          throw error;
        }
      }
      if (!tracks.length) {
        throw lastError || new Error("没有读到歌单中的歌曲。");
      }
      let firstIndex = -1;
      tracks.forEach((track) => {
        const existing = state.queue.findIndex(
          (item) => item.type === "qishui" && item.id === track.id
        );
        if (existing >= 0) {
          if (firstIndex < 0) firstIndex = existing;
          return;
        }
        state.queue.push(track);
        if (firstIndex < 0) firstIndex = state.queue.length - 1;
      });
      renderQueue();
      switchDrawerTab("queue");
      if (firstIndex >= 0) {
        await loadTrack(firstIndex, { autoplay: true });
      }
      showToast(`已加入 ${tracks.length} 首汽水音乐歌曲。`, "info");
    } catch (error) {
      showToast(`歌单读取失败：${error.message}`, "error", 5000);
    } finally {
      state.bridge.playlistBusy = false;
    }
  }

  function extractQrSource(data) {
    if (!data) return "";
    const candidates = [
      data.qrcode,
      data.qrCode,
      data.qr_code,
      data.qr,
      data.qrImage,
      data.qr_image,
      data.qrcodeUrl,
      data.qrcode_url,
      data.image,
      data.base64,
    ];
    const normalizeCandidate = (candidate) => {
      if (!candidate) return "";
      if (typeof candidate === "object") {
        return normalizeCandidate(
          candidate.data || candidate.url || candidate.image || candidate.base64
        );
      }
      if (typeof candidate !== "string") return "";
      const value = candidate.trim();
      if (!value) return "";
      if (/^data:image\//i.test(value)) return value;
      if (/^https?:\/\//i.test(value)) return value;
      if (/^[A-Za-z0-9+/=\s]{120,}$/.test(value)) {
        return `data:image/png;base64,${value.replace(/\s/g, "")}`;
      }
      return "";
    };
    for (const candidate of candidates) {
      const normalized = normalizeCandidate(candidate);
      if (normalized) return normalized;
    }
    return "";
  }

  function setQrPlaceholder(message, spinning = true) {
    if (!dom.qrPlaceholder) return;
    dom.qrPlaceholder.hidden = false;
    if (dom.qrPlaceholderText) dom.qrPlaceholderText.textContent = message;
    const spinner = dom.qrPlaceholder.querySelector(".spinner");
    if (spinner) spinner.hidden = !spinning;
  }

  function stopQrPolling() {
    if (state.qr.timer) {
      window.clearTimeout(state.qr.timer);
      state.qr.timer = null;
    }
  }

  function openQrModal() {
    closeSettings();
    state.qr.active = true;
    state.qr.attempts = 0;
    state.qr.token = "";
    if (dom.qrImage) {
      dom.qrImage.hidden = true;
      dom.qrImage.removeAttribute("src");
    }
    if (dom.qrImage) dom.qrImage.onload = null;
    setQrPlaceholder("正在向汽水桥申请二维码…", true);
    if (dom.qrStatus) dom.qrStatus.textContent = "正在连接汽水桥…";
    openOverlay(dom.qrModal);
    startQrFlow();
  }

  async function startQrFlow() {
    if (state.qr.starting) return;
    state.qr.starting = true;
    stopQrPolling();
    state.qr.active = true;
    state.qr.attempts = 0;
    if (dom.qrImage) {
      dom.qrImage.hidden = true;
      dom.qrImage.removeAttribute("src");
    }
    setQrPlaceholder("正在向汽水桥申请二维码…", true);
    if (dom.qrStatus) dom.qrStatus.textContent = "正在连接汽水桥…";
    if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = true;

    try {
      if (!state.bridge.online) {
        const connected = await connectBridge();
        if (!connected) throw new Error("汽水桥还没有连接成功。");
      }
      const payload = await bridgeRequest("/auth/qrcode", {
        auth: false,
        timeout: 15000,
      });
      const data = unwrapApi(payload) || {};
      const token = data.token || data.qrToken || data.qr_token || data.qrcodeToken || data.qrcode_token;
      if (!token) throw new Error("汽水桥没有返回二维码 token。");
      state.qr.token = String(token);

      const source = extractQrSource(data);
      if (source) {
        if (dom.qrImage) {
          dom.qrImage.onload = () => {
            dom.qrImage.hidden = false;
            if (dom.qrPlaceholder) dom.qrPlaceholder.hidden = true;
          };
          dom.qrImage.onerror = () => {
            dom.qrImage.hidden = true;
            setQrPlaceholder("二维码图片加载失败，请刷新二维码。", false);
          };
          dom.qrImage.src = source;
        }
      } else {
        setQrPlaceholder(
          "桥没有返回可显示的二维码图片。请让 /auth/qrcode 的 qrcode 字段返回 data:image 或图片 URL。",
          false
        );
      }

      if (dom.qrStatus) {
        dom.qrStatus.textContent = source
          ? "请使用已登录的抖音 App 扫码并确认授权。"
          : "二维码无法显示，但仍可尝试刷新。";
      }
      if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = false;
      state.qr.timer = window.setTimeout(pollQrStatus, 1400);
    } catch (error) {
      setQrPlaceholder("二维码获取失败", false);
      if (dom.qrStatus) dom.qrStatus.textContent = error.message || "二维码获取失败。";
      if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = false;
    } finally {
      state.qr.starting = false;
    }
  }

  function qishuiSessionFromStatus(data) {
    if (!data || typeof data !== "object") return "";
    return (
      data.sessionid ||
      data.sessionId ||
      data.session_id ||
      data.session?.sessionid ||
      data.session?.id ||
      data.auth?.sessionid ||
      data.auth?.sessionId ||
      ""
    );
  }

  async function pollQrStatus() {
    if (!state.qr.active || dom.qrModal.hidden) return;
    state.qr.attempts += 1;
    if (state.qr.attempts > 160) {
      stopQrPolling();
      if (dom.qrStatus) dom.qrStatus.textContent = "二维码已过期，请刷新后重试。";
      if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = false;
      return;
    }

    try {
      const payload = await bridgeRequest("/auth/qrcode/status", {
        method: "POST",
        body: { token: state.qr.token },
        auth: false,
        timeout: 9000,
      });
      const data = unwrapApi(payload) || {};
      const statusValue = data.status ?? data.state ?? "waiting";
      const status = String(statusValue).toLowerCase();
      const session = qishuiSessionFromStatus(data);

      if (session || ["confirmed", "success", "authorized", "ok", "done", "3"].includes(status)) {
        if (!session) {
          stopQrPolling();
          if (dom.qrStatus) dom.qrStatus.textContent = "授权已确认，但汽水桥没有返回 sessionid。";
          if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = false;
          return;
        }
        stopQrPolling();
        state.qr.active = false;
        state.bridge.session = String(session);
        storage.set(STORAGE_KEYS.bridgeSession, state.bridge.session, true);
        if (dom.qrStatus) dom.qrStatus.textContent = "授权成功，正在读取账号…";
        await wait(420);
        closeQrModal();
        await finishBridgeAuthorization();
        return;
      }

      if (["scanned", "scan", "scanned_waiting_confirm", "confirm", "waiting_confirm"].includes(status)) {
        if (dom.qrStatus) dom.qrStatus.textContent = "已扫码，请在手机上确认授权。";
      } else if (["expired", "timeout", "cancel", "canceled", "cancelled", "failed", "fail", "error"].includes(status)) {
        stopQrPolling();
        if (dom.qrStatus) dom.qrStatus.textContent = "二维码已失效，请点击「刷新二维码」。";
        if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = false;
        return;
      } else {
        if (dom.qrStatus) dom.qrStatus.textContent = "等待扫码…请使用已登录的抖音 App 扫描上方二维码。";
      }
      state.qr.timer = window.setTimeout(pollQrStatus, 1600);
    } catch (error) {
      if (state.qr.attempts <= 3) {
        if (dom.qrStatus) dom.qrStatus.textContent = `查询授权状态失败，正在重试…（${error.message}）`;
        state.qr.timer = window.setTimeout(pollQrStatus, 2200);
      } else {
        stopQrPolling();
        if (dom.qrStatus) dom.qrStatus.textContent = error.message || "查询授权状态失败。";
        if (dom.qrRetryBtn) dom.qrRetryBtn.disabled = false;
      }
    }
  }

  async function finishBridgeAuthorization() {
    try {
      await validateBridgeSession();
      await loadBridgePlaylists();
      updateBridgeUI();
      setBridgeStatus(`已连接：${state.bridge.user?.name || "汽水音乐用户"}`, "ok");
      if (dom.tabQishui) switchDrawerTab("qishui");
      showToast("汽水音乐授权成功。搜索一首歌，开始全屏聆听。", "info", 3600);
      clearIdleTimer();
    } catch (error) {
      updateBridgeUI();
      setBridgeStatus(`授权成功，但读取账号失败：${error.message}`, "error");
      showToast(`授权成功，但读取账号失败：${error.message}`, "error", 5000);
    }
  }

  async function useManualSession() {
    const session = String(dom.sessionInput?.value || "").trim();
    if (!session) {
      showToast("请先粘贴汽水桥返回的 sessionid。", "error");
      dom.sessionInput?.focus();
      return;
    }
    if (!state.bridge.base) {
      const success = await connectBridge();
      if (!success) return;
    }
    state.bridge.session = session;
    storage.set(STORAGE_KEYS.bridgeSession, session, true);
    setBridgeStatus("正在验证授权会话…", "");
    try {
      await validateBridgeSession();
      await loadBridgePlaylists();
      updateBridgeUI();
      if (dom.sessionInput) dom.sessionInput.value = "";
      showToast("授权会话已接入。", "info");
    } catch (error) {
      if (isAuthStatus(error.status)) {
        state.bridge.session = "";
        storage.remove(STORAGE_KEYS.bridgeSession, true);
        setBridgeStatus("授权会话无效或已过期，请扫码登录。", "error");
      } else {
        setBridgeStatus(`会话验证失败：${error.message}`, "error");
      }
      updateBridgeUI();
    }
  }

  function disconnectBridge() {
    state.bridge.session = "";
    state.bridge.user = null;
    state.bridge.playlists = [];
    storage.remove(STORAGE_KEYS.bridgeSession, true);
    if (dom.qishuiResults) dom.qishuiResults.textContent = "";
    if (dom.qishuiResultsEmpty) dom.qishuiResultsEmpty.hidden = false;
    setBridgeStatus("已断开汽水音乐授权。演示曲目与本地音乐仍可播放。", "");
    updateBridgeUI();
    showToast("已断开汽水音乐授权。", "info");
  }

  async function resolveQishuiPlayback(track) {
    if (!state.bridge.session) {
      throw new Error("请先在「汽水音乐」面板扫码授权。");
    }
    if (!track || !track.id) {
      throw new Error("这首歌缺少汽水音乐 track id。");
    }

    const id = encodeURIComponent(track.id);
    const attempts = [
      {
        path: "/playback",
        method: "POST",
        body: { trackId: track.id, track_id: track.id },
      },
      {
        path: `/audio/info?track_id=${id}`,
        method: "GET",
      },
      {
        path: `/download/url?track_id=${id}`,
        method: "GET",
      },
    ];

    let lastError = null;
    for (const attempt of attempts) {
      try {
        const payload = await bridgeRequest(attempt.path, {
          method: attempt.method,
          body: attempt.body,
          timeout: 24000,
        });
        const data = unwrapApi(payload) || {};
        const resolved = data.playback || data.audio || data;
        let url =
          resolved.url ||
          resolved.audioUrl ||
          resolved.audio_url ||
          resolved.playUrl ||
          resolved.play_url ||
          resolved.src ||
          resolved.mediaUrl ||
          resolved.media_url ||
          data.streamUrl ||
          data.stream_url ||
          "";
        url = String(url || "").trim();
        if (url.startsWith("/")) url = `${state.bridge.base}${url}`;
        url = normalizeMediaUrl(url);

        const encrypted = Boolean(
          resolved.spade_a ||
            resolved.spadeA ||
            resolved.play_auth ||
            resolved.playAuth ||
            resolved.encrypted
        );
        const explicitlyDecrypted =
          resolved.decrypted === true || data.decrypted === true || data.playable === true;

        if (encrypted && !explicitlyDecrypted) {
          const error = new Error(
            "汽水桥返回了加密音频。请让桥在 POST /playback 中完成解密，并返回浏览器可直接播放的 HTTPS 地址。"
          );
          error.terminal = true;
          throw error;
        }

        if (url) {
          if (/^http:\/\//i.test(url) && window.location.protocol === "https:") {
            const error = new Error(
              "汽水桥返回了 HTTP 音频地址，而当前页面是 HTTPS，浏览器会拦截混合内容。请为桥配置 HTTPS。"
            );
            error.terminal = true;
            throw error;
          }
          const rawLyrics =
            data.lyrics ||
            data.lyric ||
            data.lrc ||
            resolved.lyrics ||
            resolved.lyric ||
            resolved.lrc ||
            track.rawLyrics;
          return {
            url,
            lyrics: rawLyrics ? normalizeLyrics(rawLyrics) : track.lyrics || [],
            cover:
              data.cover ||
              data.coverUrl ||
              resolved.cover ||
              resolved.coverUrl ||
              "",
            duration: readDuration(data) || readDuration(resolved),
            title: data.title || resolved.title || "",
            artist: artistLabel(data.artist || data.artists || resolved.artist || resolved.artists),
          };
        }

        lastError = new Error("桥没有返回音频 URL。");
      } catch (error) {
        lastError = error;
        if (error.terminal) throw error;
        if (isAuthStatus(error.status)) {
          throw new Error("汽水音乐授权已过期或无效，请重新扫码。");
        }
        if (error.status === 404 || error.status === 405) continue;
        if (error.status && error.status >= 500) continue;
        if (!error.status && /无法连接|超时/.test(error.message || "")) throw error;
        // Business-level errors from a custom bridge are final unless the
        // endpoint itself is simply not implemented.
        if (error.status && error.status !== 404) throw error;
      }
    }

    throw new Error(
      `汽水桥没有返回可直接播放的地址。${lastError ? `（${lastError.message}）` : ""} 请让桥实现 POST /playback 并返回解密后的音频 URL。`
    );
  }

  async function maybeLoadQishuiLyrics(track, loadToken) {
    if (!track || track.type !== "qishui" || track.lyrics?.length) return;
    try {
      const payload = await bridgeRequest(
        `/lyric?track_id=${encodeURIComponent(track.id)}`,
        { timeout: 13000 }
      );
      if (loadToken !== state.loadToken) return;
      const data = unwrapApi(payload) || {};
      const raw =
        data.lyric ||
        data.lyrics ||
        data.lrc ||
        data.text ||
        data.content ||
        data.lyricText ||
        "";
      const parsed = normalizeLyrics(raw);
      if (parsed.length) {
        track.lyrics = parsed;
        track.lyricSource = "汽水音乐 · 歌词由桥提供";
        renderLyrics(track);
        updateLyricsAt(state.player?.getTime() || 0, true);
      }
    } catch (error) {
      /* Lyrics are optional. */
    }
  }

  function renderQishuiResults(tracks) {
    if (!dom.qishuiResults) return;
    dom.qishuiResults.textContent = "";
    const list = Array.isArray(tracks) ? tracks : [];
    if (dom.qishuiResultsEmpty) {
      dom.qishuiResultsEmpty.hidden = list.length > 0;
      if (!list.length) {
        dom.qishuiResultsEmpty.textContent = state.bridge.searchBusy
          ? "正在搜索…"
          : "没有找到歌曲。可以换个关键词，或检查汽水桥的搜索接口。";
      }
    }
    if (dom.qishuiResultsTitle) {
      dom.qishuiResultsTitle.textContent = list.length ? `搜索结果 · ${list.length}` : "搜索结果";
    }

    const fragment = document.createDocumentFragment();
    list.forEach((track) => {
      ensureTrackArtwork(track);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "search-item";
      button.title = `播放 ${track.title}`;

      const cover = document.createElement("span");
      cover.className = "search-item__cover";
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.src = track.cover || track.fallbackCover;
      image.onerror = () => {
        image.src = track.fallbackCover;
      };
      cover.appendChild(image);

      const copy = document.createElement("span");
      copy.className = "search-item__copy";
      const title = createElement("span", "search-item__title", track.title);
      const sub = createElement(
        "span",
        "search-item__sub",
        `${track.artist}${track.album ? ` · ${track.album}` : ""}`
      );
      copy.append(title, sub);

      const action = document.createElement("span");
      action.className = "search-item__action";
      action.innerHTML = '<svg><use href="#i-play"></use></svg>';

      button.append(cover, copy, action);
      button.addEventListener("click", () => queueQishuiTrack(track));
      fragment.appendChild(button);
    });
    dom.qishuiResults.appendChild(fragment);
  }

  async function runQishuiSearch() {
    const query = String(dom.qishuiSearchInput?.value || "").trim();
    if (!query) {
      dom.qishuiSearchInput?.focus();
      showToast("输入歌名或歌手再搜索。", "info", 1800);
      return;
    }
    if (!state.bridge.user) {
      showToast("请先扫码授权汽水音乐。", "error");
      return;
    }
    if (state.bridge.searchBusy) return;
    state.bridge.searchBusy = true;
    if (dom.qishuiResults) dom.qishuiResults.textContent = "";
    if (dom.qishuiResultsEmpty) {
      dom.qishuiResultsEmpty.hidden = false;
      dom.qishuiResultsEmpty.textContent = "正在搜索汽水音乐…";
    }
    if (dom.qishuiResultsTitle) dom.qishuiResultsTitle.textContent = "搜索中…";

    try {
      let tracks = [];
      try {
        const payload = await bridgeRequest(
          `/search?q=${encodeURIComponent(query)}&limit=24`,
          { timeout: 17000 }
        );
        tracks = extractRemoteTracks(payload);
      } catch (error) {
        if (isAuthStatus(error.status)) throw error;
        if (error.status === 404 || !error.status) {
          // fall through to the alternate endpoint below
        } else {
          throw error;
        }
      }

      if (!tracks.length) {
        try {
          const payload = await bridgeRequest(
            `/search/mixed?q=${encodeURIComponent(query)}&limit=24`,
            { timeout: 17000 }
          );
          tracks = extractRemoteTracks(payload);
        } catch (error) {
          if (isAuthStatus(error.status)) throw error;
          /* optional fallback */
        }
      }

      renderQishuiResults(tracks);
      if (!tracks.length && dom.qishuiResultsEmpty) {
        dom.qishuiResultsEmpty.hidden = false;
        dom.qishuiResultsEmpty.textContent = "没有找到歌曲。请检查汽水桥搜索接口或授权状态。";
      }
    } catch (error) {
      if (isAuthStatus(error.status)) {
        showToast("授权已失效，请重新扫码。", "error");
      } else {
        showToast(`搜索失败：${error.message}`, "error", 5000);
      }
      if (dom.qishuiResultsEmpty) {
        dom.qishuiResultsEmpty.hidden = false;
        dom.qishuiResultsEmpty.textContent = `搜索失败：${error.message}`;
      }
      if (dom.qishuiResultsTitle) dom.qishuiResultsTitle.textContent = "搜索结果";
    } finally {
      state.bridge.searchBusy = false;
    }
  }

  async function queueQishuiTrack(track) {
    if (!track) return;
    const existingIndex = state.queue.findIndex(
      (item) => item.type === "qishui" && item.id === track.id
    );
    let index = existingIndex;
    if (existingIndex < 0) {
      state.queue.push(track);
      index = state.queue.length - 1;
      renderQueue();
      updateBridgeUI();
    }
    showToast(`正在加载「${track.title}」…`, "info", 2000);
    await loadTrack(index, { autoplay: true });
    const loadToken = state.loadToken;
    maybeLoadQishuiLyrics(track, loadToken);
  }

  /* ============================================================
     SECTION 19 · Import local audio
     ============================================================ */

  function readFileAsText(file) {
    if (typeof file.text === "function") return file.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("LRC 读取失败"));
      reader.readAsText(file, "utf-8");
    });
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const audioFiles = files.filter(
      (file) => file.type.startsWith("audio/") || /\.(mp3|flac|wav|m4a|aac|ogg|opus|webm)$/i.test(file.name)
    );
    const lyricFiles = files.filter((file) => /\.(lrc|txt)$/i.test(file.name));

    if (!audioFiles.length) {
      showToast("没有识别到音频文件。支持 MP3 / FLAC / WAV / M4A / OGG 等格式。", "error");
      return;
    }

    showToast(`正在导入 ${audioFiles.length} 个本地音频…`, "info", 2400);
    const lyricMap = new Map();
    for (const lyricFile of lyricFiles) {
      const base = lyricFile.name.replace(/\.[^.]+$/, "").toLowerCase();
      try {
        lyricMap.set(base, parseLrc(await readFileAsText(lyricFile)));
      } catch (error) {
        /* skip unreadable lyric */
      }
    }

    const added = [];
    audioFiles.forEach((file, index) => {
      const base = file.name.replace(/\.[^.]+$/, "").toLowerCase();
      const lyrics = lyricMap.get(base) || [];
      const track = createLocalTrack(file, lyrics, index);
      state.queue.push(track);
      added.push(track);
    });

    if (!added.length) return;
    renderQueue();
    updateBridgeUI();
    switchDrawerTab("queue");
    const firstIndex = state.queue.indexOf(added[0]);
    await loadTrack(firstIndex, { autoplay: true });
    showToast(
      `已导入 ${added.length} 首本地音乐${lyricFiles.length ? `，匹配 ${lyricFiles.length} 个歌词文件` : ""}。`,
      "info",
      3600
    );
  }

  /* ============================================================
     SECTION 20 · Progress dragging & keyboard
     ============================================================ */

  function beginScrubbing() {
    if (!state.player || !state.duration) return;
    state.scrubbing = true;
    dom.progress?.classList.add("is-scrubbing");
  }

  function updateScrubPreview() {
    if (!dom.seekRange) return;
    const duration = state.duration || state.player?.getDuration() || 0;
    if (!duration) return;
    const percentage = Number(dom.seekRange.value) / 1000;
    const target = clamp(percentage, 0, 1) * duration;
    state.scrubPreview = target;
    updateProgress(target, duration, true);
    updateLyricsAt(target, true);
  }

  function commitScrubbing() {
    if (!state.scrubbing) return;
    const value = Number(dom.seekRange?.value || 0);
    const duration = state.duration || state.player?.getDuration() || 0;
    state.scrubbing = false;
    dom.progress?.classList.remove("is-scrubbing");
    const target = duration > 0 ? (clamp(value, 0, 1000) / 1000) * duration : 0;
    state.scrubPreview = null;
    if (state.player && duration > 0) {
      seekTo(target);
    }
  }

  function updateSeekTooltip(event) {
    if (!dom.seekTooltip || !dom.seekRange || !dom.progress) return;
    const duration = state.duration || 0;
    if (!duration) return;
    const rect = dom.seekRange.getBoundingClientRect();
    if (!rect.width) return;
    const progressRect = dom.progress.getBoundingClientRect();
    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    dom.seekTooltip.textContent = formatTime(ratio * duration);
    dom.seekTooltip.style.left = `${rect.left - progressRect.left + ratio * rect.width}px`;
  }

  function isTypingTarget(target) {
    if (!target) return false;
    const tagName = target.tagName?.toLowerCase();
    return (
      tagName === "input" ||
      tagName === "textarea" ||
      tagName === "select" ||
      target.isContentEditable
    );
  }

  function handleGlobalKeydown(event) {
    if (event.key === "Tab") {
      trapFocus(event);
      return;
    }

    if (event.key === "Escape") {
      if (!dom.qrModal.hidden) {
        event.preventDefault();
        closeQrModal();
        return;
      }
      if (!dom.infoModal.hidden) {
        event.preventDefault();
        closeInfoModal();
        return;
      }
      if (dom.drawer.classList.contains("is-open")) {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (dom.settingsPopover && !dom.settingsPopover.hidden) {
        event.preventDefault();
        closeSettings();
        return;
      }
      return;
    }

    if (isTypingTarget(event.target)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (topOverlay()) return;
    if (!state.entered) return;

    switch (event.code) {
      case "Space":
        event.preventDefault();
        togglePlayback();
        break;
      case "ArrowLeft":
        event.preventDefault();
        if (state.player) seekTo(state.player.getTime() - 5);
        break;
      case "ArrowRight":
        event.preventDefault();
        if (state.player) seekTo(state.player.getTime() + 5);
        break;
      case "ArrowUp":
        event.preventDefault();
        setVolume(state.volume + 0.05);
        break;
      case "ArrowDown":
        event.preventDefault();
        setVolume(state.volume - 0.05);
        break;
      case "KeyL":
        event.preventDefault();
        toggleFocusMode();
        break;
      case "KeyQ":
        event.preventDefault();
        openDrawer("queue");
        break;
      case "KeyM":
        event.preventDefault();
        toggleMute();
        break;
      case "KeyF":
        event.preventDefault();
        toggleFullscreen();
        break;
      default:
        break;
    }
  }

  async function playFirstDemo() {
    let index = state.queue.findIndex((track) => track.type === "demo");
    if (index < 0) {
      state.queue = demoQueue.slice();
      state.currentIndex = 0;
      state.current = state.queue[0];
      renderQueue();
      index = 0;
    }
    await loadTrack(index, { autoplay: true });
    switchDrawerTab("queue");
  }

  async function copyBridgeSpec() {
    const text = dom.apiSpec?.textContent || "";
    try {
      await navigator.clipboard.writeText(text);
      showToast("接口约定已复制到剪贴板。", "info");
    } catch (error) {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
        showToast("接口约定已复制到剪贴板。", "info");
      } catch (fallbackError) {
        showToast("复制失败，请手动选择文本。", "error");
      }
    }
  }

  /* ============================================================
     SECTION 21 · Event wiring
     ============================================================ */

  function bindEvents() {
    dom.enterBtn?.addEventListener("click", () => {
      enterApp().catch((error) => showToast(error.message || "无法进入播放空间。", "error"));
    });
    dom.gateInfoBtn?.addEventListener("click", openInfoModal);
    dom.brandHome?.addEventListener("click", (event) => {
      event.preventDefault();
      openInfoModal();
    });
    dom.guardEnterBtn?.addEventListener("click", () => {
      guardReenter().catch(() => showToast("进入全屏失败，请重试。", "error"));
    });
    dom.guardLeaveBtn?.addEventListener("click", () => {
      leaveApp().catch(() => {});
    });
    dom.fullscreenBtn?.addEventListener("click", () => {
      toggleFullscreen().catch(() => {});
    });

    dom.lyricsModeBtn?.addEventListener("click", toggleFocusMode);
    dom.settingsBtn?.addEventListener("click", openSettings);
    dom.queueBtn?.addEventListener("click", () => openDrawer("queue"));
    dom.queueBtn2?.addEventListener("click", () => openDrawer("queue"));
    dom.sourceChip?.addEventListener("click", () => openDrawer("qishui"));

    dom.playBtn?.addEventListener("click", () => {
      togglePlayback().catch((error) => handlePlaybackError(error));
    });
    dom.prevBtn?.addEventListener("click", () => {
      previousTrack().catch((error) => handlePlaybackError(error));
    });
    dom.nextBtn?.addEventListener("click", () => {
      nextTrack(true).catch((error) => handlePlaybackError(error));
    });
    dom.shuffleBtn?.addEventListener("click", toggleShuffle);
    dom.repeatBtn?.addEventListener("click", cycleRepeatMode);
    dom.muteBtn?.addEventListener("click", toggleMute);

    dom.seekRange?.addEventListener("pointerdown", () => {
      beginScrubbing();
      updateScrubPreview();
    });
    dom.seekRange?.addEventListener("input", () => {
      if (!state.scrubbing) beginScrubbing();
      updateScrubPreview();
    });
    dom.seekRange?.addEventListener("change", () => commitScrubbing());
    dom.seekRange?.addEventListener("blur", () => commitScrubbing());
    window.addEventListener("pointerup", () => commitScrubbing(), { passive: true });
    dom.progress?.addEventListener("pointermove", updateSeekTooltip);
    dom.progress?.addEventListener("pointerleave", () => {
      if (dom.seekTooltip) dom.seekTooltip.style.opacity = "";
    });

    dom.volumeRange?.addEventListener("input", () => {
      const value = Number(dom.volumeRange.value) / 100;
      setVolume(value);
    });
    dom.volumeRange?.addEventListener("change", () => {
      storage.set(STORAGE_KEYS.volume, state.volume);
    });

    dom.scrim?.addEventListener("click", closeDrawer);
    dom.drawerCloseBtn?.addEventListener("click", closeDrawer);
    dom.tabQueue?.addEventListener("click", () => switchDrawerTab("queue"));
    dom.tabQishui?.addEventListener("click", () => switchDrawerTab("qishui"));
    dom.importBtn?.addEventListener("click", () => dom.fileInput?.click());
    dom.fileInput?.addEventListener("change", async () => {
      const files = Array.from(dom.fileInput.files || []);
      dom.fileInput.value = "";
      await handleFiles(files);
    });
    dom.queueDemoBtn?.addEventListener("click", () => {
      state.queue = demoQueue.slice();
      state.currentIndex = 0;
      state.current = state.queue[0];
      renderQueue();
      loadTrack(0, { autoplay: true });
    });

    dom.bridgeConnectBtn?.addEventListener("click", () => {
      connectBridge().catch(() => {});
    });
    dom.bridgeBaseInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        connectBridge().catch(() => {});
      }
    });
    dom.qrLoginBtn?.addEventListener("click", () => {
      if (!state.bridge.online) {
        connectBridge().then((success) => {
          if (success) openQrModal();
        });
        return;
      }
      openQrModal();
    });
    dom.sessionSaveBtn?.addEventListener("click", () => {
      useManualSession().catch((error) => showToast(error.message, "error"));
    });
    dom.sessionInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        useManualSession().catch((error) => showToast(error.message, "error"));
      }
    });
    dom.bridgeDisconnectBtn?.addEventListener("click", disconnectBridge);
    dom.qishuiSearchBtn?.addEventListener("click", () => {
      runQishuiSearch().catch(() => {});
    });
    dom.qishuiSearchInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        runQishuiSearch().catch(() => {});
      }
    });
    dom.playlistsRefreshBtn?.addEventListener("click", () => {
      loadBridgePlaylists().catch(() => {});
    });
    dom.demoSourceBtn?.addEventListener("click", () => {
      playFirstDemo().catch((error) => handlePlaybackError(error));
    });
    dom.qishuiSourceBtn?.addEventListener("click", () => {
      if (!state.bridge.user) {
        showToast("请先扫码授权汽水音乐。", "error");
        dom.bridgeBaseInput?.focus();
        return;
      }
      dom.qishuiSearchInput?.focus();
      showToast("搜索一首歌，即可播放汽水音乐。", "info", 2000);
    });
    dom.bridgeHelpBtn?.addEventListener("click", openInfoModal);

    dom.settingsCloseBtn?.addEventListener("click", closeSettings);
    dom.fontSizeSegmented?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-size]");
      if (!button) return;
      state.settings.fontSize = button.dataset.size;
      applySettings();
    });
    dom.translationSwitch?.addEventListener("click", () => {
      state.settings.translation = !state.settings.translation;
      applySettings();
    });
    dom.translationBtn?.addEventListener("click", () => {
      state.settings.translation = !state.settings.translation;
      applySettings();
    });
    dom.motionSwitch?.addEventListener("click", () => {
      state.settings.motion = !state.settings.motion;
      applySettings();
      if (!state.settings.motion) clearVisualizer();
    });
    dom.focusSwitch?.addEventListener("click", () => {
      setFocusMode(!state.settings.focus);
    });
    dom.settingsAboutBtn?.addEventListener("click", () => {
      closeSettings();
      openInfoModal();
    });
    dom.settingsExitBtn?.addEventListener("click", () => {
      closeSettings();
      leaveApp().catch(() => {});
    });

    dom.infoCloseBtn?.addEventListener("click", closeInfoModal);
    dom.infoModal?.addEventListener("click", (event) => {
      if (event.target === dom.infoModal) closeInfoModal();
    });
    dom.copySpecBtn?.addEventListener("click", () => {
      copyBridgeSpec().catch(() => {});
    });

    dom.qrCloseBtn?.addEventListener("click", closeQrModal);
    dom.qrCancelBtn?.addEventListener("click", closeQrModal);
    dom.qrRetryBtn?.addEventListener("click", () => {
      startQrFlow().catch(() => {});
    });
    dom.qrModal?.addEventListener("click", (event) => {
      if (event.target === dom.qrModal) closeQrModal();
    });

    document.addEventListener("pointerdown", (event) => {
      if (
        dom.settingsPopover &&
        !dom.settingsPopover.hidden &&
        !dom.settingsPopover.contains(event.target) &&
        !dom.settingsBtn?.contains(event.target)
      ) {
        closeSettings();
      }
    });

    document.addEventListener("keydown", handleGlobalKeydown);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("pointermove", wakeUi, { passive: true });
    document.addEventListener("pointerdown", wakeUi, { passive: true });
    window.addEventListener("resize", () => {
      scrollLyricsToIndex(Math.max(0, state.activeLyricIndex), true);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (state.playing) {
          state.resumeOnReturn = true;
          pausePlayback();
        }
      } else if (state.resumeOnReturn) {
        state.resumeOnReturn = false;
        showToast("页面已切到后台，播放已暂停。点击播放继续。", "info", 2600);
      }
    });

    document.addEventListener("dragover", (event) => {
      if (event.dataTransfer?.types?.includes("Files")) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    });
    document.addEventListener("drop", (event) => {
      if (!event.dataTransfer?.files?.length) return;
      event.preventDefault();
      if (!state.entered) {
        showToast("请先进入全屏空间，再导入本地音乐。", "info", 2200);
        return;
      }
      if (topOverlay()) return;
      handleFiles(event.dataTransfer.files).catch(() => {});
    });

    window.addEventListener("beforeunload", () => {
      state.objectUrls.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch (error) {
          /* noop */
        }
      });
    });
  }

  /* ============================================================
     SECTION 22 · Initialisation
     ============================================================ */

  function init() {
    cacheDom();
    updateGateCopy();
    updateEnterButtonText();
    dom.body.classList.add("is-gate-open");

    state.currentIndex = 0;
    state.current = state.queue[0];
    state.duration = state.current.duration;
    updateVolumeUI();
    updateRepeatUI();
    applySettings({ persist: false });
    updateTrackUI(state.current);
    renderLyrics(state.current);
    renderQueue();
    updateProgress(0, state.duration, true);

    if (dom.bridgeBaseInput) dom.bridgeBaseInput.value = state.bridge.base;
    if (state.bridge.base) {
      setBridgeStatus("已保存汽水桥地址，点击「检测并连接」或打开汽水音乐面板自动检测。", "");
    } else {
      setBridgeStatus("尚未连接。汽水音乐真实播放需要一个由你运行的汽水桥。", "");
    }
    updateBridgeUI();
    updateFullscreenChrome();
    setupVisualizer();
    setupMediaSession();
    bindEvents();
    syncInertState();
    window.requestAnimationFrame(mainLoop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
