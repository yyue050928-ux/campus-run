/**
 * 轻跑校园 · 统一 API 封装层
 * 自动根据 utils/config.js 中的 USE_CLOUD 开关在「微信云开发」与「本地演示引擎」间透明切换。
 */
const config = require('./config');
const localStore = require('./localStore');

/**
 * 统一调用业务服务（云函数 / 本地引擎同构接口）
 */
async function callService(name, data = {}) {
  if (config.USE_CLOUD && wx.cloud) {
    try {
      const res = await wx.cloud.callFunction({ name, data });
      if (res && res.result) {
        return res.result;
      }
      return { ok: false, message: '云函数未返回有效结果' };
    } catch (err) {
      console.error(`[Cloud Service Error] ${name}:`, err);
      return {
        ok: false,
        message: '云服务调用失败，请检查云环境与云函数部署状态'
      };
    }
  }

  // 本地持久化模式：加入轻微异步延迟模拟真实网络交互，确保加载态与防抖体验一致
  return new Promise(resolve => {
    setTimeout(() => {
      try {
        resolve(localStore.dispatch(name, data));
      } catch (err) {
        console.error(`[Local Store Error] ${name}:`, err);
        resolve({ ok: false, message: '本地数据处理异常' });
      }
    }, 80);
  });
}

/**
 * 上传单张图片（云开发模式传至云存储返回 fileID；本地模式保留临时/本地路径）
 */
async function uploadImage(filePath, folder = 'tasks') {
  if (!filePath) return '';
  if (filePath.startsWith('cloud://') || filePath.startsWith('data:') || filePath.startsWith('http')) {
    return filePath;
  }

  if (config.USE_CLOUD && wx.cloud) {
    const ext = (filePath.match(/\.[^.]+$/) || ['.jpg'])[0];
    const cloudPath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`;
    const res = await wx.cloud.uploadFile({
      cloudPath,
      filePath
    });
    return res.fileID;
  }

  return filePath;
}

/**
 * 批量上传图片
 */
async function uploadImages(filePaths = [], folder = 'tasks') {
  const results = [];
  for (let i = 0; i < filePaths.length; i++) {
    const url = await uploadImage(filePaths[i], folder);
    if (url) results.push(url);
  }
  return results;
}

/**
 * 安全触发微信订阅消息授权（未配置模板ID时自动跳过，不阻塞主业务）
 */
function requestSubscribe(tmplKeys = []) {
  const tmplIds = tmplKeys
    .map(k => config.SUBSCRIBE_TMPL_IDS && config.SUBSCRIBE_TMPL_IDS[k])
    .filter(Boolean);

  if (!tmplIds.length || typeof wx.requestSubscribeMessage !== 'function') {
    return Promise.resolve({ skipped: true });
  }

  return new Promise(resolve => {
    wx.requestSubscribeMessage({
      tmplIds,
      success: res => resolve({ ok: true, res }),
      fail: err => resolve({ ok: false, err })
    });
  });
}

module.exports = {
  callService,
  uploadImage,
  uploadImages,
  requestSubscribe,
  isCloudMode: () => Boolean(config.USE_CLOUD)
};
