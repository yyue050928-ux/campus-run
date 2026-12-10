// app.js - 轻跑校园全局入口
const config = require('./utils/config');
const api = require('./utils/api');

App({
  onLaunch() {
    // 1. 若已开启云开发开关，初始化微信云开发环境
    if (config.USE_CLOUD && wx.cloud) {
      wx.cloud.init({
        env: config.CLOUD_ENV_ID || undefined,
        traceUser: true
      });
    }

    // 2. 恢复用户的双角色视角与校区偏好（南湖 / 浑南 / 沈河 / 秦皇岛）
    const savedRole = wx.getStorageSync('campusrun_role_mode');
    if (savedRole === 'publisher' || savedRole === 'runner') {
      this.globalData.roleMode = savedRole;
    }
    const savedCampus = wx.getStorageSync('campusrun_campus');
    if (['nanhu', 'hunnan', 'shenhe', 'qhd'].includes(savedCampus)) {
      this.globalData.campus = savedCampus;
    }

    // 3. 静默登录拉取用户信息
    this.refreshUser();
  },

  async refreshUser() {
    const res = await api.callService('userService', { action: 'login' });
    if (res && res.ok && res.user) {
      this.globalData.user = res.user;
      return res.user;
    }
    return null;
  },

  setRoleMode(mode) {
    if (mode !== 'publisher' && mode !== 'runner') return;
    this.globalData.roleMode = mode;
    wx.setStorageSync('campusrun_role_mode', mode);
  },

  setCampus(campusKey) {
    if (!['nanhu', 'hunnan', 'shenhe', 'qhd'].includes(campusKey)) return;
    this.globalData.campus = campusKey;
    this.globalData.needRefreshIndex = true;
    wx.setStorageSync('campusrun_campus', campusKey);
  },

  globalData: {
    user: null,
    roleMode: 'publisher', // 'publisher' | 'runner'
    campus: 'qhd',         // 'nanhu' | 'hunnan' | 'shenhe' | 'qhd'
    needRefreshIndex: false,
    statsFilterPickup: '', // 从热点榜点击某热门地点跳转任务池时透传
    republishDraft: null,  // 「再发一单」一键复用草稿数据
    hasShownSplash: false  // 冷启动校徽淡入展示标志
  }
});
