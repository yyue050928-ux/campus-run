/**
 * 轻跑校园 · 业务常量与枚举定义
 */

// 任务类型定义（东大蓝主色 + 淡紫/柔粉克制点缀 + 统一 2px 线性圆角图标）
const TASK_TYPES = [
  { key: 'all', label: '全部', iconPath: '/assets/icons/cat-all.png', activeIconPath: '/assets/icons/cat-all-white.png', color: '#1B3A6B', bg: 'rgba(27, 58, 107, 0.10)' },
  { key: 'express', label: '取快递', iconPath: '/assets/icons/cat-express.png', activeIconPath: '/assets/icons/cat-express-white.png', color: '#1B3A6B', bg: 'rgba(42, 82, 152, 0.11)' },
  { key: 'buy', label: '代买', iconPath: '/assets/icons/cat-buy.png', activeIconPath: '/assets/icons/cat-buy-white.png', color: '#C2367B', bg: 'rgba(224, 82, 151, 0.11)' },
  { key: 'queue', label: '代排队', iconPath: '/assets/icons/cat-queue.png', activeIconPath: '/assets/icons/cat-queue-white.png', color: '#6443A8', bg: 'rgba(124, 92, 191, 0.12)' },
  { key: 'other', label: '其他', iconPath: '/assets/icons/cat-other.png', activeIconPath: '/assets/icons/cat-other-white.png', color: '#2A5298', bg: 'rgba(42, 82, 152, 0.10)' }
];

const PUBLISH_TYPES = TASK_TYPES.filter(item => item.key !== 'all');

const TASK_TYPE_MAP = {};
TASK_TYPES.forEach(item => {
  TASK_TYPE_MAP[item.key] = item;
});

// 任务状态定义（严格对应题目6五态状态机）
const TASK_STATUS = {
  pending: { key: 'pending', label: '待接单', step: 0, className: 'status-pending', desc: '任务已发布，正在等待顺路同学接单' },
  doing: { key: 'doing', label: '进行中', step: 1, className: 'status-doing', desc: '跑腿员已接单，正在火速为您办理中' },
  delivered: { key: 'delivered', label: '待确认', step: 2, className: 'status-delivered', desc: '跑腿员已送达，请核对后点击确认完成' },
  done: { key: 'done', label: '已完成', step: 3, className: 'status-done', desc: '任务圆满完成，快来给对方打个分吧' },
  cancelled: { key: 'cancelled', label: '已取消', step: -1, className: 'status-cancelled', desc: '任务已取消，流程已结束' }
};

// 状态机合法转移表（硬约束②：单向流转）
const ALLOWED_TRANSITIONS = {
  pending: ['doing', 'cancelled'],
  doing: ['delivered', 'cancelled'],
  delivered: ['done'],
  done: [],
  cancelled: []
};

// 金额筛选选项
const REWARD_FILTERS = [
  { key: 'all', label: '全部悬赏' },
  { key: 'low', label: '¥5以下' },
  { key: 'mid', label: '¥5-10' },
  { key: 'high', label: '¥10以上' }
];

// 排序选项
const SORT_OPTIONS = [
  { key: 'latest', label: '最新发布' },
  { key: 'reward_desc', label: '悬赏最高' },
  { key: 'deadline_asc', label: '即将截止' }
];

// 快捷悬赏金额
const REWARD_PRESETS = [2, 3, 5, 8, 10, 15];

// 期望完成时长选项（单位：分钟）
const EXPECT_PRESETS = [
  { label: '30分钟内', minutes: 30 },
  { label: '1小时内', minutes: 60 },
  { label: '2小时内', minutes: 120 },
  { label: '4小时内', minutes: 240 }
];

// 东北大学四校区定义（南湖、浑南、沈河、秦皇岛）含专属校园氛围彩蛋语
const CAMPUSES = [
  {
    key: 'nanhu',
    name: '南湖校区',
    shortName: '南湖',
    city: '沈阳 · 和平区',
    desc: '主校区 · 何世礼馆 / 汉卿会堂 / 一至十舍',
    slogan: '白山黑水间，从何世礼馆到九舍一路顺风'
  },
  {
    key: 'hunnan',
    name: '浑南校区',
    shortName: '浑南',
    city: '沈阳 · 浑南区',
    desc: '信息学馆 / 建筑学馆 / 浑南一至三舍',
    slogan: '跨越浑南大校园，顺路捎一程更暖心'
  },
  {
    key: 'shenhe',
    name: '沈河校区',
    shortName: '沈河',
    city: '沈阳 · 沈河区',
    desc: '综合教学楼 / 沈河公寓 / 沈河食堂',
    slogan: '小巧温馨沈河畔，举手之劳邻里互助'
  },
  {
    key: 'qhd',
    name: '秦皇岛分校',
    shortName: '秦皇岛',
    city: '秦皇岛 · 海港区',
    desc: '工学馆 / 人文楼 / 鹏远公寓 / 泰山路驿站',
    slogan: '海风拂面渤海湾，泰山路顺路帮拿'
  }
];

const CAMPUS_MAP = {};
CAMPUSES.forEach(c => {
  CAMPUS_MAP[c.key] = c;
});

// 各校区高频取件与送达地标
const CAMPUS_SPOTS = {
  nanhu: {
    pickup: ['南湖菜鸟驿站', '一食堂门口', '九舍食堂', '大学生活动中心', '南湖西门外卖柜', '图书馆打印店', '东大书店', '机电学馆快递点'],
    delivery: ['南湖一舍楼下', '南湖二舍楼下', '南湖六舍楼下', '何世礼教学馆', '逸夫教学楼', '汉卿会堂', '采矿学馆', '大成教学馆']
  },
  hunnan: {
    pickup: ['浑南菜鸟驿站', '浑南一食堂', '浑南二食堂', '浑南南门外卖柜', '瑞幸咖啡(浑南店)', '文管学馆打印店', '生活服务中心', '浑南快递超市'],
    delivery: ['浑南一舍楼下', '浑南二舍楼下', '浑南三舍楼下', '信息学馆', '建筑学馆', '生命学馆', '浑南图书馆大厅', '风雨操场入口']
  },
  shenhe: {
    pickup: ['沈河正门快递点', '沈河学生食堂', '沈河外卖自提柜', '校园便利超市', '综合楼文印室', '南门奶茶店'],
    delivery: ['沈河学生公寓A座', '沈河学生公寓B座', '综合教学楼大厅', '沈河图书馆阅览室', '学生活动室', '实验实训楼']
  },
  qhd: {
    pickup: ['泰山路南门菜鸟驿站', '北区快递超市', '东门外卖自提柜', '秦分一食堂', '秦分二食堂', '学活瑞幸咖啡', '图书馆打印店', '南门快递点'],
    delivery: ['鹏远公寓楼下', '东区12号宿舍楼', '西区8号宿舍楼', '工学馆一楼大厅', '人文楼正门', '科技楼大厅', '图书馆一楼', '体育馆门口']
  }
};

// 默认校园地标（兼容旧引用）
const CAMPUS_PICKUP_SPOTS = CAMPUS_SPOTS.qhd.pickup;
const CAMPUS_DELIVERY_SPOTS = CAMPUS_SPOTS.qhd.delivery;

// 双向评价印象标签
const EVAL_TAGS_FOR_RUNNER = [
  '准时超快',
  '物品完好',
  '态度超好',
  '沟通顺畅',
  '顺路靠谱',
  '主动拍照核对'
];

const EVAL_TAGS_FOR_PUBLISHER = [
  '描述清晰',
  '回复及时',
  '确认爽快',
  '悬赏大方',
  '取件码准确',
  '礼貌客气'
];

// 信用等级判定（东大蓝与柔和粉紫体系）
function getCreditLevel(score) {
  const s = typeof score === 'number' ? score : 100;
  if (s >= 95) {
    return { label: '极速达人', color: '#1B3A6B', bg: 'rgba(27, 58, 107, 0.10)', icon: '🏅' };
  }
  if (s >= 80) {
    return { label: '靠谱校友', color: '#6443A8', bg: 'rgba(124, 92, 191, 0.12)', icon: '🛡️' };
  }
  return { label: '信用观察', color: '#C2367B', bg: 'rgba(224, 82, 151, 0.12)', icon: '⚠️' };
}

// 任务内轻量沟通快捷语
const QUICK_CHAT_RUNNER = [
  '已取到物品，正火速送往目的地',
  '已放到宿舍楼下外卖/快递架啦',
  '商家该商品暂缺，请问需要换什么？',
  '大概还有 5 分钟到达，请留意一下'
];

const QUICK_CHAT_PUBLISHER = [
  '辛苦同学啦，路上注意安全',
  '放到一楼门口架子上就行，谢谢！',
  '我马上就下楼来拿',
  '没关系，帮我换同价位常规款即可'
];

// 东北大学常见学院（校友模拟身份认证下拉选择）
const NEU_COLLEGES = [
  '管理学院',
  '计算机与通信工程学院',
  '经济学院',
  '控制工程学院',
  '工商管理学院',
  '软件学院',
  '信息科学与工程学院',
  '机械工程与自动化学院',
  '文法学院',
  '悉尼智能科技学院'
];

module.exports = {
  CAMPUSES,
  CAMPUS_MAP,
  CAMPUS_SPOTS,
  TASK_TYPES,
  PUBLISH_TYPES,
  TASK_TYPE_MAP,
  TASK_STATUS,
  ALLOWED_TRANSITIONS,
  REWARD_FILTERS,
  SORT_OPTIONS,
  REWARD_PRESETS,
  EXPECT_PRESETS,
  CAMPUS_PICKUP_SPOTS,
  CAMPUS_DELIVERY_SPOTS,
  EVAL_TAGS_FOR_RUNNER,
  EVAL_TAGS_FOR_PUBLISHER,
  QUICK_CHAT_RUNNER,
  QUICK_CHAT_PUBLISHER,
  NEU_COLLEGES,
  getCreditLevel
};
