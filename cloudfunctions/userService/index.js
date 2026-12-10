// 云函数：userService —— 微信登录、资料更新、信用分流水查询
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DEFAULT_AVATAR = 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0';

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event || {};

  if (action === 'login') {
    const res = await db.collection('users').where({ _openid: OPENID }).limit(1).get();
    let user = res.data[0];

    if (!user) {
      const now = Date.now();
      const newUser = {
        _openid: OPENID,
        nickname: '校园同学',
        avatar: DEFAULT_AVATAR,
        is_profile_set: false,
        rating_avg: 5.0,
        rating_count: 0,
        credit_score: 100,
        publish_count: 0,
        accept_count: 0,
        finish_count: 0,
        create_time: now
      };
      const addRes = await db.collection('users').add({ data: newUser });
      user = Object.assign({ _id: addRes._id }, newUser);

      await db.collection('credit_logs').add({
        data: {
          user_openid: OPENID,
          task_id: '',
          change: 100,
          balance_after: 100,
          reason: '新同学注册初始信用分',
          time: now
        }
      });
    }

    // 实时统计发单/接单/完单/记账收益/待评价数
    const [pubRes, accRes, evalRes] = await Promise.all([
      db.collection('tasks').where({ publisher_openid: OPENID }).limit(100).get(),
      db.collection('tasks').where({ runner_openid: OPENID }).limit(100).get(),
      db.collection('evaluations').where({ from_openid: OPENID }).limit(100).get()
    ]);

    const pubList = pubRes.data || [];
    const accList = accRes.data || [];
    const evaluatedTaskIds = new Set((evalRes.data || []).map(e => e.task_id));

    const finishList = accList.filter(t => t.status === 'done');
    const earnedReward = finishList.reduce((s, t) => s + Number(t.reward || 0), 0);
    const doneAll = pubList.concat(accList).filter(t => t.status === 'done');
    const pendingEvalCount = doneAll.filter(t => !evaluatedTaskIds.has(t._id)).length;

    return {
      ok: true,
      user: Object.assign({}, user, {
        publish_count: pubList.length,
        accept_count: accList.length,
        finish_count: finishList.length,
        earned_reward: earnedReward,
        pending_eval_count: pendingEvalCount
      })
    };
  }

  if (action === 'updateProfile') {
    const patch = { is_profile_set: true };
    if (event.nickname && String(event.nickname).trim()) {
      patch.nickname = String(event.nickname).trim().slice(0, 16);
    }
    if (event.avatar) {
      patch.avatar = event.avatar;
    }
    await db.collection('users').where({ _openid: OPENID }).update({ data: patch });
    const latest = await db.collection('users').where({ _openid: OPENID }).limit(1).get();
    return { ok: true, user: latest.data[0] || null };
  }

  if (action === 'verifyStudent') {
    const college = String(event.college || '').trim();
    const tail = String(event.student_no_tail || '').replace(/\D/g, '').slice(-4);
    if (!college || tail.length < 4) return { ok: false, message: '请选择学院并填写学号后4位' };
    const uRes = await db.collection('users').where({ _openid: OPENID }).limit(1).get();
    const cur = uRes.data[0];
    const firstTime = cur && !cur.is_verified;
    const nextCredit = Math.min(120, ((cur && cur.credit_score) || 100) + (firstTime ? 3 : 0));
    await db.collection('users').where({ _openid: OPENID }).update({
      data: {
        is_verified: true,
        college,
        student_no_tail: `202* **** ${tail}`,
        credit_score: nextCredit
      }
    });
    if (firstTime) {
      await db.collection('credit_logs').add({
        data: { user_openid: OPENID, task_id: '', change: 3, balance_after: nextCredit, reason: '完成东北大学校友身份认证奖励', time: Date.now() }
      });
    }
    return { ok: true, message: firstTime ? '认证成功！信用分 +3' : '校友认证信息已更新' };
  }

  if (action === 'creditLogs') {
    const res = await db
      .collection('credit_logs')
      .where({ user_openid: OPENID })
      .orderBy('time', 'desc')
      .limit(50)
      .get();
    return { ok: true, list: res.data || [] };
  }

  return { ok: false, message: '未知 userService action' };
};
