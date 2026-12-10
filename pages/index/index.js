const app = getApp();
const api = require('../../utils/api');
const { CAMPUSES, CAMPUS_MAP, TASK_TYPES, REWARD_FILTERS, SORT_OPTIONS } = require('../../utils/constants');

Page({
  data: {
    campuses: CAMPUSES,
    campusKey: 'qhd',
    campusInfo: CAMPUS_MAP.qhd,
    showCampusModal: false,

    taskTypes: TASK_TYPES,
    rewardFilters: REWARD_FILTERS,
    sortOptions: SORT_OPTIONS,

    // 自定义导航栏几何参数（校徽高度严格为导航栏内容高度的 65%）
    statusBarHeight: 24,
    navBarHeight: 44,
    emblemSize: 29,
    menuRightPad: 100,

    // 冷启动品牌展示页（居中放大校徽 + 淡入动效）
    showSplash: false,
    splashClosing: false,

    roleMode: 'publisher',
    currentOpenid: '',
    isCloudMode: api.isCloudMode(),

    keyword: '',
    activeType: 'all',
    rewardFilter: 'all',
    sortBy: 'latest',
    onlyPending: false,
    pickupSpot: '',

    tasks: [],
    pendingCount: 0,
    page: 1,
    pageSize: 8,
    hasMore: true,
    loading: true,
    loadingMore: false
  },

  onLoad() {
    this.initCustomNavMetrics();
    this.initSplashIfNeeded();
    this.syncRoleAndUser();
    this.fetchTasks(true);
  },

  initCustomNavMetrics() {
    try {
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const menu = wx.getMenuButtonBoundingClientRect ? wx.getMenuButtonBoundingClientRect() : null;
      const statusBarHeight = (win && win.statusBarHeight) || 24;
      let navBarHeight = 44;
      let menuRightPad = 96;
      if (menu && menu.height) {
        navBarHeight = Math.max(42, (menu.top - statusBarHeight) * 2 + menu.height);
        menuRightPad = (win.windowWidth - menu.left) + 10;
      }
      // 校徽高度严格取导航栏内容区高度的 65%
      const emblemSize = Math.round(navBarHeight * 0.65);
      this.setData({ statusBarHeight, navBarHeight, emblemSize, menuRightPad });
    } catch (e) {
      this.setData({ statusBarHeight: 24, navBarHeight: 44, emblemSize: 29, menuRightPad: 96 });
    }
  },

  initSplashIfNeeded() {
    if (app.globalData.hasShownSplash) return;
    app.globalData.hasShownSplash = true;
    this.setData({ showSplash: true, splashClosing: false });
    this._splashTimer = setTimeout(() => {
      this.closeSplash();
    }, 1650);
  },

  closeSplash() {
    if (!this.data.showSplash || this.data.splashClosing) return;
    if (this._splashTimer) {
      clearTimeout(this._splashTimer);
      this._splashTimer = null;
    }
    this.setData({ splashClosing: true });
    setTimeout(() => {
      this.setData({ showSplash: false, splashClosing: false });
    }, 360);
  },

  onUnload() {
    if (this._splashTimer) clearTimeout(this._splashTimer);
  },

  onShow() {
    this.setTabBarState(0, false);
    this.syncRoleAndUser();

    if (app.globalData.statsFilterPickup) {
      const spot = app.globalData.statsFilterPickup;
      app.globalData.statsFilterPickup = '';
      this.setData({ pickupSpot: spot, activeType: 'all', keyword: '' });
      this.fetchTasks(true);
      return;
    }

    if (app.globalData.needRefreshIndex) {
      app.globalData.needRefreshIndex = false;
      this.fetchTasks(true);
    } else if (!this.data.loading) {
      this.fetchTasks(true, true);
    }
  },

  async syncRoleAndUser() {
    const user = app.globalData.user || (await app.refreshUser());
    const campusKey = app.globalData.campus || 'qhd';
    this.setData({
      roleMode: app.globalData.roleMode || 'publisher',
      campusKey,
      campusInfo: CAMPUS_MAP[campusKey] || CAMPUS_MAP.qhd,
      currentOpenid: user ? user._openid : ''
    });
  },

  onHide() {
    this.setTabBarState(0, false);
  },

  setTabBarState(selected, hidden) {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected, hidden });
    }
  },

  onOpenCampusModal() {
    this.setTabBarState(0, true);
    this.setData({ showCampusModal: true });
  },

  onCloseCampusModal() {
    this.setTabBarState(0, false);
    this.setData({ showCampusModal: false });
  },

  onSelectCampus(e) {
    const key = e.currentTarget.dataset.key;
    if (!CAMPUS_MAP[key]) return;
    app.setCampus(key);
    this.setTabBarState(0, false);
    this.setData({
      campusKey: key,
      campusInfo: CAMPUS_MAP[key],
      pickupSpot: '',
      showCampusModal: false
    });
    wx.showToast({
      title: `已切换：东北大学${CAMPUS_MAP[key].name}`,
      icon: 'none'
    });
    this.fetchTasks(true);
  },

  onSwitchRole(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.roleMode) return;
    app.setRoleMode(mode);
    const onlyPending = mode === 'runner';
    this.setData({ roleMode: mode, onlyPending });
    wx.showToast({
      title: mode === 'runner' ? '已切至跑腿模式：优先可抢单' : '已切至发单模式',
      icon: 'none'
    });
    this.fetchTasks(true);
  },

  async fetchTasks(reset = true, silent = false) {
    const nextPage = reset ? 1 : this.data.page + 1;
    if (!reset && (!this.data.hasMore || this.data.loadingMore)) return;

    if (reset && !silent) {
      this.setData({ loading: true });
    } else if (!reset) {
      this.setData({ loadingMore: true });
    }

    const res = await api.callService('taskService', {
      action: 'list',
      campus: app.globalData.campus || this.data.campusKey,
      type: this.data.activeType,
      rewardFilter: this.data.rewardFilter,
      sortBy: this.data.sortBy,
      keyword: this.data.keyword,
      statusFilter: this.data.onlyPending ? 'pending' : 'open',
      pickupSpot: this.data.pickupSpot,
      page: nextPage,
      pageSize: this.data.pageSize
    });

    wx.stopPullDownRefresh();

    if (res && res.ok) {
      const merged = reset ? res.list : this.data.tasks.concat(res.list);
      this.setData({
        tasks: merged,
        pendingCount: res.pendingCount || 0,
        page: nextPage,
        hasMore: Boolean(res.hasMore),
        loading: false,
        loadingMore: false
      });
    } else {
      this.setData({ loading: false, loadingMore: false });
      wx.showToast({ title: (res && res.message) || '加载失败', icon: 'none' });
    }
  },

  onPullDownRefresh() {
    this.syncRoleAndUser();
    this.fetchTasks(true, true);
  },

  onReachBottom() {
    this.fetchTasks(false);
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearchConfirm() {
    this.fetchTasks(true);
  },

  onClearSearch() {
    this.setData({ keyword: '' });
    this.fetchTasks(true);
  },

  onClearPickupSpot() {
    this.setData({ pickupSpot: '' });
    this.fetchTasks(true);
  },

  onSelectType(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.activeType) return;
    this.setData({ activeType: key });
    this.fetchTasks(true);
  },

  onSelectReward(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.rewardFilter) return;
    this.setData({ rewardFilter: key });
    this.fetchTasks(true);
  },

  onSelectSort(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.sortBy) return;
    this.setData({ sortBy: key });
    this.fetchTasks(true);
  },

  onToggleOnlyPending() {
    this.setData({ onlyPending: !this.data.onlyPending });
    this.fetchTasks(true);
  },

  onTapCard(e) {
    const { taskId } = e.detail;
    wx.navigateTo({ url: `/pages/detail/detail?id=${taskId}` });
  },

  onTapAccept(e) {
    const { taskId, task } = e.detail;
    wx.showModal({
      title: '确认顺路接单？',
      content: `任务「${task.title}」，悬赏 ¥${task.reward}。接单后进入进行中状态，不可单方无责取消哦。`,
      confirmText: '立即抢单',
      confirmColor: '#1B3A6B',
      success: async modalRes => {
        if (!modalRes.confirm) return;
        await api.requestSubscribe(['TASK_DELIVERED']);
        wx.showLoading({ title: '抢单中...', mask: true });
        const res = await api.callService('taskService', {
          action: 'accept',
          taskId
        });
        wx.hideLoading();
        if (res && res.ok) {
          wx.showToast({ title: '抢单成功！', icon: 'success' });
          this.fetchTasks(true, true);
          setTimeout(() => {
            wx.navigateTo({ url: `/pages/detail/detail?id=${taskId}` });
          }, 450);
        } else {
          wx.showToast({ title: (res && res.message) || '抢单失败', icon: 'none', duration: 2200 });
          this.fetchTasks(true, true);
        }
      }
    });
  },

  onResetFilters() {
    this.setData({
      keyword: '',
      activeType: 'all',
      rewardFilter: 'all',
      sortBy: 'latest',
      onlyPending: false,
      pickupSpot: ''
    });
    this.fetchTasks(true);
  }
});
