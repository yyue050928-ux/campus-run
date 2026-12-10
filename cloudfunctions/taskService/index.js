// 云函数：taskService —— 任务池查询、发布、原子防抢单、单向状态流转、协商/违约取消、超时自动取消
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const ALLOWED_TRANSITIONS = {
  pending: ['doing', 'cancelled'],
  doing: ['delivered', 'cancelled'],
  delivered: ['done'],
  done: [],
  cancelled: []
};

async function cancelExpiredPendingTasks() {
  const now = Date.now();
  await db.collection('tasks').where({
    status: 'pending',
    expect_time: _.lt(now)
  }).update({
    data: {
      status: 'cancelled',
      cancel_reason: '超过期望完成时间无人接单，系统自动取消'
    }
  });
}

async function getUserMap(openids = []) {
  const unique = Array.from(new Set(openids.filter(Boolean)));
  if (!unique.length) return {};
  const res = await db.collection('users').where({ _openid: _.in(unique) }).limit(100).get();
  const map = {};
  (res.data || []).forEach(u => {
    map[u._openid] = {
      _openid: u._openid,
      nickname: u.nickname,
      avatar: u.avatar,
      rating_avg: u.rating_avg || 5.0,
      rating_count: u.rating_count || 0,
      credit_score: u.credit_score || 100
    };
  });
  return map;
}

function attachUsersAndMask(task, userMap, viewerOpenid) {
  const isParty = task.publisher_openid === viewerOpenid || (task.runner_openid && task.runner_openid === viewerOpenid);
  return Object.assign({}, task, {
    secret_code: isParty ? (task.secret_code || '') : '',
    has_secret_code: Boolean(task.secret_code),
    publisher_info: userMap[task.publisher_openid] || { nickname: '校园同学', avatar: '', rating_avg: 5.0, rating_count: 0, credit_score: 100 },
    runner_info: task.runner_openid ? (userMap[task.runner_openid] || null) : null
  });
}

async function adjustCredit(userOpenid, delta, reason, taskId) {
  const res = await db.collection('users').where({ _openid: userOpenid }).limit(1).get();
  const user = res.data[0];
  if (!user) return;
  const next = Math.max(0, Math.min(120, (user.credit_score || 100) + delta));
  await db.collection('users').doc(user._id).update({ data: { credit_score: next } });
  await db.collection('credit_logs').add({
    data: {
      user_openid: userOpenid,
      task_id: taskId || '',
      change: delta,
      balance_after: next,
      reason,
      time: Date.now()
    }
  });
}

exports.main = async (event) => {
  // 定时触发器调用：自动清理超时待接单任务
  if (event && event.Type === 'Timer') {
    await cancelExpiredPendingTasks();
    return { ok: true, timer: true };
  }

  const { OPENID } = cloud.getWXContext();
  const { action } = event || {};

  // 1. 任务池列表（含超时懒清理 + 多维筛选排序 + 分页）
  if (action === 'list') {
    await cancelExpiredPendingTasks();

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
    } = event;

    const where = {};
    if (campus && campus !== 'all') where.campus = campus;
    if (statusFilter === 'pending') {
      where.status = 'pending';
    } else if (statusFilter === 'open') {
      where.status = _.in(['pending', 'doing']);
    }

    if (type && type !== 'all') where.type = type;
    if (rewardFilter === 'low') where.reward = _.lt(5);
    else if (rewardFilter === 'mid') where.reward = _.gte(5).and(_.lte(10));
    else if (rewardFilter === 'high') where.reward = _.gt(10);

    if (pickupSpot) {
      where.pickup_addr = db.RegExp({ regexp: pickupSpot, options: 'i' });
    }
    if (keyword && String(keyword).trim()) {
      const reg = db.RegExp({ regexp: String(keyword).trim(), options: 'i' });
      where.title = reg;
    }

    let query = db.collection('tasks').where(where);
    if (sortBy === 'reward_desc') query = query.orderBy('reward', 'desc');
    else if (sortBy === 'deadline_asc') query = query.orderBy('expect_time', 'asc');
    else query = query.orderBy('publish_time', 'desc');

    const skip = (page - 1) * pageSize;
    const [listRes, countRes, pendingRes] = await Promise.all([
      query.skip(skip).limit(pageSize).get(),
      db.collection('tasks').where(where).count(),
      db.collection('tasks').where({ status: 'pending' }).count()
    ]);

    const raw = listRes.data || [];
    const openids = [];
    raw.forEach(t => {
      openids.push(t.publisher_openid);
      if (t.runner_openid) openids.push(t.runner_openid);
    });
    const userMap = await getUserMap(openids);

    return {
      ok: true,
      list: raw.map(t => attachUsersAndMask(t, userMap, OPENID)),
      total: countRes.total || 0,
      pendingCount: pendingRes.total || 0,
      hasMore: skip + raw.length < (countRes.total || 0)
    };
  }

  // 2. 任务详情
  if (action === 'detail') {
    await cancelExpiredPendingTasks();
    const taskRes = await db.collection('tasks').doc(event.taskId).get().catch(() => null);
    if (!taskRes || !taskRes.data) return { ok: false, message: '任务不存在' };
    const task = taskRes.data;

    const evalRes = await db.collection('evaluations').where({ task_id: task._id }).orderBy('time', 'desc').get();
    const evals = evalRes.data || [];
    const openids = [task.publisher_openid, task.runner_openid].concat(evals.map(e => e.from_openid));
    const userMap = await getUserMap(openids);

    return {
      ok: true,
      task: attachUsersAndMask(task, userMap, OPENID),
      evaluations: evals.map(e => Object.assign({}, e, {
        from_nickname: (userMap[e.from_openid] && userMap[e.from_openid].nickname) || '校园同学',
        from_avatar: (userMap[e.from_openid] && userMap[e.from_openid].avatar) || ''
      })),
      myEvaluated: evals.some(e => e.from_openid === OPENID),
      otherEvaluated: evals.some(e => e.from_openid !== OPENID),
      currentOpenid: OPENID
    };
  }

  // 3. 发布任务
  if (action === 'create') {
    const reward = Number(event.reward);
    if (!event.title || !event.pickup_addr || !event.delivery_addr) {
      return { ok: false, message: '请完善任务标题、取件地点和送达地点' };
    }
    if (isNaN(reward) || reward < 1 || reward > 200) {
      return { ok: false, message: '悬赏金额需在 1~200 元之间' };
    }
    const now = Date.now();
    const expectMinutes = Number(event.expect_minutes) || 60;
    const data = {
      campus: event.campus || 'qhd',
      publisher_openid: OPENID,
      runner_openid: '',
      type: event.type || 'express',
      title: String(event.title).trim(),
      desc: String(event.desc || '').trim(),
      secret_code: String(event.secret_code || '').trim(),
      pickup_addr: String(event.pickup_addr).trim(),
      delivery_addr: String(event.delivery_addr).trim(),
      pickup_location: event.pickup_location || null,
      reward,
      status: 'pending',
      images: Array.isArray(event.images) ? event.images.slice(0, 3) : [],
      proof_image: '',
      cancel_request: null,
      cancel_reason: '',
      expect_time: now + expectMinutes * 60 * 1000,
      publish_time: now,
      accept_time: null,
      deliver_time: null,
      finish_time: null
    };
    const addRes = await db.collection('tasks').add({ data });
    return { ok: true, taskId: addRes._id };
  }

  // 4. 接单（硬约束①：条件更新 where({_id, status: 'pending'}) 原子防抢单）
  if (action === 'accept') {
    await cancelExpiredPendingTasks();
    const taskRes = await db.collection('tasks').doc(event.taskId).get().catch(() => null);
    if (!taskRes || !taskRes.data) return { ok: false, message: '任务不存在' };
    if (taskRes.data.publisher_openid === OPENID) {
      return { ok: false, message: '不能接取自己发布的任务哦' };
    }

    const userRes = await db.collection('users').where({ _openid: OPENID }).limit(1).get();
    if (userRes.data[0] && (userRes.data[0].credit_score || 100) < 60) {
      return { ok: false, message: '您的信用分低于60分，暂时无法接单' };
    }

    const updateRes = await db.collection('tasks').where({
      _id: event.taskId,
      status: 'pending'
    }).update({
      data: {
        status: 'doing',
        runner_openid: OPENID,
        accept_time: Date.now()
      }
    });

    if (!updateRes.stats || updateRes.stats.updated !== 1) {
      return { ok: false, message: '手慢了，该任务已被其他同学抢走或已取消' };
    }
    return { ok: true, message: '抢单成功！请尽快前往办理' };
  }

  // 5. 跑腿员标记送达（doing -> delivered）
  if (action === 'deliver') {
    const updateRes = await db.collection('tasks').where({
      _id: event.taskId,
      runner_openid: OPENID,
      status: 'doing'
    }).update({
      data: {
        status: 'delivered',
        deliver_time: Date.now(),
        cancel_request: null,
        proof_image: event.proof_image || ''
      }
    });
    if (!updateRes.stats || updateRes.stats.updated !== 1) {
      return { ok: false, message: '当前任务状态不可标记送达或无权限' };
    }
    return { ok: true, message: '已标记送达，等待发单同学确认' };
  }

  // 6. 发单方确认完成（delivered -> done）
  if (action === 'confirm') {
    const taskRes = await db.collection('tasks').doc(event.taskId).get().catch(() => null);
    if (!taskRes || !taskRes.data) return { ok: false, message: '任务不存在' };

    const updateRes = await db.collection('tasks').where({
      _id: event.taskId,
      publisher_openid: OPENID,
      status: 'delivered'
    }).update({
      data: {
        status: 'done',
        finish_time: Date.now()
      }
    });
    if (!updateRes.stats || updateRes.stats.updated !== 1) {
      return { ok: false, message: '当前状态不可确认完成或无权限' };
    }

    if (taskRes.data.runner_openid) {
      await adjustCredit(taskRes.data.runner_openid, 1, '按时完成校园跑腿任务奖励', event.taskId);
    }
    return { ok: true, message: '任务已完成！快去互评吧' };
  }

  // 7. 取消任务（pending直接取消；doing须协商确认或违约扣10信用分）
  if (action === 'cancel') {
    const taskRes = await db.collection('tasks').doc(event.taskId).get().catch(() => null);
    if (!taskRes || !taskRes.data) return { ok: false, message: '任务不存在' };
    const task = taskRes.data;
    const isPublisher = task.publisher_openid === OPENID;
    const isRunner = task.runner_openid === OPENID;
    if (!isPublisher && !isRunner) return { ok: false, message: '无权操作该任务' };

    if (!ALLOWED_TRANSITIONS[task.status].includes('cancelled')) {
      return { ok: false, message: '当前任务状态不可取消' };
    }

    if (task.status === 'pending') {
      if (!isPublisher) return { ok: false, message: '仅发单人可取消待接单任务' };
      await db.collection('tasks').where({ _id: task._id, status: 'pending' }).update({
        data: { status: 'cancelled', cancel_reason: event.reason || '发单同学主动取消' }
      });
      return { ok: true, message: '任务已取消' };
    }

    // doing 态（硬约束③）
    const mode = event.mode || 'request';
    if (mode === 'request') {
      await db.collection('tasks').where({ _id: task._id, status: 'doing' }).update({
        data: {
          cancel_request: {
            by_openid: OPENID,
            by_role: isPublisher ? 'publisher' : 'runner',
            reason: event.reason || '临时有事协商取消',
            time: Date.now()
          }
        }
      });
      return { ok: true, message: '已发起协商取消申请，等待对方确认' };
    }

    if (mode === 'agree') {
      if (!task.cancel_request || task.cancel_request.by_openid === OPENID) {
        return { ok: false, message: '暂无对方的取消申请' };
      }
      await db.collection('tasks').where({ _id: task._id, status: 'doing' }).update({
        data: {
          status: 'cancelled',
          cancel_reason: `双方协商一致取消（${task.cancel_request.reason}）`,
          cancel_request: null
        }
      });
      return { ok: true, message: '已同意协商取消，双方均不扣信用分' };
    }

    if (mode === 'reject') {
      await db.collection('tasks').where({ _id: task._id, status: 'doing' }).update({
        data: { cancel_request: null }
      });
      return { ok: true, message: '已拒绝取消申请，任务继续履约' };
    }

    if (mode === 'breach') {
      const roleName = isPublisher ? '发单方' : '跑腿员';
      await db.collection('tasks').where({ _id: task._id, status: 'doing' }).update({
        data: {
          status: 'cancelled',
          cancel_request: null,
          cancel_reason: `${roleName}单方违约取消（已扣10信用分）`
        }
      });
      await adjustCredit(OPENID, -10, `进行中任务单方违约取消：${task.title.slice(0, 12)}`, task._id);
      return { ok: true, message: '已违约取消（信用分 -10）' };
    }
  }

  // 8. 我的发布 / 我的接单
  if (action === 'myTasks') {
    await cancelExpiredPendingTasks();
    const where = event.tab === 'accepted'
      ? { runner_openid: OPENID }
      : { publisher_openid: OPENID };
    if (event.status && event.status !== 'all') where.status = event.status;

    const [taskRes, evalRes] = await Promise.all([
      db.collection('tasks').where(where).orderBy('publish_time', 'desc').limit(50).get(),
      db.collection('evaluations').where({ from_openid: OPENID }).limit(100).get()
    ]);

    const raw = taskRes.data || [];
    const evalSet = new Set((evalRes.data || []).map(e => e.task_id));
    const openids = [];
    raw.forEach(t => {
      openids.push(t.publisher_openid);
      if (t.runner_openid) openids.push(t.runner_openid);
    });
    const userMap = await getUserMap(openids);

    return {
      ok: true,
      list: raw.map(t => Object.assign(attachUsersAndMask(t, userMap, OPENID), {
        my_evaluated: evalSet.has(t._id)
      }))
    };
  }

  // 9. 智能建议悬赏价（基于当前校区同类型历史均价）
  if (action === 'suggestReward') {
    const campus = event.campus || 'qhd';
    const type = event.type || 'express';
    const res = await db.collection('tasks').where({ campus }).limit(100).get();
    const all = res.data || [];
    const matched = all.filter(t => t.type === type);
    const pool = matched.length ? matched : all;
    const avg = pool.length ? Number((pool.reduce((s, t) => s + Number(t.reward || 5), 0) / pool.length).toFixed(1)) : 5.0;
    return { ok: true, avgReward: avg, minSuggest: Math.max(2, Math.floor(avg)), maxSuggest: Math.min(20, Math.ceil(avg + 1)), sampleCount: pool.length };
  }

  return { ok: false, message: '未知 taskService action' };
};
