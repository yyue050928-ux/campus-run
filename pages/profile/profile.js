const app = getApp();
const api = require('../../utils/api');
const { NEU_COLLEGES, getCreditLevel } = require('../../utils/constants');
const { formatDateTime } = require('../../utils/format');

Page({
  data: {
    user: null,
    creditMeta: { label: '极速达人', color: '#1B3A6B', bg: 'rgba(27, 58, 107, 0.10)', icon: '🏅' },
    roleMode: 'publisher',
    isCloudMode: api.isCloudMode(),

    // 微信头像昵称登录弹窗
    showLoginModal: false,
    tempAvatar: '',
    tempNickname: '',
    savingProfile: false,

    // 东大校友模拟认证弹窗
    showVerifyModal: false,
    colleges: NEU_COLLEGES,
    collegeIndex: 0,
    studentNoTail: '',
    verifying: false,

    // 信用分明细弹窗
    showCreditModal: false,
    creditLogs: [],

    // 收到评价弹窗
    showEvalModal: false,
    receivedEvals: [],

    // 本地演示账号列表
    demoAccounts: []
  },

  onLoad() {
    this.loadProfile();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3, hidden: false });
    }
    this.setData({ roleMode: app.globalData.roleMode || 'publisher' });
    this.loadProfile();
  },

  onHide() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
  },

  setTabBarHidden(hidden) {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden });
    }
  },

  onPullDownRefresh() {
    this.loadProfile();
  },

  async loadProfile() {
    const user = await app.refreshUser();
    wx.stopPullDownRefresh();
    if (user) {
      this.setData({
        user,
        creditMeta: getCreditLevel(user.credit_score),
        tempAvatar: user.avatar || '',
        tempNickname: user.nickname || ''
      });
    }

    if (!api.isCloudMode()) {
      const accRes = await api.callService('userService', { action: 'listDemoAccounts' });
      if (accRes && accRes.ok) {
        this.setData({ demoAccounts: accRes.accounts || [] });
      }
    }
  },

  // 双角色视图切换（发单同学 vs 校园跑腿员）
  onSwitchRole(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.roleMode) return;
    app.setRoleMode(mode);
    this.setData({ roleMode: mode });
  },

  // 打开微信登录/头像昵称编辑弹窗
  onOpenLoginModal() {
    const { user } = this.data;
    this.setTabBarHidden(true);
    this.setData({
      showLoginModal: true,
      tempAvatar: (user && user.avatar) || '',
      tempNickname: (user && user.is_profile_set ? user.nickname : '') || ''
    });
  },

  onCloseLoginModal() {
    this.setTabBarHidden(false);
    this.setData({ showLoginModal: false });
  },

  onChooseAvatar(e) {
    const avatarUrl = e.detail && e.detail.avatarUrl;
    if (avatarUrl) {
      this.setData({ tempAvatar: avatarUrl });
    }
  },

  onNicknameInput(e) {
    this.setData({ tempNickname: e.detail.value });
  },

  async onSaveProfile() {
    if (this.data.savingProfile) return;
    const nickname = (this.data.tempNickname || '').trim();
    if (!nickname) {
      return wx.showToast({ title: '请输入或选择微信昵称', icon: 'none' });
    }
    this.setData({ savingProfile: true });
    wx.showLoading({ title: '保存资料中...', mask: true });

    try {
      let avatarUrl = this.data.tempAvatar;
      if (avatarUrl && !avatarUrl.startsWith('cloud://') && !avatarUrl.startsWith('data:') && !avatarUrl.startsWith('http')) {
        avatarUrl = await api.uploadImage(avatarUrl, 'avatars');
      }
      const res = await api.callService('userService', {
        action: 'updateProfile',
        nickname,
        avatar: avatarUrl
      });
      wx.hideLoading();
      this.setTabBarHidden(false);
      this.setData({ savingProfile: false, showLoginModal: false });

      if (res && res.ok) {
        wx.showToast({ title: '微信资料已更新', icon: 'success' });
        app.globalData.needRefreshIndex = true;
        this.loadProfile();
      } else {
        wx.showToast({ title: (res && res.message) || '更新失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      this.setData({ savingProfile: false });
      wx.showToast({ title: '头像上传失败', icon: 'none' });
    }
  },

  onGoMyTasks(e) {
    const tab = e.currentTarget.dataset.tab || 'published';
    wx.navigateTo({ url: `/pages/my-tasks/my-tasks?tab=${tab}` });
  },

  onGoPublish() {
    wx.switchTab({ url: '/pages/publish/publish' });
  },

  onGoHome() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  // 查看信用分流水
  async onOpenCreditModal() {
    wx.showLoading({ title: '加载流水...' });
    const res = await api.callService('userService', { action: 'creditLogs' });
    wx.hideLoading();
    const list = ((res && res.list) || []).map(item => Object.assign({}, item, {
      timeText: formatDateTime(item.time)
    }));
    this.setTabBarHidden(true);
    this.setData({ showCreditModal: true, creditLogs: list });
  },

  onCloseCreditModal() {
    this.setTabBarHidden(false);
    this.setData({ showCreditModal: false });
  },

  // 查看收到的历史评价
  async onOpenEvalModal() {
    wx.showLoading({ title: '加载评价...' });
    const res = await api.callService('evalService', { action: 'listByUser' });
    wx.hideLoading();
    const list = ((res && res.list) || []).map(item => Object.assign({}, item, {
      timeText: formatDateTime(item.time)
    }));
    this.setTabBarHidden(true);
    this.setData({ showEvalModal: true, receivedEvals: list });
  },

  onCloseEvalModal() {
    this.setTabBarHidden(false);
    this.setData({ showEvalModal: false });
  },

  // 东大校友模拟认证弹窗
  onOpenVerifyModal() {
    const { user, colleges } = this.data;
    const idx = user && user.college ? Math.max(0, colleges.indexOf(user.college)) : 0;
    this.setTabBarHidden(true);
    this.setData({
      showVerifyModal: true,
      collegeIndex: idx,
      studentNoTail: ''
    });
  },

  onCloseVerifyModal() {
    this.setTabBarHidden(false);
    this.setData({ showVerifyModal: false });
  },

  onPickCollege(e) {
    this.setData({ collegeIndex: Number(e.detail.value) || 0 });
  },

  onStudentTailInput(e) {
    this.setData({ studentNoTail: e.detail.value });
  },

  async onSubmitVerify() {
    if (this.data.verifying) return;
    const college = this.data.colleges[this.data.collegeIndex] || '管理学院';
    const tail = (this.data.studentNoTail || '').replace(/\D/g, '');
    if (tail.length < 4) {
      return wx.showToast({ title: '请输入学号后 4 位数字', icon: 'none' });
    }
    this.setData({ verifying: true });
    wx.showLoading({ title: '核验中...', mask: true });
    const res = await api.callService('userService', {
      action: 'verifyStudent',
      college,
      student_no_tail: tail
    });
    wx.hideLoading();
    this.setData({ verifying: false });
    if (res && res.ok) {
      this.setTabBarHidden(false);
      this.setData({ showVerifyModal: false });
      app.globalData.needRefreshIndex = true;
      wx.showToast({ title: res.message || '认证成功', icon: 'success' });
      this.loadProfile();
    } else {
      wx.showToast({ title: (res && res.message) || '认证失败', icon: 'none' });
    }
  },

  // 本地模式：切换演示账号
  async onSwitchDemoAccount(e) {
    const openid = e.currentTarget.dataset.openid;
    if (!openid || (this.data.user && openid === this.data.user._openid)) return;
    const res = await api.callService('userService', {
      action: 'switchDemoAccount',
      openid
    });
    if (res && res.ok) {
      app.globalData.user = res.user;
      app.globalData.needRefreshIndex = true;
      wx.showToast({ title: `已切换：${res.user.nickname}`, icon: 'none' });
      this.loadProfile();
    }
  },

  // 重置/初始化演示数据
  onSeedDemoData() {
    wx.showModal({
      title: '初始化校园演示数据？',
      content: '将生成包含待接单、进行中、待确认、已完成及双向评价的完整校园示例数据，方便演示测试。',
      confirmColor: '#1B3A6B',
      success: async modalRes => {
        if (!modalRes.confirm) return;
        wx.showLoading({ title: '初始化中...', mask: true });
        const res = await api.callService('seedDemoData', {});
        wx.hideLoading();
        if (res && res.ok) {
          app.globalData.needRefreshIndex = true;
          wx.showToast({ title: '演示数据已就绪', icon: 'success' });
          this.loadProfile();
        } else {
          wx.showToast({ title: (res && res.message) || '初始化失败', icon: 'none' });
        }
      }
    });
  }
});
