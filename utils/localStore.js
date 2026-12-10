/**
 * 轻跑校园 · 本地持久化业务引擎（未开通微信云开发时自动启用）
 *
 * 与 cloudfunctions/ 下的 5 个真实云函数保持完全一致的接口协议、字段名与状态机约束，
 * 保证本地开箱即用，开通云开发后将 utils/config.js 中 USE_CLOUD 改为 true 即可无缝切换。
 */
const { ALLOWED_TRANSITIONS } = require('./constants');

const STORAGE_KEYS = {
  USERS: 'campusrun_users_v3',
  TASKS: 'campusrun_tasks_v3',
  EVALS: 'campusrun_evals_v3',
  CREDITS: 'campusrun_credits_v3',
  MESSAGES: 'campusrun_msgs_v3',
  CURRENT_OPENID: 'campusrun_current_openid_v3',
  SEEDED: 'campusrun_seeded_v3'
};

const DEFAULT_AVATARS = [
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="60" fill="#1B3A6B"/><text x="50%" y="56%" text-anchor="middle" fill="#fff" font-size="50" font-family="sans-serif" dy=".1em">林</text></svg>'),
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="60" fill="#2A5298"/><text x="50%" y="56%" text-anchor="middle" fill="#fff" font-size="50" font-family="sans-serif" dy=".1em">陈</text></svg>'),
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="60" fill="#7C5CBF"/><text x="50%" y="56%" text-anchor="middle" fill="#fff" font-size="50" font-family="sans-serif" dy=".1em">周</text></svg>'),
  'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="60" fill="#D96B9F"/><text x="50%" y="56%" text-anchor="middle" fill="#fff" font-size="50" font-family="sans-serif" dy=".1em">苏</text></svg>')
];

function genId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function readList(key) {
  try {
    const data = wx.getStorageSync(key);
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

function writeList(key, list) {
  wx.setStorageSync(key, list);
}

function getCurrentOpenid() {
  let openid = wx.getStorageSync(STORAGE_KEYS.CURRENT_OPENID);
  if (!openid) {
    openid = 'openid_me_student';
    wx.setStorageSync(STORAGE_KEYS.CURRENT_OPENID, openid);
  }
  return openid;
}

function setCurrentOpenid(openid) {
  wx.setStorageSync(STORAGE_KEYS.CURRENT_OPENID, openid);
}

/**
 * 初始化逼真校园演示数据（含5种任务状态、双向评价、信用流水）
 */
function ensureSeeded(force = false) {
  if (!force && wx.getStorageSync(STORAGE_KEYS.SEEDED)) {
    return { ok: true, seeded: false };
  }

  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;

  const users = [
    {
      _id: 'u_me',
      _openid: 'openid_me_student',
      nickname: '校园同学(我)',
      avatar: DEFAULT_AVATARS[0],
      is_profile_set: false,
      is_verified: false,
      college: '',
      student_no_tail: '',
      rating_avg: 4.9,
      rating_count: 4,
      credit_score: 100,
      publish_count: 3,
      accept_count: 2,
      finish_count: 2,
      create_time: now - 15 * 24 * hr
    },
    {
      _id: 'u_lin',
      _openid: 'openid_runner_lin',
      nickname: '计科小林·顺路侠',
      avatar: DEFAULT_AVATARS[1],
      is_profile_set: true,
      is_verified: true,
      college: '计算机与通信工程学院',
      student_no_tail: '2023****0418',
      rating_avg: 4.9,
      rating_count: 18,
      credit_score: 108,
      publish_count: 2,
      accept_count: 19,
      finish_count: 18,
      create_time: now - 30 * 24 * hr
    },
    {
      _id: 'u_zhou',
      _openid: 'openid_student_zhou',
      nickname: '经管周周',
      avatar: DEFAULT_AVATARS[2],
      is_profile_set: true,
      is_verified: true,
      college: '管理学院',
      student_no_tail: '2023****1109',
      rating_avg: 4.8,
      rating_count: 11,
      credit_score: 102,
      publish_count: 9,
      accept_count: 5,
      finish_count: 5,
      create_time: now - 25 * 24 * hr
    },
    {
      _id: 'u_su',
      _openid: 'openid_student_su',
      nickname: '设计系苏苏',
      avatar: DEFAULT_AVATARS[3],
      is_profile_set: true,
      is_verified: true,
      college: '文法学院',
      student_no_tail: '2024****0822',
      rating_avg: 5.0,
      rating_count: 14,
      credit_score: 112,
      publish_count: 4,
      accept_count: 14,
      finish_count: 14,
      create_time: now - 20 * 24 * hr
    }
  ];

  const tasks = [
    // ---- 秦皇岛分校 (qhd) ----
    {
      _id: 'task_demo_1',
      campus: 'qhd',
      publisher_openid: 'openid_student_zhou',
      runner_openid: '',
      type: 'express',
      title: '急求代取泰山路南门菜鸟驿站中通小件快递',
      desc: '书本大小的包裹很轻不重！我现在在工学馆上课走不开，送到鹏远公寓楼下即可~',
      secret_code: '38-2-4091',
      pickup_addr: '泰山路南门菜鸟驿站',
      delivery_addr: '鹏远公寓楼下',
      reward: 4,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 55 * min,
      publish_time: now - 12 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_demo_2',
      campus: 'qhd',
      publisher_openid: 'openid_student_su',
      runner_openid: '',
      type: 'buy',
      title: '代买学活瑞幸生椰拿铁（冰/半糖）',
      desc: '下午赶作业快困晕了，求顺路去学活的同学帮带一杯生椰拿铁送到图书馆一楼，额外悬赏6元！',
      secret_code: '取餐号 A068',
      pickup_addr: '学活瑞幸咖啡',
      delivery_addr: '图书馆一楼',
      reward: 6,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 40 * min,
      publish_time: now - 20 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_demo_3',
      campus: 'qhd',
      publisher_openid: 'openid_runner_lin',
      runner_openid: '',
      type: 'queue',
      title: '秦分二食堂麻辣香锅帮忙代排队点餐',
      desc: '11:50下课怕排队来不及，麻烦先帮排个队占个位置，大概等15分钟左右，悬赏大方！',
      secret_code: '',
      pickup_addr: '秦分二食堂',
      delivery_addr: '秦分二食堂',
      reward: 12,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 110 * min,
      publish_time: now - 35 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_demo_4',
      campus: 'qhd',
      publisher_openid: 'openid_student_zhou',
      runner_openid: '',
      type: 'other',
      title: '帮忙去图书馆打印店取20页实验报告',
      desc: '已经提前付过打印费了，报手机号尾号8821直接拿走，送到工学馆一楼大厅即可。',
      secret_code: '尾号 8821（已付款）',
      pickup_addr: '图书馆打印店',
      delivery_addr: '工学馆一楼大厅',
      reward: 5,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 90 * min,
      publish_time: now - 45 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    // ---- 南湖校区 (nanhu) ----
    {
      _id: 'task_nanhu_1',
      campus: 'nanhu',
      publisher_openid: 'openid_student_zhou',
      runner_openid: '',
      type: 'express',
      title: '南湖菜鸟驿站代取顺丰小件送到何世礼馆',
      desc: '纸质竞赛报名表很轻，我在何世礼教学馆三楼上实验课，麻烦顺路同学帮忙送一下~',
      secret_code: '16-3-5512',
      pickup_addr: '南湖菜鸟驿站',
      delivery_addr: '何世礼教学馆',
      reward: 5,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 50 * min,
      publish_time: now - 10 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_nanhu_2',
      campus: 'nanhu',
      publisher_openid: 'openid_student_su',
      runner_openid: '',
      type: 'buy',
      title: '九舍食堂代买锅包肉套餐送至南湖六舍',
      desc: '刚回宿舍腿软不想下楼，求顺路同学带一份九舍二楼锅包肉套餐，悬赏6元！',
      secret_code: '二楼4号窗口',
      pickup_addr: '九舍食堂',
      delivery_addr: '南湖六舍楼下',
      reward: 6,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 65 * min,
      publish_time: now - 18 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_nanhu_3',
      campus: 'nanhu',
      publisher_openid: 'openid_runner_lin',
      runner_openid: '',
      type: 'queue',
      title: '汉卿会堂学术讲座前排帮忙代占座排队',
      desc: '下午2点讲座排队入场，我在逸夫楼下课晚10分钟，麻烦先帮排个队！',
      secret_code: '',
      pickup_addr: '汉卿会堂',
      delivery_addr: '汉卿会堂',
      reward: 10,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 95 * min,
      publish_time: now - 25 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    // ---- 浑南校区 (hunnan) ----
    {
      _id: 'task_hunnan_1',
      campus: 'hunnan',
      publisher_openid: 'openid_student_zhou',
      runner_openid: '',
      type: 'express',
      title: '浑南菜鸟驿站代取圆通书箱送浑南二舍',
      desc: '三本专业课教材装在一个小纸箱里，麻烦顺路回二舍的同学帮忙捎一下，感谢！',
      secret_code: '09-4-3108',
      pickup_addr: '浑南菜鸟驿站',
      delivery_addr: '浑南二舍楼下',
      reward: 5,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 60 * min,
      publish_time: now - 14 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_hunnan_2',
      campus: 'hunnan',
      publisher_openid: 'openid_student_su',
      runner_openid: '',
      type: 'buy',
      title: '代买浑南瑞幸冰美式送到信息学馆大厅',
      desc: '正在信息学馆机房调代码走不开，求帮带一杯大杯冰美式（不加糖），悬赏7元~',
      secret_code: '取餐号 B112',
      pickup_addr: '瑞幸咖啡(浑南店)',
      delivery_addr: '信息学馆',
      reward: 7,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 45 * min,
      publish_time: now - 22 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    // ---- 沈河校区 (shenhe) ----
    {
      _id: 'task_shenhe_1',
      campus: 'shenhe',
      publisher_openid: 'openid_student_zhou',
      runner_openid: '',
      type: 'express',
      title: '沈河正门快递点代取京东文件包裹',
      desc: '小件轻便文件袋，我在综合教学楼四楼自习，送到一楼大厅前台即可~',
      secret_code: '03-1-6620',
      pickup_addr: '沈河正门快递点',
      delivery_addr: '综合教学楼大厅',
      reward: 4,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 70 * min,
      publish_time: now - 16 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_shenhe_2',
      campus: 'shenhe',
      publisher_openid: 'openid_student_su',
      runner_openid: '',
      type: 'buy',
      title: '沈河学生食堂代买热汤面送到公寓A座',
      desc: '感冒在宿舍休息，求好心同学顺路带一碗番茄鸡蛋面放沈河学生公寓A座门厅！',
      secret_code: '一楼面食窗',
      pickup_addr: '沈河学生食堂',
      delivery_addr: '沈河学生公寓A座',
      reward: 6,
      status: 'pending',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 50 * min,
      publish_time: now - 28 * min,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    },
    // ---- 进行中/待确认/已完成示范任务（秦皇岛分校） ----
    {
      _id: 'task_demo_5',
      campus: 'qhd',
      publisher_openid: 'openid_me_student',
      runner_openid: 'openid_runner_lin',
      type: 'express',
      title: '代取北区快递超市圆通大件（纸箱）',
      desc: '是一箱牛奶稍微有点沉，有小推车的同学优先，送到西区8号宿舍楼，辛苦啦！',
      secret_code: '12-5-2048',
      pickup_addr: '北区快递超市',
      delivery_addr: '西区8号宿舍楼',
      reward: 8,
      status: 'doing',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 75 * min,
      publish_time: now - 40 * min,
      accept_time: now - 25 * min,
      deliver_time: null,
      finish_time: null
    },
    {
      _id: 'task_demo_6',
      campus: 'qhd',
      publisher_openid: 'openid_me_student',
      runner_openid: 'openid_student_su',
      type: 'buy',
      title: '东门外卖自提柜代取奶茶并送到宿舍楼下',
      desc: '两杯奶茶已经放东门2号外卖柜了，麻烦帮忙拎回东区12号宿舍楼下，谢谢！',
      secret_code: '开柜码 6729',
      pickup_addr: '东门外卖自提柜',
      delivery_addr: '东区12号宿舍楼',
      reward: 4,
      status: 'delivered',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + 30 * min,
      publish_time: now - 90 * min,
      accept_time: now - 70 * min,
      deliver_time: now - 8 * min,
      finish_time: null
    },
    {
      _id: 'task_demo_7',
      campus: 'qhd',
      publisher_openid: 'openid_student_zhou',
      runner_openid: 'openid_me_student',
      type: 'express',
      title: '泰山路南门菜鸟驿站顺丰文件袋急取',
      desc: '实习合同纸质件，麻烦轻拿轻放，直接送到人文楼正门。',
      secret_code: '05-1-1029',
      pickup_addr: '泰山路南门菜鸟驿站',
      delivery_addr: '人文楼正门',
      reward: 7,
      status: 'done',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now - 3 * hr,
      publish_time: now - 6 * hr,
      accept_time: now - 5.5 * hr,
      deliver_time: now - 5 * hr,
      finish_time: now - 4.8 * hr
    },
    {
      _id: 'task_demo_8',
      campus: 'qhd',
      publisher_openid: 'openid_me_student',
      runner_openid: 'openid_runner_lin',
      type: 'buy',
      title: '秦分一食堂代买黄焖鸡米饭（微辣）',
      desc: '加一份金针菇，放鹏远公寓楼下外卖架上就行！',
      secret_code: '窗口3号',
      pickup_addr: '秦分一食堂',
      delivery_addr: '鹏远公寓楼下',
      reward: 5,
      status: 'done',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now - 20 * hr,
      publish_time: now - 24 * hr,
      accept_time: now - 23.8 * hr,
      deliver_time: now - 23.2 * hr,
      finish_time: now - 23 * hr
    },
    {
      _id: 'task_demo_9',
      campus: 'qhd',
      publisher_openid: 'openid_student_su',
      runner_openid: 'openid_runner_lin',
      type: 'express',
      title: '泰山路南门菜鸟驿站代取两个小包裹',
      desc: '都是护肤品小盒，轻巧好拿，送科技楼大厅。',
      secret_code: '21-4-7731',
      pickup_addr: '泰山路南门菜鸟驿站',
      delivery_addr: '科技楼大厅',
      reward: 5,
      status: 'done',
      images: [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now - 28 * hr,
      publish_time: now - 30 * hr,
      accept_time: now - 29.7 * hr,
      deliver_time: now - 29.3 * hr,
      finish_time: now - 29 * hr
    }
  ];

  const evals = [
    {
      _id: 'eval_demo_1',
      task_id: 'task_demo_8',
      from_openid: 'openid_me_student',
      to_openid: 'openid_runner_lin',
      from_role: 'publisher',
      stars: 5,
      tags: ['准时超快', '态度超好'],
      content: '饭送到还是热乎的，超级准时，给同学点赞！',
      time: now - 22.8 * hr
    },
    {
      _id: 'eval_demo_2',
      task_id: 'task_demo_8',
      from_openid: 'openid_runner_lin',
      to_openid: 'openid_me_student',
      from_role: 'runner',
      stars: 5,
      tags: ['描述清晰', '确认爽快'],
      content: '位置写得很清楚，确认收货也很快，合作愉快~',
      time: now - 22.5 * hr
    },
    {
      _id: 'eval_demo_3',
      task_id: 'task_demo_7',
      from_openid: 'openid_student_zhou',
      to_openid: 'openid_me_student',
      from_role: 'publisher',
      stars: 5,
      tags: ['准时超快', '物品完好', '顺路靠谱'],
      content: '文件保护得很好，不到20分钟就送到了，非常靠谱！',
      time: now - 4.5 * hr
    }
  ];

  const credits = [
    {
      _id: 'cred_demo_1',
      user_openid: 'openid_me_student',
      task_id: '',
      change: 100,
      balance_after: 100,
      reason: '新同学注册初始信用分',
      time: now - 15 * 24 * hr
    },
    {
      _id: 'cred_demo_2',
      user_openid: 'openid_me_student',
      task_id: 'task_demo_7',
      change: 1,
      balance_after: 101,
      reason: '完成跑腿任务履约奖励',
      time: now - 4.8 * hr
    },
    {
      _id: 'cred_demo_3',
      user_openid: 'openid_me_student',
      task_id: 'task_demo_7',
      change: 2,
      balance_after: 103,
      reason: '收到5星好评信用奖励',
      time: now - 4.5 * hr
    }
  ];

  // 同步我的信用分与流水一致
  users[0].credit_score = 103;

  const messages = [
    {
      _id: 'msg_demo_1',
      task_id: 'task_demo_5',
      from_openid: 'openid_runner_lin',
      from_role: 'runner',
      content: '同学你好，我已经在北区快递超市拿到纸箱啦，正往西区8号楼走~',
      time: now - 16 * min
    },
    {
      _id: 'msg_demo_2',
      task_id: 'task_demo_5',
      from_openid: 'openid_me_student',
      from_role: 'publisher',
      content: '辛苦同学啦，路上注意安全，放到一楼宿管阿姨旁边架子上就行！',
      time: now - 14 * min
    }
  ];

  writeList(STORAGE_KEYS.USERS, users);
  writeList(STORAGE_KEYS.TASKS, tasks);
  writeList(STORAGE_KEYS.EVALS, evals);
  writeList(STORAGE_KEYS.CREDITS, credits);
  writeList(STORAGE_KEYS.MESSAGES, messages);
  wx.setStorageSync(STORAGE_KEYS.SEEDED, true);
  if (!wx.getStorageSync(STORAGE_KEYS.CURRENT_OPENID)) {
    setCurrentOpenid('openid_me_student');
  }

  return { ok: true, seeded: true, count: tasks.length };
}

/**
 * 辅助：懒检查所有待接单任务是否超时，超时则自动标记为 cancelled
 */
function autoCancelExpiredPendingTasks() {
  const tasks = readList(STORAGE_KEYS.TASKS);
  const now = Date.now();
  let changed = false;
  tasks.forEach(t => {
    if (t.status === 'pending' && t.expect_time && now > t.expect_time) {
      t.status = 'cancelled';
      t.cancel_reason = '超过期望完成时间无人接单，系统自动取消';
      changed = true;
    }
  });
  if (changed) {
    writeList(STORAGE_KEYS.TASKS, tasks);
  }
  return tasks;
}

function findUser(users, openid) {
  return users.find(u => u._openid === openid) || null;
}

function ensureCurrentUser() {
  ensureSeeded(false);
  const openid = getCurrentOpenid();
  const users = readList(STORAGE_KEYS.USERS);
  let user = findUser(users, openid);
  if (!user) {
    user = {
      _id: genId('u'),
      _openid: openid,
      nickname: '微信同学',
      avatar: DEFAULT_AVATARS[0],
      is_profile_set: false,
      rating_avg: 5.0,
      rating_count: 0,
      credit_score: 100,
      publish_count: 0,
      accept_count: 0,
      finish_count: 0,
      create_time: Date.now()
    };
    users.push(user);
    writeList(STORAGE_KEYS.USERS, users);
  }
  return { user, users };
}

function appendCreditLog(users, userOpenid, change, reason, taskId = '') {
  const user = findUser(users, userOpenid);
  if (!user) return;
  const nextScore = Math.max(0, Math.min(120, (user.credit_score || 100) + change));
  user.credit_score = nextScore;
  const logs = readList(STORAGE_KEYS.CREDITS);
  logs.unshift({
    _id: genId('cred'),
    user_openid: userOpenid,
    task_id: taskId,
    change,
    balance_after: nextScore,
    reason,
    time: Date.now()
  });
  writeList(STORAGE_KEYS.CREDITS, logs);
}

function enrichTask(task, users, currentOpenid) {
  const pub = findUser(users, task.publisher_openid);
  const run = task.runner_openid ? findUser(users, task.runner_openid) : null;
  const isPublisher = task.publisher_openid === currentOpenid;
  const isRunner = Boolean(task.runner_openid && task.runner_openid === currentOpenid);
  const canSeeSecret = isPublisher || isRunner;

  return Object.assign({}, task, {
    secret_code: canSeeSecret ? task.secret_code : '',
    has_secret_code: Boolean(task.secret_code),
    publisher_info: pub ? {
      _openid: pub._openid,
      nickname: pub.nickname,
      avatar: pub.avatar,
      is_verified: Boolean(pub.is_verified),
      college: pub.college || '',
      rating_avg: pub.rating_avg,
      rating_count: pub.rating_count,
      credit_score: pub.credit_score
    } : { nickname: '校园同学', avatar: DEFAULT_AVATARS[0], is_verified: false, college: '', rating_avg: 5.0, rating_count: 0, credit_score: 100 },
    runner_info: run ? {
      _openid: run._openid,
      nickname: run.nickname,
      avatar: run.avatar,
      is_verified: Boolean(run.is_verified),
      college: run.college || '',
      rating_avg: run.rating_avg,
      rating_count: run.rating_count,
      credit_score: run.credit_score
    } : null
  });
}

/**
 * 统一分发器：与云函数名 + action 一一对应
 */
function dispatch(serviceName, payload = {}) {
  ensureSeeded(false);
  const action = payload.action;
  const currentOpenid = getCurrentOpenid();

  // ================= 1. userService =================
  if (serviceName === 'userService') {
    if (action === 'login') {
      const { user } = ensureCurrentUser();
      const tasks = readList(STORAGE_KEYS.TASKS);
      const evals = readList(STORAGE_KEYS.EVALS);
      const myPubCount = tasks.filter(t => t.publisher_openid === user._openid).length;
      const myAcceptCount = tasks.filter(t => t.runner_openid === user._openid).length;
      const myFinishCount = tasks.filter(t => t.runner_openid === user._openid && t.status === 'done').length;
      const earnedReward = tasks
        .filter(t => t.runner_openid === user._openid && t.status === 'done')
        .reduce((sum, t) => sum + Number(t.reward || 0), 0);
      const pendingEvalCount = tasks.filter(t => {
        if (t.status !== 'done') return false;
        if (t.publisher_openid !== user._openid && t.runner_openid !== user._openid) return false;
        return !evals.some(e => e.task_id === t._id && e.from_openid === user._openid);
      }).length;

      return {
        ok: true,
        user: Object.assign({}, user, {
          publish_count: myPubCount,
          accept_count: myAcceptCount,
          finish_count: myFinishCount,
          earned_reward: earnedReward,
          pending_eval_count: pendingEvalCount
        })
      };
    }

    if (action === 'updateProfile') {
      const { user, users } = ensureCurrentUser();
      if (payload.nickname && payload.nickname.trim()) {
        user.nickname = payload.nickname.trim().slice(0, 16);
      }
      if (payload.avatar) {
        user.avatar = payload.avatar;
      }
      user.is_profile_set = true;
      writeList(STORAGE_KEYS.USERS, users);
      return { ok: true, user };
    }

    if (action === 'verifyStudent') {
      const { user, users } = ensureCurrentUser();
      const college = String(payload.college || '').trim();
      const tail = String(payload.student_no_tail || '').replace(/\D/g, '').slice(-4);
      if (!college || tail.length < 4) {
        return { ok: false, message: '请选择学院并填写学号后 4 位数字' };
      }
      const firstTime = !user.is_verified;
      user.is_verified = true;
      user.college = college;
      user.student_no_tail = `202* **** ${tail}`;
      if (firstTime) {
        appendCreditLog(users, user._openid, 3, '完成东北大学校友身份认证奖励', '');
      }
      writeList(STORAGE_KEYS.USERS, users);
      return {
        ok: true,
        user,
        message: firstTime ? '认证成功！信用分 +3' : '校友认证信息已更新'
      };
    }

    if (action === 'creditLogs') {
      const logs = readList(STORAGE_KEYS.CREDITS).filter(l => l.user_openid === currentOpenid);
      return { ok: true, list: logs };
    }

    if (action === 'switchDemoAccount') {
      const target = payload.openid;
      const users = readList(STORAGE_KEYS.USERS);
      if (!findUser(users, target)) {
        return { ok: false, message: '演示账号不存在' };
      }
      setCurrentOpenid(target);
      return dispatch('userService', { action: 'login' });
    }

    if (action === 'listDemoAccounts') {
      const users = readList(STORAGE_KEYS.USERS);
      return {
        ok: true,
        currentOpenid,
        accounts: users.map(u => ({
          _openid: u._openid,
          nickname: u.nickname,
          avatar: u.avatar,
          credit_score: u.credit_score,
          rating_avg: u.rating_avg
        }))
      };
    }
  }

  // ================= 2. taskService =================
  if (serviceName === 'taskService') {
    if (action === 'list') {
      const tasks = autoCancelExpiredPendingTasks();
      const users = readList(STORAGE_KEYS.USERS);
      const {
        campus = '',
        type = 'all',
        rewardFilter = 'all',
        sortBy = 'latest',
        keyword = '',
        statusFilter = 'open',
        pickupSpot = '',
        page = 1,
        pageSize = 10
      } = payload;

      let list = tasks.slice();

      if (campus && campus !== 'all') {
        list = list.filter(t => (t.campus || 'qhd') === campus);
      }

      if (statusFilter === 'open') {
        list = list.filter(t => t.status === 'pending' || t.status === 'doing');
      } else if (statusFilter === 'pending') {
        list = list.filter(t => t.status === 'pending');
      }

      if (type && type !== 'all') {
        list = list.filter(t => t.type === type);
      }

      if (rewardFilter === 'low') {
        list = list.filter(t => Number(t.reward) < 5);
      } else if (rewardFilter === 'mid') {
        list = list.filter(t => Number(t.reward) >= 5 && Number(t.reward) <= 10);
      } else if (rewardFilter === 'high') {
        list = list.filter(t => Number(t.reward) > 10);
      }

      if (pickupSpot) {
        list = list.filter(t => (t.pickup_addr || '').indexOf(pickupSpot) !== -1);
      }

      if (keyword && keyword.trim()) {
        const kw = keyword.trim().toLowerCase();
        list = list.filter(t =>
          (t.title || '').toLowerCase().includes(kw) ||
          (t.desc || '').toLowerCase().includes(kw) ||
          (t.pickup_addr || '').toLowerCase().includes(kw) ||
          (t.delivery_addr || '').toLowerCase().includes(kw)
        );
      }

      // 优先展示待接单，再按排序维度排
      list.sort((a, b) => {
        const aPending = a.status === 'pending' ? 0 : 1;
        const bPending = b.status === 'pending' ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        if (sortBy === 'reward_desc') return Number(b.reward) - Number(a.reward);
        if (sortBy === 'deadline_asc') return (a.expect_time || 9e15) - (b.expect_time || 9e15);
        return (b.publish_time || 0) - (a.publish_time || 0);
      });

      // 顺路推荐合单检测：查找当前用户正在进行中的跑腿单取送地点
      const myDoingSpots = new Set();
      tasks.forEach(t => {
        if (t.status === 'doing' && (t.runner_openid === currentOpenid || t.publisher_openid === currentOpenid)) {
          if (t.pickup_addr) myDoingSpots.add(t.pickup_addr);
          if (t.delivery_addr) myDoingSpots.add(t.delivery_addr);
        }
      });

      const total = list.length;
      const start = (page - 1) * pageSize;
      const sliced = list.slice(start, start + pageSize).map(t => {
        const enriched = enrichTask(t, users, currentOpenid);
        enriched.is_on_the_way = Boolean(
          t.status === 'pending' &&
          t.publisher_openid !== currentOpenid &&
          myDoingSpots.size > 0 &&
          (myDoingSpots.has(t.pickup_addr) || myDoingSpots.has(t.delivery_addr))
        );
        return enriched;
      });
      const pendingCount = tasks.filter(t => t.status === 'pending' && (!campus || campus === 'all' || (t.campus || 'qhd') === campus)).length;

      return {
        ok: true,
        list: sliced,
        total,
        pendingCount,
        hasMore: start + sliced.length < total
      };
    }

    if (action === 'detail') {
      const tasks = autoCancelExpiredPendingTasks();
      const users = readList(STORAGE_KEYS.USERS);
      const evals = readList(STORAGE_KEYS.EVALS);
      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在或已被删除' };

      const taskEvals = evals
        .filter(e => e.task_id === task._id)
        .map(e => {
          const fromUser = findUser(users, e.from_openid);
          return Object.assign({}, e, {
            from_nickname: fromUser ? fromUser.nickname : '校园同学',
            from_avatar: fromUser ? fromUser.avatar : DEFAULT_AVATARS[0]
          });
        });

      const myEvaluated = taskEvals.some(e => e.from_openid === currentOpenid);
      const otherEvaluated = taskEvals.some(e => e.from_openid !== currentOpenid);

      // 仅任务双方可查看任务内轻量沟通留言
      const isParty = task.publisher_openid === currentOpenid || (task.runner_openid && task.runner_openid === currentOpenid);
      const rawMsgs = isParty ? readList(STORAGE_KEYS.MESSAGES).filter(m => m.task_id === task._id) : [];
      const taskMessages = rawMsgs.map(m => {
        const sender = findUser(users, m.from_openid);
        return Object.assign({}, m, {
          from_nickname: sender ? sender.nickname : '校园同学',
          from_avatar: sender ? sender.avatar : DEFAULT_AVATARS[0],
          is_mine: m.from_openid === currentOpenid
        });
      });

      return {
        ok: true,
        task: enrichTask(task, users, currentOpenid),
        evaluations: taskEvals,
        messages: taskMessages,
        myEvaluated,
        otherEvaluated,
        currentOpenid
      };
    }

    if (action === 'sendMessage') {
      const tasks = readList(STORAGE_KEYS.TASKS);
      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在' };
      const isPublisher = task.publisher_openid === currentOpenid;
      const isRunner = task.runner_openid === currentOpenid;
      if (!isPublisher && !isRunner) {
        return { ok: false, message: '仅任务双方可使用站内快捷留言' };
      }
      if (!['doing', 'delivered'].includes(task.status)) {
        return { ok: false, message: '仅进行中或待确认任务支持快捷沟通' };
      }
      const content = String(payload.content || '').trim().slice(0, 120);
      if (!content) return { ok: false, message: '请输入留言内容' };

      const msgs = readList(STORAGE_KEYS.MESSAGES);
      const item = {
        _id: genId('msg'),
        task_id: task._id,
        from_openid: currentOpenid,
        from_role: isPublisher ? 'publisher' : 'runner',
        content,
        time: Date.now()
      };
      msgs.push(item);
      writeList(STORAGE_KEYS.MESSAGES, msgs);
      return { ok: true, messageItem: item };
    }

    if (action === 'suggestReward') {
      const tasks = readList(STORAGE_KEYS.TASKS);
      const campus = payload.campus || 'qhd';
      const type = payload.type || 'express';
      const campusTasks = tasks.filter(t => (t.campus || 'qhd') === campus);
      const matched = campusTasks.filter(t => t.type === type);
      const pool = matched.length >= 1 ? matched : campusTasks;
      const avg = pool.length
        ? Number((pool.reduce((s, t) => s + Number(t.reward || 5), 0) / pool.length).toFixed(1))
        : 5.0;
      const minSuggest = Math.max(2, Math.floor(avg));
      const maxSuggest = Math.min(20, Math.ceil(avg + 1));
      return {
        ok: true,
        avgReward: avg,
        minSuggest,
        maxSuggest,
        sampleCount: pool.length
      };
    }

    if (action === 'create') {
      const { user, users } = ensureCurrentUser();
      const tasks = readList(STORAGE_KEYS.TASKS);
      const reward = Number(payload.reward);
      if (!payload.title || !payload.pickup_addr || !payload.delivery_addr) {
        return { ok: false, message: '请完善任务标题、取件地点和送达地点' };
      }
      if (isNaN(reward) || reward < 1 || reward > 200) {
        return { ok: false, message: '悬赏金额需在 1 ~ 200 元之间' };
      }

      const now = Date.now();
      const expectMinutes = Number(payload.expect_minutes) || 60;
      const newTask = {
        _id: genId('task'),
        campus: payload.campus || 'qhd',
        publisher_openid: currentOpenid,
        runner_openid: '',
        type: payload.type || 'express',
        title: payload.title.trim(),
        desc: (payload.desc || '').trim(),
        secret_code: (payload.secret_code || '').trim(),
        pickup_addr: payload.pickup_addr.trim(),
        delivery_addr: payload.delivery_addr.trim(),
        pickup_location: payload.pickup_location || null,
        reward,
        status: 'pending',
        images: Array.isArray(payload.images) ? payload.images.slice(0, 3) : [],
        proof_image: '',
        cancel_request: null,
        cancel_reason: '',
        expect_time: payload.expect_time || (now + expectMinutes * 60 * 1000),
        publish_time: now,
        accept_time: null,
        deliver_time: null,
        finish_time: null
      };

      tasks.unshift(newTask);
      user.publish_count = (user.publish_count || 0) + 1;
      writeList(STORAGE_KEYS.TASKS, tasks);
      writeList(STORAGE_KEYS.USERS, users);

      return { ok: true, taskId: newTask._id, task: enrichTask(newTask, users, currentOpenid) };
    }

    if (action === 'accept') {
      const tasks = autoCancelExpiredPendingTasks();
      const { user, users } = ensureCurrentUser();
      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在' };
      if (task.publisher_openid === currentOpenid) {
        return { ok: false, message: '不能接取自己发布的任务哦' };
      }
      // 硬约束① + ②：仅 pending 状态可被抢单且单向流转
      if (task.status !== 'pending' || !ALLOWED_TRANSITIONS[task.status].includes('doing')) {
        return { ok: false, message: '手慢了，该任务已被其他同学抢走或已取消' };
      }
      if ((user.credit_score || 100) < 60) {
        return { ok: false, message: '您的信用分低于60分，暂时无法接单' };
      }

      task.status = 'doing';
      task.runner_openid = currentOpenid;
      task.accept_time = Date.now();
      user.accept_count = (user.accept_count || 0) + 1;
      writeList(STORAGE_KEYS.TASKS, tasks);
      writeList(STORAGE_KEYS.USERS, users);

      return { ok: true, message: '抢单成功！请尽快前往办理' };
    }

    if (action === 'deliver') {
      const tasks = readList(STORAGE_KEYS.TASKS);
      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在' };
      if (task.runner_openid !== currentOpenid) {
        return { ok: false, message: '仅接单跑腿员可操作送达' };
      }
      if (task.status !== 'doing' || !ALLOWED_TRANSITIONS[task.status].includes('delivered')) {
        return { ok: false, message: '当前任务状态不可标记送达' };
      }

      task.status = 'delivered';
      task.deliver_time = Date.now();
      task.cancel_request = null;
      if (payload.proof_image) {
        task.proof_image = payload.proof_image;
      }
      writeList(STORAGE_KEYS.TASKS, tasks);
      return { ok: true, message: '已标记送达，等待发单同学确认' };
    }

    if (action === 'confirm') {
      const tasks = readList(STORAGE_KEYS.TASKS);
      const users = readList(STORAGE_KEYS.USERS);
      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在' };
      if (task.publisher_openid !== currentOpenid) {
        return { ok: false, message: '仅发单人可确认完成' };
      }
      if (task.status !== 'delivered' || !ALLOWED_TRANSITIONS[task.status].includes('done')) {
        return { ok: false, message: '当前任务状态不可确认完成' };
      }

      task.status = 'done';
      task.finish_time = Date.now();
      const runner = findUser(users, task.runner_openid);
      if (runner) {
        runner.finish_count = (runner.finish_count || 0) + 1;
        appendCreditLog(users, runner._openid, 1, '按时完成校园跑腿任务奖励', task._id);
      }
      writeList(STORAGE_KEYS.TASKS, tasks);
      writeList(STORAGE_KEYS.USERS, users);
      return { ok: true, message: '任务已完成！快去互评吧' };
    }

    if (action === 'cancel') {
      const tasks = readList(STORAGE_KEYS.TASKS);
      const users = readList(STORAGE_KEYS.USERS);
      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在' };

      const isPublisher = task.publisher_openid === currentOpenid;
      const isRunner = task.runner_openid === currentOpenid;
      if (!isPublisher && !isRunner) {
        return { ok: false, message: '无权操作该任务' };
      }

      // 场景 A：待接单状态，发单人可直接取消
      if (task.status === 'pending') {
        if (!isPublisher) return { ok: false, message: '仅发单人可取消待接单任务' };
        task.status = 'cancelled';
        task.cancel_reason = payload.reason || '发单同学主动取消';
        writeList(STORAGE_KEYS.TASKS, tasks);
        return { ok: true, message: '任务已取消' };
      }

      // 场景 B：进行中状态（硬约束③：不得单方无责取消）
      if (task.status === 'doing') {
        const mode = payload.mode || 'request'; // request | agree | reject | breach

        if (mode === 'request') {
          if (task.cancel_request && task.cancel_request.by_openid === currentOpenid) {
            return { ok: false, message: '您已发起取消申请，请等待对方确认' };
          }
          task.cancel_request = {
            by_openid: currentOpenid,
            by_role: isPublisher ? 'publisher' : 'runner',
            reason: payload.reason || '临时有事协商取消',
            time: Date.now()
          };
          writeList(STORAGE_KEYS.TASKS, tasks);
          return { ok: true, message: '已发送协商取消申请，对方同意后立即生效' };
        }

        if (mode === 'agree') {
          if (!task.cancel_request || task.cancel_request.by_openid === currentOpenid) {
            return { ok: false, message: '暂无对方的取消申请' };
          }
          task.status = 'cancelled';
          task.cancel_reason = `双方协商一致取消（${task.cancel_request.reason}）`;
          task.cancel_request = null;
          writeList(STORAGE_KEYS.TASKS, tasks);
          return { ok: true, message: '已同意协商取消，双方均不扣信用分' };
        }

        if (mode === 'reject') {
          if (!task.cancel_request || task.cancel_request.by_openid === currentOpenid) {
            return { ok: false, message: '暂无对方的取消申请' };
          }
          task.cancel_request = null;
          writeList(STORAGE_KEYS.TASKS, tasks);
          return { ok: true, message: '已拒绝取消申请，任务继续进行' };
        }

        if (mode === 'breach') {
          task.status = 'cancelled';
          task.cancel_request = null;
          const roleName = isPublisher ? '发单方' : '跑腿员';
          task.cancel_reason = `${roleName}单方违约取消（已扣10信用分）`;
          appendCreditLog(users, currentOpenid, -10, `进行中任务单方违约取消：${task.title.slice(0, 12)}`, task._id);
          writeList(STORAGE_KEYS.TASKS, tasks);
          writeList(STORAGE_KEYS.USERS, users);
          return { ok: true, message: '已强制取消并记录违约（信用分 -10）' };
        }
      }

      return { ok: false, message: '当前任务状态不可取消' };
    }

    if (action === 'myTasks') {
      const tasks = autoCancelExpiredPendingTasks();
      const users = readList(STORAGE_KEYS.USERS);
      const evals = readList(STORAGE_KEYS.EVALS);
      const tab = payload.tab || 'published'; // published | accepted
      const status = payload.status || 'all';

      let list = tasks.filter(t =>
        tab === 'published'
          ? t.publisher_openid === currentOpenid
          : t.runner_openid === currentOpenid
      );

      if (status !== 'all') {
        list = list.filter(t => t.status === status);
      }

      list.sort((a, b) => (b.publish_time || 0) - (a.publish_time || 0));

      const enriched = list.map(t => {
        const item = enrichTask(t, users, currentOpenid);
        item.my_evaluated = evals.some(e => e.task_id === t._id && e.from_openid === currentOpenid);
        return item;
      });

      return { ok: true, list: enriched };
    }
  }

  // ================= 3. evalService =================
  if (serviceName === 'evalService') {
    if (action === 'submit') {
      const tasks = readList(STORAGE_KEYS.TASKS);
      const users = readList(STORAGE_KEYS.USERS);
      const evals = readList(STORAGE_KEYS.EVALS);

      const task = tasks.find(t => t._id === payload.taskId);
      if (!task) return { ok: false, message: '任务不存在' };
      if (task.status !== 'done') {
        return { ok: false, message: '仅已完成的任务可进行双向评价' };
      }

      const isPublisher = task.publisher_openid === currentOpenid;
      const isRunner = task.runner_openid === currentOpenid;
      if (!isPublisher && !isRunner) {
        return { ok: false, message: '您不是该任务参与方，无法评价' };
      }

      // 防重复评价校验
      const exists = evals.some(e => e.task_id === task._id && e.from_openid === currentOpenid);
      if (exists) {
        return { ok: false, message: '您已评价过该任务，不可重复提交' };
      }

      const stars = Math.max(1, Math.min(5, Math.round(Number(payload.stars) || 5)));
      const toOpenid = isPublisher ? task.runner_openid : task.publisher_openid;

      const record = {
        _id: genId('eval'),
        task_id: task._id,
        from_openid: currentOpenid,
        to_openid: toOpenid,
        from_role: isPublisher ? 'publisher' : 'runner',
        stars,
        tags: Array.isArray(payload.tags) ? payload.tags : [],
        content: (payload.content || '').trim() || '系统默认好评，合作非常愉快！',
        time: Date.now()
      };

      evals.unshift(record);
      writeList(STORAGE_KEYS.EVALS, evals);

      // 重算被评价者均分与评价次数
      const toUser = findUser(users, toOpenid);
      if (toUser) {
        const received = evals.filter(e => e.to_openid === toOpenid);
        const sumStars = received.reduce((s, e) => s + Number(e.stars || 5), 0);
        toUser.rating_count = received.length;
        toUser.rating_avg = Number((sumStars / received.length).toFixed(1));

        // 信用分联动
        if (stars >= 4) {
          appendCreditLog(users, toOpenid, 2, `收到${stars}星好评信用奖励`, task._id);
        } else if (stars <= 2) {
          appendCreditLog(users, toOpenid, -5, `收到${stars}星差评信用扣减`, task._id);
        }
        writeList(STORAGE_KEYS.USERS, users);
      }

      return { ok: true, evaluation: record, message: '评价提交成功，感谢您的反馈！' };
    }

    if (action === 'listByUser') {
      const targetOpenid = payload.openid || currentOpenid;
      const evals = readList(STORAGE_KEYS.EVALS);
      const users = readList(STORAGE_KEYS.USERS);
      const tasks = readList(STORAGE_KEYS.TASKS);

      const list = evals
        .filter(e => e.to_openid === targetOpenid)
        .map(e => {
          const fromUser = findUser(users, e.from_openid);
          const task = tasks.find(t => t._id === e.task_id);
          return Object.assign({}, e, {
            from_nickname: fromUser ? fromUser.nickname : '校园同学',
            from_avatar: fromUser ? fromUser.avatar : DEFAULT_AVATARS[0],
            task_title: task ? task.title : '校园跑腿任务'
          });
        });

      return { ok: true, list };
    }
  }

  // ================= 4. statsService =================
  if (serviceName === 'statsService') {
    const allTasks = autoCancelExpiredPendingTasks();
    const campus = payload.campus || '';
    const tasks = campus && campus !== 'all'
      ? allTasks.filter(t => (t.campus || 'qhd') === campus)
      : allTasks;
    const users = readList(STORAGE_KEYS.USERS);

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter(t => t.status === 'done');
    const pendingTasks = tasks.filter(t => t.status === 'pending');
    const avgReward = totalTasks > 0
      ? Number((tasks.reduce((s, t) => s + Number(t.reward || 0), 0) / totalTasks).toFixed(1))
      : 0;
    const avgMinutes = doneTasks.length > 0
      ? Math.max(8, Math.round(
          doneTasks.reduce((s, t) => s + Math.max(10 * 60000, ((t.deliver_time || t.finish_time || Date.now()) - (t.accept_time || t.publish_time || Date.now()))), 0) /
          doneTasks.length / 60000
        ))
      : 18;

    // 热门取件点 Top 5
    const spotMap = {};
    tasks.forEach(t => {
      const spot = t.pickup_addr || '校内其他地点';
      if (!spotMap[spot]) {
        spotMap[spot] = { name: spot, count: 0, totalReward: 0 };
      }
      spotMap[spot].count += 1;
      spotMap[spot].totalReward += Number(t.reward || 0);
    });
    const hotSpots = Object.values(spotMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map((item, idx, arr) => ({
        rank: idx + 1,
        name: item.name,
        count: item.count,
        avgReward: Number((item.totalReward / item.count).toFixed(1)),
        percent: arr[0].count > 0 ? Math.round((item.count / arr[0].count) * 100) : 0
      }));

    // 任务类型分布
    const typeCounts = { express: 0, buy: 0, queue: 0, other: 0 };
    tasks.forEach(t => {
      const k = typeCounts[t.type] !== undefined ? t.type : 'other';
      typeCounts[k] += 1;
    });
    const typeDist = [
      { key: 'express', label: '取快递', icon: '📦', count: typeCounts.express, color: '#1B3A6B' },
      { key: 'buy', label: '代买', icon: '☕', count: typeCounts.buy, color: '#E05297' },
      { key: 'queue', label: '代排队', icon: '⏱', count: typeCounts.queue, color: '#7C5CBF' },
      { key: 'other', label: '其他', icon: '🤝', count: typeCounts.other, color: '#2A5298' }
    ].map(item => Object.assign({}, item, {
      percent: totalTasks > 0 ? Math.round((item.count / totalTasks) * 100) : 0
    }));

    // 金牌跑腿员红榜
    const topRunners = users
      .slice()
      .sort((a, b) => (b.finish_count || 0) - (a.finish_count || 0) || (b.rating_avg || 0) - (a.rating_avg || 0))
      .slice(0, 5)
      .map((u, idx) => ({
        rank: idx + 1,
        _openid: u._openid,
        nickname: u.nickname,
        avatar: u.avatar,
        finish_count: u.finish_count || 0,
        rating_avg: u.rating_avg || 5.0,
        credit_score: u.credit_score || 100
      }));

    return {
      ok: true,
      summary: {
        totalTasks,
        doneCount: doneTasks.length,
        pendingCount: pendingTasks.length,
        avgReward,
        avgMinutes
      },
      hotSpots,
      typeDist,
      topRunners
    };
  }

  // ================= 5. seedDemoData =================
  if (serviceName === 'seedDemoData') {
    return ensureSeeded(true);
  }

  return { ok: false, message: `未知服务调用: ${serviceName}.${action}` };
}

module.exports = {
  dispatch,
  ensureSeeded,
  getCurrentOpenid
};
