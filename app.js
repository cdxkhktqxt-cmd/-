
/* =====================================================================
   高原艺 · YUANYI.LOG · 三文件版交互脚本
   ---------------------------------------------------------------------
   ①【弹簧交互】所有按下 / 松开 / hover 回弹（搜索 "弹簧交互"）
   ②【强制全屏】requestFullscreen + fullscreenchange 重新锁定
   ③【设置面板 JS】个人资料 / 背景 / 布局 / 材质 / 音乐 / 持久化
   ④【夜航电台】真实 HTMLAudio 播放、LRC 歌词、自定义音乐
   ⑤【夜读小说】添加 / 导入 / 阅读 / 记忆进度
   ⑥【心理广播】Web Bluetooth 手环心率连接 + 演示模式
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------ 小工具 & 常量 ------------------------------ */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const root = document.documentElement;
  const body = document.body;
  const STORAGE_KEY = 'yuanyi-glass-site-v1'; // 外观 / 资料 / 音乐设置
  const LIBRARY_KEY = 'yuanyi-night-library-v1'; // 夜读小说书架
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const pad2 = (n) => String(n).padStart(2, '0');
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|HarmonyOS/i.test(navigator.userAgent)
    || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent)
    || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  const ACCENTS = {
    iris:   { one: '#c8a8ff', two: '#ffadd7' },
    sakura: { one: '#ffa8c8', two: '#ffd5a7' },
    ocean:  { one: '#82dcff', two: '#b9b3ff' },
    mint:   { one: '#a3f0d2', two: '#7bddd4' },
    amber:  { one: '#ffd28b', two: '#ffa68e' }
  };

  const RANGES = {
    pad:  { min: 16, max: 40, suffix: ' px', label: 'padValue',  css: '--card-pad' },
    gap:  { min: 8,  max: 36, suffix: ' px', label: 'gapValue',  css: '--grid-gap' },
    blur: { min: 8,  max: 40, suffix: ' px', label: 'blurValue', css: '--glass-blur' },
    dim:  { min: 0,  max: 70, suffix: ' %',  label: 'dimValue',  css: '--bg-dim', ratio: 100 },
    radius: { min: 16, max: 34, suffix: ' px', label: 'radiusValue', css: '--radius-xl' },
    bgX:  { min: 0, max: 100, suffix: ' %', label: 'bgXValue', css: '--bg-pos-x' },
    bgY:  { min: 0, max: 100, suffix: ' %', label: 'bgYValue', css: '--bg-pos-y' }
  };

  /* ----------------------------- 夜航电台曲库 -----------------------------
     默认曲目来自 Mixkit Stock Music Free License。
     歌词为高原艺撰写的手记歌词，音乐人声请以实际曲目为准。
     -------------------------------------------------------------------- */
  const BUILTIN_TRACKS = [
    {
      id: 'opalescent',
      title: 'Opalescent',
      artist: 'Eugenio Mininni',
      duration: 284,
      url: 'https://assets.mixkit.co/music/593/593.mp3',
      cover: '0',
      badge: 'MIXKIT · AMBIENT',
      lyrics: [
        [0, '你听见了吗，玻璃外的风正在变轻。'],
        [18, '把今晚的星星，一颗一颗调成音量。'],
        [38, '我们谁都没有说话，宇宙替我们呼吸。'],
        [60, '如果孤独也有回声，它应该像钢琴的余音。'],
        [85, '把名字写在雾上，再让月光慢慢擦掉。'],
        [112, '你走以后，房间仍旧保留着你的频率。'],
        [142, '我把想念折成一只纸船，放进银河。'],
        [175, '愿每一次失眠，都有一首歌安静地接住。'],
        [210, '天亮以前，请允许我替星星多看你一眼。'],
        [245, '晚安，把梦留给还在发光的我们。'],
        [270, '—— 曲终之后，愿你仍被温柔对待。']
      ]
    },
    {
      id: 'forest-mist',
      title: 'Forest Mist Whispers',
      artist: 'Alejandro Magaña',
      duration: 151,
      url: 'https://assets.mixkit.co/music/148/148.mp3',
      cover: '1',
      badge: 'MIXKIT · FOREST',
      lyrics: [
        [0, '走进森林，雾把世界调成了柔焦。'],
        [16, '枝叶在耳边交换昨夜的秘密。'],
        [33, '别急着赶路，苔藓也在慢慢生长。'],
        [50, '溪水替我说出那句一直没有勇气说的话。'],
        [69, '如果迷路，就跟着鹿的脚印走。'],
        [88, '树影之间，藏着被城市遗忘的呼吸。'],
        [109, '我把心事埋在松针下，等春天来取。'],
        [128, '风停了，世界忽然变得很完整。'],
        [145, '—— 有些答案，要用一生来听见。']
      ]
    },
    {
      id: 'valley-sunset',
      title: 'Valley Sunset',
      artist: 'Alejandro Magaña',
      duration: 134,
      url: 'https://assets.mixkit.co/music/127/127.mp3',
      cover: '2',
      badge: 'MIXKIT · SUNSET',
      lyrics: [
        [0, '夕阳把山谷染成一杯蜂蜜色的酒。'],
        [15, '飞鸟归巢，云把最后一束光放低。'],
        [30, '我们坐在岩石上，交换一个很长的沉默。'],
        [46, '风穿过麦田，像某种迟来的原谅。'],
        [63, '把今天没说完的话，交给晚霞保管。'],
        [80, '山的那边，月亮正在慢慢醒来。'],
        [98, '如果时间可以折叠，我想把这几分钟多留一会儿。'],
        [116, '世界很大，而此刻刚好够我们相遇。'],
        [129, '—— 落日不必回答，它只要落下。']
      ]
    }
  ];

  /* 内置夜读样书：原创短篇《星海邮差》 */
  const SAMPLE_NOVEL = {
    id: 'sample-starsea-postman',
    title: '星海邮差',
    author: '高原艺',
    content: `第一章 收件人未命名

城南的邮局在午夜之后才真正开始营业。

白日的邮差送信，夜里的邮差送梦。这是外婆告诉我的规矩。她说，当最后一盏路灯熄灭，星海邮局的门就会为那些没来得及说出口的思念打开。收件人往往没有名字，地址也写得很含糊，有时是一棵桂花树，有时是一段已经拆除的旧街，有时只是一颗亮得不太确定的星。

我负责的线路叫「北纬三十一度」。

今晚的第一封信很轻，信封上画着一只蓝色的鲸，收件人一栏空着，只写了一行小字：请在涨潮之前送到。我把信放进帆布袋，推着那辆旧自行车出门。城市在夜里显得很安静，便利店的白光像漂浮在海面上的灯塔。风从高架桥下面穿过去，带来一点潮湿的咸味。

骑到旧码头时，我忽然听见有人在唱歌。

声音很低，像是怕吵醒什么人。我顺着声音走到防波堤尽头，看见一个穿白裙的女孩坐在那里，赤着脚，怀里抱着一把没有琴盒的小提琴。她没有回头，只问我：「你是来送信的吗？」

我点头。她笑起来，眼睛弯成两个小小的月亮：「那封信是给我的。」

第二章 逆行的潮汐

女孩说，她叫潮生。

潮生出生在海边，却从没有见过真正的海。她出生那年，海岸线被高高的防波堤隔在外面，天气预报里每天都有蓝色的浪花，可城市里的孩子只能从纪录片里认识它们。她在十七岁那年学会了拉小提琴，从此每天晚上都来码头，对着看不见的海拉一首曲子。

「我想把声音寄给海。」她说。

那封画着蓝鲸的信，就是她寄给自己的。她怕自己有一天忘记了这个愿望，所以拜托星海邮局在涨潮前提醒她一次。我把信递给她，她拆开，里面只有一张褪色的船票，日期是十年前的某一天。

「这是我妈妈留下的。」她摩挲着船票上的字，「她走的时候说，等海重新涨回来，就带我坐船去很远的地方。」

那晚我陪她坐到潮水漫上台阶。城市上空难得出现了星星，一颗一颗，像迟到了很多年的信。潮生把琴架在肩上，拉了一首我很熟悉的曲子。我忽然想起，那正是外婆最爱听的《月光》。

第三章 寄往明天的信

后来我成了星海邮局最忙的邮差。

有人把信寄给十年后的自己，有人寄给已经搬走的邻居，也有人只写一句「请告诉今天的我，还值得再努力一天」。我把它们装进蓝色的信封，贴上星星形状的邮票，在午夜十二点准时出发。

潮生偶尔会来邮局找我。她带来了自己的乐队，在邮局门口搭起一块小小的舞台。演出的最后一首，永远是她十七岁那年写的曲子。她说，音乐和信一样，都是把人送到另一个地方的交通工具。

再后来，防波堤被拆掉了。海水一点一点漫回来，漫过旧码头，漫过我们坐过的台阶。潮生终于登上了那艘开往远方的船。她没有和我告别，只留下一封信，信封上画着一只鲸，收件人一栏写着「明天的你」。

我没有拆开那封信。我把它放在星海邮局最高的架子上，和所有未完成的思念放在一起。

夜色很深，星星很亮。我推着自行车出门，继续做一个替人送达温柔的邮差。

因为总会有下一个人，在某个涨潮之前，等着一封没有署名的信。`,
    createdAt: Date.now(),
    progressPercent: 0,
    progress: { chapter: 0, ratio: 0 }
  };

  /* 根据时间 / UA 构造首次访问的默认值（设置面板「恢复默认」也会用到） */
  function buildDefaults() {
    const hour = new Date().getHours();
    return {
      theme: hour >= 6 && hour < 18 ? 'day' : 'night',
      layout: isMobileUA ? 'one' : 'three',
      bgUrl: '',
      pad: 24,
      gap: 18,
      blur: 24,
      dim: 32,
      radius: 24,
      bgX: 34,
      bgY: 43,
      accent: 'iris',
      customAccent: '',
      petals: true,
      profile: {
        name: '高原艺',
        roman: 'GAO YUANYI',
        bio: `在星光与琴弦之间敲代码的少女。
把日常写成诗，把喜欢做成作品。`,
        avatar: ''
      },
      music: {
        customUrl: '',
        customTitle: '',
        customArtist: '',
        customLyrics: '',
        volume: 0.72,
        muted: false
      },
      reader: {
        fontSize: 17,
        lineHeight: 2.05
      }
    };
  }

  const defaults = buildDefaults();
  const state = JSON.parse(JSON.stringify(defaults));

  const cleanText = (value, max = 200) => String(value == null ? '' : value).replace(/\u0000/g, '').slice(0, max);
  const isHexColor = (value) => /^#[0-9a-f]{6}$/i.test(String(value || ''));

  /* 读取之前保存的设置（错误 / 旧数据都安静降级） */
  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return;
      if (saved.theme === 'day' || saved.theme === 'night') state.theme = saved.theme;
      if (['three', 'two', 'one'].includes(saved.layout)) state.layout = saved.layout;
      if (typeof saved.bgUrl === 'string') state.bgUrl = saved.bgUrl.slice(0, 400000);
      ['pad', 'gap', 'blur', 'dim', 'radius', 'bgX', 'bgY'].forEach((key) => {
        if (Number.isFinite(Number(saved[key]))) state[key] = clamp(Math.round(Number(saved[key])), RANGES[key].min, RANGES[key].max);
      });
      if (saved.accent === 'custom' && isHexColor(saved.customAccent)) {
        state.accent = 'custom';
        state.customAccent = String(saved.customAccent);
      } else if (ACCENTS[saved.accent]) {
        state.accent = saved.accent;
      }
      if (typeof saved.petals === 'boolean') state.petals = saved.petals;
      if (saved.profile && typeof saved.profile === 'object') {
        state.profile.name = cleanText(saved.profile.name, 20) || state.profile.name;
        state.profile.roman = cleanText(saved.profile.roman, 40) || state.profile.roman;
        state.profile.bio = cleanText(saved.profile.bio, 90) || state.profile.bio;
        if (typeof saved.profile.avatar === 'string' && saved.profile.avatar.length < 1600000) state.profile.avatar = saved.profile.avatar;
      }
      if (saved.music && typeof saved.music === 'object') {
        state.music.customUrl = typeof saved.music.customUrl === 'string' ? saved.music.customUrl.slice(0, 3000) : '';
        state.music.customTitle = cleanText(saved.music.customTitle, 50);
        state.music.customArtist = cleanText(saved.music.customArtist, 50);
        state.music.customLyrics = typeof saved.music.customLyrics === 'string' ? saved.music.customLyrics.slice(0, 120000) : '';
        if (Number.isFinite(Number(saved.music.volume))) state.music.volume = clamp(Number(saved.music.volume), 0, 1);
        if (typeof saved.music.muted === 'boolean') state.music.muted = saved.music.muted;
      }
      if (saved.reader && typeof saved.reader === 'object') {
        if (Number.isFinite(Number(saved.reader.fontSize))) state.reader.fontSize = clamp(Math.round(Number(saved.reader.fontSize)), 14, 24);
        if (Number.isFinite(Number(saved.reader.lineHeight))) state.reader.lineHeight = clamp(Number(saved.reader.lineHeight), 1.6, 2.4);
      }
    } catch (error) {
      console.warn('[高原艺] 读取本地设置失败，使用默认配置。', error);
    }
  }

  /* ------------------------------- DOM 引用 -------------------------------- */
  const els = {
    workspace: $('#workspace'),
    themeToggle: $('#themeToggle'),
    settingsBtn: $('#settingsBtn'),
    loginBtn: $('#loginBtn'),
    settingsDrawer: $('#settingsDrawer'),
    drawerScrim: $('#drawerScrim'),
    closeSettingsBtn: $('#closeSettingsBtn'),
    settingsTitle: $('#settingsTitle'),
    layoutSeg: $('#layoutSeg'),
    bgUrl: $('#bgUrl'),
    bgApply: $('#bgApply'),
    bgReset: $('#bgReset'),
    padRange: $('#padRange'),
    gapRange: $('#gapRange'),
    blurRange: $('#blurRange'),
    dimRange: $('#dimRange'),
    padValue: $('#padValue'),
    gapValue: $('#gapValue'),
    blurValue: $('#blurValue'),
    dimValue: $('#dimValue'),
    radiusRange: $('#radiusRange'),
    bgXRange: $('#bgXRange'),
    bgYRange: $('#bgYRange'),
    radiusValue: $('#radiusValue'),
    bgXValue: $('#bgXValue'),
    bgYValue: $('#bgYValue'),
    petalToggle: $('#petalToggle'),
    resetSettings: $('#resetSettings'),
    petalField: $('#petalField'),
    cursorHalo: $('#cursorHalo'),
    followBtn: $('#followBtn'),
    clockMain: $('#clockMain'),
    clockSec: $('#clockSec'),
    dateLine: $('#dateLine'),
    loginOverlay: $('#loginOverlay'),
    loginClose: $('#loginClose'),
    loginForm: $('#loginForm'),
    loginEmail: $('#loginEmail'),
    loginPassword: $('#loginPassword'),
    passwordToggle: $('#passwordToggle'),
    rememberMe: $('#rememberMe'),
    loginSubmit: $('#loginSubmit'),
    loginError: $('#loginError'),
    forgotBtn: $('#forgotBtn'),
    guestBtn: $('#guestBtn'),
    gate: $('#fullscreenGate'),
    gateCard: $('#gateCard'),
    gateDesc: $('#gateDesc'),
    gateError: $('#gateError'),
    enterFullscreenBtn: $('#enterFullscreenBtn'),
    toastStack: $('#toastStack'),
    metaThemeColor: $('meta[name="theme-color"]'),
    /* 个人资料 */
    profileName: $('#profileName'),
    profileRoman: $('#profileRoman'),
    profileBio: $('#profileBio'),
    profileAvatar: $('#profileAvatar'),
    avatarPreview: $('#avatarPreview'),
    avatarUploadBtn: $('#avatarUploadBtn'),
    avatarResetBtn: $('#avatarResetBtn'),
    avatarFileInput: $('#avatarFileInput'),
    profileNameInput: $('#profileNameInput'),
    profileRomanInput: $('#profileRomanInput'),
    profileBioInput: $('#profileBioInput'),
    accentColorInput: $('#accentColorInput'),
    /* 音乐 */
    musicPanel: $('.music-panel'),
    musicAudio: $('#musicAudio'),
    trackTitle: $('#trackTitle'),
    trackArtist: $('#trackArtist'),
    musicBadge: $('#musicBadge'),
    albumArt: $('#albumArt'),
    albumCover: $('#albumCover'),
    musicCurrent: $('#musicCurrent'),
    musicDuration: $('#musicDuration'),
    musicSeek: $('#musicSeek'),
    musicPlayBtn: $('#musicPlayBtn'),
    prevTrackBtn: $('#prevTrackBtn'),
    nextTrackBtn: $('#nextTrackBtn'),
    muteMusicBtn: $('#muteMusicBtn'),
    currentLyric: $('#currentLyric'),
    lyricPeekBtn: $('#lyricPeekBtn'),
    openLyrics: $('#openLyrics'),
    openMusicSettings: $('#openMusicSettings'),
    musicSettingsGroup: $('#musicSettingsGroup'),
    musicUrlInput: $('#musicUrlInput'),
    musicApplyBtn: $('#musicApplyBtn'),
    musicTitleInput: $('#musicTitleInput'),
    musicArtistInput: $('#musicArtistInput'),
    musicLyricsInput: $('#musicLyricsInput'),
    musicFileBtn: $('#musicFileBtn'),
    musicFileInput: $('#musicFileInput'),
    musicResetBtn: $('#musicResetBtn'),
    /* 滚动歌词 */
    lyricsOverlay: $('#lyricsOverlay'),
    lyricsCard: $('#lyricsCard'),
    lyricsClose: $('#lyricsClose'),
    lyricsHeading: $('#lyricsHeading'),
    lyricsArtist: $('#lyricsArtist'),
    lyricsLines: $('#lyricsLines'),
    lyricsCurrent: $('#lyricsCurrent'),
    lyricsSeek: $('#lyricsSeek'),
    lyricsDuration: $('#lyricsDuration'),
    lyricsPlay: $('#lyricsPlay'),
    lyricsPrev: $('#lyricsPrev'),
    lyricsNext: $('#lyricsNext'),
    lyricsMute: $('#lyricsMute'),
    /* 夜读 */
    navNovelBtn: $('#navNovelBtn'),
    novelDockBtn: $('#novelDockBtn'),
    novelOverlay: $('#novelOverlay'),
    novelCard: $('.novel-card'),
    novelCloseBtn: $('#novelCloseBtn'),
    novelHeaderBack: $('#novelHeaderBack'),
    novelHeading: $('#novelHeading'),
    novelSubtitle: $('#novelSubtitle'),
    novelShelfView: $('#novelShelfView'),
    novelEditorView: $('#novelEditorView'),
    novelReaderView: $('#novelReaderView'),
    novelAddBtn: $('#novelAddBtn'),
    novelImportBtn: $('#novelImportBtn'),
    novelImportInput: $('#novelImportInput'),
    novelCount: $('#novelCount'),
    novelShelf: $('#novelShelf'),
    novelTitleInput: $('#novelTitleInput'),
    novelAuthorInput: $('#novelAuthorInput'),
    novelContentInput: $('#novelContentInput'),
    novelCharCount: $('#novelCharCount'),
    novelEditorImportBtn: $('#novelEditorImportBtn'),
    novelCancelEdit: $('#novelCancelEdit'),
    novelSaveBtn: $('#novelSaveBtn'),
    readerShelfBtn: $('#readerShelfBtn'),
    chapterSelect: $('#chapterSelect'),
    readerFontDown: $('#readerFontDown'),
    readerFontUp: $('#readerFontUp'),
    readerScroll: $('#readerScroll'),
    readerContent: $('#readerContent'),
    readerPrevChapter: $('#readerPrevChapter'),
    readerNextChapter: $('#readerNextChapter'),
    readerProgressLabel: $('#readerProgressLabel'),
    readerProgressBar: $('#readerProgressBar'),
    readerWordCount: $('#readerWordCount'),
    /* 蓝牙手环 */
    floatingDock: $('#floatingDock'),
    mindDockBtn: $('#mindDockBtn'),
    mindPanel: $('#mindPanel'),
    mindClose: $('#mindClose'),
    mindOrbit: $('#mindOrbit'),
    mindBpm: $('#mindBpm'),
    mindStatus: $('#mindStatus'),
    mindDevice: $('#mindDevice'),
    mindMood: $('#mindMood'),
    bleConnectBtn: $('#bleConnectBtn'),
    bleDemoBtn: $('#bleDemoBtn'),
    mindBeacon: $('#mindBeacon')
  };

  const bgLayers = $$('[data-bg-layer]');
  const loginCard = $('.login-card', els.loginOverlay);
  let activeBgIndex = 0;
  let bgRequestToken = 0;
  let drawerOpen = false;
  let loginOpen = false;
  let lyricsOpen = false;
  let novelOpen = false;
  let mindOpen = false;
  let gateOpen = true;
  let countersStarted = false;
  let saveTimer = 0;
  let lastFocusedBeforeDrawer = null;
  let lastFocusedBeforeLogin = null;
  let lastFocusedBeforeLyrics = null;
  let lastFocusedBeforeNovel = null;
  let loginBusy = false;
  let following = false;

  /* 音乐运行时状态 */
  let currentTrackIndex = 0;
  let currentTrack = null;
  let audioSourceTrackId = '';
  let isPlaying = false;
  let activeLyrics = [];
  let activeLyricIndex = -1;
  let runtimeCustomTrack = null;
  let customObjectUrl = '';

  /* 夜读运行时状态 */
  let library = [];
  let libraryLoaded = false;
  let currentNovelId = '';
  let currentNovelChapters = [];
  let currentChapterIndex = 0;
  let readerRestoring = false;
  let readerScrollFrame = 0;
  let lastFocusedBeforeNovelBackup = null;

  /* 蓝牙手环运行时状态 */
  let bleDevice = null;
  let bleCharacteristic = null;
  let bleConnected = false;
  let demoInterval = 0;
  let demoMode = false;
  let lastBeatAt = 0;

  /* 内置背景（CSS 变量里维护），既用于重置，也用于背景图预加载 */
  const defaultArtCss = getComputedStyle(root).getPropertyValue('--art-default').trim();
  function extractCssUrl(value) {
    const match = value.match(/^url\(\s*(['"]?)(.*)\1\s*\)$/s);
    return match ? match[2] : value;
  }
  const defaultArtSrc = extractCssUrl(defaultArtCss);

  /* ------------------------------- Toast 提示 ------------------------------- */
  function showToast(message, iconId = 'i-spark') {
    if (!message || !els.toastStack) return;
    while (els.toastStack.children.length >= 3) {
      els.toastStack.firstElementChild.remove();
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('class', 'icon toast-icon');
    icon.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + iconId);
    icon.appendChild(use);
    const text = document.createElement('span');
    text.textContent = message;
    toast.append(icon, text);
    els.toastStack.appendChild(toast);
    const dismiss = () => {
      if (!toast.isConnected) return;
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 330);
    };
    setTimeout(dismiss, 3200);
    toast.addEventListener('click', dismiss);
  }

  /* ----------------------------- localStorage ----------------------------- */
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('[原艺] 设置保存失败。', error);
      showToast('本地存储空间不足，这次设置只会保留到刷新前。', 'i-file');
    }
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 200);
  }

  /* =============================== 主题控制 =============================== */
  function applyTheme(theme, options = {}) {
    const safeTheme = theme === 'day' ? 'day' : 'night';
    state.theme = safeTheme;
    root.dataset.theme = safeTheme;
    if (els.metaThemeColor) els.metaThemeColor.setAttribute('content', safeTheme === 'day' ? '#fff4fa' : '#0a0c17');
    if (els.themeToggle) {
      els.themeToggle.setAttribute('aria-checked', String(safeTheme === 'night'));
      els.themeToggle.setAttribute('aria-label', safeTheme === 'night' ? '当前为黑夜模式，切换到白天' : '当前为白天模式，切换到黑夜');
      els.themeToggle.title = safeTheme === 'night' ? '切换到白天模式' : '切换到黑夜模式';
    }
    if (options.persist) scheduleSave();
  }

  function toggleTheme() {
    applyTheme(state.theme === 'night' ? 'day' : 'night', { persist: true });
    showToast(state.theme === 'day' ? '天亮了，玻璃变成了乳白色 ☀' : '入夜了，星星住进了玻璃里 ☾', state.theme === 'day' ? 'i-sun' : 'i-moon');
  }

  /* =============================== 布局控制 =============================== */
  function applyLayout(layout, options = {}) {
    if (!['three', 'two', 'one'].includes(layout)) return;
    state.layout = layout;
    root.dataset.layout = layout;
    els.workspace.dataset.layout = layout;
    const order = ['three', 'two', 'one'];
    const index = order.indexOf(layout);
    if (els.layoutSeg) {
      els.layoutSeg.style.setProperty('--seg-index', String(index));
      $$('.seg-btn', els.layoutSeg).forEach((button) => {
        button.setAttribute('aria-checked', String(button.dataset.layout === layout));
      });
    }
    if (options.animate && !prefersReducedMotion) {
      els.workspace.classList.remove('is-switching');
      void els.workspace.offsetWidth; /* 强制重排，让弹入动画重新播放 */
      els.workspace.classList.add('is-switching');
      window.setTimeout(() => els.workspace.classList.remove('is-switching'), 900);
    }
    if (options.persist) scheduleSave();
  }

  /* =============================== 尺寸 / 材质 =============================== */
  function syncRangeUI(key) {
    const config = RANGES[key];
    const input = els[key + 'Range'];
    const output = els[config.label];
    if (!input) return;
    const min = Number(input.min);
    const max = Number(input.max);
    const value = state[key];
    input.value = String(value);
    input.style.setProperty('--pct', (((value - min) / (max - min)) * 100).toFixed(2) + '%');
    if (output) output.textContent = value + config.suffix;
  }

  function applySizing(options = {}) {
    root.style.setProperty('--card-pad', state.pad + 'px');
    root.style.setProperty('--grid-gap', state.gap + 'px');
    root.style.setProperty('--glass-blur', state.blur + 'px');
    root.style.setProperty('--bg-dim', String(state.dim / 100));
    root.style.setProperty('--radius-xl', state.radius + 'px');
    root.style.setProperty('--bg-pos-x', state.bgX + '%');
    root.style.setProperty('--bg-pos-y', state.bgY + '%');
    ['pad', 'gap', 'blur', 'dim', 'radius', 'bgX', 'bgY'].forEach(syncRangeUI);
    if (options.persist) scheduleSave();
  }

  function accentColors() {
    if (state.accent === 'custom' && isHexColor(state.customAccent)) {
      return { one: state.customAccent, two: mixHex(state.customAccent, '#ffffff', .42) };
    }
    const preset = ACCENTS[state.accent] || ACCENTS.iris;
    return { one: preset.one, two: preset.two };
  }

  function applyAccent(name, options = {}) {
    if (name !== 'custom' && !ACCENTS[name]) return;
    state.accent = name;
    if (name === 'custom' && options.customColor && isHexColor(options.customColor)) {
      state.customAccent = options.customColor;
    }
    if (name === 'custom' && !isHexColor(state.customAccent)) state.customAccent = '#c8a8ff';
    const accent = accentColors();
    root.style.setProperty('--accent', accent.one);
    root.style.setProperty('--accent-2', accent.two);
    root.style.setProperty('--accent-glow', hexToRgba(accent.one, .40));
    $$('.accent-btn').forEach((button) => {
      const active = button.dataset.accent === name;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const customWrap = $('.accent-custom');
    if (customWrap) customWrap.classList.toggle('is-active', name === 'custom');
    if (els.accentColorInput) els.accentColorInput.value = name === 'custom' ? (state.customAccent || '#c8a8ff') : accent.one;
    if (options.persist) scheduleSave();
  }

  function hexToRgba(hex, alpha) {
    const normalized = String(hex || '').replace('#', '');
    const full = normalized.length === 3 ? normalized.split('').map((c) => c + c).join('') : normalized;
    const number = Number.parseInt(full, 16);
    if (!Number.isFinite(number)) return 'rgba(200, 168, 255, ' + alpha + ')';
    return 'rgba(' + ((number >> 16) & 255) + ', ' + ((number >> 8) & 255) + ', ' + (number & 255) + ', ' + alpha + ')';
  }

  function mixHex(hex, target, ratio) {
    const a = String(hex || '').replace('#', '');
    const b = String(target || '').replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(a) || !/^[0-9a-f]{6}$/i.test(b)) return '#ffadd7';
    const ca = [0, 2, 4].map((i) => Number.parseInt(a.slice(i, i + 2), 16));
    const cb = [0, 2, 4].map((i) => Number.parseInt(b.slice(i, i + 2), 16));
    return '#' + ca.map((value, i) => Math.round(value + (cb[i] - value) * ratio).toString(16).padStart(2, '0')).join('');
  }

  /* ------------------------------ 个人资料 ------------------------------ */
  function safeImageCss(value) {
    const text = String(value || '').trim();
    if (!text) return '';
    if (!/^(data:image\/(?:png|jpe?g|webp|gif);|https?:\/\/)/i.test(text)) return '';
    return 'url(' + JSON.stringify(text) + ')';
  }

  function applyProfile(options = {}) {
    const name = cleanText(state.profile.name, 20).trim() || '高原艺';
    const roman = cleanText(state.profile.roman, 40).trim() || 'GAO YUANYI';
    const bio = cleanText(state.profile.bio, 90).trim() || '在星光与琴弦之间敲代码的少女。';
    if (els.profileName) els.profileName.textContent = name;
    if (els.profileRoman) els.profileRoman.textContent = roman;
    if (els.profileBio) els.profileBio.textContent = bio;
    const avatarCss = safeImageCss(state.profile.avatar);
    [els.profileAvatar, els.avatarPreview].forEach((el) => {
      if (!el) return;
      el.style.backgroundImage = avatarCss;
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
    });
    if (els.profileAvatar) els.profileAvatar.setAttribute('aria-label', name + '的插画头像');
    if (options.persist) scheduleSave();
  }

  function resizeImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('请选择图片文件')); return; }
      if (file.size > 6 * 1024 * 1024) { reject(new Error('图片不能超过 6MB')); return; }
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        try {
          const size = 512;
          const sourceSize = Math.min(image.naturalWidth, image.naturalHeight);
          const sx = (image.naturalWidth - sourceSize) / 2;
          const sy = (image.naturalHeight - sourceSize) / 2;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const context = canvas.getContext('2d');
          context.drawImage(image, sx, sy, sourceSize, sourceSize, 0, 0, size, size);
          URL.revokeObjectURL(objectUrl);
          resolve(canvas.toDataURL('image/jpeg', .86));
        } catch (error) {
          URL.revokeObjectURL(objectUrl);
          reject(error);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('图片读取失败'));
      };
      image.src = objectUrl;
    });
  }

  async function handleAvatarFile(file) {
    try {
      const dataUrl = await resizeImageFile(file);
      if (dataUrl.length > 1500000) throw new Error('头像文件过大');
      state.profile.avatar = dataUrl;
      applyProfile({ persist: true });
      showToast('头像已经换好啦。', 'i-user');
    } catch (error) {
      showToast(error.message || '头像处理失败。', 'i-user');
    } finally {
      if (els.avatarFileInput) els.avatarFileInput.value = '';
    }
  }

  function syncProfileInputs() {
    if (els.profileNameInput) els.profileNameInput.value = state.profile.name;
    if (els.profileRomanInput) els.profileRomanInput.value = state.profile.roman;
    if (els.profileBioInput) els.profileBioInput.value = state.profile.bio;
  }

  /* ============================ 背景图实时替换 ============================
     - 双图层交叉淡入，换图不闪白
     - 预加载成功才替换；失败保持原背景并提示
     - 只允许安全的 http(s) 图片地址（内置图走 data URI）
     ====================================================================== */
  function preloadImage(src, timeout = 12000) {
    return new Promise((resolve, reject) => {
      if (!src) { reject(new Error('图片地址为空')); return; }
      const image = new Image();
      let done = false;
      const timer = window.setTimeout(() => finish(new Error('图片加载超时')), timeout);
      function finish(error) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        image.onload = null;
        image.onerror = null;
        if (error) reject(error); else resolve();
      }
      image.onload = () => finish(null);
      image.onerror = () => finish(new Error('图片无法加载'));
      image.src = src;
    });
  }

  function cssUrlFor(src) {
    return src === defaultArtSrc ? defaultArtCss : 'url(' + JSON.stringify(src) + ')';
  }

  async function swapBackground(src, { instant = false } = {}) {
    const token = ++bgRequestToken;
    await preloadImage(src);
    if (token !== bgRequestToken) return false; /* 用户快速换图时丢弃过期请求 */
    const nextIndex = activeBgIndex === 0 ? 1 : 0;
    const previous = bgLayers[activeBgIndex];
    const next = bgLayers[nextIndex];
    if (!next || !previous) return false;
    next.style.backgroundImage = cssUrlFor(src);
    if (instant || prefersReducedMotion) {
      next.style.transition = 'none';
      requestAnimationFrame(() => { next.style.transition = ''; });
    }
    next.classList.add('is-active');
    previous.classList.remove('is-active');
    activeBgIndex = nextIndex;
    return true;
  }

  function normalizeImageUrl(raw) {
    const text = String(raw || '').trim();
    if (!text) return '';
    let parsed;
    try {
      parsed = new URL(text, window.location.href);
    } catch (error) {
      throw new Error('这不是一个有效的 URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('为了保证安全，图片地址需要以 http:// 或 https:// 开头');
    }
    return parsed.href;
  }

  async function applyBackgroundFromInput() {
    const raw = els.bgUrl.value.trim();
    if (!raw) {
      await resetBackground({ announce: true });
      return;
    }
    let safeUrl;
    try {
      safeUrl = normalizeImageUrl(raw);
    } catch (error) {
      showToast(error.message, 'i-link');
      els.bgUrl.classList.add('is-shake');
      window.setTimeout(() => els.bgUrl.classList.remove('is-shake'), 500);
      return;
    }
    els.bgApply.disabled = true;
    els.bgApply.textContent = '加载中';
    try {
      await swapBackground(safeUrl);
      state.bgUrl = safeUrl;
      els.bgUrl.value = safeUrl;
      scheduleSave();
      showToast('新的背景插画已经落进夜色里 ✦');
    } catch (error) {
      showToast('这张图片加载失败，请换一个可以直接访问的图片链接。', 'i-link');
    } finally {
      els.bgApply.disabled = false;
      els.bgApply.textContent = '应用';
    }
  }

  async function resetBackground(options = {}) {
    try {
      await swapBackground(defaultArtSrc);
    } catch (error) {
      console.warn('[原艺] 内置背景恢复失败。', error);
    }
    state.bgUrl = '';
    if (els.bgUrl) els.bgUrl.value = '';
    scheduleSave();
    if (options.announce) showToast('已恢复内置插画：星空下的小提琴少女。', 'i-reset');
  }

  async function restoreSavedBackground() {
    if (!state.bgUrl) return;
    if (els.bgUrl) els.bgUrl.value = state.bgUrl;
    try {
      await swapBackground(state.bgUrl);
    } catch (error) {
      console.warn('[原艺] 上次保存的背景加载失败。', error);
      state.bgUrl = '';
      if (els.bgUrl) els.bgUrl.value = '';
      saveNow();
    }
  }

  /* =============================== 樱吹雪 =============================== */
  function renderPetals(options = {}) {
    if (!els.petalField) return;
    els.petalField.innerHTML = '';
    if (!state.petals || prefersReducedMotion) {
      if (options.persist) scheduleSave();
      return;
    }
    const count = window.innerWidth < 620 ? 8 : (window.innerWidth < 1100 ? 11 : 15);
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < count; index++) {
      const petal = document.createElement('i');
      petal.className = 'petal';
      const size = (5.5 + Math.random() * 8).toFixed(1);
      petal.style.setProperty('--x', (Math.random() * 100).toFixed(2) + 'vw');
      petal.style.setProperty('--size', size + 'px');
      petal.style.setProperty('--dur', (15 + Math.random() * 13).toFixed(2) + 's');
      petal.style.setProperty('--delay', (-Math.random() * 26).toFixed(2) + 's');
      petal.style.setProperty('--drift', ((Math.random() * 26 - 13).toFixed(2)) + 'vw');
      petal.style.setProperty('--spin', (Math.random() * 720 - 360).toFixed(0) + 'deg');
      petal.style.setProperty('--opacity', (0.22 + Math.random() * 0.4).toFixed(2));
      fragment.appendChild(petal);
    }
    els.petalField.appendChild(fragment);
    if (options.persist) scheduleSave();
  }

  function applyPetals(options = {}) {
    if (els.petalToggle) els.petalToggle.setAttribute('aria-checked', String(state.petals));
    renderPetals(options);
    if (options.persist) scheduleSave();
  }

  /* ============================== 【夜航电台】 ==============================
     - 左侧栏真正的 HTMLAudioElement 播放器
     - 空格 / 播放键 / 专辑封面都能播放
     - 歌词按时间轴滚动，点击歌词可跳转
     - 设置面板支持自定义音频 URL、标题、LRC 歌词与本地音频
     ========================================================================== */
  const audio = els.musicAudio;

  function formatTime(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value < 0) return '--:--';
    const minutes = Math.floor(value / 60);
    const rest = Math.floor(value % 60);
    return pad2(minutes) + ':' + pad2(rest);
  }

  function parseLrc(text) {
    const lines = String(text || '').split(/\r?\n/);
    const result = [];
    lines.forEach((raw) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      if (/^\[(ar|ti|al|by|offset|re|ve):/i.test(trimmed) && !/^\[\d/.test(trimmed)) return;
      const stamps = [...trimmed.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
      if (stamps.length) {
        const content = trimmed.replace(/\[[^\]]+\]/g, '').trim();
        if (!content) return;
        stamps.forEach((stamp) => {
          const seconds = Number(stamp[1]) * 60 + Number(stamp[2]) + (stamp[3] ? Number(stamp[3].padEnd(3, '0')) / 1000 : 0);
          result.push({ time: Math.round(seconds * 1000) / 1000, text: content });
        });
      } else if (!/^\[/.test(trimmed)) {
        result.push({ time: null, text: trimmed });
      }
    });
    if (!result.some((line) => Number.isFinite(line.time))) {
      return result.map((line) => ({ time: null, text: line.text }));
    }
    return result.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  }

  function makeSavedCustomTrack() {
    if (!state.music.customUrl) return null;
    return {
      id: 'custom-saved',
      title: state.music.customTitle || '自定义电台',
      artist: state.music.customArtist || '高原艺的私藏',
      url: state.music.customUrl,
      duration: 0,
      cover: 'custom',
      badge: 'CUSTOM · RADIO',
      lyrics: parseLrc(state.music.customLyrics)
    };
  }

  function getPlaylist() {
    const list = BUILTIN_TRACKS.map((track) => ({
      ...track,
      lyrics: track.lyrics.map(([time, text]) => ({ time, text }))
    }));
    const custom = runtimeCustomTrack || makeSavedCustomTrack();
    if (custom) list.push(custom);
    return list;
  }

  function getPlaylistIndexById(id) {
    return getPlaylist().findIndex((track) => track.id === id);
  }

  function currentDuration() {
    if (Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
    return currentTrack && Number.isFinite(currentTrack.duration) ? currentTrack.duration : 0;
  }

  function prepareLyrics(track) {
    if (!track) return [];
    const raw = Array.isArray(track.lyrics) ? track.lyrics.filter((line) => line && String(line.text || '').trim()) : [];
    if (!raw.length) return [];
    const duration = currentDuration() || track.duration || 0;
    const normalized = raw.map((line) => ({ time: Number.isFinite(line.time) ? line.time : null, text: String(line.text).trim() }));
    const known = normalized.filter((line) => Number.isFinite(line.time));
    if (!known.length) {
      return normalized.map((line, index) => ({ time: duration ? (duration / (normalized.length + 1)) * (index + 1) : index * 10, text: line.text }));
    }
    let lastTime = 0;
    return normalized.map((line) => {
      if (Number.isFinite(line.time)) {
        lastTime = Math.max(lastTime, line.time);
        return line;
      }
      lastTime += duration ? Math.max(duration / (normalized.length + 1), 8) : 8;
      return { time: lastTime, text: line.text };
    }).sort((a, b) => a.time - b.time);
  }

  function setRangeProgress(input, ratio) {
    if (!input) return;
    input.style.setProperty('--progress', (clamp(ratio, 0, 1) * 100).toFixed(2) + '%');
  }

  function updatePlayIcons(playing) {
    [els.musicPlayBtn, els.lyricsPlay].forEach((button) => {
      if (!button) return;
      const playIcon = $('.icon-play', button);
      const pauseIcon = $('.icon-pause', button);
      if (playIcon) playIcon.style.display = playing ? 'none' : 'block';
      if (pauseIcon) pauseIcon.style.display = playing ? 'block' : 'none';
      button.setAttribute('aria-label', playing ? '暂停音乐' : '播放音乐');
      button.setAttribute('aria-pressed', String(playing));
    });
    if (els.albumArt) els.albumArt.setAttribute('aria-label', playing ? '暂停当前曲目' : '播放当前曲目');
    if (els.musicPanel) els.musicPanel.classList.toggle('is-playing', playing);
  }

  function updateMuteUI() {
    const muted = Boolean(state.music.muted);
    [els.muteMusicBtn, els.lyricsMute].forEach((button) => {
      if (!button) return;
      $('.icon-volume', button).style.display = muted ? 'none' : 'block';
      $('.icon-volume-off', button).style.display = muted ? 'block' : 'none';
      button.setAttribute('aria-label', muted ? '取消静音' : '静音');
    });
  }

  function applyVolume() {
    if (!audio) return;
    audio.volume = clamp(Number(state.music.volume), 0, 1);
    audio.muted = Boolean(state.music.muted);
    updateMuteUI();
  }

  function updateActiveLyric(index, force = false) {
    if (!activeLyrics.length) {
      if (els.currentLyric) els.currentLyric.textContent = '纯音乐 · 侧耳倾听，星星会替我说话。';
      return;
    }
    const safeIndex = clamp(index, 0, activeLyrics.length - 1);
    if (!force && safeIndex === activeLyricIndex) return;
    activeLyricIndex = safeIndex;
    if (els.currentLyric) els.currentLyric.textContent = activeLyrics[safeIndex].text;
    if (!els.lyricsLines) return;
    const nodes = $$('.lyric-line', els.lyricsLines);
    nodes.forEach((node, i) => {
      node.classList.toggle('is-active', i === safeIndex);
      node.classList.toggle('is-past', i < safeIndex);
    });
    if (lyricsOpen) {
      const target = nodes[safeIndex];
      if (target) {
        const top = target.offsetTop - els.lyricsLines.clientHeight / 2 + target.offsetHeight / 2;
        els.lyricsLines.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    }
  }

  function updateLyricsForTime(time) {
    if (!activeLyrics.length) return;
    let index = 0;
    for (let i = 0; i < activeLyrics.length; i++) {
      if ((activeLyrics[i].time ?? 0) <= time + .15) index = i; else break;
    }
    updateActiveLyric(index);
  }

  function renderLyricsList() {
    if (!els.lyricsLines) return;
    els.lyricsLines.innerHTML = '';
    if (!activeLyrics.length) {
      const empty = document.createElement('p');
      empty.className = 'lyrics-empty';
      empty.textContent = currentTrack ? '这是一首纯音乐。把耳机戴上，让旋律替你说完剩下的话。' : '还没有选择曲目。';
      els.lyricsLines.appendChild(empty);
      return;
    }
    activeLyrics.forEach((line, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lyric-line' + (index === activeLyricIndex ? ' is-active' : '');
      button.textContent = line.text;
      button.addEventListener('click', () => seekTo(line.time, true));
      els.lyricsLines.appendChild(button);
    });
    requestAnimationFrame(() => updateActiveLyric(activeLyricIndex, true));
  }

  function renderLyricsMeta() {
    if (!currentTrack) return;
    if (els.lyricsHeading) els.lyricsHeading.textContent = currentTrack.title;
    if (els.lyricsArtist) els.lyricsArtist.textContent = currentTrack.artist + ' · ' + formatTime(currentDuration());
    if (els.lyricsCard) els.lyricsCard.dataset.cover = currentTrack.cover || 'custom';
    if (els.lyricsDuration) els.lyricsDuration.textContent = formatTime(currentDuration());
    if (els.lyricsCurrent) els.lyricsCurrent.textContent = formatTime(audio.currentTime || 0);
  }

  function updatePlayerUI() {
    if (!currentTrack) return;
    if (els.trackTitle) els.trackTitle.textContent = currentTrack.title;
    if (els.trackArtist) els.trackArtist.textContent = currentTrack.artist;
    if (els.musicBadge) els.musicBadge.textContent = (!audio.paused && !audio.ended ? 'NOW PLAYING · ' : '') + (currentTrack.badge || 'NIGHT RADIO');
    if (els.albumArt) els.albumArt.dataset.cover = currentTrack.cover || 'custom';
    if (els.musicDuration) els.musicDuration.textContent = formatTime(currentDuration());
    if (els.musicCurrent) els.musicCurrent.textContent = formatTime(audio.currentTime || 0);
    if (els.musicPanel) els.musicPanel.classList.remove('has-error');
    updatePlayIcons(isPlaying);
    updateLyricsForTime(audio.currentTime || 0);
    renderLyricsMeta();
    if (lyricsOpen) renderLyricsList();
    const ratio = currentDuration() ? (audio.currentTime || 0) / currentDuration() : 0;
    setRangeProgress(els.musicSeek, ratio);
    setRangeProgress(els.lyricsSeek, ratio);
    if (navigator.mediaSession && 'MediaMetadata' in window) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: '高原艺 · 夜航电台',
          artwork: []
        });
      } catch (error) { /* ignore */ }
    }
  }

  function setAudioSource(track) {
    if (!audio || !track) return;
    if (audioSourceTrackId === track.id) return;
    audio.pause();
    audioSourceTrackId = track.id;
    audio.src = track.url;
    audio.load();
    applyVolume();
  }

  async function playCurrentTrack() {
    if (!currentTrack || !audio) return;
    setAudioSource(currentTrack);
    try {
      await audio.play();
    } catch (error) {
      console.warn('[高原艺] 播放被拦截或音频无法加载。', error);
      if (els.musicPanel) els.musicPanel.classList.add('has-error');
      if (els.musicBadge) els.musicBadge.textContent = 'AUDIO UNAVAILABLE';
      showToast('音频暂时无法播放，可在设置里换成你自己的音乐。', 'i-music');
      updatePlayIcons(false);
    }
  }

  function togglePlayback() {
    if (!currentTrack) return;
    if (audio.paused) playCurrentTrack(); else audio.pause();
  }

  function loadTrack(index, options = {}) {
    const playlist = getPlaylist();
    if (!playlist.length) return;
    const wasPlaying = isPlaying;
    currentTrackIndex = ((index % playlist.length) + playlist.length) % playlist.length;
    currentTrack = playlist[currentTrackIndex];
    audio.pause();
    audioSourceTrackId = '';
    audio.removeAttribute('src');
    audio.load();
    isPlaying = false;
    activeLyrics = prepareLyrics(currentTrack);
    activeLyricIndex = -1;
    updatePlayerUI();
    if (options.autoplay || wasPlaying) playCurrentTrack();
  }

  function stepTrack(direction) {
    const playlist = getPlaylist();
    if (!playlist.length) return;
    const nextIndex = (currentTrackIndex + direction + playlist.length) % playlist.length;
    loadTrack(nextIndex, { autoplay: true });
  }

  function seekTo(seconds, autoplay = false) {
    if (!currentTrack) return;
    const target = Math.max(0, Number(seconds) || 0);
    const apply = () => {
      try { audio.currentTime = target; } catch (error) { /* ignore */ }
      if (autoplay && audio.paused) playCurrentTrack();
    };
    if (!audioHasSource()) {
      setAudioSource(currentTrack);
      audio.addEventListener('loadedmetadata', apply, { once: true });
      audio.addEventListener('canplay', apply, { once: true });
      playCurrentTrack();
    } else {
      apply();
    }
  }

  function audioHasSource() {
    return Boolean(audio && audio.src && audioSourceTrackId === (currentTrack && currentTrack.id));
  }

  function updateAudioProgress() {
    const duration = currentDuration();
    const time = audio.currentTime || 0;
    if (els.musicCurrent) els.musicCurrent.textContent = formatTime(time);
    if (els.musicDuration) els.musicDuration.textContent = formatTime(duration);
    if (els.lyricsCurrent) els.lyricsCurrent.textContent = formatTime(time);
    if (els.lyricsDuration) els.lyricsDuration.textContent = formatTime(duration);
    const ratio = duration ? time / duration : 0;
    setRangeProgress(els.musicSeek, ratio);
    setRangeProgress(els.lyricsSeek, ratio);
    updateLyricsForTime(time);
  }

  function openLyrics() {
    if (gateOpen || lyricsOpen) return;
    if (drawerOpen) closeSettings({ restoreFocus: false });
    if (mindOpen) closeMind();
    lyricsOpen = true;
    lastFocusedBeforeLyrics = document.activeElement;
    activeLyrics = prepareLyrics(currentTrack);
    if (els.lyricsCard) els.lyricsCard.dataset.cover = currentTrack ? (currentTrack.cover || 'custom') : '0';
    renderLyricsMeta();
    renderLyricsList();
    updateLyricFromCurrent();
    if (els.lyricsOverlay) {
      els.lyricsOverlay.classList.add('is-open');
      els.lyricsOverlay.setAttribute('aria-hidden', 'false');
    }
    syncPageLock();
    window.setTimeout(() => els.lyricsClose.focus({ preventScroll: true }), 220);
  }

  function closeLyrics(options = {}) {
    if (!lyricsOpen) return;
    lyricsOpen = false;
    if (els.lyricsOverlay) {
      els.lyricsOverlay.classList.remove('is-open');
      els.lyricsOverlay.setAttribute('aria-hidden', 'true');
    }
    syncPageLock();
    const target = lastFocusedBeforeLyrics;
    lastFocusedBeforeLyrics = null;
    if (options.restoreFocus !== false && target && typeof target.focus === 'function') {
      window.setTimeout(() => target.focus({ preventScroll: true }), 50);
    }
  }

  function updateLyricFromCurrent() {
    if (!activeLyrics.length) { updateActiveLyric(0, true); return; }
    let index = 0;
    const time = audio.currentTime || 0;
    activeLyrics.forEach((line, i) => { if ((line.time ?? 0) <= time + .15) index = i; });
    updateActiveLyric(index, true);
  }

  function normalizeAudioUrl(raw) {
    const text = String(raw || '').trim();
    if (!text) throw new Error('请先填写音频地址');
    let parsed;
    try { parsed = new URL(text, window.location.href); } catch (error) { throw new Error('音频地址格式不正确'); }
    if (!['http:', 'https:', 'blob:'].includes(parsed.protocol)) throw new Error('音频地址需要以 http(s) 开头');
    return parsed.href;
  }

  function syncMusicInputs() {
    if (els.musicUrlInput) els.musicUrlInput.value = state.music.customUrl;
    if (els.musicTitleInput) els.musicTitleInput.value = state.music.customTitle;
    if (els.musicArtistInput) els.musicArtistInput.value = state.music.customArtist;
    if (els.musicLyricsInput) els.musicLyricsInput.value = state.music.customLyrics;
  }

  function applyCustomMusicFromInputs() {
    let url;
    try { url = normalizeAudioUrl(els.musicUrlInput.value); } catch (error) { showToast(error.message, 'i-link'); return; }
    runtimeCustomTrack = null;
    if (customObjectUrl) { URL.revokeObjectURL(customObjectUrl); customObjectUrl = ''; }
    state.music.customUrl = url;
    state.music.customTitle = cleanText(els.musicTitleInput.value, 50) || '自定义电台';
    state.music.customArtist = cleanText(els.musicArtistInput.value, 50) || '高原艺的私藏';
    state.music.customLyrics = String(els.musicLyricsInput.value || '').slice(0, 120000);
    syncMusicInputs();
    scheduleSave();
    const playlist = getPlaylist();
    currentTrackIndex = playlist.length - 1;
    loadTrack(currentTrackIndex, { autoplay: true });
    showToast('自定义音乐已接入夜航电台，正在为你播放。', 'i-music');
  }

  function loadLocalMusicFile(file) {
    if (!file) return;
    if (!/^audio\//.test(file.type)) { showToast('请选择音频文件。', 'i-music'); return; }
    if (file.size > 50 * 1024 * 1024) { showToast('本地音频建议不超过 50MB。', 'i-music'); return; }
    if (customObjectUrl) URL.revokeObjectURL(customObjectUrl);
    customObjectUrl = URL.createObjectURL(file);
    const title = cleanText(els.musicTitleInput.value, 50) || file.name.replace(/\.[^.]+$/, '') || '本地音频';
    runtimeCustomTrack = {
      id: 'custom-local',
      title,
      artist: cleanText(els.musicArtistInput.value, 50) || '本地音频 · 本次会话',
      url: customObjectUrl,
      duration: 0,
      cover: 'custom',
      badge: 'LOCAL · SESSION',
      lyrics: parseLrc(els.musicLyricsInput.value)
    };
    const playlist = getPlaylist();
    currentTrackIndex = playlist.length - 1;
    loadTrack(currentTrackIndex, { autoplay: true });
    showToast('本地音频已接入，仅在本次会话有效。', 'i-music');
    if (els.musicFileInput) els.musicFileInput.value = '';
  }

  function resetCustomMusic(announce = true) {
    if (customObjectUrl) { URL.revokeObjectURL(customObjectUrl); customObjectUrl = ''; }
    runtimeCustomTrack = null;
    state.music.customUrl = '';
    state.music.customTitle = '';
    state.music.customArtist = '';
    state.music.customLyrics = '';
    syncMusicInputs();
    scheduleSave();
    loadTrack(0, { autoplay: false });
    if (announce) showToast('已回到内置的夜航歌单。', 'i-reset');
  }

  function updateMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', playCurrentTrack);
      navigator.mediaSession.setActionHandler('pause', () => audio.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => stepTrack(-1));
      navigator.mediaSession.setActionHandler('nexttrack', () => stepTrack(1));
      navigator.mediaSession.setActionHandler('seekto', (details) => { if (Number.isFinite(details.seekTime)) seekTo(details.seekTime); });
    } catch (error) { /* ignore unsupported */ }
  }

  function bindMusicEvents() {
    if (!audio) return;
    applyVolume();
    audio.addEventListener('play', () => { isPlaying = true; updatePlayIcons(true); if (els.musicBadge) els.musicBadge.textContent = 'NOW PLAYING · ' + (currentTrack.badge || 'RADIO'); });
    audio.addEventListener('pause', () => { isPlaying = false; updatePlayIcons(false); if (els.musicBadge) els.musicBadge.textContent = currentTrack ? currentTrack.badge : ''; });
    audio.addEventListener('timeupdate', updateAudioProgress);
    audio.addEventListener('loadedmetadata', () => {
      if (currentTrack && Number.isFinite(audio.duration)) currentTrack.duration = audio.duration;
      activeLyrics = prepareLyrics(currentTrack);
      if (lyricsOpen) renderLyricsList();
      updatePlayerUI();
    });
    audio.addEventListener('ended', () => stepTrack(1));
    audio.addEventListener('error', () => {
      if (!audio.src) return;
      if (els.musicPanel) els.musicPanel.classList.add('has-error');
      if (els.musicBadge) els.musicBadge.textContent = 'AUDIO UNAVAILABLE';
      updatePlayIcons(false);
      showToast('音频加载失败。可以在「设置 → 音乐电台」里替换成可播放的地址。', 'i-music');
    });
    audio.addEventListener('volumechange', updateMuteUI);

    [els.musicPlayBtn, els.lyricsPlay].forEach((button) => button && button.addEventListener('click', togglePlayback));
    if (els.albumArt) els.albumArt.addEventListener('click', togglePlayback);
    [els.prevTrackBtn, els.lyricsPrev].forEach((button) => button && button.addEventListener('click', () => stepTrack(-1)));
    [els.nextTrackBtn, els.lyricsNext].forEach((button) => button && button.addEventListener('click', () => stepTrack(1)));
    [els.muteMusicBtn, els.lyricsMute].forEach((button) => button && button.addEventListener('click', () => {
      state.music.muted = !state.music.muted;
      applyVolume();
      scheduleSave();
    }));
    const seekHandler = (input) => {
      if (!input) return;
      input.addEventListener('input', () => {
        const duration = currentDuration();
        const target = duration ? (Number(input.value) / 1000) * duration : 0;
        if (!audioHasSource()) setAudioSource(currentTrack);
        try { audio.currentTime = target; } catch (error) { /* metadata may not be ready */ }
        if (els.musicCurrent) els.musicCurrent.textContent = formatTime(target);
        setRangeProgress(els.musicSeek, Number(input.value) / 1000);
        setRangeProgress(els.lyricsSeek, Number(input.value) / 1000);
      });
    };
    seekHandler(els.musicSeek);
    seekHandler(els.lyricsSeek);
    [els.openLyrics, els.lyricPeekBtn].forEach((button) => button && button.addEventListener('click', openLyrics));
    if (els.lyricsClose) els.lyricsClose.addEventListener('click', () => closeLyrics());
    if (els.lyricsOverlay) els.lyricsOverlay.addEventListener('click', (event) => { if (event.target.closest('[data-close-lyrics]')) closeLyrics(); });
    if (els.openMusicSettings) els.openMusicSettings.addEventListener('click', () => {
      openSettings();
      window.setTimeout(() => els.musicSettingsGroup && els.musicSettingsGroup.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' }), 160);
    });
    if (els.musicApplyBtn) els.musicApplyBtn.addEventListener('click', applyCustomMusicFromInputs);
    if (els.musicFileBtn && els.musicFileInput) {
      els.musicFileBtn.addEventListener('click', () => els.musicFileInput.click());
      els.musicFileInput.addEventListener('change', () => loadLocalMusicFile(els.musicFileInput.files[0]));
    }
    if (els.musicResetBtn) els.musicResetBtn.addEventListener('click', () => resetCustomMusic(true));

    updateMediaSessionHandlers();
    const initialPlaylist = getPlaylist();
    currentTrackIndex = state.music.customUrl ? Math.max(0, initialPlaylist.length - 1) : 0;
    currentTrack = initialPlaylist[currentTrackIndex];
    activeLyrics = prepareLyrics(currentTrack);
    updatePlayerUI();
    updateLyricFromCurrent();
    syncMusicInputs();
    updateMuteUI();
  }

  /* ================================ 【夜读】 ================================
     真正的小说书架：粘贴文本 / 导入 TXT / 保存到本地 / 分章阅读 / 记忆进度。
     ========================================================================== */
  let novelProgressTimer = 0;
  let novelSaveTimer = 0;

  const countWords = (text) => String(text || '').replace(/\s/g, '').length;
  const escapeHtml = (text) => String(text == null ? '' : text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function loadLibrary() {
    if (libraryLoaded) return;
    try {
      const raw = localStorage.getItem(LIBRARY_KEY);
      if (raw === null) {
        library = [JSON.parse(JSON.stringify(SAMPLE_NOVEL))];
        persistLibrary(true);
      } else {
        const parsed = JSON.parse(raw);
        library = Array.isArray(parsed) ? parsed.filter((book) => book && typeof book.id === 'string' && typeof book.title === 'string' && typeof book.content === 'string').slice(0, 30) : [];
      }
    } catch (error) {
      console.warn('[高原艺] 书架读取失败。', error);
      library = [JSON.parse(JSON.stringify(SAMPLE_NOVEL))];
    }
    libraryLoaded = true;
  }

  function persistLibrary(silent = false) {
    clearTimeout(novelSaveTimer);
    novelSaveTimer = 0;
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    } catch (error) {
      console.warn('[高原艺] 书架写入失败。', error);
      if (!silent) showToast('本地空间不足，这本小说可能无法完整保存。建议使用较短的文件。', 'i-book');
    }
  }

  function scheduleLibrarySave() {
    clearTimeout(novelSaveTimer);
    novelSaveTimer = window.setTimeout(() => persistLibrary(), 500);
  }

  function parseChapters(content) {
    const text = String(content || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return [{ title: '正文', body: '' }];
    const heading = /^(?:第[零〇一二三四五六七八九十百千万两\d]+[章节回卷部篇](?:[^\n]*)?|Chapter\s+\d+[^\n]*)$/gm;
    const found = [...text.matchAll(heading)];
    if (!found.length) return [{ title: '正文', body: text }];
    const chapters = [];
    found.forEach((match, index) => {
      const start = match.index + match[0].length;
      const end = index + 1 < found.length ? found[index + 1].index : text.length;
      chapters.push({ title: match[0].trim(), body: text.slice(start, end).trim() });
    });
    return chapters.length ? chapters : [{ title: '正文', body: text }];
  }

  function renderNovelShelf() {
    if (!els.novelShelf) return;
    loadLibrary();
    els.novelShelf.innerHTML = '';
    if (els.novelCount) els.novelCount.textContent = library.length + ' 本藏书';
    if (!library.length) {
      const empty = document.createElement('div');
      empty.className = 'novel-empty';
      empty.innerHTML = '<svg class="icon"><use href="#i-book-open"></use></svg><strong>书架还空着</strong><span>把喜欢的小说贴进来，夜色会替你翻页。</span><button class="btn btn-primary btn-tiny" type="button" data-novel-action="add">添加第一本小说</button>';
      els.novelShelf.appendChild(empty);
      return;
    }
    library.forEach((book, index) => {
      const percent = clamp(Number(book.progressPercent) || 0, 0, 100);
      const chapterCount = (String(book.content).match(/^(?:第[零〇一二三四五六七八九十百千万两\d]+[章节回卷部篇]|Chapter\s+\d+)/gm) || []).length || 1;
      const item = document.createElement('article');
      item.className = 'novel-book';
      item.dataset.id = book.id;
      item.style.setProperty('--book-hue', String((268 + index * 37) % 360));
      item.innerHTML = `
        <div class="novel-book-cover" aria-hidden="true"><span>${escapeHtml(Array.from(book.title || '书')[0] || '书')}</span></div>
        <div class="novel-book-info">
          <div class="novel-book-title">${escapeHtml(book.title)}</div>
          <div class="novel-book-author">${escapeHtml(book.author || '匿名')}</div>
          <div class="novel-book-meta"><span>${countWords(book.content).toLocaleString('zh-CN')} 字</span><span>·</span><span>${chapterCount} 章</span><span>·</span><span>${percent}%</span></div>
          <div class="novel-book-progress"><i style="width:${percent}%"></i></div>
        </div>
        <div class="novel-book-actions">
          <button class="novel-read-btn" type="button" data-novel-action="read">${percent > 0 ? '继续阅读' : '开始阅读'}<svg class="icon"><use href="#i-arrow-right"></use></svg></button>
          <button class="novel-delete-btn" type="button" data-novel-action="delete" aria-label="删除 ${escapeHtml(book.title)}"><svg class="icon"><use href="#i-trash"></use></svg></button>
        </div>`;
      els.novelShelf.appendChild(item);
    });
  }

  function setNovelView(view) {
    [els.novelShelfView, els.novelEditorView, els.novelReaderView].forEach((el) => el && (el.hidden = true));
    const map = { shelf: els.novelShelfView, editor: els.novelEditorView, reader: els.novelReaderView };
    if (map[view]) map[view].hidden = false;
    if (els.novelHeaderBack) els.novelHeaderBack.hidden = view === 'shelf';
    if (els.novelHeading) {
      els.novelHeading.textContent = view === 'shelf' ? '我的书架' : (view === 'editor' ? '添加小说' : (currentNovelChapters.length ? (library.find((b) => b.id === currentNovelId) || {}).title || '夜读' : '夜读'));
    }
    if (els.novelSubtitle) {
      els.novelSubtitle.textContent = view === 'shelf'
        ? '把喜欢的故事放进来，在玻璃后面慢慢读。'
        : (view === 'editor' ? '正文会自动保存在这台设备上。'
          : ((library.find((b) => b.id === currentNovelId) || {}).author || ''));
    }
  }

  function openNovel(options = {}) {
    if (gateOpen || novelOpen) return;
    if (drawerOpen) closeSettings({ restoreFocus: false });
    if (loginOpen) closeLogin({ restoreFocus: false });
    if (lyricsOpen) closeLyrics({ restoreFocus: false });
    if (mindOpen) closeMind();
    lastFocusedBeforeNovel = document.activeElement;
    novelOpen = true;
    loadLibrary();
    renderNovelShelf();
    setNovelView('shelf');
    els.novelOverlay.classList.add('is-open');
    els.novelOverlay.setAttribute('aria-hidden', 'false');
    syncPageLock();
    window.setTimeout(() => els.novelCloseBtn.focus({ preventScroll: true }), 220);
  }

  function closeNovel(options = {}) {
    if (!novelOpen) return;
    if (!els.novelReaderView.hidden) saveReaderProgress(true);
    novelOpen = false;
    if (els.novelOverlay) {
      els.novelOverlay.classList.remove('is-open');
      els.novelOverlay.setAttribute('aria-hidden', 'true');
    }
    persistLibrary(true);
    syncPageLock();
    const target = lastFocusedBeforeNovel;
    lastFocusedBeforeNovel = null;
    if (options.restoreFocus !== false && target && typeof target.focus === 'function') {
      window.setTimeout(() => target.focus({ preventScroll: true }), 50);
    }
  }

  function openNovelEditor(prefill = null) {
    setNovelView('editor');
    if (els.novelTitleInput) els.novelTitleInput.value = prefill?.title || '';
    if (els.novelAuthorInput) els.novelAuthorInput.value = prefill?.author || state.profile.name || '高原艺';
    if (els.novelContentInput) els.novelContentInput.value = prefill?.content || '';
    updateNovelCharCount();
    window.setTimeout(() => els.novelTitleInput.focus({ preventScroll: true }), 100);
  }

  function updateNovelCharCount() {
    if (els.novelCharCount) els.novelCharCount.textContent = countWords(els.novelContentInput.value).toLocaleString('zh-CN') + ' 字';
  }

  async function importNovelFile(file) {
    if (!file) return;
    if (file.size > 3.2 * 1024 * 1024) { showToast('TXT 文件建议小于 3MB。', 'i-book'); return; }
    try {
      const text = await file.text();
      if (countWords(text) > 1600000) { showToast('这本小说太长了，暂时放不进本地书架。', 'i-book'); return; }
      openNovelEditor({ title: file.name.replace(/\.[^.]+$/, '').slice(0, 60), author: state.profile.name || '高原艺', content: text });
      showToast('小说正文已导入，检查后点击保存即可阅读。', 'i-book');
    } catch (error) {
      showToast('文件读取失败，请确认它是纯文本文件。', 'i-book');
    } finally {
      if (els.novelImportInput) els.novelImportInput.value = '';
    }
  }

  function saveNovelFromEditor() {
    const title = cleanText(els.novelTitleInput.value, 60).trim();
    const author = cleanText(els.novelAuthorInput.value, 40).trim() || '匿名';
    const content = String(els.novelContentInput.value || '').trim();
    if (!title) { showToast('先给这本小说起个名字吧。', 'i-book'); els.novelTitleInput.focus(); return; }
    if (countWords(content) < 10) { showToast('正文还太短，至少写满十个字再保存。', 'i-book'); els.novelContentInput.focus(); return; }
    if (countWords(content) > 1600000) { showToast('这本小说太长了，请分成两本存进来。', 'i-book'); return; }
    const book = {
      id: 'novel-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      title,
      author,
      content,
      createdAt: Date.now(),
      progressPercent: 0,
      progress: { chapter: 0, ratio: 0 }
    };
    library.unshift(book);
    persistLibrary();
    renderNovelShelf();
    showToast('已放进书架，开始阅读吧。', 'i-book');
    openReader(book.id);
  }

  function applyReaderSettings() {
    if (els.readerContent) {
      els.readerContent.style.setProperty('--reader-font-size', state.reader.fontSize + 'px');
      els.readerContent.style.setProperty('--reader-line-height', String(state.reader.lineHeight));
    }
    if (els.readerFontDown) els.readerFontDown.disabled = state.reader.fontSize <= 14;
    if (els.readerFontUp) els.readerFontUp.disabled = state.reader.fontSize >= 24;
  }

  function openReader(bookId) {
    const book = library.find((item) => item.id === bookId);
    if (!book) return;
    currentNovelId = bookId;
    currentNovelChapters = parseChapters(book.content);
    currentChapterIndex = clamp(Number(book.progress?.chapter) || 0, 0, Math.max(0, currentNovelChapters.length - 1));
    if (els.chapterSelect) {
      els.chapterSelect.innerHTML = '';
      currentNovelChapters.forEach((chapter, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = chapter.title;
        els.chapterSelect.appendChild(option);
      });
      els.chapterSelect.value = String(currentChapterIndex);
    }
    setNovelView('reader');
    applyReaderSettings();
    renderReaderChapter(Number(book.progress?.ratio) || 0);
    if (els.novelHeading) els.novelHeading.textContent = book.title;
    if (els.novelSubtitle) els.novelSubtitle.textContent = (book.author || '匿名') + ' · ' + currentNovelChapters.length + ' 章';
  }

  function renderReaderChapter(restoreRatio = 0) {
    if (!els.readerContent || !els.readerScroll) return;
    const chapter = currentNovelChapters[currentChapterIndex];
    if (!chapter) return;
    els.readerContent.innerHTML = '';
    const heading = document.createElement('h3');
    heading.className = 'reader-chapter-heading';
    heading.textContent = chapter.title;
    els.readerContent.appendChild(heading);
    const paragraphs = String(chapter.body || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
    if (!paragraphs.length) paragraphs.push('这一章的秘密，被风吹走了。');
    paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      els.readerContent.appendChild(p);
    });
    if (els.chapterSelect) els.chapterSelect.value = String(currentChapterIndex);
    if (els.readerPrevChapter) els.readerPrevChapter.disabled = currentChapterIndex <= 0;
    if (els.readerNextChapter) els.readerNextChapter.disabled = currentChapterIndex >= currentNovelChapters.length - 1;
    if (els.readerWordCount) els.readerWordCount.textContent = countWords(currentNovelChapters.map((item) => item.body).join('')).toLocaleString('zh-CN') + ' 字';
    readerRestoring = Boolean(restoreRatio);
    els.readerScroll.scrollTop = 0;
    updateReaderProgress(false);
    requestAnimationFrame(() => {
      if (restoreRatio) {
        const max = els.readerScroll.scrollHeight - els.readerScroll.clientHeight;
        els.readerScroll.scrollTop = max * clamp(restoreRatio, 0, 1);
      }
      updateReaderProgress(false);
      readerRestoring = false;
    });
  }

  function saveReaderProgress(force = false) {
    clearTimeout(novelProgressTimer);
    if (!currentNovelId) return;
    const book = library.find((item) => item.id === currentNovelId);
    if (!book) return;
    const max = els.readerScroll ? els.readerScroll.scrollHeight - els.readerScroll.clientHeight : 0;
    const ratio = max > 0 ? clamp(els.readerScroll.scrollTop / max, 0, 1) : 0;
    const percent = currentNovelChapters.length ? Math.round(((currentChapterIndex + ratio) / currentNovelChapters.length) * 100) : 0;
    book.progress = { chapter: currentChapterIndex, ratio };
    book.progressPercent = percent;
    if (force) persistLibrary(true); else scheduleLibrarySave();
  }

  function updateReaderProgress(save = true) {
    if (!els.readerScroll || !currentNovelChapters.length) return;
    const max = els.readerScroll.scrollHeight - els.readerScroll.clientHeight;
    const ratio = max > 0 ? clamp(els.readerScroll.scrollTop / max, 0, 1) : 0;
    const percent = Math.round(((currentChapterIndex + ratio) / currentNovelChapters.length) * 100);
    if (els.readerProgressLabel) els.readerProgressLabel.textContent = percent + '%';
    if (els.readerProgressBar) els.readerProgressBar.style.width = percent + '%';
    if (save && !readerRestoring) saveReaderProgress(false);
  }

  function changeChapter(delta) {
    const nextIndex = clamp(currentChapterIndex + delta, 0, currentNovelChapters.length - 1);
    if (nextIndex === currentChapterIndex) return;
    saveReaderProgress(true);
    currentChapterIndex = nextIndex;
    renderReaderChapter(0);
  }

  function bindNovelEvents() {
    if (els.navNovelBtn) els.navNovelBtn.addEventListener('click', () => openNovel());
    if (els.novelDockBtn) els.novelDockBtn.addEventListener('click', () => openNovel());
    if (els.novelCloseBtn) els.novelCloseBtn.addEventListener('click', () => closeNovel());
    if (els.novelOverlay) els.novelOverlay.addEventListener('click', (event) => { if (event.target.closest('[data-close-novel]')) closeNovel(); });
    if (els.novelHeaderBack) els.novelHeaderBack.addEventListener('click', () => { saveReaderProgress(true); renderNovelShelf(); setNovelView('shelf'); });
    if (els.novelAddBtn) els.novelAddBtn.addEventListener('click', () => openNovelEditor());
    if (els.novelImportBtn) els.novelImportBtn.addEventListener('click', () => els.novelImportInput.click());
    if (els.novelEditorImportBtn) els.novelEditorImportBtn.addEventListener('click', () => els.novelImportInput.click());
    if (els.novelImportInput) els.novelImportInput.addEventListener('change', () => importNovelFile(els.novelImportInput.files[0]));
    if (els.novelCancelEdit) els.novelCancelEdit.addEventListener('click', () => { renderNovelShelf(); setNovelView('shelf'); });
    if (els.novelSaveBtn) els.novelSaveBtn.addEventListener('click', saveNovelFromEditor);
    if (els.novelContentInput) els.novelContentInput.addEventListener('input', updateNovelCharCount);
    if (els.novelShelf) els.novelShelf.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-novel-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.novelAction;
      if (action === 'add') { openNovelEditor(); return; }
      const item = actionEl.closest('.novel-book');
      const id = item ? item.dataset.id : '';
      if (action === 'read') openReader(id);
      if (action === 'delete') {
        const book = library.find((entry) => entry.id === id);
        if (!book) return;
        if (window.confirm('要把《' + book.title + '》从书架上取下来吗？')) {
          library = library.filter((entry) => entry.id !== id);
          persistLibrary();
          renderNovelShelf();
          showToast('已从书架取下。', 'i-trash');
        }
      }
    });
    if (els.readerShelfBtn) els.readerShelfBtn.addEventListener('click', () => { saveReaderProgress(true); renderNovelShelf(); setNovelView('shelf'); });
    if (els.readerFontDown) els.readerFontDown.addEventListener('click', () => { state.reader.fontSize = clamp(state.reader.fontSize - 1, 14, 24); applyReaderSettings(); scheduleSave(); });
    if (els.readerFontUp) els.readerFontUp.addEventListener('click', () => { state.reader.fontSize = clamp(state.reader.fontSize + 1, 14, 24); applyReaderSettings(); scheduleSave(); });
    if (els.chapterSelect) els.chapterSelect.addEventListener('change', () => {
      saveReaderProgress(true);
      currentChapterIndex = clamp(Number(els.chapterSelect.value) || 0, 0, currentNovelChapters.length - 1);
      renderReaderChapter(0);
    });
    if (els.readerPrevChapter) els.readerPrevChapter.addEventListener('click', () => changeChapter(-1));
    if (els.readerNextChapter) els.readerNextChapter.addEventListener('click', () => changeChapter(1));
    if (els.readerScroll) {
      els.readerScroll.addEventListener('scroll', () => {
        if (readerScrollFrame) return;
        readerScrollFrame = requestAnimationFrame(() => {
          readerScrollFrame = 0;
          updateReaderProgress(true);
        });
      }, { passive: true });
    }
    window.addEventListener('pagehide', () => { saveReaderProgress(true); });
  }

  /* ======================== 【心理广播 · Web Bluetooth】 ========================
     通过 Web Bluetooth 连接支持 Heart Rate 服务的蓝牙手环。
     读取心率后变成“心理广播”；不支持蓝牙时提供演示模式。
     ========================================================================== */
  function mindMoodFor(bpm) {
    if (!Number.isFinite(bpm)) return '等待信号';
    if (bpm < 60) return '静海 · 很慢';
    if (bpm < 75) return '平静 · 微光';
    if (bpm < 90) return '轻盈 · 夜风';
    if (bpm < 108) return '雀跃 · 星屑';
    return '潮汐 · 正在发光';
  }

  function setMindUI({ bpm = null, status = '', device = '', live = false, demo = false } = {}) {
    if (els.mindPanel) els.mindPanel.classList.toggle('is-live', live);
    if (els.mindPanel) els.mindPanel.classList.toggle('is-demo', demo);
    if (els.mindBeacon) els.mindBeacon.parentElement.classList.toggle('is-live', live);
    if (els.mindBpm) els.mindBpm.textContent = Number.isFinite(bpm) ? String(Math.round(bpm)) : '--';
    if (els.mindStatus && status) els.mindStatus.textContent = status;
    if (els.mindDevice) els.mindDevice.textContent = device || (live ? '蓝牙手环' : '未连接设备');
    if (els.mindMood) els.mindMood.textContent = demo ? '演示广播' : mindMoodFor(bpm);
    if (els.mindPanel) els.mindPanel.style.setProperty('--beat-duration', Number.isFinite(bpm) && bpm > 0 ? (60 / bpm).toFixed(2) + 's' : '1s');
    if (els.mindDockBtn) els.mindDockBtn.classList.toggle('is-live', live);
    if (els.bleConnectBtn) els.bleConnectBtn.textContent = (bleConnected && !demo) ? '断开连接' : '连接蓝牙手环';
    if (els.bleDemoBtn) els.bleDemoBtn.textContent = demo ? '停止演示' : '演示广播';
  }

  function openMind() {
    if (gateOpen || mindOpen) return;
    if (drawerOpen) closeSettings({ restoreFocus: false });
    if (lyricsOpen) closeLyrics({ restoreFocus: false });
    if (novelOpen) closeNovel({ restoreFocus: false });
    mindOpen = true;
    els.mindPanel.classList.add('is-open');
    els.mindPanel.setAttribute('aria-hidden', 'false');
    els.mindDockBtn.setAttribute('aria-expanded', 'true');
    els.mindDockBtn.classList.add('is-open');
    window.setTimeout(() => els.bleConnectBtn.focus({ preventScroll: true }), 260);
  }

  function closeMind(options = {}) {
    if (!mindOpen) return;
    mindOpen = false;
    els.mindPanel.classList.remove('is-open');
    els.mindPanel.setAttribute('aria-hidden', 'true');
    els.mindDockBtn.setAttribute('aria-expanded', 'false');
    els.mindDockBtn.classList.remove('is-open');
    if (options.stopDemo) stopDemoBroadcast();
  }

  function toggleMind() {
    if (mindOpen) closeMind(); else openMind();
  }

  function clearBleListeners() {
    if (bleCharacteristic) {
      try { bleCharacteristic.removeEventListener('characteristicvaluechanged', handleHeartRate); } catch (error) { /* ignore */ }
    }
    bleCharacteristic = null;
  }

  function resetBle(stateOverride = null) {
    clearBleListeners();
    if (bleDevice) {
      try { if (bleDevice.gatt && bleDevice.gatt.connected) bleDevice.gatt.disconnect(); } catch (error) { /* ignore */ }
    }
    bleDevice = null;
    bleConnected = false;
    if (demoInterval) { clearInterval(demoInterval); demoInterval = 0; }
    demoMode = false;
    if (els.bleConnectBtn) els.bleConnectBtn.disabled = false;
    setMindUI(stateOverride || { status: '还没有连上手环。靠近一点，让心跳变成今晚的广播。', device: '未连接设备', live: false, demo: false });
  }

  function handleHeartRate(event) {
    const value = event.target.value;
    if (!value || value.byteLength < 2) return;
    const flags = value.getUint8(0);
    const bpm = (flags & 0x01) ? value.getUint16(1, true) : value.getUint8(1);
    if (!Number.isFinite(bpm) || bpm < 25 || bpm > 240) return;
    lastBeatAt = Date.now();
    setMindUI({
      bpm,
      status: '正在广播 · 心率信号稳定',
      device: bleDevice?.name || '蓝牙手环',
      live: true,
      demo: false
    });
  }

  async function connectWristband() {
    if (!('bluetooth' in navigator)) {
      showToast('当前浏览器不支持 Web Bluetooth，请用 Chrome / Edge，或先试试「演示广播」。', 'i-bluetooth');
      return;
    }
    if (bleConnected) { disconnectWristband(); return; }
    if (demoMode) stopDemoBroadcast();
    els.bleConnectBtn.disabled = true;
    els.bleDemoBtn.disabled = true;
    setMindUI({ status: '正在寻找附近支持心率广播的手环……', device: '正在扫描', live: false });
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: ['heart_rate'] }],
        optionalServices: ['battery_service']
      });
      bleDevice = device;
      bleDevice.addEventListener('gattserverdisconnected', () => {
        bleConnected = false;
        resetBle({ status: '手环已经离开广播范围，连接断开了。', device: bleDevice?.name || '已断开', live: false });
      });
      const server = await bleDevice.gatt.connect();
      const service = await server.getPrimaryService('heart_rate');
      const characteristic = await service.getCharacteristic('heart_rate_measurement');
      bleCharacteristic = characteristic;
      bleCharacteristic.addEventListener('characteristicvaluechanged', handleHeartRate);
      await bleCharacteristic.startNotifications();
      bleConnected = true;
      lastBeatAt = Date.now();
      if (els.bleConnectBtn) els.bleConnectBtn.disabled = false;
      if (els.bleDemoBtn) els.bleDemoBtn.disabled = false;
      setMindUI({
        bpm: null,
        status: '已连接。请把手环戴好，等待第一段心跳信号。',
        device: bleDevice.name || '蓝牙手环',
        live: true,
        demo: false
      });
      showToast('手环已接入心理广播。', 'i-bluetooth');
    } catch (error) {
      console.warn('[高原艺] 蓝牙连接失败。', error);
      const cancelled = error && (error.name === 'NotFoundError' || error.name === 'AbortError');
      setMindUI({
        status: cancelled ? '已取消连接。准备工作好了，随时再试。' : '没有找到可用的心率设备。也可以先开一场演示广播。',
        device: '未连接设备',
        live: false
      });
      if (!cancelled) showToast('蓝牙连接失败：' + (error.message || '设备不支持标准心率服务'), 'i-bluetooth');
      resetBle({
        status: cancelled ? '已取消连接。需要时再靠近手环试试。' : '连接未完成。请确认手环处于配对模式。',
        device: '未连接设备',
        live: false
      });
    } finally {
      if (els.bleConnectBtn) els.bleConnectBtn.disabled = false;
      if (els.bleDemoBtn) els.bleDemoBtn.disabled = false;
    }
  }

  function disconnectWristband() {
    if (!bleDevice && !bleConnected) return;
    const name = bleDevice?.name || '手环';
    if (bleDevice) {
      try { bleDevice.gatt.disconnect(); } catch (error) { /* ignore */ }
    }
    clearBleListeners();
    bleDevice = null;
    bleConnected = false;
    setMindUI({ bpm: null, status: name + '已断开。心率广播停在这里。', device: '未连接设备', live: false });
    showToast('已断开蓝牙手环。', 'i-bluetooth');
  }

  function startDemoBroadcast() {
    if (demoMode) { stopDemoBroadcast(); return; }
    if (bleConnected) disconnectWristband();
    demoMode = true;
    let bpm = 68 + Math.round(Math.random() * 8);
    const tick = () => {
      bpm = clamp(bpm + Math.round((Math.random() - .5) * 7), 58, 92);
      setMindUI({
        bpm,
        status: '演示广播中 · 想象一下，今晚的心率像潮汐。',
        device: 'DEMO · 虚拟手环',
        live: true,
        demo: true
      });
    };
    tick();
    demoInterval = window.setInterval(tick, 1800);
    if (els.bleDemoBtn) els.bleDemoBtn.textContent = '停止演示';
    showToast('演示广播已开启。真实手环可通过蓝牙连接。', 'i-heartbeat');
  }

  function stopDemoBroadcast() {
    if (!demoMode) return;
    demoMode = false;
    if (demoInterval) { clearInterval(demoInterval); demoInterval = 0; }
    setMindUI({ bpm: null, status: '演示广播已停止。想连接真实手环时，按下「连接蓝牙手环」。', device: '未连接设备', live: false, demo: false });
  }

  function bindMindEvents() {
    if (els.mindDockBtn) els.mindDockBtn.addEventListener('click', (event) => { event.stopPropagation(); toggleMind(); });
    if (els.mindClose) els.mindClose.addEventListener('click', () => closeMind());
    if (els.bleConnectBtn) els.bleConnectBtn.addEventListener('click', connectWristband);
    if (els.bleDemoBtn) els.bleDemoBtn.addEventListener('click', startDemoBroadcast);
    document.addEventListener('click', (event) => {
      if (!mindOpen) return;
      if (event.target.closest('#mindPanel') || event.target.closest('#mindDockBtn')) return;
      closeMind();
    });
    setMindUI({ status: '还没有连上手环。靠近一点，让心跳变成今晚的广播。', device: '未连接设备', live: false });
  }

  /* ============================== 【设置面板 JS】 ==============================
     这里集中管理设置面板的打开 / 关闭、滑杆、布局、主题色、背景以及 localStorage。
     ========================================================================== */
  function syncSettingsPanel() {
    if (els.bgUrl) els.bgUrl.value = state.bgUrl;
    if (els.petalToggle) els.petalToggle.setAttribute('aria-checked', String(state.petals));
    ['pad', 'gap', 'blur', 'dim', 'radius', 'bgX', 'bgY'].forEach(syncRangeUI);
    $$('.accent-btn').forEach((button) => {
      const active = button.dataset.accent === state.accent;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const customWrap = $('.accent-custom');
    if (customWrap) customWrap.classList.toggle('is-active', state.accent === 'custom');
    if (els.accentColorInput) els.accentColorInput.value = state.accent === 'custom' ? state.customAccent : accentColors().one;
    if (els.layoutSeg) {
      els.layoutSeg.style.setProperty('--seg-index', String(['three', 'two', 'one'].indexOf(state.layout)));
      $$('.seg-btn', els.layoutSeg).forEach((button) => {
        button.setAttribute('aria-checked', String(button.dataset.layout === state.layout));
      });
    }
    syncProfileInputs();
    syncMusicInputs();
    updateMuteUI();
  }

  function openSettings() {
    if (gateOpen || drawerOpen) return;
    if (loginOpen) closeLogin({ restoreFocus: false });
    if (lyricsOpen) closeLyrics({ restoreFocus: false });
    if (novelOpen) closeNovel({ restoreFocus: false });
    if (mindOpen) closeMind();
    drawerOpen = true;
    lastFocusedBeforeDrawer = document.activeElement;
    els.settingsBtn.setAttribute('aria-expanded', 'true');
    els.settingsDrawer.classList.add('is-open');
    els.settingsDrawer.setAttribute('aria-hidden', 'false');
    els.drawerScrim.classList.add('is-open');
    els.drawerScrim.setAttribute('aria-hidden', 'false');
    syncPageLock();
    window.setTimeout(() => els.closeSettingsBtn.focus({ preventScroll: true }), 120);
  }

  function closeSettings(options = {}) {
    if (!drawerOpen) return;
    drawerOpen = false;
    els.settingsBtn.setAttribute('aria-expanded', 'false');
    els.settingsDrawer.classList.remove('is-open');
    els.settingsDrawer.setAttribute('aria-hidden', 'true');
    els.drawerScrim.classList.remove('is-open');
    els.drawerScrim.setAttribute('aria-hidden', 'true');
    syncPageLock();
    const returnTarget = lastFocusedBeforeDrawer;
    lastFocusedBeforeDrawer = null;
    if (options.restoreFocus !== false && returnTarget && typeof returnTarget.focus === 'function') {
      window.setTimeout(() => returnTarget.focus({ preventScroll: true }), 40);
    }
  }

  function toggleSettings() {
    if (drawerOpen) closeSettings(); else openSettings();
  }

  function bindSettingsEvents() {
    els.settingsBtn.addEventListener('click', toggleSettings);
    els.closeSettingsBtn.addEventListener('click', () => closeSettings());
    els.drawerScrim.addEventListener('click', () => closeSettings());

    els.bgApply.addEventListener('click', applyBackgroundFromInput);
    els.bgReset.addEventListener('click', () => resetBackground({ announce: true }));
    els.bgUrl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyBackgroundFromInput();
      }
    });
    els.bgUrl.addEventListener('input', () => els.bgUrl.classList.remove('is-shake'));

    $$('.seg-btn', els.layoutSeg).forEach((button) => {
      button.addEventListener('click', () => {
        const layout = button.dataset.layout;
        applyLayout(layout, { persist: true, animate: true });
        if (window.innerWidth <= 820 && layout !== 'one') {
          showToast('小屏幕下会自动折叠为单列；桌面端会记住你的选择。', 'i-sliders');
        }
      });
    });

    [['padRange', 'pad'], ['gapRange', 'gap'], ['blurRange', 'blur'], ['dimRange', 'dim'], ['radiusRange', 'radius'], ['bgXRange', 'bgX'], ['bgYRange', 'bgY']].forEach(([id, key]) => {
      const input = els[id];
      if (!input) return;
      input.addEventListener('input', () => {
        state[key] = clamp(Math.round(Number(input.value) || RANGES[key].min), RANGES[key].min, RANGES[key].max);
        applySizing();
        scheduleSave();
      });
    });

    $$('.accent-btn').forEach((button) => {
      button.addEventListener('click', () => {
        applyAccent(button.dataset.accent, { persist: true });
        showToast('主题光色已切换 ✦');
      });
    });
    if (els.accentColorInput) {
      els.accentColorInput.addEventListener('input', () => {
        applyAccent('custom', { customColor: els.accentColorInput.value, persist: true });
      });
    }

    const onProfileInput = (key) => (event) => {
      state.profile[key] = event.target.value;
      applyProfile();
      scheduleSave();
    };
    if (els.profileNameInput) els.profileNameInput.addEventListener('input', onProfileInput('name'));
    if (els.profileRomanInput) els.profileRomanInput.addEventListener('input', onProfileInput('roman'));
    if (els.profileBioInput) els.profileBioInput.addEventListener('input', onProfileInput('bio'));
    if (els.avatarUploadBtn && els.avatarFileInput) {
      els.avatarUploadBtn.addEventListener('click', () => els.avatarFileInput.click());
      els.avatarFileInput.addEventListener('change', () => handleAvatarFile(els.avatarFileInput.files[0]));
    }
    if (els.avatarResetBtn) {
      els.avatarResetBtn.addEventListener('click', () => {
        state.profile.avatar = '';
        applyProfile({ persist: true });
        showToast('已恢复默认头像。', 'i-user');
      });
    }

    els.petalToggle.addEventListener('click', () => {
      state.petals = !state.petals;
      applyPetals({ persist: true });
    });

    els.resetSettings.addEventListener('click', async () => {
      clearTimeout(saveTimer);
      saveTimer = 0;
      Object.assign(state, buildDefaults());
      try { localStorage.removeItem(STORAGE_KEY); } catch (error) { /* ignore */ }
      applyTheme(state.theme);
      applyLayout(state.layout);
      applyAccent(state.accent);
      applySizing();
      applyProfile();
      syncSettingsPanel();
      applyPetals();
      state.bgUrl = '';
      if (els.bgUrl) els.bgUrl.value = '';
      try { await swapBackground(defaultArtSrc); } catch (error) { /* ignore */ }
      resetCustomMusic(false);
      applyReaderSettings();
      showToast('已经回到最初的星光配置；书架里的故事仍然保留。', 'i-reset');
    });
  }

  /* ============================== 【强制全屏】 ==============================
     页面加载时遮罩已可见；点击按钮调用 requestFullscreen。
     通过 fullscreenchange 监听：一旦退出全屏，立即重新出现玻璃遮罩并锁定页面。
     ========================================================================== */
  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
  }

  function fullscreenRequestFunction() {
    const el = document.documentElement;
    return el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen || null;
  }

  function fullscreenExitFunction() {
    return document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen || null;
  }

  const canUseElementFullscreen = Boolean(fullscreenRequestFunction()) && !isIOS && document.fullscreenEnabled !== false;

  function syncPageLock() {
    const locked = gateOpen || drawerOpen || loginOpen || lyricsOpen || novelOpen;
    body.classList.toggle('is-locked', locked);
    if ('inert' in HTMLElement.prototype) {
      $('#app').inert = locked;
    }
  }

  function setGateError(message) {
    if (!els.gateError) return;
    els.gateError.textContent = message || '';
    els.gateError.classList.toggle('is-visible', Boolean(message));
  }

  function setEnterButtonBusy(busy) {
    const label = $('span', els.enterFullscreenBtn);
    els.enterFullscreenBtn.disabled = busy;
    if (!label) return;
    if (busy) label.textContent = '正在进入…';
    else label.textContent = canUseElementFullscreen ? '进入全屏' : '进入沉浸模式';
  }

  function startCounters() {
    if (countersStarted) return;
    countersStarted = true;
    const numbers = $$('[data-count]');
    if (prefersReducedMotion) {
      numbers.forEach((el) => { el.textContent = Number(el.dataset.count).toLocaleString('en-US'); });
      return;
    }
    const start = performance.now();
    const duration = 1500;
    numbers.forEach((el, index) => {
      const target = Number(el.dataset.count) || 0;
      const offset = index * 80;
      function frame(now) {
        const progress = clamp((now - start - offset) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        el.textContent = Math.floor(target * eased).toLocaleString('en-US');
        if (progress < 1) requestAnimationFrame(frame);
        else el.textContent = target.toLocaleString('en-US');
      }
      requestAnimationFrame(frame);
    });
    /* 后台标签页中 rAF 会被节流；用兜底定时器保证数字最终落位 */
    window.setTimeout(() => {
      numbers.forEach((el) => { el.textContent = Number(el.dataset.count).toLocaleString('en-US'); });
    }, duration + numbers.length * 80 + 180);
  }

  function hideFullscreenGate() {
    if (!gateOpen) return;
    gateOpen = false;
    const active = document.activeElement;
    if (active && els.gate.contains(active)) active.blur();
    els.gate.classList.add('is-hidden');
    els.gate.setAttribute('aria-hidden', 'true');
    body.classList.remove('is-gated');
    syncPageLock();
    startCounters();
  }

  function showFullscreenGate(options = {}) {
    if (drawerOpen) closeSettings({ restoreFocus: false });
    if (loginOpen) closeLogin({ restoreFocus: false });
    if (lyricsOpen) closeLyrics({ restoreFocus: false });
    if (novelOpen) closeNovel({ restoreFocus: false });
    if (mindOpen) closeMind();
    const wasOpen = gateOpen;
    gateOpen = true;
    els.gate.classList.remove('is-hidden');
    els.gate.setAttribute('aria-hidden', 'false');
    if (!wasOpen || options.replay !== false) {
      els.gate.classList.remove('is-entering');
      void els.gate.offsetWidth;
      els.gate.classList.add('is-entering');
    }
    body.classList.add('is-gated');
    syncPageLock();
    setEnterButtonBusy(false);
    setGateError('');
    window.setTimeout(() => {
      if (gateOpen) els.enterFullscreenBtn.focus({ preventScroll: true });
    }, prefersReducedMotion ? 20 : 420);
  }

  function adaptGateToEnvironment() {
    if (canUseElementFullscreen) return;
    const label = $('span', els.enterFullscreenBtn);
    if (label) label.textContent = '进入沉浸模式';
    if (els.gateDesc) els.gateDesc.textContent = '当前浏览器不支持网页全屏 API，将直接进入沉浸浏览。';
    const tip = $('.gate-tip span', els.gate);
    if (tip) tip.textContent = '当前环境不支持系统级全屏，已提供沉浸模式';
  }

  async function enterImmersiveMode() {
    if (!canUseElementFullscreen) {
      hideFullscreenGate();
      showToast('当前环境不支持系统全屏，已进入沉浸浏览。', 'i-expand');
      return;
    }
    setGateError('');
    setEnterButtonBusy(true);
    const request = fullscreenRequestFunction();
    try {
      const result = request ? request.call(document.documentElement, { navigationUI: 'hide' }) : null;
      if (result && typeof result.then === 'function') await result;
      if (fullscreenElement()) {
        hideFullscreenGate();
      } else {
        /* 某些浏览器会延迟派发 fullscreenchange，由监听器负责收尾 */
        window.setTimeout(() => {
          if (fullscreenElement()) hideFullscreenGate();
        }, 450);
      }
    } catch (error) {
      console.warn('[原艺] 全屏请求失败。', error);
      setGateError('全屏请求被浏览器拦截了，请再次点击按钮重试。');
      els.gateCard.classList.remove('is-shaking');
      void els.gateCard.offsetWidth;
      els.gateCard.classList.add('is-shaking');
    } finally {
      setEnterButtonBusy(false);
    }
  }

  function bindFullscreenEvents() {
    els.enterFullscreenBtn.addEventListener('click', enterImmersiveMode);
    ['fullscreenchange', 'webkitfullscreenchange', 'MSFullscreenChange'].forEach((eventName) => {
      document.addEventListener(eventName, () => {
        if (fullscreenElement()) hideFullscreenGate();
        else showFullscreenGate();
      });
    });
    adaptGateToEnvironment();
    if (fullscreenElement()) hideFullscreenGate();
    else {
      els.gate.setAttribute('aria-hidden', 'false');
      syncPageLock();
      window.setTimeout(() => {
        if (gateOpen) els.enterFullscreenBtn.focus({ preventScroll: true });
      }, 550);
    }
  }

  /* ================================ 登录弹窗 ================================ */
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function focusableIn(container) {
    return $$(FOCUSABLE, container).filter((el) => {
      if (el.type === 'hidden') return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
    });
  }

  function trapTab(event, container) {
    if (event.key !== 'Tab') return;
    const focusables = focusableIn(container);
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

  function openLogin() {
    if (gateOpen || loginOpen) return;
    if (drawerOpen) closeSettings({ restoreFocus: false });
    loginOpen = true;
    lastFocusedBeforeLogin = document.activeElement;
    els.loginOverlay.classList.add('is-open');
    els.loginOverlay.setAttribute('aria-hidden', 'false');
    syncPageLock();
    window.setTimeout(() => els.loginEmail.focus({ preventScroll: true }), 260);
  }

  function closeLogin(options = {}) {
    if (!loginOpen) return;
    loginOpen = false;
    els.loginOverlay.classList.remove('is-open');
    els.loginOverlay.setAttribute('aria-hidden', 'true');
    syncPageLock();
    const returnTarget = lastFocusedBeforeLogin;
    lastFocusedBeforeLogin = null;
    if (options.restoreFocus !== false && returnTarget && typeof returnTarget.focus === 'function') {
      window.setTimeout(() => returnTarget.focus({ preventScroll: true }), 60);
    }
  }

  function showLoginError(message) {
    els.loginError.textContent = message;
    els.loginError.classList.add('is-visible');
    loginCard.classList.remove('is-shaking');
    void loginCard.offsetWidth;
    loginCard.classList.add('is-shaking');
  }

  function clearLoginError() {
    els.loginError.classList.remove('is-visible');
    els.loginError.textContent = '';
    $$('.login-field', els.loginForm).forEach((field) => field.classList.remove('is-invalid'));
  }

  function setPasswordVisibility(visible) {
    els.loginPassword.type = visible ? 'text' : 'password';
    els.passwordToggle.setAttribute('aria-label', visible ? '隐藏密码' : '显示密码');
    $('.icon-eye', els.passwordToggle).style.display = visible ? 'none' : 'block';
    $('.icon-eye-off', els.passwordToggle).style.display = visible ? 'block' : 'none';
  }

  function bindLoginEvents() {
    els.loginBtn.addEventListener('click', openLogin);
    els.loginClose.addEventListener('click', () => closeLogin());
    els.loginOverlay.addEventListener('click', (event) => {
      if (event.target.closest('[data-close-login]')) closeLogin();
    });
    els.passwordToggle.addEventListener('click', () => {
      setPasswordVisibility(els.loginPassword.type === 'password');
    });
    [els.loginEmail, els.loginPassword].forEach((input) => {
      input.addEventListener('input', clearLoginError);
    });
    els.forgotBtn.addEventListener('click', () => showToast('重置链接已经化作一颗流星，正在赶来的路上。', 'i-spark'));
    els.guestBtn.addEventListener('click', () => {
      closeLogin();
      showToast('已以访客身份继续浏览，请随意散步。', 'i-user');
    });

    els.loginForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (loginBusy) return;
      const email = els.loginEmail.value.trim();
      const password = els.loginPassword.value;
      if (!email) {
        els.loginEmail.closest('.login-field').classList.add('is-invalid');
        showLoginError('请先填写邮箱或 YUANYI ID。');
        els.loginEmail.focus();
        return;
      }
      if (password.length < 6) {
        els.loginPassword.closest('.login-field').classList.add('is-invalid');
        showLoginError('密码至少需要 6 位字符。');
        els.loginPassword.focus();
        return;
      }
      loginBusy = true;
      clearLoginError();
      els.loginSubmit.classList.add('is-loading');
      els.loginSubmit.disabled = true;
      const label = $('.submit-label', els.loginSubmit);
      label.textContent = '正在登录';
      window.setTimeout(() => {
        els.loginSubmit.classList.remove('is-loading');
        els.loginSubmit.classList.add('is-success');
        label.textContent = '欢迎回来';
        const successIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        successIcon.setAttribute('class', 'icon');
        successIcon.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', '#i-check');
        successIcon.appendChild(use);
        els.loginSubmit.prepend(successIcon);
        window.setTimeout(() => {
          loginBusy = false;
          els.loginSubmit.disabled = false;
          els.loginSubmit.classList.remove('is-success');
          successIcon.remove();
          label.textContent = '登录';
          closeLogin();
          els.loginBtn.classList.add('is-logged');
          $('.login-label', els.loginBtn).textContent = '已登录';
          $('.login-avatar', els.loginBtn).innerHTML = '<svg class="icon"><use href="#i-check"></use></svg>';
          showToast('欢迎回来，艺。今晚也有星星。', 'i-spark');
        }, 780);
      }, 950);
    });
  }

  /* ============================== 【弹簧交互】 ==============================
     - pointerdown: 挤压 0.97
     - pointerup: 松开后播放果冻回弹 keyframes
     - 桌面端还追加跟随指针的液态玻璃反光
     ========================================================================== */
  function bindSpringInteractions() {
    if (prefersReducedMotion) return;
    const selector = 'button:not([disabled]), a.nav-link, a.feature-card, .post-card, .stat-tile, .brand, .tags-link';
    let pressedElement = null;

    document.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const target = event.target.closest(selector);
      if (!target || target.hasAttribute('disabled')) return;
      pressedElement = target;
      target.classList.remove('is-springing');
      target.classList.add('is-pressing');
    }, { passive: true });

    const release = () => {
      if (!pressedElement) return;
      const target = pressedElement;
      pressedElement = null;
      target.classList.remove('is-pressing');
      target.classList.remove('is-springing');
      void target.offsetWidth;
      target.classList.add('is-springing');
      target.addEventListener('animationend', () => target.classList.remove('is-springing'), { once: true });
    };
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', release, { passive: true });
    window.addEventListener('blur', release);

    /* 液态玻璃反光跟随鼠标 */
    $$('.glass').forEach((panel) => {
      panel.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
        panel.style.setProperty('--my', (event.clientY - rect.top) + 'px');
      });
    });

    /* 鼠标柔光 */
    if (els.cursorHalo && window.matchMedia('(hover: hover)').matches) {
      let haloFrame = 0;
      let haloX = 0;
      let haloY = 0;
      document.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        haloX = event.clientX;
        haloY = event.clientY;
        els.cursorHalo.style.opacity = '1';
        if (haloFrame) return;
        haloFrame = requestAnimationFrame(() => {
          haloFrame = 0;
          els.cursorHalo.style.transform = 'translate3d(' + haloX + 'px,' + haloY + 'px,0)';
        });
      }, { passive: true });
      document.addEventListener('pointerleave', () => { els.cursorHalo.style.opacity = '0'; });
      window.addEventListener('blur', () => { els.cursorHalo.style.opacity = '0'; });
    }
  }

  /* ========================= 交互美化：涟漪 & 磁吸 ========================= */
  function bindEnhancedInteractions() {
    if (prefersReducedMotion) return;
    const rippleSelector = '.btn, .icon-btn, .mini-btn, .mini-round, .pill-btn, .player-btn, .seg-btn, .reader-font-btn, .reader-shelf-btn';
    $$(rippleSelector).forEach((element) => element.classList.add('has-ripple'));

    document.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch') return;
      const target = event.target.closest(rippleSelector);
      if (!target || target.hasAttribute('disabled')) return;
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * .58;
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
      target.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    }, { passive: true });

    /* 磁吸按钮：靠近鼠标的那一侧会轻轻被吸过去 */
    const magnets = $$('.btn-primary, .player-play, .dock-btn');
    magnets.forEach((element) => {
      element.classList.add('magnetic');
      element.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        const rect = element.getBoundingClientRect();
        const strength = element.classList.contains('dock-btn') ? 2.6 : 3.5;
        const x = clamp((event.clientX - rect.left - rect.width / 2) / rect.width * 2, -1, 1);
        const y = clamp((event.clientY - rect.top - rect.height / 2) / rect.height * 2, -1, 1);
        element.style.setProperty('--mag-x', (x * strength).toFixed(2) + 'px');
        element.style.setProperty('--mag-y', (y * strength).toFixed(2) + 'px');
      });
      element.addEventListener('pointerleave', () => {
        element.style.setProperty('--mag-x', '0px');
        element.style.setProperty('--mag-y', '0px');
      });
    });
  }

  /* ============================= 其余小交互 ============================= */
  function bindSmallInteractions() {
    /* data-toast 演示提示；嵌套按钮的点击不触发父级提示 */
    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-toast]');
      if (!trigger) return;
      const interactive = event.target.closest('button, a');
      if (interactive && interactive !== trigger) return;
      if (trigger.tagName === 'A') event.preventDefault();
      showToast(trigger.getAttribute('data-toast'));
    });

    $$('.like-btn').forEach((button) => {
      const count = $('.like-count', button);
      const base = Number.parseInt(count ? count.textContent : '0', 10) || 0;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const pressed = button.getAttribute('aria-pressed') === 'true';
        button.setAttribute('aria-pressed', String(!pressed));
        if (count) count.textContent = String(base + (pressed ? 0 : 1));
      });
    });

    els.followBtn.addEventListener('click', () => {
      following = !following;
      els.followBtn.classList.toggle('is-following', following);
      els.followBtn.setAttribute('aria-pressed', String(following));
      $('span', els.followBtn).textContent = following ? '已关注' : '关注';
      $('use', els.followBtn).setAttribute('href', following ? '#i-check' : '#i-plus');
      const followName = (state.profile.name || '高原艺').trim() || '高原艺';
      showToast(following ? '已关注' + followName + '，星光会记得你。' : '已取消关注，但夜空仍然为你亮着。', following ? 'i-heart' : 'i-moon');
    });

    /* 顶部导航高亮 + 平滑滚动 */
    $$('.nav-link[data-scroll]').forEach((link) => {
      link.addEventListener('click', (event) => {
        const href = link.getAttribute('href');
        if (!href || !href.startsWith('#')) return;
        const target = href === '#top' ? document.body : document.querySelector(href);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
        $$('.nav-link').forEach((item) => item.classList.toggle('is-active', item === link));
      });
    });
    $('.brand').addEventListener('click', () => {
      $$('.nav-link').forEach((item) => item.classList.toggle('is-active', item.getAttribute('href') === '#top'));
    });

    els.themeToggle.addEventListener('click', toggleTheme);

    /* Escape / Tab：登录 → 夜读 → 歌词 → 设置 → 手环；全屏遮罩由 fullscreenchange 处理 */
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') {
        if (loginOpen) trapTab(event, loginCard);
        else if (novelOpen) trapTab(event, els.novelCard);
        else if (lyricsOpen) trapTab(event, els.lyricsCard);
        else if (drawerOpen) trapTab(event, els.settingsDrawer);
        else if (gateOpen) trapTab(event, els.gateCard);
        return;
      }
      if (event.key !== 'Escape') return;
      if (loginOpen) {
        event.preventDefault();
        closeLogin();
      } else if (novelOpen) {
        event.preventDefault();
        closeNovel();
      } else if (lyricsOpen) {
        event.preventDefault();
        closeLyrics();
      } else if (drawerOpen) {
        event.preventDefault();
        closeSettings();
      } else if (mindOpen) {
        event.preventDefault();
        closeMind();
      }
    });

    /* 键盘可操作的布局单选组 */
    els.layoutSeg.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const buttons = $$('.seg-btn', els.layoutSeg);
      const current = buttons.findIndex((button) => button.getAttribute('aria-checked') === 'true');
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      const next = buttons[(current + direction + buttons.length) % buttons.length];
      if (next) {
        event.preventDefault();
        next.focus();
        next.click();
      }
    });
  }

  /* ================================ 时钟 / 日期 ================================ */
  function formatMonthDay(date) {
    return pad2(date.getMonth() + 1) + '.' + pad2(date.getDate());
  }

  function updateClock() {
    const now = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    if (els.clockMain) els.clockMain.textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    if (els.clockSec) els.clockSec.textContent = ':' + pad2(now.getSeconds());
    if (els.dateLine) els.dateLine.textContent = (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 · ' + weekdays[now.getDay()];
  }

  /* ================================= 启动 ================================= */
  function init() {
    readSettings();

    /* 主题 / 布局 / 尺寸 / 主题色 / 花瓣，一次性应用 */
    applyTheme(state.theme);
    applyLayout(state.layout);
    applyAccent(state.accent);
    applySizing();
    syncSettingsPanel();

    applyProfile();
    applyReaderSettings();
    bindSettingsEvents();
    bindFullscreenEvents();
    bindLoginEvents();
    bindMusicEvents();
    bindNovelEvents();
    bindMindEvents();
    bindSpringInteractions();
    bindEnhancedInteractions();
    bindSmallInteractions();

    updateClock();
    window.setInterval(updateClock, 1000);
    renderPetals();
    restoreSavedBackground();

    /* 鼠标离开时收掉指针光晕（移动端不显示） */
    if (isMobileUA) {
      document.documentElement.classList.add('is-mobile-ua');
    }

    /* 页面关闭前把尚未落盘的设置写进去 */
    window.addEventListener('pagehide', () => {
      if (saveTimer) saveNow();
    });
  }

  init();
})();
