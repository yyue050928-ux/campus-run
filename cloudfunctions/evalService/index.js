// 云函数：evalService —— 双向评价防重提交、评分实时重算、信用分联动
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event || {};

  if (action === 'submit') {
    const taskRes = await db.collection('tasks').doc(event.taskId).get().catch(() => null);
    if (!taskRes || !taskRes.data) return { ok: false, message: '任务不存在' };
    const task = taskRes.data;
    if (task.status !== 'done') return { ok: false, message: '仅已完成任务可互评' };

    const isPublisher = task.publisher_openid === OPENID;
    const isRunner = task.runner_openid === OPENID;
    if (!isPublisher && !isRunner) return { ok: false, message: '无权评价该任务' };

    // 防重复评价校验
    const dupRes = await db.collection('evaluations').where({
      task_id: task._id,
      from_openid: OPENID
    }).count();
    if (dupRes.total > 0) {
      return { ok: false, message: '您已评价过该任务，不可重复提交' };
    }

    const stars = Math.max(1, Math.min(5, Math.round(Number(event.stars) || 5)));
    const toOpenid = isPublisher ? task.runner_openid : task.publisher_openid;
    const record = {
      task_id: task._id,
      from_openid: OPENID,
      to_openid: toOpenid,
      from_role: isPublisher ? 'publisher' : 'runner',
      stars,
      tags: Array.isArray(event.tags) ? event.tags : [],
      content: String(event.content || '').trim() || '系统默认好评，合作非常愉快！',
      time: Date.now()
    };

    await db.collection('evaluations').add({ data: record });

    // 重新计算被评价者累计均分与信用分
    const allReceived = await db.collection('evaluations').where({ to_openid: toOpenid }).limit(200).get();
    const list = allReceived.data || [];
    const avg = list.length
      ? Number((list.reduce((s, e) => s + Number(e.stars || 5), 0) / list.length).toFixed(1))
      : 5.0;

    const userRes = await db.collection('users').where({ _openid: toOpenid }).limit(1).get();
    const targetUser = userRes.data[0];
    if (targetUser) {
      const creditDelta = stars >= 4 ? 2 : (stars <= 2 ? -5 : 0);
      const nextCredit = Math.max(0, Math.min(120, (targetUser.credit_score || 100) + creditDelta));
      await db.collection('users').doc(targetUser._id).update({
        data: {
          rating_avg: avg,
          rating_count: list.length,
          credit_score: nextCredit
        }
      });

      if (creditDelta !== 0) {
        await db.collection('credit_logs').add({
          data: {
            user_openid: toOpenid,
            task_id: task._id,
            change: creditDelta,
            balance_after: nextCredit,
            reason: creditDelta > 0 ? `收到${stars}星好评信用奖励` : `收到${stars}星差评信用扣减`,
            time: Date.now()
          }
        });
      }
    }

    return { ok: true, evaluation: record, message: '评价提交成功！' };
  }

  if (action === 'listByUser') {
    const targetOpenid = event.openid || OPENID;
    const res = await db.collection('evaluations').where({ to_openid: targetOpenid }).orderBy('time', 'desc').limit(50).get();
    const list = res.data || [];
    const fromOpenids = Array.from(new Set(list.map(e => e.from_openid)));
    const taskIds = Array.from(new Set(list.map(e => e.task_id)));

    const [usersRes, tasksRes] = await Promise.all([
      fromOpenids.length ? db.collection('users').where({ _openid: _.in(fromOpenids) }).get() : Promise.resolve({ data: [] }),
      taskIds.length ? db.collection('tasks').where({ _id: _.in(taskIds) }).get() : Promise.resolve({ data: [] })
    ]);

    const uMap = {};
    (usersRes.data || []).forEach(u => { uMap[u._openid] = u; });
    const tMap = {};
    (tasksRes.data || []).forEach(t => { tMap[t._id] = t; });

    return {
      ok: true,
      list: list.map(e => Object.assign({}, e, {
        from_nickname: (uMap[e.from_openid] && uMap[e.from_openid].nickname) || '校园同学',
        from_avatar: (uMap[e.from_openid] && uMap[e.from_openid].avatar) || '',
        task_title: (tMap[e.task_id] && tMap[e.task_id].title) || '校园跑腿任务'
      }))
    };
  }

  return { ok: false, message: '未知 evalService action' };
};
