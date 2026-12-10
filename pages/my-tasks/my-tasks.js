const app = getApp();
const api = require('../../utils/api');

Page({
  data: {
    activeTab: 'published', // published | accepted
    statusFilter: 'all',
    statusTabs: [
      { key: 'all', label: '全部' },
      { key: 'pending', label: '待接单' },
      { key: 'doing', label: '进行中' },
      { key: 'delivered', label: '待确认' },
      { key: 'done', label: '已完成' },
      { key: 'cancelled', label: '已取消' }
    ],
    tasks: [],
    currentOpenid: '',
    loading: true
  },

  onLoad(options) {
    if (options.tab === 'accepted' || options.tab === 'published') {
      this.setData({ activeTab: options.tab });
    }
    if (options.status) {
      this.setData({ statusFilter: options.status });
    }
    wx.setNavigationBarTitle({
      title: this.data.activeTab === 'published' ? '我发布的任务' : '我接的跑腿单'
    });
    this.loadList();
  },

  onShow() {
    if (!this.data.loading) {
      this.loadList(true);
    }
  },

  onPullDownRefresh() {
    this.loadList(true);
  },

  async loadList(silent = false) {
    if (!silent) this.setData({ loading: true });
    const user = app.globalData.user || (await app.refreshUser());
    const res = await api.callService('taskService', {
      action: 'myTasks',
      tab: this.data.activeTab,
      status: this.data.statusFilter
    });
    wx.stopPullDownRefresh();
    if (res && res.ok) {
      this.setData({
        tasks: res.list || [],
        currentOpenid: user ? user._openid : '',
        loading: false
      });
    } else {
      this.setData({ loading: false });
      wx.showToast({ title: (res && res.message) || '加载失败', icon: 'none' });
    }
  },

  onSwitchMainTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.activeTab) return;
    this.setData({ activeTab: tab, statusFilter: 'all' });
    wx.setNavigationBarTitle({
      title: tab === 'published' ? '我发布的任务' : '我接的跑腿单'
    });
    this.loadList();
  },

  onSelectStatus(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.statusFilter) return;
    this.setData({ statusFilter: key });
    this.loadList();
  },

  onTapCard(e) {
    wx.navigateTo({ url: `/pages/detail/detail?id=${e.detail.taskId}` });
  },

  onGoEvaluate(e) {
    const taskId = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/evaluate/evaluate?taskId=${taskId}` });
  },

  onEmptyAction() {
    if (this.data.activeTab === 'published') {
      wx.switchTab({ url: '/pages/publish/publish' });
    } else {
      wx.switchTab({ url: '/pages/index/index' });
    }
  }
});
