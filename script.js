/* ============================================================
   驭鬼者协会 · G.H.Q. GHOST PROTOCOL
   script.js — 登录流程 / 指挥中心 / 3D 地球 / 任务系统
   全部离线运行，无任何外部依赖。
   ============================================================ */
(() => {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad2 = (n) => String(n).padStart(2, '0');
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const fmtNum = (n) => Math.round(n).toLocaleString('en-US');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEG = Math.PI / 180;
  const IS_TOUCH = window.matchMedia('(hover: none)').matches;

  // 世界陆地掩膜（PNG base64，离线数据）。将在文件生成后注入。
  const LAND_MASK_B64 = 
  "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";

  const ACCOUNT = '驭鬼者001';
  const PASSWORD = '749';
  const MAJOR_ID = 'GHQ-0928-S01';
  const BASE_SEALED = 9461;
  const BASE_ONLINE = 3207;

  /* ---------- static data ---------- */
  const LEVEL_LABEL = { S: 'S级', A: 'A级', B: 'B级', C: 'C级' };
  const LEVEL_WEIGHT = { S: 4, A: 3, B: 2, C: 1 };
  const STATUS_LABEL = { pending: '待处理', active: '处理中', sealed: '已镇压' };

  const EVENT_SEEDS = [
    {
      code: 'S01', level: 'S', title: '9·28 归墟低语', city: '东海外海',
      place: '东海外海 · 归墟裂隙', lat: 30.23, lon: 122.47,
      time: '09.28 / 03:17', type: '规则类认知污染', spread: '半径 42 km', risk: 5, reward: 300,
      status: 'pending',
      desc: '凌晨 03:17，东海外海 12 座监测浮标同时失联。随后 6 小时内，沿海 6 座城市共 4,317 人声称听见同一段海底钟声。所有录音在回放时都只剩下一句被倒放的低语：「还差一个。」',
      rule: '钟声响起后的第十三次心跳内，不得回头；不得回答任何以你名字发出的呼唤。'
    },
    {
      code: 'A01', level: 'A', title: '无人接听的第 749 通电话', city: '上海',
      place: '上海 · 静安旧城区', lat: 31.23, lon: 121.45,
      time: '09.28 / 04:49', type: '通讯类规律', spread: '半径 3.2 km', risk: 4, reward: 160,
      status: 'pending',
      desc: '一部已于 1998 年停机的公共电话，在过去 72 小时内拨出了 749 通电话。接听者会听见自己的声音从听筒里说：「你别回来，这里还有一个你。」目前已有 11 人失踪。',
      rule: '不要接听没有来电显示的座机；若已接听，请在天亮前找到另一个自己，并让他先开口。'
    },
    {
      code: 'A02', level: 'A', title: '第十三号站台', city: '东京',
      place: '东京 · 新宿站地下', lat: 35.69, lon: 139.70,
      time: '09.28 / 01:13', type: '空间错位', spread: '半径 8.6 km', risk: 4, reward: 180,
      status: 'active', progress: 62, mission: true,
      desc: '新宿站运营图上不存在第 13 号站台，但每晚 01:13，下行线会多出一站。进入站台的乘客会看见一列车厢全亮的电车，车头显示的目的地是「你上一次后悔去的地方」。',
      rule: '不要在第十三号站台上车；若列车门已经打开，请盯住自己的影子，直到它先眨眼。'
    },
    {
      code: 'B01', level: 'B', title: '镜中替身', city: '首尔',
      place: '首尔 · 麻浦区公寓', lat: 37.56, lon: 126.91,
      time: '09.28 / 02:07', type: '镜像复制', spread: '半径 1.4 km', risk: 3, reward: 110,
      status: 'pending',
      desc: '麻浦区七栋公寓的住户报告，镜中的自己会在转身之后多停留半秒。最先报告异常的三名住户，如今都拒绝离开房间，并坚持说门外那个「自己」才是真的。',
      rule: '不要与镜中人对视超过三秒；若镜中人的衣服与你不同，请立刻离开所有反光面。'
    },
    {
      code: 'A03', level: 'A', title: '纸人迎亲', city: '西安',
      place: '西安 · 永宁门旧巷', lat: 34.26, lon: 108.94,
      time: '09.28 / 00:41', type: '仪式类', spread: '半径 2.8 km', risk: 4, reward: 150,
      status: 'pending',
      desc: '子时过后，永宁门附近的旧巷会出现一支没有影子的迎亲队伍。轿子经过谁家门前，那家的门上就会多出一个褪色的红双喜。第三日，这户人家会收到一张没有署名的请柬。',
      rule: '听见唢呐声不要开门；若门上出现红双喜，请在日落前用朱砂把它涂成黑色。'
    },
    {
      code: 'B02', level: 'B', title: '凌晨四点的点名', city: '北京',
      place: '北京 · 西城某中学', lat: 39.90, lon: 116.37,
      time: '09.28 / 04:00', type: '声音类规律', spread: '半径 0.9 km', risk: 3, reward: 100,
      status: 'pending',
      desc: '已停办三年的夜间补习班，每天凌晨四点仍会准时响起点名声。被点到名字的居民会在清晨醒来时发现自己的房门上贴着一张 2004 年的成绩单。',
      rule: '听到点名不要应答；若被点到三次，请在成绩单上把自己的名字划掉，并烧掉那张纸。'
    },
    {
      code: 'A04', level: 'A', title: '冰层下的眼睛', city: '南极洲',
      place: '南极洲 · 伯德地冰原', lat: -75.3, lon: -24.8,
      time: '09.27 / 23:59', type: '观测类异常', spread: '半径 16 km', risk: 4, reward: 190,
      status: 'pending',
      desc: '南极冰盖下 3,200 米处，探测雷达反射出一个直径 1.7 公里的对称结构。当钻探队靠近时，冰面上浮现出密密麻麻的眼睛状裂纹，伴随有规律的心跳声。',
      rule: '在冰原上不要俯身贴近冰面；若看见冰下有人对你眨眼，请退回至少两百米。'
    },
    {
      code: 'B03', level: 'B', title: '深海钟楼', city: '北太平洋',
      place: '北太平洋 · 马里亚纳海沟', lat: 18.0, lon: 147.0,
      time: '09.28 / 05:02', type: '声音类规律', spread: '半径 30 km', risk: 3, reward: 120,
      status: 'pending',
      desc: '海沟深处传来持续 40 秒的钟声。声呐记录显示，声源来自一辆沉没于 1944 年的驱逐舰，而该舰的残骸并不在这个位置。',
      rule: '海上航行时关闭所有水下监听设备；若听见钟声，请把船舱内所有钟表拨慢十三分钟。'
    },
    {
      code: 'B04', level: 'B', title: '永夜极光', city: '雷克雅未克',
      place: '冰岛 · 雷克雅未克外海', lat: 64.15, lon: -21.94,
      time: '09.27 / 22:11', type: '天象类异常', spread: '半径 55 km', risk: 3, reward: 130,
      status: 'pending',
      desc: '本应出现在绿色的极光带，今晚呈现出从未有过的暗红色。极光中缓慢移动的轮廓，与 1972 年一次失踪科考队的全员剪影高度吻合。',
      rule: '极光变为红色时，不要用肉眼直视超过十秒；若听见极光中有脚步声，请保持原地不动。'
    },
    {
      code: 'B05', level: 'B', title: '倒着走的钟楼', city: '布拉格',
      place: '布拉格 · 老城广场', lat: 50.08, lon: 14.44,
      time: '09.28 / 03:33', type: '时间类异常', spread: '半径 0.6 km', risk: 3, reward: 120,
      status: 'pending',
      desc: '老城广场的天文钟在凌晨三点三十三分开始倒转。广场上的游客发现，自己的手表与手机时间仍然正常，但身边的路灯一盏一盏熄灭，仿佛整条街正在回到某个尚未发生的夜晚。',
      rule: '钟楼倒转时不要按正常时间行动；若钟声与心跳同步，请立刻闭上眼数到十三。'
    },
    {
      code: 'A05', level: 'A', title: '雾中灯塔', city: '伦敦',
      place: '伦敦 · 泰晤士河口', lat: 51.47, lon: 0.32,
      time: '09.28 / 02:26', type: '视觉类规律', spread: '半径 5.5 km', risk: 4, reward: 170,
      status: 'pending',
      desc: '泰晤士河口一座废弃灯塔在浓雾中重新亮起，灯光每隔 13 秒扫过一次。被灯光照到的船只，雷达上会凭空多出一艘 19 世纪的灯船，而船上的水手正朝着岸边招手。',
      rule: '不要回应雾中船只的灯光信号；若灯塔光束扫过你，请背对它站到下一次闪光结束。'
    },
    {
      code: 'A06', level: 'A', title: '第 0 层病房', city: '纽约',
      place: '纽约 · 曼哈顿旧医院', lat: 40.75, lon: -73.99,
      time: '09.28 / 01:47', type: '空间错位', spread: '半径 2.1 km', risk: 4, reward: 175,
      status: 'pending',
      desc: '曼哈顿一家废弃医院的电梯会在凌晨 01:47 停靠一个不存在的楼层：「0」。进入者会看到一条灯光惨白的走廊，尽头的病房里躺着一位背对着门的病人，床头的病历写着来访者的名字。',
      rule: '不要在 01:47 独自乘坐电梯；若门打开后看见斑马线地砖，请立刻按下关门键。'
    },
    {
      code: 'C01', level: 'C', title: '无人的环线', city: '莫斯科',
      place: '莫斯科 · 地铁环线', lat: 55.76, lon: 37.62,
      time: '09.28 / 00:22', type: '空间类异常', spread: '半径 1.2 km', risk: 2, reward: 70,
      status: 'pending',
      desc: '环线末班车之后，仍有列车在隧道中空驶。有夜班工人拍到车厢里坐满了人，但列车经过时没有发出任何声音，车窗上也没有倒影。',
      rule: '末班车后不要在地铁站停留；若听见空车进站，不要抬头看车窗。'
    },
    {
      code: 'C02', level: 'C', title: '白色婚礼', city: '巴黎',
      place: '巴黎 · 蒙马特公墓', lat: 48.86, lon: 2.35,
      time: '09.27 / 23:46', type: '仪式类', spread: '半径 0.4 km', risk: 2, reward: 65,
      status: 'pending',
      desc: '蒙马特公墓在深夜举行了一场没有宾客的婚礼。守墓人听见新娘的名字被反复念出，而婚礼进行曲来自一座 1897 年的墓碑。',
      rule: '夜间不要接受陌生人递来的白色花束；若听见婚礼进行曲，请沿着来时的路倒着走回去。'
    },
    {
      code: 'B06', level: 'B', title: '第二个月亮', city: '开罗',
      place: '开罗 · 吉萨高原', lat: 30.04, lon: 31.24,
      time: '09.28 / 04:26', type: '天象类异常', spread: '半径 12 km', risk: 3, reward: 125,
      status: 'pending',
      desc: '吉萨高原上空出现了第二个月亮，位置与真实月亮完全对称。天文台计算发现，它的轨道数据来自公元 2147 年。月亮表面有一张模糊的侧脸，正缓慢转向地球。',
      rule: '不要抬头寻找第二个月亮；若已经看见，请闭上眼直到听见第一声鸟鸣。'
    },
    {
      code: 'C03', level: 'C', title: '会移动的邮局', city: '墨尔本',
      place: '墨尔本 · 弗林德斯街', lat: -37.81, lon: 144.96,
      time: '09.28 / 02:59', type: '空间类异常', spread: '半径 800 m', risk: 2, reward: 70,
      status: 'pending',
      desc: '弗林德斯街的红色邮筒一夜之间改变了几次位置。投进去的信件会在第二天被退回，但信封上的日期总是投出日期的前一年，收件人则写着寄信人自己。',
      rule: '不要向会移动的红色邮筒投递任何物品；若收到来自过去的信，请勿拆开。'
    },
    {
      code: 'C04', level: 'C', title: '雨林里的回声', city: '玛瑙斯',
      place: '亚马逊雨林 · 玛瑙斯外围', lat: -3.12, lon: -60.02,
      time: '09.27 / 21:35', type: '声音类异常', spread: '半径 7 km', risk: 2, reward: 60,
      status: 'pending',
      desc: '雨林深处出现了不属于任何已知鸟类的回声。当地向导说，那声音在模仿人类呼救，而且每回应一次，就会更靠近营地一寸。',
      rule: '在雨林中不要模仿无法辨认的声音；若听见自己的呼救声，请原路返回，直到回声消失。'
    },
    {
      code: 'A07', level: 'A', title: '第九排的观众', city: '洛杉矶',
      place: '洛杉矶 · 老剧院', lat: 34.05, lon: -118.24,
      time: '09.28 / 03:10', type: '空间类规律', spread: '半径 1.8 km', risk: 4, reward: 165,
      status: 'pending',
      desc: '一家已停业的剧院每晚都会开演。散场后，清洁工发现第九排的椅子全部留有体温，而舞台幕布后面多出了一面镜子，镜中座位仍然坐满了观众。',
      rule: '不要坐在剧院第九排正中央的位置；若谢幕时所有观众一起回头，请立刻离场，不要起身鼓掌。'
    },
    {
      code: 'B07', level: 'B', title: '午夜菜市场', city: '曼谷',
      place: '曼谷 · 卧佛寺后巷', lat: 13.76, lon: 100.50,
      time: '09.28 / 00:03', type: '市集类异常', spread: '半径 0.7 km', risk: 3, reward: 105,
      status: 'pending',
      desc: '凌晨零点后，卧佛寺后巷会浮现一条只开一小时的菜市场。摊主都戴着白色面具，售卖从未见过的肉类。所有交易只收旧版纸币，找零是一枚刻着生辰的铜钱。',
      rule: '不要在午夜市场里问肉的来历；若收到刻有自己生辰的铜钱，请在天亮前把它埋在入口处。'
    },
    {
      code: 'B08', level: 'B', title: '倒着走的朝圣者', city: '拉萨',
      place: '拉萨 · 八廓街', lat: 29.65, lon: 91.14,
      time: '09.28 / 05:41', type: '仪式类异常', spread: '半径 2.3 km', risk: 3, reward: 115,
      status: 'pending',
      desc: '清晨的八廓街出现了一队倒着行走的朝圣者。他们每一步都准确踩在前一个人的脚印上，口中诵念的经文被倒放。被他们经过的转经筒，会逆时针转动整整十三圈。',
      rule: '遇见倒着走的朝圣者时，请顺着他们的方向行走；不要越过队伍最前方那个没有影子的人。'
    },
    {
      code: 'C05', level: 'C', title: '冰原上的第二个太阳', city: '格陵兰',
      place: '格陵兰 · 冰盖腹地', lat: 72.0, lon: -40.0,
      time: '09.27 / 20:18', type: '天象类异常', spread: '半径 28 km', risk: 2, reward: 75,
      status: 'pending',
      desc: '格陵兰冰盖腹地出现了第二个太阳。它比真正的太阳小，颜色偏蓝，并且总在正午时分向西偏移。科考站的温度计在那之后开始显示负数以下不存在的刻度。',
      rule: '看到蓝色太阳时不要调整任何计时设备；若温度计出现不存在的刻度，请把它倒置。'
    },
    {
      code: 'C06', level: 'C', title: '印度洋的红色漩涡', city: '印度洋',
      place: '印度洋 · 北纬 20° 无风带', lat: -20.0, lon: 80.0,
      time: '09.28 / 01:58', type: '海域类异常', spread: '半径 19 km', risk: 2, reward: 80,
      status: 'pending',
      desc: '印度洋无风带出现了一个直径 3 公里的红色漩涡，卫星云图显示它正在缓慢逆时针旋转。经过的商船报告，海面下传来大量人声，用不同语言重复同一个数字。',
      rule: '不要靠近红色漩涡 10 公里以内；若船上的罗盘开始逆时针旋转，请切断所有电子设备电源。'
    },
    {
      code: 'B09', level: 'B', title: '撒哈拉的白色海市蜃楼', city: '撒哈拉',
      place: '撒哈拉沙漠 · 东部沙海', lat: 23.0, lon: 10.0,
      time: '09.26 / 15:12', type: '视觉类异常', spread: '半径 6 km', risk: 3, reward: 120,
      status: 'sealed', progress: 100, mission: true,
      desc: '沙丘上方出现了一座纯白色的城市。接近者说，城市里的一切都由盐构成，包括居民。外勤队已在 09.27 完成镇压，异常区域目前处于静默状态。',
      rule: '不要走进海市蜃楼中的城市；不要接受城中居民递来的水。'
    }
  ];

  const SPARE_LOCATIONS = [
    { name: '赫尔辛基 · 卡利奥区', lat: 60.19, lon: 24.95 },
    { name: '温哥华 · 煤气镇', lat: 49.28, lon: -123.11 },
    { name: '台北 · 中山区', lat: 25.05, lon: 121.53 },
    { name: '香港 · 中环', lat: 22.28, lon: 114.16 },
    { name: '迪拜 · 旧城区', lat: 25.26, lon: 55.30 },
    { name: '圣保罗 · 老中心', lat: -23.55, lon: -46.63 },
    { name: '奥克兰 · 皇后街', lat: -36.85, lon: 174.76 },
    { name: '阿姆斯特丹 · 运河带', lat: 52.37, lon: 4.90 },
    { name: '罗马 · 台伯河西岸', lat: 41.90, lon: 12.50 },
    { name: '大阪 · 梅田地下街', lat: 34.70, lon: 135.50 },
    { name: '圣彼得堡 · 冬宫桥', lat: 59.94, lon: 30.31 },
    { name: '新德里 · 月光集市', lat: 28.66, lon: 77.23 },
    { name: '墨西哥城 · 旧城区', lat: 19.43, lon: -99.13 },
    { name: '基多 · 老城', lat: -0.22, lon: -78.51 },
    { name: '达喀尔 · 港口', lat: 14.69, lon: -17.45 },
    { name: '塔斯马尼亚 · 西海岸', lat: -42.0, lon: 146.0 },
    { name: '白令海 · 无名海域', lat: 58.0, lon: -175.0 },
    { name: '南太平洋 · 无风带', lat: -30.0, lon: -140.0 },
    { name: '南大西洋 · 洋中脊', lat: -25.0, lon: -10.0 },
    { name: '西北航道 · 冰区', lat: 68.0, lon: -95.0 }
  ];

  const RANDOM_TEMPLATES = [
    {
      title: '无人电梯多出的第 13.5 层', type: '空间类规律', risk: 3,
      desc: '一栋写字楼的电梯在深夜连续停靠一个不存在的楼层。监控拍到轿厢门打开后，外面是一片与楼内完全相同的走廊，只是所有门牌号都被倒置。',
      rule: '电梯门在陌生楼层打开时不要走出；若门外的灯光比轿厢内暗，请连续按下关门键三次。'
    },
    {
      title: '凌晨三点的敲门声', type: '声音类规律', risk: 3,
      desc: '凌晨三点，独居者会听见三下间隔完全相同的敲门声。猫眼外没有人，但门板上会留下一个湿漉漉的掌印，尺寸与住户自己的手完全一致。',
      rule: '三点敲门不要应答，也不要看猫眼；若掌印已经出现，天亮前不要打开那扇门。'
    },
    {
      title: '水面下的第二个人', type: '观测类异常', risk: 3,
      desc: '平静的水面倒影中多出了一个人。他站在真实的你身后，却不会有任何动作。随着时间推移，倒影中的那个人会离水面越来越近。',
      rule: '发现倒影异常后不要靠近任何水面；若倒影中的人开始模仿你的动作，请立刻离开并倒着数到二十。'
    },
    {
      title: '只会倒着播报的天气预报', type: '通讯类规律', risk: 2,
      desc: '深夜电台的天气预报开始从结尾倒着播报。连续收听的听众会在第二天发现自己所在的城市下了一场只有自己看得见的雨。',
      rule: '听到倒序广播立刻关掉收音机；如果已经听完，请在天亮前把雨伞收起来。'
    },
    {
      title: '影子迟到三秒', type: '时间类规律', risk: 3,
      desc: '路灯下的人影不再与身体同步。开始只是慢半拍，后来会慢整整三秒。影子停住的时候，它的手会慢慢抬起来，指向某个方向。',
      rule: '不要跟随自己影子指出的方向；若影子不再跟随你，请在正午站到没有遮挡的地方。'
    },
    {
      title: '空教室的朗读声', type: '声音类规律', risk: 2,
      desc: '废弃教学楼在清晨传出整齐的朗读声。录音中只能听见翻书声与木椅挪动声，但值夜保安坚称，他透过窗户看见每一张课桌后都坐着穿旧校服的人。',
      rule: '听见空教室的朗读声不要靠近；若朗读声突然停止，请立刻离开，不要回头看窗户。'
    },
    {
      title: '第 404 号墓位', type: '仪式类规律', risk: 3,
      desc: '公墓管理处的登记簿上多出一个从未出售的墓位。墓碑没有名字，只刻着当天的日期。每天凌晨，墓前的花都会换成新鲜的白色野菊。',
      rule: '不要靠近没有名字的墓碑；若墓碑上浮现你的名字，请把花束留在原地并倒退离开。'
    },
    {
      title: '重复出现的便利店', type: '空间类规律', risk: 2,
      desc: '一条街上连续出现了四家装潢完全相同的便利店。店员穿着同样的制服，说着同样的欢迎语，收银台后的时钟停在同一个时刻。',
      rule: '进入重复的便利店后不要购买任何商品；若收银员问你是否第一次来，请不要回答。'
    },
    {
      title: '井里的月亮', type: '天象类规律', risk: 2,
      desc: '村口枯井中倒映出月亮，而当晚天际并没有月亮。向井中投下硬币许愿的人，第二天都会在枕头下发现一枚已经锈蚀的旧铜钱。',
      rule: '不要在无月之夜看井；若已经许愿，请在天亮前找回你投下的硬币。'
    },
    {
      title: '无人点唱机', type: '物件类规律', risk: 2,
      desc: '旧录像厅的点唱机在歇业后仍会自动播放同一首歌曲。每一次播放，曲目的速度都会慢一点，直到声音变得像有人在低声念出听者的名字。',
      rule: '不要单独进入旧娱乐场所；若点唱机自动开始播放，请在歌曲结束前离开。'
    }
  ];

  const CITY_LABELS = [
    { name: '北京', lat: 39.90, lon: 116.40 }, { name: '上海', lat: 31.23, lon: 121.47 },
    { name: '广州', lat: 23.13, lon: 113.26 }, { name: '东京', lat: 35.68, lon: 139.69 },
    { name: '首尔', lat: 37.57, lon: 126.98 }, { name: '新加坡', lat: 1.35, lon: 103.82 },
    { name: '孟买', lat: 19.08, lon: 72.88 }, { name: '迪拜', lat: 25.20, lon: 55.27 },
    { name: '莫斯科', lat: 55.76, lon: 37.62 }, { name: '伦敦', lat: 51.51, lon: -0.13 },
    { name: '巴黎', lat: 48.86, lon: 2.35 }, { name: '柏林', lat: 52.52, lon: 13.40 },
    { name: '罗马', lat: 41.90, lon: 12.50 }, { name: '开罗', lat: 30.04, lon: 31.24 },
    { name: '拉各斯', lat: 6.52, lon: 3.38 }, { name: '开普敦', lat: -33.92, lon: 18.42 },
    { name: '纽约', lat: 40.71, lon: -74.01 }, { name: '洛杉矶', lat: 34.05, lon: -118.24 },
    { name: '墨西哥城', lat: 19.43, lon: -99.13 }, { name: '里约热内卢', lat: -22.91, lon: -43.17 },
    { name: '布宜诺斯艾利斯', lat: -34.60, lon: -58.38 }, { name: '悉尼', lat: -33.87, lon: 151.21 },
    { name: '奥克兰', lat: -36.85, lon: 174.76 }, { name: '雅加达', lat: -6.21, lon: 106.85 }
  ];

  const ALERT_SEEDS = [
    '09·28 归墟低语 · 东海外海灵异裂隙持续扩张，沿海 12 座城市进入静默状态。',
    'S 级响应已启动 · 总部外勤序列 GHQ-0928 全员取消休假，等待镇压命令。',
    '全球监测网提示 · 今夜 03:17 将出现第二次灵潮峰值，请勿直视海面倒影。',
    '已镇压区域 09·26-B09 撒哈拉异常出现二次波动，监测节点正在复核。'
  ];

  const LOG_TEMPLATES = [
    { tone: 'info', text: () => `监测节点 ${pick(['HQ-07', 'AP-12', 'EU-03', 'NA-09', 'OC-21'])} 完成灵脉自检，数据完整性 99.8%` },
    { tone: 'info', text: () => `全球灵异监测网同步完成，当前在线驭鬼者 ${fmtNum(state.online)} 人` },
    { tone: 'warn', text: () => `${pick(['北纬 31°', '南纬 12°', '东经 147°', '西经 74°'])} 附近检测到微弱灵异波动，已派遣无人监测单元` },
    { tone: 'warn', text: () => `灵异档案归档进度 ${randInt(62, 96)}%，存在 ${randInt(1, 4)} 份未校验记录` },
    { tone: 'alert', text: () => `[S] 09·28 归墟低语扩散范围更新：半径 ${randInt(38, 47)} km，认知污染等级上升` },
    { tone: 'info', text: () => `驭鬼者001 灵契稳定度 ${randInt(83, 89)}%，污染度处于安全阈值内` },
    { tone: 'warn', text: () => `东京新宿站地下监测点捕捉到第 13.5 层空间回响，持续 ${randInt(3, 9)} 秒` },
    { tone: 'info', text: () => `外勤小队 GHQ-F-07 已抵达目标区域，等待镇压阵法展开` },
    { tone: 'alert', text: () => `[A] ${pick(['镜中替身', '雾中灯塔', '第 0 层病房'])} 异常强度上升，建议提高警戒等级` }
  ];

  /* ---------- app state ---------- */
  const state = {
    screen: 'error',
    reconnecting: false,
    verifying: false,
    attempts: 0,
    timers: new Set(),
    events: [],
    selectedId: null,
    statusFilter: 'all',
    levelFilter: 'all',
    online: BASE_ONLINE,
    baseSealed: BASE_SEALED,
    initialSealedCount: 0,
    alerts: ALERT_SEEDS.slice(),
    alertIndex: 0,
    eventSeq: 0,
    spawnCount: 0,
    missions: [],
    dashboardInitialized: false,
    runtimeOn: false,
    briefingShown: false,
    globe: null,
    rain: null,
    audio: null,
    dutySeconds: 4 * 3600 + 17 * 60 + 32,
    errorTimer: null,
    drawerOpen: false,
    soundOn: false,
    lastFocus: null,
    modalOpen: null
  };

  /* ---------- DOM cache ---------- */
  const dom = {
    errorScreen: $('#screen-error'),
    loginScreen: $('#screen-login'),
    appScreen: $('#screen-app'),
    refreshBtn: $('#refresh-btn'),
    corruptBody: $('#corrupt-body'),
    corruptStatus: $('#corrupt-status'),
    corruptProgress: $('#corrupt-progress'),
    retryCount: $('#retry-count'),
    loginForm: $('#login-form'),
    loginCard: $('#login-card'),
    accountInput: $('#login-account'),
    passwordInput: $('#login-password'),
    loginBtn: $('#login-btn'),
    loginError: $('#login-error'),
    loginHint: $('#login-hint'),
    forgotKey: $('#forgot-key'),
    togglePassword: $('#toggle-password'),
    eyeUse: $('#eye-use'),
    accountBadge: $('#account-badge'),
    bootOverlay: $('#boot-overlay'),
    bootLines: $('#boot-lines'),
    bootProgress: $('#boot-progress'),
    bootPercent: $('#boot-percent'),
    stage: $('#globe-stage'),
    stageLoading: $('#stage-loading'),
    canvas: $('#globe-canvas'),
    clockTime: $('#clock-time'),
    clockDate: $('#clock-date'),
    dutyTime: $('#duty-time'),
    headerOnline: $('#header-online'),
    statActive: $('#stat-active'),
    statSealed: $('#stat-sealed'),
    statOnline: $('#stat-online'),
    threatTotal: $('#threat-total'),
    countS: $('#count-S'),
    countA: $('#count-A'),
    countB: $('#count-B'),
    countC: $('#count-C'),
    hotspotList: $('#hotspot-list'),
    incidentCode: $('#incident-code'),
    incidentLevel: $('#incident-level'),
    incidentStatus: $('#incident-status'),
    incidentTitle: $('#incident-title'),
    incidentLocation: $('#incident-location'),
    incidentCoords: $('#incident-coords'),
    incidentTime: $('#incident-time'),
    incidentType: $('#incident-type'),
    incidentSpread: $('#incident-spread'),
    incidentRisk: $('#incident-risk'),
    riskStrip: $('#risk-strip'),
    incidentDesc: $('#incident-desc'),
    incidentRule: $('#incident-rule'),
    incidentReward: $('#incident-reward'),
    acceptBtn: $('#accept-btn'),
    taskProgress: $('#task-progress'),
    taskPhase: $('#task-phase'),
    taskPercent: $('#task-percent'),
    taskBar: $('#task-progress-bar'),
    missionList: $('#mission-list'),
    missionCount: $('#mission-count'),
    alertText: $('#alert-text'),
    logStream: $('#log-stream'),
    syncTime: $('#sync-time'),
    focusPill: $('#focus-pill'),
    focusName: $('#focus-name'),
    hudCoords: $('#hud-coords'),
    zoomReadout: $('#zoom-readout'),
    tooltip: $('#globe-tip'),
    drawerBackdrop: $('#drawer-backdrop'),
    panelLeft: $('#panel-left'),
    panelRight: $('#panel-right'),
    toastStack: $('#toast-stack'),
    glitchFlash: $('#glitch-flash'),
    soundBtn: $('#sound-btn'),
    soundUse: $('#sound-use'),
    briefingModal: $('#briefing-modal'),
    logoutModal: $('#logout-modal')
  };

  /* ---------- timers ---------- */
  function addTimer(fn, ms, interval = false) {
    const id = interval ? window.setInterval(fn, ms) : window.setTimeout(fn, ms);
    state.timers.add(id);
    return id;
  }

  function clearAllTimers() {
    state.timers.forEach((id) => {
      window.clearTimeout(id);
      window.clearInterval(id);
    });
    state.timers.clear();
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  /* ---------- screen switching ---------- */
  const SCREEN_TITLES = {
    error: '网络错误 · G.H.Q. GHOST PROTOCOL',
    login: '灵契登录 · 驭鬼者协会',
    app: '驭鬼者协会 · 全球灵异事件处理总部'
  };

  function setScreen(screen) {
    state.screen = screen;
    document.title = SCREEN_TITLES[screen] || document.title;
    const map = { error: dom.errorScreen, login: dom.loginScreen, app: dom.appScreen };
    Object.entries(map).forEach(([name, el]) => {
      const active = name === screen;
      el.hidden = !active;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    document.body.dataset.screen = screen;

    if (screen === 'login') {
      clearToastStack();
      startRain();
      window.setTimeout(() => {
        try { dom.passwordInput.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }, 420);
    } else {
      stopRain();
    }
  }

  /* ============================================================
     SEED EVENTS
  ============================================================ */
  function buildSeedEvents() {
    const initialTimestamp = Date.now() - 1000 * 60 * 6;
    return EVENT_SEEDS.map((seed, index) => {
      const id = `GHQ-0928-${seed.code}`;
      const status = seed.status || 'pending';
      const event = {
        id,
        code: id,
        title: seed.title,
        level: seed.level,
        city: seed.city,
        place: seed.place,
        lat: seed.lat,
        lon: seed.lon,
        time: seed.time,
        type: seed.type,
        spread: seed.spread,
        risk: seed.risk,
        reward: seed.reward,
        status,
        desc: seed.desc,
        rule: seed.rule,
        progress: seed.progress || (status === 'sealed' ? 100 : status === 'active' ? 62 : 0),
        mission: !!seed.mission,
        phase: '',
        acceptedAt: initialTimestamp - index * 1000 * 37,
        bornAt: 0,
        isNew: false
      };
      if (status === 'active') event.phase = phaseForProgress(event.progress);
      if (status === 'sealed') event.phase = '任务完成 · 异常已封存';
      return event;
    });
  }

  function seedState() {
    state.events = buildSeedEvents();
    state.initialSealedCount = state.events.filter((e) => e.status === 'sealed').length;
    state.selectedId = MAJOR_ID;
    state.missions = state.events.filter((e) => e.mission).map((e) => e.id);
  }

  /* ============================================================
     SCREEN 1 — ERROR / CORRUPTION
  ============================================================ */
  const CORRUPT_GLYPHS = '锟斤拷烫烫烫屯屯屯焺燚龘爩鱻籲齾爨灪麣纞虋讟钃鸜麷鞻韽韾顟顠饙騳騱饐龗'.split('');
  const MOJIBAKE = 'ÃÐÏà¡±á>þÿ€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ¢£¤¥¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿×ØÙÚÛÜÝÞß'.split('');
  const ERROR_WORDS = ['灵契链路中断', '总部节点无响应', '数据校验失败', '无法读取监测档案', '请重新连接', '灵脉信号丢失'];

  function randomGarbage(length) {
    let out = '';
    for (let i = 0; i < length; i += 1) {
      const r = Math.random();
      if (r < 0.06) out += ' ';
      else if (r < 0.72) out += pick(CORRUPT_GLYPHS);
      else out += pick(MOJIBAKE);
    }
    return out;
  }

  function renderCorruption() {
    if (!dom.corruptBody) return;
    const frag = document.createDocumentFragment();
    for (let line = 0; line < 6; line += 1) {
      const row = document.createElement('div');
      row.className = 'corrupt-line';
      let prefix;
      let text;
      if (line === 2) {
        prefix = '[RX] ';
        text = randomGarbage(18) + ' ' + pick(ERROR_WORDS) + ' ' + randomGarbage(16);
        const word = document.createElement('span');
        word.className = 'gl';
        word.textContent = ' ' + pick(ERROR_WORDS) + ' ';
        const pre = document.createTextNode(prefix + randomGarbage(12) + ' ');
        const post = document.createTextNode(' ' + randomGarbage(14));
        row.append(pre, word, post);
        frag.appendChild(row);
        continue;
      }
      if (line === 4) {
        prefix = '> ';
        text = randomGarbage(14) + ' 0x' + Math.random().toString(16).slice(2, 6).toUpperCase() + ' ' + randomGarbage(26);
        row.textContent = prefix + text;
        frag.appendChild(row);
        continue;
      }
      prefix = ['·· ', '>> ', '#  ', '...'].at(line % 4);
      text = randomGarbage(44 + randInt(0, 16));
      row.textContent = prefix + text;
      frag.appendChild(row);
    }
    dom.corruptBody.replaceChildren(frag);
  }

  function startCorruption() {
    renderCorruption();
    stopCorruption();
    state.errorTimer = window.setInterval(() => {
      if (state.screen !== 'error' || state.reconnecting) return;
      renderCorruption();
    }, reducedMotion ? 1200 : 180);
  }

  function stopCorruption() {
    if (state.errorTimer) {
      window.clearInterval(state.errorTimer);
      state.errorTimer = null;
    }
  }

  function runReconnect() {
    if (state.reconnecting) return;
    state.reconnecting = true;
    stopCorruption();
    dom.refreshBtn.classList.add('is-loading');
    dom.refreshBtn.querySelector('.btn-reconnect-label b').textContent = '正在重连';
    dom.refreshBtn.querySelector('.btn-reconnect-label em').textContent = 'REBUILDING LINK…';
    dom.refreshBtn.querySelector('.icon').style.animation = 'spin 1s linear infinite';
    dom.corruptStatus.textContent = 'RECONNECTING';
    dom.corruptProgress.textContent = 'REBUILDING ENCRYPTED LINK · 00%';
    if (dom.retryCount) dom.retryCount.textContent = 'RECONNECT FAILED ×3';

    const steps = [
      ['> 正在连接总部中继节点 HQ-07', 'OK'],
      ['> 校验灵契锚点与本地凭证', 'OK'],
      ['> 重建 AES-4096 加密信道', '73%'],
      ['> 请求全球监控网接入许可', 'WAIT'],
      ['> 灵契链路已恢复', 'READY']
    ];

    dom.corruptBody.replaceChildren();
    steps.forEach(([text, value], index) => {
      window.setTimeout(() => {
        if (state.screen !== 'error') return;
        const row = document.createElement('div');
        row.className = 'corrupt-line';
        const span = document.createElement('span');
        span.textContent = text;
        const b = document.createElement('span');
        b.className = index === steps.length - 1 ? 'ok' : 'gl';
        b.textContent = '  ' + value;
        row.append(span, b);
        dom.corruptBody.appendChild(row);
        dom.corruptProgress.textContent = `REBUILDING ENCRYPTED LINK · ${Math.round(((index + 1) / steps.length) * 100)}%`;
      }, 170 + index * 240);
    });

    window.setTimeout(() => {
      dom.glitchFlash.classList.remove('is-active');
      void dom.glitchFlash.offsetWidth;
      dom.glitchFlash.classList.add('is-active');
    }, 1380);

    window.setTimeout(() => {
      setScreen('login');
      state.reconnecting = false;
      dom.refreshBtn.classList.remove('is-loading');
      dom.glitchFlash.classList.remove('is-active');
      // 恢复错误页文本，方便用户退出后再次看到完整状态
      dom.corruptStatus.textContent = 'DATA CORRUPTED';
      dom.corruptProgress.textContent = 'SIGNAL LOST · RETRY 03';
    }, 1660);
  }

  /* ============================================================
     LOGIN
  ============================================================ */
  function bindLogin() {
    dom.refreshBtn.addEventListener('click', runReconnect);

    dom.togglePassword.addEventListener('click', () => {
      const show = dom.passwordInput.type === 'password';
      dom.passwordInput.type = show ? 'text' : 'password';
      dom.togglePassword.setAttribute('aria-pressed', String(show));
      dom.togglePassword.setAttribute('aria-label', show ? '隐藏密钥' : '显示密钥');
      dom.eyeUse.setAttribute('href', show ? '#i-eye-off' : '#i-eye');
      dom.passwordInput.focus({ preventScroll: true });
    });

    dom.forgotKey.addEventListener('click', () => {
      dom.loginHint.hidden = false;
      dom.loginHint.textContent = '总部备注：本机演示灵契密钥为 749，请输入后接入内网。';
      dom.passwordInput.focus({ preventScroll: true });
    });

    dom.loginForm.addEventListener('submit', (event) => {
      event.preventDefault();
      attemptLogin();
    });

    dom.passwordInput.addEventListener('input', () => {
      if (dom.loginError.textContent) {
        dom.loginError.textContent = '';
        dom.loginError.classList.remove('is-ok');
      }
    });
  }

  async function attemptLogin() {
    if (state.verifying) return;
    const account = dom.accountInput.value.replace(/\s+/g, '');
    const password = dom.passwordInput.value.trim();

    if (!account || !password) {
      dom.loginError.textContent = '灵契校验失败：编号与密钥均不可为空。';
      dom.loginError.classList.remove('is-ok');
      dom.loginCard.classList.remove('is-shaking');
      void dom.loginCard.offsetWidth;
      dom.loginCard.classList.add('is-shaking');
      return;
    }

    state.verifying = true;
    dom.loginBtn.classList.add('is-loading');
    dom.loginBtn.disabled = true;
    dom.accountInput.disabled = true;
    dom.passwordInput.disabled = true;
    dom.loginError.textContent = '正在校验灵契印记，请保持静止……';
    dom.loginError.classList.add('is-ok');
    dom.loginError.classList.remove('is-error');

    await delay(950);

    const isValid = account === ACCOUNT && password === PASSWORD;

    if (!isValid) {
      state.attempts += 1;
      state.verifying = false;
      dom.loginBtn.classList.remove('is-loading');
      dom.loginBtn.disabled = false;
      dom.accountInput.disabled = false;
      dom.passwordInput.disabled = false;
      dom.loginError.classList.remove('is-ok');
      dom.loginError.textContent = state.attempts >= 2
        ? '灵契校验失败：密钥不正确。总部提示——本机演示密钥为 749。'
        : '灵契校验失败：编号或密钥与登记档案不符。';
      if (state.attempts >= 2) {
        dom.loginHint.hidden = false;
        dom.loginHint.textContent = '总部备注：本机演示灵契密钥为 749，请勿向未授权者透露。';
      }
      dom.loginCard.classList.remove('is-shaking');
      void dom.loginCard.offsetWidth;
      dom.loginCard.classList.add('is-shaking');
      dom.passwordInput.focus({ preventScroll: true });
      dom.passwordInput.select();
      return;
    }

    state.attempts = 0;
    dom.loginError.classList.add('is-ok');
    dom.loginError.textContent = '灵契校验通过 · 欢迎回来，驭鬼者001。';
    dom.loginCard.classList.add('is-granted');
    await delay(620);
    enterCommandCenter();
  }

  function enterCommandCenter() {
    state.verifying = false;
    clearToastStack();
    setScreen('app');
    showBoot();
    if (!state.dashboardInitialized) {
      initDashboard();
    } else {
      resumeDashboard();
    }
    runBootSequence();
  }

  function showBoot() {
    dom.bootOverlay.hidden = false;
    dom.bootOverlay.classList.remove('is-done');
    dom.bootLines.replaceChildren();
    dom.bootProgress.style.width = '0%';
    dom.bootPercent.textContent = '0%';
  }

  function runBootSequence() {
    const lines = [
      ['> 校验驭鬼者灵契印记', 'OK'],
      ['> 建立 AES-4096 加密信道', 'OK'],
      ['> 同步全球灵异监测节点', '1,284 / 1,284'],
      ['> 载入驭鬼者档案', '驭鬼者001 · 甲等'],
      ['> 接入全球灵异监测网', 'READY']
    ];
    const start = performance.now();

    lines.forEach(([text, value], index) => {
      window.setTimeout(() => {
        const row = document.createElement('div');
        row.className = 'boot-line';
        const label = document.createElement('span');
        label.textContent = text;
        const b = document.createElement('b');
        b.textContent = value;
        row.append(label, b);
        dom.bootLines.appendChild(row);
        const percent = Math.round(((index + 1) / lines.length) * 100);
        dom.bootProgress.style.width = percent + '%';
        dom.bootPercent.textContent = percent + '%';
      }, 180 + index * 245);
    });

    window.setTimeout(() => {
      dom.bootOverlay.classList.add('is-done');
      window.setTimeout(() => {
        dom.bootOverlay.hidden = true;
        if (!state.briefingShown) {
          state.briefingShown = true;
          openModal(dom.briefingModal);
        } else {
          toast({
            title: '欢迎回来，驭鬼者001',
            body: '全球监测网已同步。今夜灵潮峰值 03:17，请保持灵契稳定。',
            code: 'SYNC OK',
            tone: 'info',
            duration: 4600
          });
        }
      }, 480);
    }, 180 + lines.length * 245 + 620);
    // 启动提示：记录实际启动时延（仅用于控制台诊断，不展示）

  }

  /* ============================================================
     DASHBOARD — RENDERING
  ============================================================ */
  function initDashboard() {
    if (!state.events.length) seedState();
    state.dashboardInitialized = true;
    bindDashboard();
    renderAll();
    dom.focusPill.hidden = true;
    startRuntime();
    initGlobe();

  }

  function resumeDashboard() {
    bindDashboard();
    renderAll();
    dom.focusPill.hidden = true;
    startRuntime();
    if (state.globe) {
      state.globe.resume();
      state.globe.resetView(false);
    } else {
      initGlobe();
    }
  }

  function initGlobe() {
    if (state.globe) {
      state.globe.resume();
      return;
    }
    if (!window.GhostGlobe) {
      // 极端情况下的安全兜底：没有 Globe 类时也不阻塞主界面
      dom.stageLoading.hidden = true;
      return;
    }
    state.globe = new window.GhostGlobe({
      canvas: dom.canvas,
      stage: dom.stage,
      mask: LAND_MASK_B64,
      cityLabels: CITY_LABELS,
      getEvents: getGlobeEvents,
      onSelect: (id) => selectEvent(id, { fly: true, openPanel: true }),
      onHover: null,
      onCamera: handleCameraUpdate,
      onReady: () => {
        dom.stageLoading.classList.add('is-hidden');
        window.setTimeout(() => { dom.stageLoading.hidden = true; }, 600);
      }
    });
    state.globe.start();
  }

  function getGlobeEvents() {
    return state.events.filter((event) => {
      if (state.statusFilter !== 'all' && event.status !== state.statusFilter) return false;
      if (state.levelFilter !== 'all' && event.level !== state.levelFilter) return false;
      return true;
    });
  }

  function handleCameraUpdate(info) {
    dom.hudCoords.textContent = formatDM(info.lat, info.lon);
    dom.zoomReadout.textContent = info.zoom.toFixed(2) + '×';
    const event = getSelectedEvent();
    if (event) {
      dom.focusName.textContent = event.city || event.place;
    }
  }

  function getSelectedEvent() {
    return state.events.find((event) => event.id === state.selectedId) || null;
  }

  function renderAll() {
    renderStats();
    renderThreat();
    renderHotspots();
    renderFilters();
    renderIncident();
    renderMissions();
    if (!dom.logStream.childElementCount) seedLogs();
    const event = getSelectedEvent();
    if (event) dom.focusName.textContent = event.city || event.place;
  }

  function renderStats() {
    const active = state.events.filter((e) => e.status === 'pending' || e.status === 'active');
    const sealedNow = state.events.filter((e) => e.status === 'sealed').length;
    const sealedDelta = Math.max(0, sealedNow - state.initialSealedCount);
    const activeEl = dom.statActive;
    const prev = activeEl.textContent;
    activeEl.textContent = String(active.length).padStart(2, '0');
    if (prev !== activeEl.textContent) bump(activeEl);
    const sealedTotal = state.baseSealed + sealedDelta;
    dom.statSealed.textContent = fmtNum(sealedTotal);
    dom.statOnline.textContent = fmtNum(state.online);
    dom.headerOnline.textContent = fmtNum(state.online);
    $('#hud-nodes').textContent = '1,284';
    dom.threatTotal.textContent = `共 ${active.length} 起`;
  }

  function bump(el) {
    el.classList.remove('is-bumped');
    void el.offsetWidth;
    el.classList.add('is-bumped');
  }

  function renderThreat() {
    const active = state.events.filter((e) => e.status !== 'sealed');
    const counts = { S: 0, A: 0, B: 0, C: 0 };
    active.forEach((event) => { counts[event.level] += 1; });
    const max = Math.max(1, ...Object.values(counts));
    const map = { S: [dom.countS, $('.threat-row[data-level="S"] .threat-bar i')], A: [dom.countA, $('.threat-row[data-level="A"] .threat-bar i')], B: [dom.countB, $('.threat-row[data-level="B"] .threat-bar i')], C: [dom.countC, $('.threat-row[data-level="C"] .threat-bar i')] };
    Object.keys(counts).forEach((level) => {
      const [numEl, barEl] = map[level];
      numEl.textContent = String(counts[level]).padStart(2, '0');
      barEl.style.width = Math.round((counts[level] / max) * 100) + '%';
    });
    const total = active.length;
    dom.threatTotal.textContent = `共 ${total} 起`;
  }

  function renderFilters() {
    $$('.chip[data-status-filter]').forEach((chip) => {
      const active = chip.dataset.statusFilter === state.statusFilter;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    $$('.chip[data-level-filter]').forEach((chip) => {
      const active = chip.dataset.levelFilter === state.levelFilter;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  }

  function renderHotspots() {
    const filtered = state.events
      .filter((event) => {
        if (state.statusFilter !== 'all' && event.status !== state.statusFilter) return false;
        if (state.levelFilter !== 'all' && event.level !== state.levelFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const weight = LEVEL_WEIGHT[b.level] - LEVEL_WEIGHT[a.level];
        if (weight !== 0) return weight;
        return b.risk - a.risk;
      })
      .slice(0, 4);

    dom.hotspotList.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'hotspot-empty';
      empty.textContent = '当前筛选条件下暂无异常热点。';
      dom.hotspotList.appendChild(empty);
      return;
    }

    filtered.forEach((event) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hotspot-item' + (event.id === state.selectedId ? ' is-selected' : '');
      button.dataset.eventId = event.id;

      const level = document.createElement('span');
      level.className = `hot-level is-${event.level.toLowerCase()}`;
      level.textContent = event.level;

      const main = document.createElement('span');
      main.className = 'hot-main';
      const name = document.createElement('span');
      name.className = 'hot-name';
      name.textContent = event.title;
      const meta = document.createElement('span');
      meta.className = 'hot-meta';
      meta.textContent = `${event.city} · ${event.time}`;
      main.append(name, meta);

      const time = document.createElement('span');
      time.className = 'hot-time';
      time.textContent = `RISK ${event.risk}/5`;

      button.append(level, main, time);
      dom.hotspotList.appendChild(button);
    });
  }

  function renderIncident() {
    const event = getSelectedEvent();
    if (!event) return;

    dom.incidentCode.textContent = event.code;
    dom.incidentLevel.textContent = LEVEL_LABEL[event.level];
    dom.incidentLevel.className = 'level-tag is-' + event.level.toLowerCase();
    dom.incidentStatus.textContent = STATUS_LABEL[event.status];
    dom.incidentStatus.className = 'status-tag is-' + event.status;
    dom.incidentTitle.textContent = event.title;
    dom.incidentLocation.textContent = event.place;
    dom.incidentCoords.textContent = formatCoords(event.lat, event.lon);
    dom.incidentTime.textContent = event.time;
    dom.incidentType.textContent = event.type;
    dom.incidentSpread.textContent = event.spread;
    dom.incidentRisk.textContent = `${event.risk} / 5`;
    dom.incidentDesc.textContent = event.desc;
    dom.incidentRule.textContent = event.rule;
    dom.incidentReward.textContent = `+${event.reward} 阴德`;
    dom.incidentDesc.scrollTop = 0;

    Array.from(dom.riskStrip.children).forEach((el, index) => {
      el.classList.toggle('is-on', index < event.risk);
    });

    const showProgress = event.status === 'active' || event.status === 'sealed';
    dom.acceptBtn.hidden = showProgress;
    dom.taskProgress.hidden = !showProgress;
    if (!showProgress) {
      dom.acceptBtn.disabled = false;
      dom.acceptBtn.classList.remove('is-loading');
      dom.acceptBtn.querySelector('span').textContent = '接取任务';
      dom.acceptBtn.querySelector('em').textContent = `ACCEPT MISSION · +${event.reward} 阴德`;
    }

    if (showProgress) {
      const progress = Math.round(event.progress);
      dom.taskPhase.textContent = event.phase || (event.status === 'sealed' ? '任务完成 · 异常已封存' : phaseForProgress(progress));
      dom.taskPercent.textContent = progress + '%';
      dom.taskBar.style.width = progress + '%';
    }

    dom.focusName.textContent = event.city || event.place;
  }

  function renderMissions() {
    const missions = state.events.filter((event) => event.mission);
    const activeCount = missions.filter((event) => event.status !== 'sealed').length;
    dom.missionCount.textContent = missions.length ? `${missions.length} 项任务 · ${activeCount} 项进行中` : '0 项任务';
    dom.missionList.replaceChildren();

    if (!missions.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = '尚未接取任务。选择一个异常事件，点击「接取任务」以派遣外勤小队。';
      dom.missionList.appendChild(empty);
      return;
    }

    missions
      .slice()
      .sort((a, b) => {
        if ((a.status === 'sealed') !== (b.status === 'sealed')) return a.status === 'sealed' ? 1 : -1;
        return b.acceptedAt - a.acceptedAt;
      })
      .slice(0, 5)
      .forEach((event) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mission-item';
        button.dataset.eventId = event.id;

        const top = document.createElement('div');
        top.className = 'mission-top';
        const title = document.createElement('span');
        title.className = 'mission-title';
        title.textContent = event.title;
        const status = document.createElement('span');
        status.className = 'mission-status' + (event.status === 'sealed' ? ' is-done' : '');
        status.textContent = event.status === 'sealed' ? '已镇压' : event.status === 'active' ? '镇压中' : '待接取';
        top.append(title, status);

        const bar = document.createElement('div');
        bar.className = 'mission-bar';
        const fill = document.createElement('i');
        fill.style.width = Math.round(event.progress) + '%';
        bar.appendChild(fill);

        const bottom = document.createElement('div');
        bottom.className = 'mission-bottom';
        const code = document.createElement('span');
        code.textContent = event.code;
        const percent = document.createElement('b');
        percent.textContent = event.status === 'sealed' ? 'SEALED' : Math.round(event.progress) + '%';
        bottom.append(code, percent);

        button.append(top, bar, bottom);
        dom.missionList.appendChild(button);
      });
  }

  function selectEvent(id, options = {}) {
    const event = state.events.find((item) => item.id === id);
    if (!event) return;
    state.selectedId = id;
    renderIncident();
    renderHotspots();
    dom.focusPill.hidden = false;
    dom.focusName.textContent = event.city || event.place;
    if (options.fly !== false && state.globe) {
      state.globe.focusOn(event);
    }
    if (options.openPanel !== false && window.innerWidth < 1181) {
      openDrawer('right');
    }
    // 任务进度存在时滚动到面板顶部
    if (dom.panelRight) dom.panelRight.scrollTop = 0;
  }

  function phaseForProgress(progress) {
    if (progress < 15) return '外勤小队正在接近异常坐标';
    if (progress < 38) return '已抵达现场，正在建立封锁圈';
    if (progress < 62) return '封锁完成，正在勘定厉鬼杀人规律';
    if (progress < 82) return '规律已锁定，镇压阵法构建中';
    if (progress < 96) return '厉鬼正在被压制，请保持灵契稳定';
    return '最后校验 · 异常即将封存';
  }

  function acceptTask() {
    const event = getSelectedEvent();
    if (!event || event.status !== 'pending') return;
    const button = dom.acceptBtn;
    button.classList.add('is-loading');
    button.disabled = true;
    button.querySelector('span').textContent = '派遣外勤小队';
    button.querySelector('em').textContent = 'DISPATCHING FIELD TEAM…';

    window.setTimeout(() => {
      if (!event || state.screen !== 'app') return;
      event.status = 'active';
      event.progress = 2;
      event.mission = true;
      event.acceptedAt = Date.now();
      event.phase = phaseForProgress(event.progress);
      renderIncident();
      renderMissions();
      renderStats();
      renderThreat();
      renderHotspots();
      pushLog('info', `任务 ${event.code} 已接取，外勤小队正在前往：${event.place}`);
      toast({
        title: '任务已接取',
        body: `${event.title} · 外勤小队已出发，镇压进度将自动推进。`,
        code: event.code,
        tone: 'info',
        duration: 4200
      });
      if (state.globe) state.globe.selectedId = event.id;
      if (state.audio) state.audio.ping(840, 0.035);
    }, 620);
  }

  function tickMissions() {
    if (state.screen !== 'app') return;
    let completed = [];
    let changed = false;
    state.events.forEach((event) => {
      if (event.status !== 'active') return;
      changed = true;
      const step = rand(1.1, 2.15);
      event.progress = Math.min(100, event.progress + step);
      event.phase = phaseForProgress(event.progress);
      if (event.progress >= 100) {
        event.progress = 100;
        event.status = 'sealed';
        event.phase = '任务完成 · 异常已封存';
        completed.push(event);
      }
    });

    if (!changed) return;

    const selected = getSelectedEvent();
    if (selected && selected.status !== 'pending') {
      dom.taskPhase.textContent = selected.phase;
      dom.taskPercent.textContent = Math.round(selected.progress) + '%';
      dom.taskBar.style.width = selected.progress + '%';
    }

    renderMissions();

    completed.forEach((event) => {
      renderIncident();
      renderStats();
      renderThreat();
      renderHotspots();
      pushLog('info', `镇压完成：${event.title}（${event.code}）· 阴德 +${event.reward} 已入账`);
      toast({
        title: '任务完成 · 异常已镇压',
        body: `${event.title} · 档案已封存，阴德 +${event.reward} 已入账。`,
        code: event.code,
        tone: 'success',
        duration: 5200
      });
      if (state.audio) state.audio.ping(1080, 0.045);
      if (state.globe) {
        state.globe.selectedId = state.selectedId;
      }
    });
  }

  /* ============================================================
     FILTERS / ACTIONS
  ============================================================ */
  function setStatusFilter(value) {
    state.statusFilter = value;
    renderFilters();
    renderHotspots();
  }

  function setLevelFilter(value) {
    state.levelFilter = value;
    renderFilters();
    renderHotspots();
  }

  function resetView() {
    setStatusFilter('all');
    setLevelFilter('all');
    if (state.globe) state.globe.resetView();
    dom.focusPill.hidden = true;
    pushLog('info', '全球监测视图已重置。');
  }

  function focusMajor() {
    closeModal(dom.briefingModal);
    selectEvent(MAJOR_ID, { fly: true, openPanel: false });
    dom.panelRight.scrollTop = 0;
  }

  /* ============================================================
     LIVE RUNTIME
  ============================================================ */
  function startRuntime() {
    clearAllTimers();
    state.runtimeOn = true;
    updateClock();
    updateDutyTime();
    addTimer(() => {
      updateClock();
      updateDutyTime();
    }, 1000, true);

    addTimer(() => {
      rotateAlert();
    }, 7200, true);

    addTimer(() => {
      state.online = clamp(state.online + randInt(-2, 3), BASE_ONLINE - 12, BASE_ONLINE + 16);
      renderStats();
    }, 9000, true);

    addTimer(tickMissions, 1350, true);
    addTimer(pushRandomLog, 5600, true);

    seedLogs();
    scheduleSpawn(true);
  }

  function stopRuntime() {
    state.runtimeOn = false;
    clearAllTimers();
    if (state.globe) state.globe.stop();
  }

  function updateClock() {
    const now = new Date();
    dom.clockTime.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
    dom.clockDate.textContent = `${now.getFullYear()}.${pad2(now.getMonth() + 1)}.${pad2(now.getDate())} / ${week}`;
  }

  function updateDutyTime() {
    state.dutySeconds += 1;
    const h = Math.floor(state.dutySeconds / 3600);
    const m = Math.floor((state.dutySeconds % 3600) / 60);
    const s = state.dutySeconds % 60;
    dom.dutyTime.textContent = `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }

  function rotateAlert() {
    if (state.screen !== 'app') return;
    if (!state.alerts.length) return;
    state.alertIndex = (state.alertIndex + 1) % state.alerts.length;
    dom.alertText.classList.add('is-fading');
    window.setTimeout(() => {
      dom.alertText.textContent = state.alerts[state.alertIndex];
      dom.alertText.classList.remove('is-fading');
    }, 240);
  }

  function scheduleSpawn(first) {
    const wait = first ? 26000 : rand(58000, 88000);
    addTimer(() => {
      if (state.screen !== 'app') return;
      spawnRandomEvent();
      scheduleSpawn(false);
    }, wait);
  }

  function spawnRandomEvent() {
    if (state.events.filter((e) => e.status !== 'sealed').length >= 30) return;
    const template = pick(RANDOM_TEMPLATES);
    const usedPlaces = new Set(state.events.map((event) => event.place));
    const available = SPARE_LOCATIONS.filter((loc) => !usedPlaces.has(loc.name));
    let lat;
    let lon;
    let place;
    let city;
    if (available.length) {
      const loc = pick(available);
      lat = loc.lat;
      lon = loc.lon;
      place = loc.name;
      city = loc.name.split(' · ')[0];
    } else if (state.globe && state.globe.randomLandPoint) {
      const point = state.globe.randomLandPoint();
      lat = point.lat;
      lon = point.lon;
      place = `未登记区域 · ${formatCoords(lat, lon)}`;
      city = '未登记区域';
    } else {
      lat = rand(-55, 65);
      lon = rand(-175, 175);
      place = `未登记区域 · ${formatCoords(lat, lon)}`;
      city = '未登记区域';
    }

    const roll = Math.random();
    const level = roll < 0.05 ? 'S' : roll < 0.25 ? 'A' : roll < 0.68 ? 'B' : 'C';
    const risk = level === 'S' ? 5 : level === 'A' ? 4 : level === 'B' ? 3 : 2;
    const reward = { S: 280, A: 160, B: 110, C: 65 }[level] + randInt(-10, 25);
    const now = new Date();
    const time = `09.28 / ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    state.eventSeq += 1;
    const code = `GHQ-0928-${level}${String(30 + state.eventSeq).padStart(2, '0')}`;
    const event = {
      id: code,
      code,
      title: template.title,
      level,
      city,
      place,
      lat,
      lon,
      time,
      type: template.type,
      spread: `半径 ${randInt(2, 30)} km`,
      risk,
      reward,
      status: 'pending',
      desc: template.desc,
      rule: template.rule,
      progress: 0,
      mission: false,
      phase: '',
      acceptedAt: 0,
      bornAt: performance.now(),
      isNew: true
    };
    state.events.push(event);
    state.spawnCount += 1;

    const alertLine = `[${level}] 新异常 · ${event.title} · ${event.place} · 监测网已自动建档`;
    state.alerts.unshift(alertLine);
    state.alerts = state.alerts.slice(0, 7);
    state.alertIndex = 0;
    dom.alertText.classList.add('is-fading');
    window.setTimeout(() => {
      dom.alertText.textContent = alertLine;
      dom.alertText.classList.remove('is-fading');
    }, 220);

    renderStats();
    renderThreat();
    renderHotspots();
    pushLog(level === 'S' || level === 'A' ? 'alert' : 'warn', `新异常事件：${event.title} · ${event.place} · 已生成红点标记`);
    toast({
      title: `新异常事件 · ${LEVEL_LABEL[level]}`,
      body: `${event.title}｜${event.place}｜危险等级 ${risk}/5`,
      code: code,
      tone: level === 'S' || level === 'A' ? 'alert' : 'warn',
      duration: 5600
    });
  }

  /* ============================================================
     LOGS / TOASTS
  ============================================================ */
  function pushLog(tone, text) {
    const line = document.createElement('div');
    line.className = 'log-line' + (tone === 'alert' ? ' is-alert' : tone === 'warn' ? ' is-warn' : '');
    const time = document.createElement('span');
    time.className = 'log-time';
    const now = new Date();
    time.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    const tag = document.createElement('span');
    tag.className = 'log-tag';
    tag.textContent = tone === 'alert' ? 'ALERT' : tone === 'warn' ? 'WARN' : 'INFO';
    const p = document.createElement('p');
    p.textContent = text;
    line.append(time, tag, p);
    dom.logStream.prepend(line);
    while (dom.logStream.childElementCount > 5) {
      dom.logStream.lastElementChild.remove();
    }
    dom.syncTime.textContent = time.textContent;
  }

  function seedLogs() {
    dom.logStream.replaceChildren();
    pushLog('info', '灵脉链路建立完成，全球监测节点同步率 100%。');
    pushLog('warn', '东海外海监测浮标 12/12 失联，S级认知污染扩散警报已发布。');
    pushLog('info', '驭鬼者001 灵契校验通过，权限等级：甲等。');
  }

  function pushRandomLog() {
    if (state.screen !== 'app') return;
    const template = pick(LOG_TEMPLATES);
    pushLog(template.tone, template.text());
  }

  function toast(options) {
    if (!dom.toastStack) return;
    const tone = options.tone || 'info';
    const el = document.createElement('div');
    el.className = 'toast' + (tone === 'alert' ? ' is-alert' : tone === 'warn' ? ' is-warn' : tone === 'success' ? '' : ' is-info');
    const top = document.createElement('div');
    top.className = 'toast-top';
    const title = document.createElement('span');
    title.className = 'toast-title';
    title.textContent = options.title || '';
    const code = document.createElement('span');
    code.className = 'toast-code';
    code.textContent = options.code || '';
    top.append(title, code);
    const body = document.createElement('p');
    body.className = 'toast-body';
    body.textContent = options.body || '';
    el.append(top, body);
    dom.toastStack.appendChild(el);
    while (dom.toastStack.childElementCount > 4) dom.toastStack.firstElementChild.remove();
    const ttl = options.duration || 4500;
    window.setTimeout(() => {
      el.classList.add('is-out');
      window.setTimeout(() => el.remove(), 320);
    }, ttl);
  }

  function clearToastStack() {
    if (dom.toastStack) dom.toastStack.replaceChildren();
  }

  /* ============================================================
     MODALS / DRAWERS / UTILITIES
  ============================================================ */
  function openModal(modal) {
    if (!modal) return;
    state.lastFocus = document.activeElement;
    state.modalOpen = modal;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    const primary = modal.querySelector('.btn-paper-dark, .btn-paper-red');
    const focusable = primary || modal.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
    if (focusable) window.setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 50);
  }

  function closeModal(modal = state.modalOpen) {
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    if (state.modalOpen === modal) state.modalOpen = null;
    if (state.lastFocus && document.contains(state.lastFocus)) {
      try { state.lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  function openDrawer(side) {
    if (window.innerWidth >= 1181) return;
    closeDrawers();
    const panel = side === 'left' ? dom.panelLeft : dom.panelRight;
    panel.classList.add('is-open');
    dom.drawerBackdrop.hidden = false;
    state.drawerOpen = true;
  }

  function closeDrawers() {
    dom.panelLeft.classList.remove('is-open');
    dom.panelRight.classList.remove('is-open');
    dom.drawerBackdrop.hidden = true;
    state.drawerOpen = false;
  }

  function bindDashboard() {
    if (bindDashboard.done) return;
    bindDashboard.done = true;

    dom.acceptBtn.addEventListener('click', acceptTask);

    dom.hotspotList.addEventListener('click', (event) => {
      const button = event.target.closest('.hotspot-item');
      if (!button) return;
      selectEvent(button.dataset.eventId, { fly: true, openPanel: true });
    });

    dom.missionList.addEventListener('click', (event) => {
      const button = event.target.closest('.mission-item');
      if (!button) return;
      selectEvent(button.dataset.eventId, { fly: true, openPanel: true });
    });

    $$('.chip[data-status-filter]').forEach((chip) => {
      chip.addEventListener('click', () => setStatusFilter(chip.dataset.statusFilter));
    });
    $$('.chip[data-level-filter]').forEach((chip) => {
      chip.addEventListener('click', () => setLevelFilter(chip.dataset.levelFilter));
    });

    $('#hotspot-reset').addEventListener('click', resetView);
    $('#zoom-in').addEventListener('click', () => state.globe && state.globe.zoomBy(0.78));
    $('#zoom-out').addEventListener('click', () => state.globe && state.globe.zoomBy(1.28));
    $('#zoom-reset').addEventListener('click', resetView);
    $('#focus-back').addEventListener('click', resetView);

    $('#btn-drawer-left').addEventListener('click', () => openDrawer('left'));
    $('#btn-drawer-right').addEventListener('click', () => openDrawer('right'));
    dom.drawerBackdrop.addEventListener('click', closeDrawers);
    $$('[data-close-panel]').forEach((btn) => btn.addEventListener('click', closeDrawers));

    $('#logout-btn').addEventListener('click', () => openModal(dom.logoutModal));
    $('#logout-confirm').addEventListener('click', logout);
    $('#briefing-open').addEventListener('click', focusMajor);

    $$('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.closest('.modal')));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (state.modalOpen) {
          closeModal();
          event.preventDefault();
          return;
        }
        if (state.drawerOpen) {
          closeDrawers();
          return;
        }
        if (state.screen === 'app' && state.globe) {
          resetView();
        }
        return;
      }
      if (state.modalOpen && event.key === 'Tab') {
        const modal = state.modalOpen;
        const focusable = $$('button, [href], input, [tabindex]:not([tabindex="-1"])', modal).filter((el) => !el.hidden && el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= 1181) closeDrawers();
    });

    $('#fullscreen-btn').addEventListener('click', toggleFullscreen);
    $('#sound-btn').addEventListener('click', toggleSound);

    // 点击遮罩关闭 modal
    $$('.modal .modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', () => closeModal(backdrop.closest('.modal')));
    });

    // 卡片关闭按钮
    $$('.paper-close').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.closest('.modal')));
    });
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (e) {
      toast({ title: '全屏不可用', body: '当前浏览器或嵌入环境禁止全屏操作。', tone: 'warn', code: 'UI' });
    }
  }

  function toggleSound() {
    if (!state.audio) {
      if (!window.AmbientAudio) return;
      state.audio = new window.AmbientAudio();
    }
    if (state.soundOn) {
      state.audio.stop();
      state.soundOn = false;
      dom.soundBtn.setAttribute('aria-pressed', 'false');
      dom.soundBtn.setAttribute('aria-label', '开启环境音');
      dom.soundUse.setAttribute('href', '#i-sound-off');
      toast({ title: '环境灵场已关闭', body: '总部内网恢复静默。', tone: 'info', code: 'AUDIO OFF', duration: 2800 });
    } else {
      const ok = state.audio.start();
      if (ok) {
        state.soundOn = true;
        dom.soundBtn.setAttribute('aria-pressed', 'true');
        dom.soundBtn.setAttribute('aria-label', '关闭环境音');
        dom.soundUse.setAttribute('href', '#i-sound-on');
        toast({ title: '环境灵场已开启', body: '耳机音量建议低于 40%。灵脉底噪已接入。', tone: 'info', code: 'AUDIO ON', duration: 3200 });
      } else {
        state.soundOn = false;
        dom.soundBtn.setAttribute('aria-pressed', 'false');
        dom.soundUse.setAttribute('href', '#i-sound-off');
        toast({ title: '音频设备不可用', body: '当前浏览器无法启动 WebAudio 环境灵场。', tone: 'warn', code: 'AUDIO ERR', duration: 3200 });
      }
    }
  }

  function logout() {
    closeModal(dom.logoutModal);
    if (state.audio && state.soundOn) {
      state.audio.stop();
      state.soundOn = false;
      dom.soundBtn.setAttribute('aria-pressed', 'false');
      dom.soundUse.setAttribute('href', '#i-sound-off');
    }
    stopRuntime();
    clearToastStack();
    closeDrawers();
    if (state.globe) state.globe.stop();
    dom.loginForm.reset();
    dom.accountInput.value = ACCOUNT;
    dom.passwordInput.value = '';
    dom.passwordInput.type = 'password';
    dom.eyeUse.setAttribute('href', '#i-eye');
    dom.togglePassword.setAttribute('aria-pressed', 'false');
    dom.loginError.textContent = '';
    dom.loginError.classList.remove('is-ok');
    dom.loginBtn.disabled = false;
    dom.loginBtn.classList.remove('is-loading');
    dom.loginCard.classList.remove('is-granted');
    dom.accountInput.disabled = false;
    dom.passwordInput.disabled = false;
    dom.loginHint.hidden = true;
    setScreen('login');
  }

  /* ============================================================
     FORMATTERS
  ============================================================ */
  function formatCoords(lat, lon) {
    return `${lat >= 0 ? 'N' : 'S'}${Math.abs(lat).toFixed(2)}° / ${lon >= 0 ? 'E' : 'W'}${Math.abs(lon).toFixed(2)}°`;
  }

  function formatDM(lat, lon) {
    const latDir = lat >= 0 ? 'N' : 'S';
    const lonDir = lon >= 0 ? 'E' : 'W';
    const absLat = Math.abs(lat);
    const absLon = Math.abs(lon);
    const latD = Math.floor(absLat);
    const latM = Math.floor((absLat - latD) * 60);
    const lonD = Math.floor(absLon);
    const lonM = Math.floor((absLon - lonD) * 60);
    return `${latDir} ${pad2(latD)}°${pad2(latM)}′ / ${lonDir} ${pad2(lonD)}°${pad2(lonM)}′`;
  }

  /* ============================================================
     LOGIN BACKGROUND RAIN
  ============================================================ */
  class LoginRain {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.running = false;
      this.raf = null;
      this.columns = [];
      this.glyphs = '01灵鬼契规则门禁档案厉鬼复苏封印观察节点总部密钥'.split('');
      this.resize = this.resize.bind(this);
      window.addEventListener('resize', this.resize);
      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.canvas.style.width = this.w + 'px';
      this.canvas.style.height = this.h + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.columns = Array.from({ length: Math.ceil(this.w / 42) }, (_, i) => ({
        x: i * 42 + rand(4, 30),
        y: rand(-this.h, 0),
        speed: rand(12, 34),
        glyph: pick(this.glyphs),
        alpha: rand(0.06, 0.24),
        size: rand(9, 16)
      }));
    }

    start() {
      if (this.running || reducedMotion) return;
      this.running = true;
      this.last = performance.now();
      this.loop = (now) => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(this.loop);
        const dt = Math.min(60, now - this.last);
        this.last = now;
        this.draw(dt);
      };
      this.raf = requestAnimationFrame(this.loop);
    }

    stop() {
      this.running = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = null;
      if (this.ctx) this.ctx.clearRect(0, 0, this.w || 0, this.h || 0);
    }

    draw(dt) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.font = '11px "Consolas", "Courier New", monospace';
      this.columns.forEach((col) => {
        col.y += col.speed * (dt / 1000);
        if (col.y > this.h + 40) {
          col.y = rand(-120, -10);
          col.glyph = pick(this.glyphs);
          col.alpha = rand(0.05, 0.2);
        }
        ctx.fillStyle = `rgba(103, 235, 162, ${col.alpha})`;
        ctx.fillText(col.glyph, col.x, col.y);
        if (Math.random() < 0.12) col.glyph = pick(this.glyphs);
        ctx.fillStyle = `rgba(103, 235, 162, ${col.alpha * 0.35})`;
        ctx.fillText(pick(this.glyphs), col.x, col.y - 13);
      });
    }
  }

  function startRain() {
    if (!state.rain) state.rain = new LoginRain($('#login-rain'));
    state.rain.start();
  }

  function stopRain() {
    if (state.rain) state.rain.stop();
  }

  /* ============================================================
     INIT
  ============================================================ */
  function init() {
    seedState();
    bindLogin();
    startCorruption();
    bindDashboard();
    state.rain = new LoginRain($('#login-rain'));
    if (dom.briefingModal) {
      // 预置焦点元素供后续打开
      dom.briefingModal.setAttribute('aria-hidden', 'true');
    }
    if (dom.logoutModal) dom.logoutModal.setAttribute('aria-hidden', 'true');
    document.body.dataset.screen = 'error';
    updateClockForError();
    window.setInterval(updateClockForError, 30000);

  }

  function updateClockForError() {
    // 错误页没有时钟，但保持一个轻量时间源，登录后由 runtime 接管
  }

  /* ============================================================
     GLOBE ENGINE & AUDIO — injected below
  ============================================================ */
/* ============================================================
   GHOST GLOBE — offline 3D dot-matrix earth (Canvas 2D)
   ============================================================ */
const REGION_LABELS = [
  { name: '华 北', lat: 39.5, lon: 114.5 }, { name: '华 东', lat: 31.5, lon: 118.5 },
  { name: '华 南', lat: 23.0, lon: 112.5 }, { name: '东 北', lat: 45.0, lon: 125.0 },
  { name: '青藏高原', lat: 33.0, lon: 88.0 }, { name: '蒙 古', lat: 46.5, lon: 104.0 },
  { name: '朝鲜半岛', lat: 39.0, lon: 127.2 }, { name: '日 本', lat: 37.5, lon: 138.5 },
  { name: '琉球群岛', lat: 26.0, lon: 128.0 }, { name: '台湾海峡', lat: 24.2, lon: 119.7 },
  { name: '东 海', lat: 28.0, lon: 125.0 }, { name: '黄 海', lat: 35.5, lon: 123.0 },
  { name: '日 本 海', lat: 40.0, lon: 135.0 }, { name: '西伯利亚', lat: 62.0, lon: 100.0 },
  { name: '中南半岛', lat: 16.0, lon: 105.0 }, { name: '马来群岛', lat: 0.0, lon: 112.0 },
  { name: '印 度', lat: 22.0, lon: 79.0 }, { name: '孟加拉湾', lat: 15.0, lon: 88.0 },
  { name: '阿拉伯海', lat: 15.0, lon: 64.0 }, { name: '中 东', lat: 30.0, lon: 45.0 },
  { name: '欧 洲', lat: 50.0, lon: 15.0 }, { name: '非 洲', lat: 5.0, lon: 20.0 },
  { name: '北 美', lat: 40.0, lon: -100.0 }, { name: '南 美', lat: -15.0, lon: -60.0 },
  { name: '澳 洲', lat: -25.0, lon: 135.0 }, { name: '太平洋', lat: 20.0, lon: -160.0 },
  { name: '大西洋', lat: 20.0, lon: -35.0 }, { name: '印度洋', lat: -20.0, lon: 75.0 }
];
const TAU = Math.PI * 2;
const GLOBE_BASE_DIST = 3.2;
const GLOBE_MIN_DIST = 1.22;
const GLOBE_MAX_DIST = 4.6;
const HOME_YAW = 2.02;
const HOME_PITCH = 0.28;

function latLonToVec(lat, lon) {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  const cp = Math.cos(phi);
  return [cp * Math.sin(lambda), Math.sin(phi), cp * Math.cos(lambda)];
}

function rotateVec(v, yaw, pitch) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v[0] * cy - v[2] * sy;
  const z1 = v[0] * sy + v[2] * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return [x1, v[1] * cp - z1 * sp, v[1] * sp + z1 * cp];
}

function shortestAngle(angle) {
  return ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
}

function decodeLandMask(base64) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        resolve({
          data: ctx.getImageData(0, 0, canvas.width, canvas.height).data,
          w: canvas.width,
          h: canvas.height
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('land mask decode failed'));
    img.src = 'data:image/png;base64,' + base64;
  });
}

class GhostGlobe {
  constructor(opts) {
    this.canvas = opts.canvas;
    this.stage = opts.stage;
    this.ctx = this.canvas.getContext('2d');
    this.maskB64 = opts.mask;
    this.cityLabels = opts.cityLabels || [];
    this.regionLabels = REGION_LABELS;
    this.getEvents = opts.getEvents || (() => []);
    this.onSelect = opts.onSelect || (() => {});
    this.onCamera = opts.onCamera || (() => {});
    this.onReady = opts.onReady || (() => {});
    this.tooltip = document.getElementById('globe-tip');

    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.posR = 200;
    this.focal = 600;
    this.baseDist = GLOBE_BASE_DIST;
    this.minDist = GLOBE_MIN_DIST;
    this.maxDist = GLOBE_MAX_DIST;

    this.yaw = HOME_YAW;
    this.pitch = HOME_PITCH;
    this.dist = 4.7;
    this.targetDist = GLOBE_BASE_DIST;
    this.anim = null;
    this.velYaw = 0;
    this.velPitch = 0;
    this.autoRotate = false;

    this.ready = false;
    this.running = false;
    this.wantRunning = false;
    this.raf = null;
    this.lastTime = 0;
    this.lastHud = 0;

    this.mask = null;
    this.inland = null;
    this.coast = null;
    this.gridLines = [];
    this.fineGridLines = [];
    this.stars = [];
    this.binsIn = [[], [], [], []];
    this.binsCoast = [[], [], [], []];
    this.screenMarkers = [];
    this.labelRects = [];

    this.pointers = new Map();
    this.dragging = false;
    this.pinched = false;
    this.pinchStart = 0;
    this.pinchDist = 0;
    this.moved = 0;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;

    this.hoverId = null;
    this.selectedId = null;
    this.markerGlow = null;
    this.bgCanvas = null;
    this.bgCtx = null;
    this.staticKey = '';

    this.buildStars();
    this.buildGrid();
    this.bind();
    this.resize();
    this.load();
  }

  /* ---------- setup ---------- */
  async load() {
    try {
      this.mask = await decodeLandMask(this.maskB64);
      this.buildPoints();
      this.buildSprites();
      this.ready = true;
      this.resize();
      this.onReady();
      if (this.wantRunning) this.start();
    } catch (err) {
      console.error('[GHQ] Globe data decode failed:', err);
      const loading = document.getElementById('stage-loading');
      if (loading) {
        loading.innerHTML = '<b>监测数据解码失败</b><em>请刷新页面重新接入 G.H.Q. 监测网</em>';
      }
    }
  }

  buildStars() {
    this.stars = [];
    for (let i = 0; i < 150; i += 1) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        size: rand(0.4, 1.7),
        a: rand(0.05, 0.4),
        tw: rand(0.0002, 0.0011),
        ph: rand(0, TAU),
        cross: Math.random() < 0.06
      });
    }
  }

  buildGrid() {
    this.gridLines = [];
    [-60, -30, 0, 30, 60].forEach((lat) => {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 4) pts.push(latLonToVec(lat, lon));
      this.gridLines.push({ pts, major: lat === 0 });
    });
    for (let lon = -150; lon <= 180; lon += 30) {
      const pts = [];
      for (let lat = -84; lat <= 84; lat += 4) pts.push(latLonToVec(lat, lon));
      this.gridLines.push({ pts, major: false });
    }

    this.fineGridLines = [];
    for (let lat = -80; lat <= 80; lat += 10) {
      if (lat % 30 === 0) continue;
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 3) pts.push(latLonToVec(lat, lon));
      this.fineGridLines.push(pts);
    }
    for (let lon = -170; lon <= 180; lon += 10) {
      if (((lon % 30) + 30) % 30 === 0) continue;
      const pts = [];
      for (let lat = -80; lat <= 80; lat += 3) pts.push(latLonToVec(lat, lon));
      this.fineGridLines.push(pts);
    }
  }

  buildPoints() {
    const mask = this.mask;
    const W = mask.w;
    const H = mask.h;
    const data = mask.data;

    const sample = (lat, lon) => {
      let x = Math.floor(((lon + 180 + 360) % 360) / 360 * W);
      if (x >= W) x = W - 1;
      const y = clamp(Math.floor((90 - lat) / 180 * H), 0, H - 1);
      return data[(y * W + x) * 4] > 90;
    };

    const total = 72000;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const inland = [];
    const coast = [];

    for (let i = 0; i < total; i += 1) {
      const y = 1 - ((i + 0.5) * 2) / total;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * golden;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const lat = Math.asin(clamp(y, -1, 1)) / DEG;
      const lon = Math.atan2(x, z) / DEG;
      if (!sample(lat, lon)) continue;
      const isCoast =
        !sample(lat + 0.6, lon) ||
        !sample(lat - 0.6, lon) ||
        !sample(lat, lon + 0.6) ||
        !sample(lat, lon - 0.6);
      if (isCoast) {
        coast.push(x, y, z);
      } else {
        inland.push(x, y, z);
      }
    }

    this.inland = new Float32Array(inland);
    this.coast = new Float32Array(coast);
    this.landTotal = (inland.length + coast.length) / 3;
  }

  buildSprites() {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 155, 160, 0.95)');
    grad.addColorStop(0.18, 'rgba(255, 84, 98, 0.72)');
    grad.addColorStop(0.45, 'rgba(224, 60, 74, 0.24)');
    grad.addColorStop(1, 'rgba(224, 60, 74, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    this.markerGlow = c;
  }

  /* ---------- lifecycle ---------- */
  start() {
    this.wantRunning = true;
    if (!this.ready || this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame((now) => this.tick(now));
  }

  stop() {
    this.wantRunning = false;
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  resume() {
    this.start();
  }

  resetView(animate = true) {
    this.selectedId = null;
    this.hoverId = null;
    this.hideTooltip();
    this.autoRotate = false;
    this.velYaw = 0;
    this.velPitch = 0;
    if (animate === false) {
      this.yaw = HOME_YAW;
      this.pitch = HOME_PITCH;
      this.dist = this.baseDist;
      this.targetDist = this.baseDist;
      this.anim = null;
      return;
    }
    this.anim = {
      yaw: this.yaw + shortestAngle(HOME_YAW - this.yaw),
      pitch: HOME_PITCH,
      dist: this.baseDist
    };
    this.targetDist = this.baseDist;
  }

  focusOn(event) {
    if (!event) return;
    this.autoRotate = false;
    this.velYaw = 0;
    this.velPitch = 0;
    this.selectedId = event.id;
    this.hideTooltip();
    const targetYaw = event.lon * DEG;
    const targetPitch = clamp(event.lat * DEG, -1.15, 1.15);
    const targetDist = clamp(Math.min(this.targetDist, 2.02), this.minDist, this.maxDist);
    this.anim = {
      yaw: this.yaw + shortestAngle(targetYaw - this.yaw),
      pitch: targetPitch,
      dist: targetDist
    };
    this.targetDist = targetDist;
  }

  zoomBy(factor) {
    this.autoRotate = false;
    this.anim = null;
    this.targetDist = clamp(this.targetDist * factor, this.minDist, this.maxDist);
    this.hideTooltip();
  }

  randomLandPoint() {
    if (!this.mask) return { lat: rand(-45, 60), lon: rand(-170, 170) };
    const W = this.mask.w;
    const H = this.mask.h;
    const data = this.mask.data;
    for (let i = 0; i < 120; i += 1) {
      const lat = Math.asin(rand(-0.92, 0.95)) / DEG;
      const lon = rand(-180, 180);
      let x = Math.floor(((lon + 180 + 360) % 360) / 360 * W);
      if (x >= W) x = W - 1;
      const y = clamp(Math.floor((90 - lat) / 180 * H), 0, H - 1);
      if (data[(y * W + x) * 4] > 90) return { lat, lon };
    }
    return { lat: rand(-30, 55), lon: rand(-160, 160) };
  }

  /* ---------- sizing ---------- */
  resize() {
    if (!this.stage) return;
    const rect = this.stage.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.max(1, Math.floor(w * dpr));
    const pxH = Math.max(1, Math.floor(h * dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const portrait = h > w * 1.12;
    this.posR = portrait ? Math.min(w * 0.44, h * 0.32) : Math.min(w, h) * 0.36;
    this.focal = this.posR * Math.sqrt(this.baseDist * this.baseDist - 1);
  }

  /* ---------- camera ---------- */
  update(now) {
    const dt = Math.min(64, this.lastTime ? now - this.lastTime : 16);
    this.lastTime = now;

    if (this.anim) {
      const k = 1 - Math.exp(-dt / 190);
      this.yaw = lerp(this.yaw, this.anim.yaw, k);
      this.pitch = lerp(this.pitch, this.anim.pitch, k);
      this.dist = lerp(this.dist, this.anim.dist, k);
      if (
        Math.abs(this.anim.yaw - this.yaw) < 0.0015 &&
        Math.abs(this.anim.pitch - this.pitch) < 0.0015 &&
        Math.abs(this.anim.dist - this.dist) < 0.003
      ) {
        this.yaw = this.anim.yaw;
        this.pitch = this.anim.pitch;
        this.dist = this.anim.dist;
        this.targetDist = this.anim.dist;
        this.anim = null;
      }
    } else {
      const k = 1 - Math.exp(-dt / 150);
      this.dist = lerp(this.dist, this.targetDist, k);
      if (!this.dragging && (Math.abs(this.velYaw) > 0.00001 || Math.abs(this.velPitch) > 0.00001)) {
        this.yaw += this.velYaw * dt;
        this.pitch += this.velPitch * dt;
        const friction = Math.exp(-dt / 320);
        this.velYaw *= friction;
        this.velPitch *= friction;
      } else if (!this.dragging && this.autoRotate) {
        this.yaw += dt * 0.000014;
      }
    }

    this.pitch = clamp(this.pitch, -1.32, 1.32);

    if (now - this.lastHud > 110) {
      this.lastHud = now;
      const lat = this.pitch / DEG;
      const lon = ((this.yaw / DEG) % 360 + 540) % 360 - 180;
      this.onCamera({
        lat,
        lon,
        zoom: this.baseDist / this.dist,
        dist: this.dist
      });
    }
  }

  screenRadius() {
    const d = this.dist;
    return this.focal / Math.sqrt(Math.max(0.001, d * d - 1));
  }

  /* ---------- render ---------- */
  tick(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame((t) => this.tick(t));
    this.update(now);
    this.draw(now);
  }

  draw(now) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;

    this.drawStars(now);

    const cx = w / 2;
    const cy = h / 2;
    const dist = this.dist;
    const focal = this.focal;
    const Rs = this.screenRadius();
    const threshold = 1 / dist;

    const cyaw = Math.cos(this.yaw);
    const syaw = Math.sin(this.yaw);
    const cpit = Math.cos(this.pitch);
    const spit = Math.sin(this.pitch);
    const project = (v) => {
      const x1 = v[0] * cyaw - v[2] * syaw;
      const z1 = v[0] * syaw + v[2] * cyaw;
      const y1 = v[1] * cpit - z1 * spit;
      const z2 = v[1] * spit + z1 * cpit;
      if (z2 <= threshold) return null;
      const k = focal / (dist - z2);
      return { x: cx + x1 * k, y: cy - y1 * k, z: z2, k };
    };

    // 静态图层缓存：球体、网格与陆地星点仅在相机变化时重绘，
    // 平时只重绘波纹、红点与标签，保证交互和动画流畅。
    const moving =
      (this.dragging && this.dragMoved) ||
      !!this.anim ||
      Math.abs(this.velYaw) > 0.00001 ||
      Math.abs(this.velPitch) > 0.00001 ||
      Math.abs(this.targetDist - this.dist) > 0.003;
    const skip = moving ? 2 : 1;
    const staticKey = [this.yaw.toFixed(4), this.pitch.toFixed(4), this.dist.toFixed(4), w, h, this.dpr, skip].join('|');
    this.initStaticLayer();
    if (this.staticKey !== staticKey) {
      this.renderStaticLayer(staticKey, { cyaw, syaw, cpit, spit, focal, dist, cx, cy, threshold }, project, Rs, skip);
    }
    ctx.drawImage(this.bgCanvas, 0, 0, w, h);

    const markers = this.collectMarkers(project, threshold);
    this.screenMarkers = markers;
    this.drawRipples(ctx, markers, now, project, threshold);
    this.drawMarkerDots(ctx, markers, now);
    this.labelRects = [];
    this.drawRegionLabels(ctx, project);
    this.drawCityLabels(ctx, project, threshold);
    this.drawEventLabels(ctx, markers);
    this.drawRim(ctx, cx, cy, Rs);
    this.drawOrbit(ctx, cx, cy, Rs, now);

    // 若悬浮目标已经消失，收起 tooltip
    if (this.hoverId && !markers.some((m) => m.id === this.hoverId && m.visible)) {
      this.hideTooltip();
    } else if (this.hoverId && this.tooltip && !this.tooltip.hidden) {
      const still = markers.find((m) => m.id === this.hoverId && m.visible);
      if (still) this.positionTooltip(still.x, still.y);
    }
  }

  initStaticLayer() {
    const pxW = this.canvas.width;
    const pxH = this.canvas.height;
    if (!this.bgCanvas || this.bgCanvas.width !== pxW || this.bgCanvas.height !== pxH) {
      this.bgCanvas = document.createElement('canvas');
      this.bgCanvas.width = pxW;
      this.bgCanvas.height = pxH;
      this.bgCtx = this.bgCanvas.getContext('2d');
      this.staticKey = '';
    }
  }

  renderStaticLayer(key, cam, project, Rs, skip) {
    const bg = this.bgCtx;
    if (!bg) return;
    bg.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    bg.clearRect(0, 0, this.w, this.h);
    const previous = this.ctx;
    this.ctx = bg;
    try {
      this.drawAtmosphere(cam.cx, cam.cy, Rs);
      this.drawSphereBase(cam.cx, cam.cy, Rs);
    } finally {
      this.ctx = previous;
    }
    this.drawGraticule(bg, project, cam.threshold);
    this.drawFineGrid(bg, project);
    this.drawLand(bg, cam, skip);
    this.drawShade(bg, cam.cx, cam.cy, Rs);
    this.staticKey = key;
  }

  drawStars(now) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    for (const star of this.stars) {
      const alpha = star.a * (0.62 + 0.38 * Math.sin(now * star.tw + star.ph));
      const x = star.x * w;
      const y = star.y * h;
      if (alpha <= 0.015) continue;
      ctx.fillStyle = `rgba(166, 236, 196, ${alpha.toFixed(3)})`;
      ctx.fillRect(x, y, star.size, star.size);
      if (star.cross && star.size > 1.1) {
        ctx.strokeStyle = `rgba(190, 255, 216, ${(alpha * 0.5).toFixed(3)})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(x - 3, y + star.size / 2);
        ctx.lineTo(x + 4, y + star.size / 2);
        ctx.moveTo(x + star.size / 2, y - 3);
        ctx.lineTo(x + star.size / 2, y + 4);
        ctx.stroke();
      }
    }
  }

  drawAtmosphere(cx, cy, Rs) {
    const ctx = this.ctx;
    if (!isFinite(Rs) || Rs <= 0) return;
    const glowR = Math.min(Rs * 1.3, Math.max(this.w, this.h) * 2.2);
    const innerR = Math.min(Math.max(1, Rs * 0.82), glowR * 0.78);
    const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, glowR);
    g.addColorStop(0, 'rgba(58, 204, 128, 0)');
    g.addColorStop(0.55, 'rgba(64, 215, 135, 0.09)');
    g.addColorStop(0.82, 'rgba(105, 244, 167, 0.16)');
    g.addColorStop(1, 'rgba(58, 180, 116, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, TAU);
    ctx.fill();
  }

  drawSphereBase(cx, cy, Rs) {
    const ctx = this.ctx;
    if (!isFinite(Rs) || Rs <= 0) return;
    const g = ctx.createRadialGradient(
      cx - Rs * 0.34, cy - Rs * 0.4, Math.max(1, Rs * 0.05),
      cx, cy, Rs
    );
    g.addColorStop(0, 'rgba(23, 78, 49, 0.58)');
    g.addColorStop(0.5, 'rgba(9, 38, 23, 0.9)');
    g.addColorStop(0.86, 'rgba(3, 17, 10, 0.97)');
    g.addColorStop(1, 'rgba(1, 8, 5, 0.99)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, Rs, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(123, 246, 178, 0.14)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, Rs, 0, TAU);
    ctx.stroke();
  }

  drawGraticule(ctx, project, threshold) {
    ctx.strokeStyle = 'rgba(94, 216, 151, 0.085)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (const line of this.gridLines) {
      let started = false;
      for (const v of line.pts) {
        const p = project(v);
        if (!p) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
    }
    ctx.stroke();

    // 赤道稍亮
    ctx.strokeStyle = 'rgba(118, 233, 168, 0.13)';
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 3) {
      const p = project(latLonToVec(0, lon));
      if (!p) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
  }

  drawLand(ctx, cam, skip = 1) {
    const { cyaw, syaw, cpit, spit, focal, dist, cx, cy, threshold } = cam;
    const w = this.w;
    const h = this.h;
    const binsIn = this.binsIn;
    const binsCoast = this.binsCoast;
    for (let i = 0; i < 4; i += 1) {
      binsIn[i].length = 0;
      binsCoast[i].length = 0;
    }

    const projectInto = (arr, x, y, z) => {
      const x1 = x * cyaw - z * syaw;
      const z1 = x * syaw + z * cyaw;
      const y1 = y * cpit - z1 * spit;
      const z2 = y * spit + z1 * cpit;
      if (z2 <= threshold) return;
      const k = focal / (dist - z2);
      const sx = cx + x1 * k;
      const sy = cy - y1 * k;
      if (sx < -22 || sx > w + 22 || sy < -22 || sy > h + 22) return;
      const t = (z2 - threshold) / (1 - threshold);
      const bin = t < 0.28 ? 0 : t < 0.55 ? 1 : t < 0.8 ? 2 : 3;
      arr[bin].push(sx, sy);
    };

    const inland = this.inland;
    const coast = this.coast;
    const step = 3 * (skip > 1 ? 2 : 1);
    for (let i = 0; i < inland.length; i += step) {
      projectInto(binsIn, inland[i], inland[i + 1], inland[i + 2]);
    }
    for (let i = 0; i < coast.length; i += step) {
      projectInto(binsCoast, coast[i], coast[i + 1], coast[i + 2]);
    }

    const zoomScale = clamp(1 + (this.baseDist - dist) * 0.82, 1, 2.75);
    const inlandSize = 1.18 * zoomScale;
    const coastSize = 1.78 * zoomScale;

    const inColors = [
      'rgba(44, 109, 75, 0.24)',
      'rgba(61, 151, 101, 0.39)',
      'rgba(91, 199, 134, 0.58)',
      'rgba(145, 242, 180, 0.82)'
    ];
    const coastColors = [
      'rgba(58, 142, 99, 0.32)',
      'rgba(91, 193, 134, 0.52)',
      'rgba(143, 235, 178, 0.72)',
      'rgba(202, 255, 226, 0.94)'
    ];

    for (let b = 0; b < 4; b += 1) {
      const arr = binsIn[b];
      if (!arr.length) continue;
      ctx.fillStyle = inColors[b];
      for (let i = 0; i < arr.length; i += 2) {
        ctx.fillRect(arr[i] - inlandSize / 2, arr[i + 1] - inlandSize / 2, inlandSize, inlandSize);
      }
    }
    for (let b = 0; b < 4; b += 1) {
      const arr = binsCoast[b];
      if (!arr.length) continue;
      ctx.fillStyle = coastColors[b];
      for (let i = 0; i < arr.length; i += 2) {
        ctx.fillRect(arr[i] - coastSize / 2, arr[i + 1] - coastSize / 2, coastSize, coastSize);
      }
    }
  }

  drawFineGrid(ctx, project) {
    if (this.dist > 2.9) return;
    const alpha = clamp((2.9 - this.dist) / 1.2, 0, 1) * 0.06;
    if (alpha < 0.004) return;
    ctx.strokeStyle = `rgba(112, 221, 163, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (const line of this.fineGridLines) {
      let started = false;
      for (const v of line) {
        const p = project(v);
        if (!p) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
    }
    ctx.stroke();
  }

  drawRegionLabels(ctx, project) {
    if (this.dist > 2.55) return;
    const alpha = clamp((2.55 - this.dist) / 1.0, 0, 1) * 0.3;
    if (alpha < 0.02) return;
    ctx.save();
    ctx.font = '10px "Songti SC", "STSong", "SimSun", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rects = this.labelRects;
    for (const region of this.regionLabels) {
      const p = project(latLonToVec(region.lat, region.lon));
      if (!p) continue;
      if (p.x < 44 || p.x > this.w - 44 || p.y < 46 || p.y > this.h - 26) continue;
      const tw = ctx.measureText(region.name).width;
      const rect = { x: p.x - tw / 2 - 3, y: p.y - 7, w: tw + 6, h: 15 };
      if (rects.some((r) => overlap(r, rect))) continue;
      rects.push(rect);
      ctx.fillStyle = `rgba(132, 212, 170, ${alpha.toFixed(3)})`;
      ctx.fillText(region.name, p.x, p.y);
    }
    ctx.restore();
  }

  drawShade(ctx, cx, cy, Rs) {
    if (!isFinite(Rs) || Rs <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Rs, 0, TAU);
    ctx.clip();
    const g = ctx.createRadialGradient(
      cx - Rs * 0.36, cy - Rs * 0.42, Math.max(1, Rs * 0.1),
      cx, cy, Rs * 1.04
    );
    g.addColorStop(0, 'rgba(255, 255, 255, 0.015)');
    g.addColorStop(0.52, 'rgba(0, 0, 0, 0.02)');
    g.addColorStop(0.78, 'rgba(0, 6, 3, 0.18)');
    g.addColorStop(1, 'rgba(0, 4, 2, 0.64)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  vecForEvent(event) {
    if (!event._gvec) event._gvec = latLonToVec(event.lat, event.lon);
    return event._gvec;
  }

  collectMarkers(project, threshold) {
    const events = this.getEvents();
    const list = [];
    for (const event of events) {
      const v = this.vecForEvent(event);
      const p = project(v);
      if (!p) continue;
      if (p.x < -50 || p.x > this.w + 50 || p.y < -50 || p.y > this.h + 50) continue;
      const isMajor = event.id === MAJOR_ID;
      const isSelected = event.id === this.selectedId;
      list.push({
        id: event.id,
        event,
        x: p.x,
        y: p.y,
        z: p.z,
        visible: true,
        radius: ((isMajor ? 3.1 : 2.1) + (event.level === 'S' ? 0.7 : 0)) * clamp(1 + (this.baseDist - this.dist) * 0.16, 1, 1.7),
        selected: isSelected,
        major: isMajor
      });
    }
    list.sort((a, b) => a.z - b.z);
    return list;
  }

  drawRipples(ctx, markers, now, project, threshold) {
    for (const marker of markers) {
      const event = marker.event;
      if (event.status === 'sealed') continue;
      const c = this.vecForEvent(event);
      const ref = Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let u = [
        c[1] * ref[2] - c[2] * ref[1],
        c[2] * ref[0] - c[0] * ref[2],
        c[0] * ref[1] - c[1] * ref[0]
      ];
      const ul = Math.hypot(u[0], u[1], u[2]) || 1;
      u = [u[0] / ul, u[1] / ul, u[2] / ul];
      const v = [
        c[1] * u[2] - c[2] * u[1],
        c[2] * u[0] - c[0] * u[2],
        c[0] * u[1] - c[1] * u[0]
      ];
      const seed = ((event.code.charCodeAt(event.code.length - 1) * 37) % 1000) / 1000;
      const rings = event.level === 'S' ? 2 : 1;
      for (let r = 0; r < rings; r += 1) {
        const prog = ((now / 4800 + seed + r * 0.5) % 1);
        const base = event.level === 'S' ? 1.4 : 1.0;
        const spread = event.level === 'S' ? 5.8 : 4.2;
        const angle = (base + prog * spread) * DEG;
        const alpha = (1 - prog) * (event.level === 'S' ? 0.48 : 0.32);
        if (alpha < 0.01) continue;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        ctx.beginPath();
        let started = false;
        const steps = 40;
        for (let s = 0; s <= steps; s += 1) {
          const phi = (s / steps) * TAU;
          const cp = Math.cos(phi);
          const sp = Math.sin(phi);
          const point = [
            c[0] * cosA + (u[0] * cp + v[0] * sp) * sinA,
            c[1] * cosA + (u[1] * cp + v[1] * sp) * sinA,
            c[2] * cosA + (u[2] * cp + v[2] * sp) * sinA
          ];
          const p = project(point);
          if (!p) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        ctx.strokeStyle = `rgba(255, 89, 103, ${alpha.toFixed(3)})`;
        ctx.lineWidth = event.level === 'S' ? 1.15 : 0.8;
        ctx.stroke();
      }

      // 屏幕空间扩散波纹：让红点拥有清晰可见的「波纹散开」效果
      const screenPhase = (now / 2700 + seed * 0.73) % 1;
      const screenCount = event.level === 'S' ? 2 : 1;
      for (let sr = 0; sr < screenCount; sr += 1) {
        const sp = (screenPhase + sr * 0.5) % 1;
        const radius = 8 + sp * (event.level === 'S' ? 40 : 28);
        const alpha = (1 - sp) * (event.level === 'S' ? 0.42 : 0.27);
        ctx.strokeStyle = `rgba(255, 94, 106, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(marker.x, marker.y, radius, 0, TAU);
        ctx.stroke();
      }

      // 新事件爆发环
      if (event.bornAt && now - event.bornAt < 2800) {
        const p = (now - event.bornAt) / 2800;
        const angle = (0.8 + p * 11) * DEG;
        const alpha = (1 - p) * 0.65;
        ctx.beginPath();
        let started = false;
        for (let s = 0; s <= 48; s += 1) {
          const phi = (s / 48) * TAU;
          const point = [
            c[0] * Math.cos(angle) + (u[0] * Math.cos(phi) + v[0] * Math.sin(phi)) * Math.sin(angle),
            c[1] * Math.cos(angle) + (u[1] * Math.cos(phi) + v[1] * Math.sin(phi)) * Math.sin(angle),
            c[2] * Math.cos(angle) + (u[2] * Math.cos(phi) + v[2] * Math.sin(phi)) * Math.sin(angle)
          ];
          const pp = project(point);
          if (!pp) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(pp.x, pp.y);
            started = true;
          } else {
            ctx.lineTo(pp.x, pp.y);
          }
        }
        ctx.strokeStyle = `rgba(255, 222, 150, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    // 选中目标静态脉冲圈
    if (this.selectedId) {
      const selected = markers.find((m) => m.id === this.selectedId);
      if (selected) {
        const event = selected.event;
        const c = this.vecForEvent(event);
        const ref = Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        let u = [
          c[1] * ref[2] - c[2] * ref[1],
          c[2] * ref[0] - c[0] * ref[2],
          c[0] * ref[1] - c[1] * ref[0]
        ];
        const ul = Math.hypot(u[0], u[1], u[2]) || 1;
        u = [u[0] / ul, u[1] / ul, u[2] / ul];
        const v = [
          c[1] * u[2] - c[2] * u[1],
          c[2] * u[0] - c[0] * u[2],
          c[0] * u[1] - c[1] * u[0]
        ];
        const angle = 1.5 * DEG;
        ctx.beginPath();
        let started = false;
        for (let s = 0; s <= 48; s += 1) {
          const phi = (s / 48) * TAU;
          const point = [
            c[0] * Math.cos(angle) + (u[0] * Math.cos(phi) + v[0] * Math.sin(phi)) * Math.sin(angle),
            c[1] * Math.cos(angle) + (u[1] * Math.cos(phi) + v[1] * Math.sin(phi)) * Math.sin(angle),
            c[2] * Math.cos(angle) + (u[2] * Math.cos(phi) + v[2] * Math.sin(phi)) * Math.sin(angle)
          ];
          const pp = project(point);
          if (!pp) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(pp.x, pp.y);
            started = true;
          } else {
            ctx.lineTo(pp.x, pp.y);
          }
        }
        ctx.strokeStyle = 'rgba(255, 177, 183, 0.72)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  drawMarkerDots(ctx, markers, now) {
    for (const marker of markers) {
      const event = marker.event;
      const sealed = event.status === 'sealed';
      const pulse = 0.5 + 0.5 * Math.sin(now / 460 + marker.x * 0.01);
      const isHover = this.hoverId === marker.id;
      const glowSize = marker.major ? 54 : marker.selected ? 46 : 34;
      if (this.markerGlow) {
        ctx.save();
        ctx.globalAlpha = sealed ? 0.12 : (marker.selected ? 0.9 : 0.48 + pulse * 0.18);
        ctx.drawImage(this.markerGlow, marker.x - glowSize / 2, marker.y - glowSize / 2, glowSize, glowSize);
        ctx.restore();
      }

      if (isHover || marker.selected) {
        const ringR = 10 + pulse * 2.5;
        ctx.strokeStyle = sealed ? 'rgba(131, 217, 178, 0.5)' : 'rgba(255, 175, 181, 0.65)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(marker.x, marker.y, ringR, 0, TAU);
        ctx.stroke();
      }

      const core = sealed ? '#7bd2ac' : '#ff6672';
      ctx.fillStyle = sealed ? 'rgba(123, 210, 172, 0.72)' : core;
      ctx.beginPath();
      ctx.arc(marker.x, marker.y, marker.radius, 0, TAU);
      ctx.fill();
      ctx.fillStyle = sealed ? 'rgba(225, 255, 238, 0.7)' : 'rgba(255, 238, 238, 0.92)';
      ctx.beginPath();
      ctx.arc(marker.x, marker.y, Math.max(0.65, marker.radius * 0.36), 0, TAU);
      ctx.fill();

      if (marker.selected) {
        const r = 14 + Math.sin(now / 280) * 1.6;
        ctx.strokeStyle = 'rgba(255, 126, 136, 0.85)';
        ctx.lineWidth = 1.1;
        const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
        for (const [sx, sy] of corners) {
          ctx.beginPath();
          ctx.moveTo(marker.x + sx * r, marker.y + sy * r - sy * 4);
          ctx.lineTo(marker.x + sx * r, marker.y + sy * r);
          ctx.lineTo(marker.x + sx * r - sx * 4, marker.y + sy * r);
          ctx.stroke();
        }
      }
    }
  }

  drawCityLabels(ctx, project, threshold) {
    if (this.dist > 2.9) return;
    ctx.save();
    ctx.font = '9px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const alphaBase = clamp((2.9 - this.dist) / 1.0, 0, 1) * 0.7;
    const rects = this.labelRects;
    for (const city of this.cityLabels) {
      const v = latLonToVec(city.lat, city.lon);
      const p = project(v);
      if (!p) continue;
      if (p.x < 30 || p.x > this.w - 30 || p.y < 30 || p.y > this.h - 20) continue;
      const tw = ctx.measureText(city.name).width;
      const rect = { x: p.x + 5, y: p.y - 6, w: tw + 9, h: 13 };
      if (rects.some((r) => overlap(r, rect))) continue;
      rects.push(rect);
      ctx.strokeStyle = `rgba(147, 225, 185, ${alphaBase})`;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(p.x - 2.5, p.y);
      ctx.lineTo(p.x + 2.5, p.y);
      ctx.moveTo(p.x, p.y - 2.5);
      ctx.lineTo(p.x, p.y + 2.5);
      ctx.stroke();
      ctx.fillStyle = `rgba(158, 222, 186, ${alphaBase})`;
      ctx.fillText(city.name, p.x + 6, p.y);
    }
    ctx.restore();
  }

  drawEventLabels(ctx, markers) {
    const selected = markers.find((m) => m.id === this.selectedId);
    const major = markers.find((m) => m.major && m.id !== this.selectedId);
    const seen = new Set();
    if (selected) {
      seen.add(selected.id);
      this.drawLabelBlock(ctx, selected, true);
    } else if (major) {
      seen.add(major.id);
      this.drawLabelBlock(ctx, major, false);
    }
    if (this.dist < 2.52) {
      const extras = [];
      if (major && !seen.has(major.id)) extras.push(major);
      markers.forEach((m) => {
        if (seen.has(m.id) || m.event.status === 'sealed') return;
        extras.push(m);
      });
      extras.slice(0, 5).forEach((marker) => this.drawLabelBlock(ctx, marker, false, true));
    }
  }

  drawLabelBlock(ctx, marker, selected, compact = false) {
    const event = marker.event;
    const rects = this.labelRects || [];
    const maxWidth = Math.min(190, this.w * 0.5);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleFont = selected ? '11px "Microsoft YaHei", "PingFang SC", sans-serif' : '9.5px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.font = titleFont;
    let title = event.title;
    while (ctx.measureText(title).width > maxWidth - 14 && title.length > 4) {
      title = title.slice(0, -1);
    }
    const titleW = ctx.measureText(title).width;
    const sub = `${event.level}级 · ${event.city}`;
    ctx.font = '7px "Consolas", "Courier New", monospace';
    const subW = ctx.measureText(sub).width;
    const width = Math.ceil(Math.max(titleW, subW) + 14);
    const height = 28;
    let x = marker.x + (selected ? 15 : 12);
    let y = marker.y - height - 8;
    if (x + width > this.w - 12) x = marker.x - width - 14;
    x = clamp(x, 10, this.w - width - 10);
    y = clamp(y, 10, this.h - height - 10);
    const rect = { x: x - 4, y: y - 2, w: width + 8, h: height + 4 };
    if (compact && rects.some((r) => overlap(r, rect))) {
      ctx.restore();
      return;
    }
    rects.push(rect);
    this.labelRects = rects;

    ctx.fillStyle = selected ? 'rgba(37, 12, 15, 0.94)' : 'rgba(2, 18, 10, 0.88)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = selected ? 'rgba(240, 90, 102, 0.72)' : 'rgba(104, 228, 162, 0.26)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

    ctx.beginPath();
    ctx.moveTo(marker.x, marker.y - 3);
    ctx.lineTo(marker.x + (x > marker.x ? 10 : -10), y + height + 3);
    ctx.strokeStyle = selected ? 'rgba(240, 90, 102, 0.45)' : 'rgba(104, 228, 162, 0.2)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.fillStyle = selected ? '#ffe6e7' : 'rgba(216, 247, 230, 0.86)';
    ctx.font = titleFont;
    ctx.fillText(title, x + 5, y + 9);
    ctx.fillStyle = selected ? 'rgba(255, 150, 156, 0.72)' : 'rgba(126, 188, 154, 0.58)';
    ctx.font = '7px "Consolas", "Courier New", monospace';
    ctx.fillText(sub, x + 5, y + 21);

    if (selected) {
      ctx.fillStyle = 'rgba(255, 92, 103, 0.9)';
      ctx.beginPath();
      ctx.arc(rect.x + rect.w - 7, rect.y + 7, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRim(ctx, cx, cy, Rs) {
    if (!isFinite(Rs) || Rs <= 0) return;
    const maxDim = Math.max(this.w, this.h);
    if (Rs > maxDim * 1.35) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(132, 255, 194, 0.22)';
    ctx.lineWidth = 0.9;
    ctx.shadowColor = 'rgba(106, 243, 166, 0.4)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, Rs, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  drawOrbit(ctx, cx, cy, Rs, now) {
    if (!isFinite(Rs) || Rs <= 0) return;
    const alpha = clamp((this.dist - 2.1) / 1.0, 0, 1) * 0.36;
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.28);
    ctx.scale(1, 0.34);
    ctx.strokeStyle = `rgba(127, 235, 177, ${alpha * 0.65})`;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, Rs * 1.18, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    const a = now * 0.00016 + 1.3;
    const sx = Math.cos(a) * Rs * 1.18;
    const sy = Math.sin(a) * Rs * 1.18;
    ctx.fillStyle = `rgba(197, 255, 222, ${alpha * 1.6})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- interaction ---------- */
  bind() {
    this.stage.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.stage.addEventListener('pointermove', (e) => this.onPointerMove(e));
    this.stage.addEventListener('pointerup', (e) => this.onPointerUp(e));
    this.stage.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    this.stage.addEventListener('pointerleave', () => {
      if (!this.dragging) this.hideTooltip();
    });
    this.stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.autoRotate = false;
      this.anim = null;
      this.targetDist = clamp(this.targetDist * Math.exp(e.deltaY * 0.00115), this.minDist, this.maxDist);
      this.hideTooltip();
    }, { passive: false });
    this.stage.addEventListener('keydown', (e) => {
      const step = 0.08;
      if (e.key === 'ArrowLeft') { this.yaw -= step; this.autoRotate = false; e.preventDefault(); }
      else if (e.key === 'ArrowRight') { this.yaw += step; this.autoRotate = false; e.preventDefault(); }
      else if (e.key === 'ArrowUp') { this.pitch = clamp(this.pitch + step, -1.32, 1.32); this.autoRotate = false; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { this.pitch = clamp(this.pitch - step, -1.32, 1.32); this.autoRotate = false; e.preventDefault(); }
      else if (e.key === '+' || e.key === '=') { this.zoomBy(0.82); e.preventDefault(); }
      else if (e.key === '-' || e.key === '_') { this.zoomBy(1.2); e.preventDefault(); }
      else if (e.key === 'Home') { this.resetView(); e.preventDefault(); }
    });
    if (window.ResizeObserver) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.stage);
    }
    window.addEventListener('resize', () => this.resize());
  }

  onPointerDown(e) {
    if (e.target.closest('button, a, input, textarea')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.stage.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    this.autoRotate = false;
    this.anim = null;
    this.velYaw = 0;
    this.velPitch = 0;
    this.hideTooltip();
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.dragging = true;
      this.pinched = false;
      this.dragMoved = false;
      this.moved = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.stage.classList.add('is-dragging');
      try { this.stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    } else if (this.pointers.size === 2) {
      this.dragging = false;
      this.pinched = true;
      this.dragMoved = true;
      const pts = Array.from(this.pointers.values());
      this.pinchStart = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      this.pinchDist = this.targetDist;
    }
  }

  onPointerMove(e) {
    if (!this.pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') this.updateHover(e);
      return;
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const pts = Array.from(this.pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      if (this.pinchStart > 0) {
        this.targetDist = clamp(this.pinchDist * (this.pinchStart / d), this.minDist, this.maxDist);
        this.anim = null;
      }
      return;
    }
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 1) this.dragMoved = true;
    this.moved += Math.abs(dx) + Math.abs(dy);
    this.yaw -= dx * 0.0052;
    this.pitch = clamp(this.pitch + dy * 0.0046, -1.32, 1.32);
    this.velYaw = -dx * 0.00002;
    this.velPitch = dy * 0.000018;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }

  onPointerUp(e) {
    const hadPointer = this.pointers.has(e.pointerId);
    if (!hadPointer) return;
    const wasSingle = this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    try { this.stage.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (this.pointers.size === 0) {
      this.dragging = false;
      this.stage.classList.remove('is-dragging');
      if (wasSingle && !this.dragMoved && !this.pinched && e.type !== 'pointercancel') {
        this.handleClick(e.clientX, e.clientY);
      }
      this.pinched = false;
    } else if (this.pinched) {
      this.pointers.clear();
      this.dragging = false;
      this.pinched = false;
      this.stage.classList.remove('is-dragging');
    }
  }

  handleClick(clientX, clientY) {
    const hit = this.hitTest(clientX, clientY);
    if (hit) {
      this.onSelect(hit.id);
    }
  }

  hitTest(clientX, clientY) {
    if (!this.screenMarkers.length) return null;
    const rect = this.stage.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = null;
    let bestDist = IS_TOUCH ? 26 : 16;
    for (const marker of this.screenMarkers) {
      if (!marker.visible) continue;
      const d = Math.hypot(marker.x - x, marker.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = marker;
      }
    }
    return best;
  }

  updateHover(e) {
    if (!this.ready || this.dragging) return;
    const rect = this.stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best = null;
    let bestDist = 18;
    for (const marker of this.screenMarkers) {
      if (!marker.visible) continue;
      const d = Math.hypot(marker.x - x, marker.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = marker;
      }
    }
    if (!best) {
      this.hoverId = null;
      this.hideTooltip();
      this.stage.style.cursor = 'grab';
      return;
    }
    this.stage.style.cursor = 'pointer';
    if (this.hoverId !== best.id) {
      this.hoverId = best.id;
      this.showTooltip(best.event);
    }
    this.positionTooltip(best.x, best.y);
  }

  showTooltip(event) {
    if (!this.tooltip) return;
    this.tooltip.replaceChildren();
    const b = document.createElement('b');
    b.textContent = event.title;
    const span = document.createElement('span');
    const em = document.createElement('em');
    em.textContent = `${LEVEL_LABEL[event.level]} · ${event.city || event.place}`;
    span.append(em);
    this.tooltip.append(b, span);
    this.tooltip.hidden = false;
    this.tooltip.dataset.eventId = event.id;
  }

  positionTooltip(x, y) {
    if (!this.tooltip || this.tooltip.hidden) return;
    const left = clamp(x, 70, this.w - 70);
    const top = clamp(y, 70, this.h - 20);
    this.tooltip.style.left = left + 'px';
    this.tooltip.style.top = top + 'px';
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.hidden = true;
      this.tooltip.replaceChildren();
    }
    this.hoverId = null;
  }
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

window.GhostGlobe = GhostGlobe;

/* ============================================================
   AMBIENT AUDIO — WebAudio synthesized, no assets
   ============================================================ */
class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.nodes = [];
    this.playing = false;
    this._stopTimer = null;
  }

  start() {
    if (this.playing) return true;
    if (this._stopTimer) {
      window.clearTimeout(this._stopTimer);
      this._stopTimer = null;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      const ctx = new Ctx();
      this.ctx = ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.master = master;

      const drone = ctx.createGain();
      drone.gain.value = 0.2;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 240;
      lowpass.Q.value = 0.8;
      drone.connect(lowpass);
      lowpass.connect(master);

      const freqs = [46.6, 93.2, 139.8];
      freqs.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        osc.type = index === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = index === 0 ? 0.5 : index === 1 ? 0.14 : 0.06;
        osc.connect(g);
        g.connect(drone);
        osc.start();
        this.nodes.push(osc);
      });

      // wind / tape-hiss style filtered noise
      const duration = 4;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.96 + white * 0.04;
        data[i] = last * 1.9 + white * 0.025;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 420;
      band.Q.value = 0.7;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.06;
      noise.connect(band);
      band.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();
      this.nodes.push(noise);

      const now = ctx.currentTime;
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.52, now + 2.8);
      this.playing = true;
      return true;
    } catch (err) {
      console.warn('[GHQ] ambient audio unavailable:', err);
      this.cleanup();
      this.playing = false;
      return false;
    }
  }

  stop() {
    if (!this.ctx) {
      this.playing = false;
      return;
    }
    this.playing = false;
    try {
      const now = this.ctx.currentTime;
      if (this.master) {
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
        this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      }
    } catch (err) { /* ignore */ }
    if (this._stopTimer) window.clearTimeout(this._stopTimer);
    this._stopTimer = window.setTimeout(() => this.cleanup(), 720);
  }

  cleanup() {
    const nodes = this.nodes;
    const ctx = this.ctx;
    this.nodes = [];
    this.ctx = null;
    this.master = null;
    nodes.forEach((node) => {
      try { if (node.stop) node.stop(); } catch (err) { /* ignore */ }
      try { if (node.disconnect) node.disconnect(); } catch (err) { /* ignore */ }
    });
    if (ctx) {
      try { ctx.close(); } catch (err) { /* ignore */ }
    }
  }

  ping(freq = 880, volume = 0.04) {
    if (!this.playing || !this.ctx || !this.master) return;
    try {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.7);
    } catch (err) { /* ignore */ }
  }
}

window.AmbientAudio = AmbientAudio;


  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
