// 云函数：statsService —— 热门取件点 Top 5、需求分布与金牌跑腿员红榜聚合
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async () => {
  const [tasksRes, usersRes] = await Promise.all([
    db.collection('tasks').limit(200).get(),
    db.collection('users').limit(100).get()
  ]);

  const tasks = tasksRes.data || [];
  const users = usersRes.data || [];

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'done');
  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const avgReward = totalTasks
    ? Number((tasks.reduce((s, t) => s + Number(t.reward || 0), 0) / totalTasks).toFixed(1))
    : 0;
  const avgMinutes = doneTasks.length
    ? Math.max(8, Math.round(
        doneTasks.reduce((s, t) => s + Math.max(10 * 60000, ((t.deliver_time || t.finish_time || Date.now()) - (t.accept_time || t.publish_time || Date.now()))), 0) /
        doneTasks.length / 60000
      ))
    : 18;

  // 热门取件点 Top 5
  const spotMap = {};
  tasks.forEach(t => {
    const spot = t.pickup_addr || '校内其他地点';
    if (!spotMap[spot]) spotMap[spot] = { name: spot, count: 0, totalReward: 0 };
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
      percent: arr[0].count ? Math.round((item.count / arr[0].count) * 100) : 0
    }));

  // 任务类型分布
  const tc = { express: 0, buy: 0, queue: 0, other: 0 };
  tasks.forEach(t => { tc[tc[t.type] !== undefined ? t.type : 'other'] += 1; });
  const typeDist = [
    { key: 'express', label: '取快递', icon: '📦', count: tc.express, color: '#1B3A6B' },
    { key: 'buy', label: '代买', icon: '☕', count: tc.buy, color: '#E05297' },
    { key: 'queue', label: '代排队', icon: '⏱', count: tc.queue, color: '#7C5CBF' },
    { key: 'other', label: '其他', icon: '🤝', count: tc.other, color: '#2A5298' }
  ].map(item => Object.assign({}, item, {
    percent: totalTasks ? Math.round((item.count / totalTasks) * 100) : 0
  }));

  // 统计各跑腿员完单数
  const finishCountMap = {};
  doneTasks.forEach(t => {
    if (t.runner_openid) finishCountMap[t.runner_openid] = (finishCountMap[t.runner_openid] || 0) + 1;
  });

  const topRunners = users
    .map(u => ({
      _openid: u._openid,
      nickname: u.nickname,
      avatar: u.avatar,
      finish_count: finishCountMap[u._openid] || u.finish_count || 0,
      rating_avg: u.rating_avg || 5.0,
      credit_score: u.credit_score || 100
    }))
    .sort((a, b) => b.finish_count - a.finish_count || b.rating_avg - a.rating_avg)
    .slice(0, 5)
    .map((u, idx) => Object.assign({ rank: idx + 1 }, u));

  return {
    ok: true,
    summary: { totalTasks, doneCount: doneTasks.length, pendingCount: pendingTasks.length, avgReward, avgMinutes },
    hotSpots,
    typeDist,
    topRunners
  };
};
