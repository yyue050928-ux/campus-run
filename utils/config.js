/**
 * 轻跑校园 · 全局运行配置
 *
 * 【运行模式说明】
 * 1. USE_CLOUD = false（默认）：本地持久化演示模式，无需开通云开发即可在微信开发者工具直接运行、
 *    完整体验发单、抢单、状态流转、协商取消、双向互评、热门统计与演示角色切换。
 * 2. USE_CLOUD = true：微信云开发真实云端模式，请先在微信开发者工具开通云开发、创建集合并上传
 *    cloudfunctions/ 下的 5 个云函数，再将您的环境 ID 填入 CLOUD_ENV_ID。
 */
module.exports = {
  APP_NAME: '轻跑校园',
  USE_CLOUD: false,
  CLOUD_ENV_ID: '', // 开通云开发后填入环境ID，如 'cloud1-xxxxxxxx'

  // 可选：微信小程序订阅消息模板ID（未配置时自动降级跳过，不影响主流程）
  SUBSCRIBE_TMPL_IDS: {
    TASK_ACCEPTED: '',   // 任务已被接单提醒模板ID
    TASK_DELIVERED: ''   // 任务已送达待确认提醒模板ID
  }
};
