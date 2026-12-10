// 云函数：seedDemoData —— 向云数据库一键写入校园演示示例数据，方便答辩与体验版评审
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async () => {
  const now = Date.now();
  const min = 60 * 1000;
  const hr = 60 * min;

  const demoUsers = [
    { _openid: 'demo_runner_lin', nickname: '计科小林·顺路侠', avatar: '', is_profile_set: true, rating_avg: 4.9, rating_count: 18, credit_score: 108, publish_count: 2, accept_count: 19, finish_count: 18, create_time: now - 30 * 24 * hr },
    { _openid: 'demo_student_zhou', nickname: '经管周周', avatar: '', is_profile_set: true, rating_avg: 4.8, rating_count: 11, credit_score: 102, publish_count: 9, accept_count: 5, finish_count: 5, create_time: now - 25 * 24 * hr },
    { _openid: 'demo_student_su', nickname: '设计系苏苏', avatar: '', is_profile_set: true, rating_avg: 5.0, rating_count: 14, credit_score: 112, publish_count: 4, accept_count: 14, finish_count: 14, create_time: now - 20 * 24 * hr }
  ];

  for (const u of demoUsers) {
    const exists = await db.collection('users').where({ _openid: u._openid }).count();
    if (exists.total === 0) {
      await db.collection('users').add({ data: u });
    }
  }

  const demoTasks = [
    {
      publisher_openid: 'demo_student_zhou', runner_openid: '', type: 'express',
      title: '急求代取菜鸟驿站中通小件快递',
      desc: '书本大小的包裹很轻，在主楼上课走不开，送到12号宿舍楼下即可~',
      secret_code: '38-2-4091', pickup_addr: '菜鸟驿站(南门)', delivery_addr: '12号宿舍楼下',
      reward: 4, status: 'pending', images: [], proof_image: '', cancel_request: null, cancel_reason: '',
      expect_time: now + 90 * min, publish_time: now - 10 * min, accept_time: null, deliver_time: null, finish_time: null
    },
    {
      publisher_openid: 'demo_student_su', runner_openid: '', type: 'buy',
      title: '代买学活瑞幸生椰拿铁（冰/半糖）',
      desc: '赶课程设计走不开，求顺路带一杯到图书馆一楼大厅，额外悬赏6元！',
      secret_code: '取餐号 A068', pickup_addr: '瑞幸咖啡(学活店)', delivery_addr: '图书馆一楼大厅',
      reward: 6, status: 'pending', images: [], proof_image: '', cancel_request: null, cancel_reason: '',
      expect_time: now + 60 * min, publish_time: now - 20 * min, accept_time: null, deliver_time: null, finish_time: null
    },
    {
      publisher_openid: 'demo_runner_lin', runner_openid: '', type: 'queue',
      title: '二食堂二楼麻辣香锅帮忙代排队点餐',
      desc: '11:50下课怕排长队，帮忙先排15分钟，悬赏大方！',
      secret_code: '', pickup_addr: '西区二食堂', delivery_addr: '西区二食堂',
      reward: 12, status: 'pending', images: [], proof_image: '', cancel_request: null, cancel_reason: '',
      expect_time: now + 120 * min, publish_time: now - 30 * min, accept_time: null, deliver_time: null, finish_time: null
    }
  ];

  for (const t of demoTasks) {
    await db.collection('tasks').add({ data: t });
  }

  return { ok: true, count: demoTasks.length };
};
