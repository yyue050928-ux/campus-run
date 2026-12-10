const app = getApp();
const api = require('../../utils/api');
const { CAMPUSES, CAMPUS_MAP } = require('../../utils/constants');

Page({
  data: {
    campusKey: 'qhd',
    campusName: '秦皇岛分校',
    loading: true,
    summary: {
      totalTasks: 0,
      doneCount: 0,
      pendingCount: 0,
      avgReward: 0,
      avgMinutes: 18
    },
    hotSpots: [],
    typeDist: [],
    topRunners: []
  },

  onLoad() {
    this.loadStats();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2, hidden: false });
    }
    const key = app.globalData.campus || 'qhd';
    this.setData({
      campusKey: key,
      campusName: (CAMPUS_MAP[key] && CAMPUS_MAP[key].name) || '秦皇岛分校'
    });
    this.loadStats(true);
  },

  onSwitchCampusInStats() {
    wx.showActionSheet({
      itemList: CAMPUSES.map(c => `${c.name}（${c.city}）`),
      success: res => {
        const picked = CAMPUSES[res.tapIndex];
        if (!picked) return;
        app.setCampus(picked.key);
        this.setData({ campusKey: picked.key, campusName: picked.name });
        this.loadStats(false);
      }
    });
  },

  onPullDownRefresh() {
    this.loadStats(true);
  },

  async loadStats(silent = false) {
    if (!silent) this.setData({ loading: true });
    const res = await api.callService('statsService', {
      action: 'overview',
      campus: app.globalData.campus || this.data.campusKey
    });
    wx.stopPullDownRefresh();
    if (res && res.ok) {
      this.setData({
        loading: false,
        summary: res.summary || this.data.summary,
        hotSpots: res.hotSpots || [],
        typeDist: res.typeDist || [],
        topRunners: res.topRunners || []
      });
    } else {
      this.setData({ loading: false });
      wx.showToast({ title: '统计数据加载失败', icon: 'none' });
    }
  },

  onTapHotSpot(e) {
    const spot = e.currentTarget.dataset.name;
    app.globalData.statsFilterPickup = spot;
    wx.switchTab({ url: '/pages/index/index' });
  }
});
