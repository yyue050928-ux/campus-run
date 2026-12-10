const app = getApp();
const api = require('../../utils/api');
const {
  TASK_TYPE_MAP,
  TASK_STATUS,
  QUICK_CHAT_RUNNER,
  QUICK_CHAT_PUBLISHER,
  getCreditLevel
} = require('../../utils/constants');
const { formatDateTime, formatRelativeTime, formatCountdown, formatReward } = require('../../utils/format');

Page({
  data: {
    taskId: '',
    loading: true,
    isCloudMode: api.isCloudMode(),
    task: null,
    evaluations: [],
    messages: [],
    quickChatOptions: [],
    chatInput: '',
    sendingChat: false,
    myEvaluated: false,
    currentOpenid: '',

    isPublisher: false,
    isRunner: false,
    isVisitor: true,
    hasOtherCancelReq: false,
    hasMyCancelReq: false,

    typeMeta: {},
    statusMeta: {},
    rewardText: '0',
    countdownText: '',
    isUrgent: false,
    pubCredit: {},
    runCredit: {},

    timeLines: [],
    showCancelModal: false,
    cancelReasonInput: ''
  },

  onLoad(options) {
    if (!options.id) {
      wx.showToast({ title: '缺少任务参数', icon: 'none' });
      return;
    }
    this.setData({ taskId: options.id });
    this.loadDetail();
  },

  onShow() {
    if (this.data.taskId && !this.data.loading) {
      this.loadDetail(true);
    }
  },

  onHide() {
    this.stopCountdownTimer();
  },

  onUnload() {
    this.stopCountdownTimer();
  },

  stopCountdownTimer() {
    if (this._cdTimer) {
      clearInterval(this._cdTimer);
      this._cdTimer = null;
    }
  },

  startLiveCountdown(task) {
    this.stopCountdownTimer();
    if (!task || !task.expect_time) return;
    if (task.status !== 'pending' && task.status !== 'doing') return;

    const tick = () => {
      const diff = task.expect_time - Date.now();
      if (diff <= 0) {
        this.stopCountdownTimer();
        this.setData({ countdownText: '已超时', isUrgent: true });
        if (task.status === 'pending') {
          // 倒计时归零瞬间自动刷新触发超时自动取消
          this.loadDetail(true);
        }
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      const pad = n => (n < 10 ? `0${n}` : `${n}`);
      const text = hrs > 0
        ? `剩 ${hrs}时${pad(mins)}分${pad(secs)}秒`
        : `剩 ${pad(mins)}分${pad(secs)}秒`;
      this.setData({
        countdownText: text,
        isUrgent: totalSec <= 25 * 60
      });
    };

    tick();
    this._cdTimer = setInterval(tick, 1000);
  },

  onPullDownRefresh() {
    this.loadDetail(true);
  },

  async loadDetail(silent = false) {
    if (!silent) this.setData({ loading: true });
    const res = await api.callService('taskService', {
      action: 'detail',
      taskId: this.data.taskId
    });
    wx.stopPullDownRefresh();

    if (!res || !res.ok || !res.task) {
      this.setData({ loading: false });
      wx.showToast({ title: (res && res.message) || '任务加载失败', icon: 'none' });
      return;
    }

    const task = res.task;
    const currentOpenid = res.currentOpenid || '';
    const isPublisher = task.publisher_openid === currentOpenid;
    const isRunner = Boolean(task.runner_openid && task.runner_openid === currentOpenid);
    const isVisitor = !isPublisher && !isRunner;

    const req = task.cancel_request;
    const hasOtherCancelReq = Boolean(task.status === 'doing' && req && req.by_openid !== currentOpenid);
    const hasMyCancelReq = Boolean(task.status === 'doing' && req && req.by_openid === currentOpenid);

    const cd = formatCountdown(task.expect_time);
    const timeLines = [
      { label: '发布时间', value: formatDateTime(task.publish_time) },
      { label: '期望截止', value: formatDateTime(task.expect_time) }
    ];
    if (task.accept_time) timeLines.push({ label: '接单时间', value: formatDateTime(task.accept_time) });
    if (task.deliver_time) timeLines.push({ label: '送达时间', value: formatDateTime(task.deliver_time) });
    if (task.finish_time) timeLines.push({ label: '完成时间', value: formatDateTime(task.finish_time) });

    const formattedEvals = (res.evaluations || []).map(e => Object.assign({}, e, {
      timeText: formatDateTime(e.time),
      roleLabel: e.from_role === 'publisher' ? '发单同学评' : '跑腿员评'
    }));

    const formattedMsgs = (res.messages || []).map(m => Object.assign({}, m, {
      timeText: formatRelativeTime(m.time),
      roleLabel: m.from_role === 'publisher' ? '发单同学' : '跑腿员'
    }));

    this.setData({
      loading: false,
      task,
      evaluations: formattedEvals,
      messages: formattedMsgs,
      quickChatOptions: isRunner ? QUICK_CHAT_RUNNER : QUICK_CHAT_PUBLISHER,
      myEvaluated: Boolean(res.myEvaluated),
      currentOpenid,
      isPublisher,
      isRunner,
      isVisitor,
      hasOtherCancelReq,
      hasMyCancelReq,
      typeMeta: TASK_TYPE_MAP[task.type] || TASK_TYPE_MAP.other,
      statusMeta: TASK_STATUS[task.status] || TASK_STATUS.pending,
      rewardText: formatReward(task.reward),
      countdownText: cd.text,
      isUrgent: cd.urgent,
      pubCredit: getCreditLevel(task.publisher_info && task.publisher_info.credit_score),
      runCredit: task.runner_info ? getCreditLevel(task.runner_info.credit_score) : {},
      timeLines
    });

    this.startLiveCountdown(task);
  },

  onChatInput(e) {
    this.setData({ chatInput: e.detail.value });
  },

  onSendQuickChat(e) {
    const text = e.currentTarget.dataset.text;
    if (text) this.sendChatMessage(text);
  },

  onSendChat() {
    const text = (this.data.chatInput || '').trim();
    if (!text) return wx.showToast({ title: '请输入沟通内容', icon: 'none' });
    this.sendChatMessage(text);
  },

  async sendChatMessage(content) {
    if (this.data.sendingChat) return;
    this.setData({ sendingChat: true });
    const res = await api.callService('taskService', {
      action: 'sendMessage',
      taskId: this.data.taskId,
      content
    });
    this.setData({ sendingChat: false });
    if (res && res.ok) {
      this.setData({ chatInput: '' });
      this.loadDetail(true);
    } else {
      wx.showToast({ title: (res && res.message) || '发送失败', icon: 'none' });
    }
  },

  onCopySecret() {
    const code = this.data.task && this.data.task.secret_code;
    if (!code) return;
    wx.setClipboardData({
      data: code,
      success: () => wx.showToast({ title: '已复制私密信息', icon: 'success' })
    });
  },

  onOpenLocation() {
    const loc = this.data.task && this.data.task.pickup_location;
    if (!loc || !loc.latitude) return;
    wx.openLocation({
      latitude: loc.latitude,
      longitude: loc.longitude,
      name: loc.name || this.data.task.pickup_addr,
      address: loc.address || this.data.task.pickup_addr
    });
  },

  onPreviewImages(e) {
    const { url, type } = e.currentTarget.dataset;
    const urls = type === 'proof' ? [this.data.task.proof_image] : (this.data.task.images || []);
    wx.previewImage({ current: url, urls });
  },

  // 1. 路人接单（pending -> doing）
  onAcceptTask() {
    const { task } = this.data;
    wx.showModal({
      title: '确认接单？',
      content: `接取「${task.title}」，悬赏 ¥${this.data.rewardText}。接单后不可单方无责取消。`,
      confirmText: '立即抢单',
      confirmColor: '#1B3A6B',
      success: async modalRes => {
        if (!modalRes.confirm) return;
        await api.requestSubscribe(['TASK_DELIVERED']);
        wx.showLoading({ title: '抢单中...', mask: true });
        const res = await api.callService('taskService', {
          action: 'accept',
          taskId: this.data.taskId
        });
        wx.hideLoading();
        if (res && res.ok) {
          app.globalData.needRefreshIndex = true;
          wx.showToast({ title: '抢单成功！', icon: 'success' });
          this.loadDetail(true);
        } else {
          wx.showToast({ title: (res && res.message) || '抢单失败', icon: 'none', duration: 2200 });
          this.loadDetail(true);
        }
      }
    });
  },

  // 2. 跑腿员送达（doing -> delivered，可选凭证图）
  onDeliverTask() {
    wx.showActionSheet({
      itemList: ['拍照/选图作为送达凭证并提交', '直接标记已送达'],
      success: async res => {
        if (res.tapIndex === 0) {
          wx.chooseMedia({
            count: 1,
            mediaType: ['image'],
            sourceType: ['camera', 'album'],
            sizeType: ['compressed'],
            success: async mediaRes => {
              const localPath = mediaRes.tempFiles[0].tempFilePath;
              wx.showLoading({ title: '上传凭证中...', mask: true });
              try {
                const fileId = await api.uploadImage(localPath, 'proofs');
                await this.submitDeliver(fileId);
              } catch (e) {
                wx.hideLoading();
                wx.showToast({ title: '凭证上传失败', icon: 'none' });
              }
            }
          });
        } else {
          wx.showLoading({ title: '提交中...', mask: true });
          await this.submitDeliver('');
        }
      }
    });
  },

  async submitDeliver(proofImage) {
    const res = await api.callService('taskService', {
      action: 'deliver',
      taskId: this.data.taskId,
      proof_image: proofImage
    });
    wx.hideLoading();
    if (res && res.ok) {
      app.globalData.needRefreshIndex = true;
      wx.showToast({ title: '已标记送达！', icon: 'success' });
      this.loadDetail(true);
    } else {
      wx.showToast({ title: (res && res.message) || '操作失败', icon: 'none' });
    }
  },

  // 3. 发单方确认完成（delivered -> done）
  onConfirmFinish() {
    wx.showModal({
      title: '确认任务已完成？',
      content: '确认后任务状态将变为「已完成」，并开启双向评价与信用分结算。',
      confirmText: '确认完成',
      confirmColor: '#1B3A6B',
      success: async modalRes => {
        if (!modalRes.confirm) return;
        wx.showLoading({ title: '确认中...', mask: true });
        const res = await api.callService('taskService', {
          action: 'confirm',
          taskId: this.data.taskId
        });
        wx.hideLoading();
        if (res && res.ok) {
          app.globalData.needRefreshIndex = true;
          app.refreshUser();
          wx.showToast({ title: '任务已完成！', icon: 'success' });
          this.loadDetail(true);
        } else {
          wx.showToast({ title: (res && res.message) || '操作失败', icon: 'none' });
        }
      }
    });
  },

  // 4. 待接单取消（pending -> cancelled）
  onCancelPending() {
    wx.showModal({
      title: '取消该任务？',
      content: '当前尚未有同学接单，可直接免费取消任务。',
      confirmText: '确认取消',
      confirmColor: '#C2367B',
      success: async modalRes => {
        if (!modalRes.confirm) return;
        wx.showLoading({ title: '取消中...', mask: true });
        const res = await api.callService('taskService', {
          action: 'cancel',
          taskId: this.data.taskId,
          reason: '发单同学主动取消'
        });
        wx.hideLoading();
        if (res && res.ok) {
          app.globalData.needRefreshIndex = true;
          wx.showToast({ title: '任务已取消', icon: 'success' });
          this.loadDetail(true);
        } else {
          wx.showToast({ title: (res && res.message) || '取消失败', icon: 'none' });
        }
      }
    });
  },

  // 5. 进行中取消弹窗（硬约束③：协商取消 vs 违约扣分）
  onOpenDoingCancel() {
    this.setData({ showCancelModal: true, cancelReasonInput: '' });
  },

  onCloseCancelModal() {
    this.setData({ showCancelModal: false });
  },

  onCancelReasonInput(e) {
    this.setData({ cancelReasonInput: e.detail.value });
  },

  async onRequestMutualCancel() {
    wx.showLoading({ title: '发起协商中...', mask: true });
    const res = await api.callService('taskService', {
      action: 'cancel',
      taskId: this.data.taskId,
      mode: 'request',
      reason: this.data.cancelReasonInput.trim() || '临时有事希望协商取消'
    });
    wx.hideLoading();
    this.setData({ showCancelModal: false });
    if (res && res.ok) {
      wx.showToast({ title: '已发起协商申请', icon: 'success' });
      this.loadDetail(true);
    } else {
      wx.showToast({ title: (res && res.message) || '申请失败', icon: 'none' });
    }
  },

  onBreachCancel() {
    this.setData({ showCancelModal: false });
    wx.showModal({
      title: '⚠️ 确认单方违约取消？',
      content: '进行中任务不允许单方无责取消！强制违约取消将立即扣除您 10 点信用分并记入信用流水，是否继续？',
      confirmText: '确认违约取消',
      confirmColor: '#C2367B',
      success: async modalRes => {
        if (!modalRes.confirm) return;
        wx.showLoading({ title: '处理中...', mask: true });
        const res = await api.callService('taskService', {
          action: 'cancel',
          taskId: this.data.taskId,
          mode: 'breach'
        });
        wx.hideLoading();
        if (res && res.ok) {
          app.globalData.needRefreshIndex = true;
          app.refreshUser();
          wx.showToast({ title: '已取消（信用分-10）', icon: 'none', duration: 2200 });
          this.loadDetail(true);
        } else {
          wx.showToast({ title: (res && res.message) || '操作失败', icon: 'none' });
        }
      }
    });
  },

  async onHandleCancelReq(e) {
    const mode = e.currentTarget.dataset.mode; // agree | reject
    wx.showLoading({ title: '处理中...', mask: true });
    const res = await api.callService('taskService', {
      action: 'cancel',
      taskId: this.data.taskId,
      mode
    });
    wx.hideLoading();
    if (res && res.ok) {
      app.globalData.needRefreshIndex = true;
      wx.showToast({ title: res.message || '处理成功', icon: 'success' });
      this.loadDetail(true);
    } else {
      wx.showToast({ title: (res && res.message) || '操作失败', icon: 'none' });
    }
  },

  onGoEvaluate() {
    wx.navigateTo({ url: `/pages/evaluate/evaluate?taskId=${this.data.taskId}` });
  },

  onGoPublish() {
    const { task } = this.data;
    if (task) {
      app.globalData.republishDraft = {
        type: task.type,
        title: task.title,
        desc: task.desc,
        pickup_addr: task.pickup_addr,
        delivery_addr: task.delivery_addr,
        reward: task.reward
      };
    }
    wx.switchTab({ url: '/pages/publish/publish' });
  },

  onGoHome() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  // 本地演示模式专属：一键切换身份视角，方便单机演示发单/接单/送达/确认/互评闭环
  async onDemoSwitchIdentity(e) {
    const targetOpenid = e.currentTarget.dataset.openid;
    if (!targetOpenid || targetOpenid === this.data.currentOpenid) return;
    const res = await api.callService('userService', {
      action: 'switchDemoAccount',
      openid: targetOpenid
    });
    if (res && res.ok) {
      app.globalData.user = res.user;
      app.globalData.needRefreshIndex = true;
      wx.showToast({ title: `已切为：${res.user.nickname}`, icon: 'none' });
      this.loadDetail(true);
    }
  },

  onShareAppMessage() {
    const { task } = this.data;
    return {
      title: task ? `【悬赏¥${this.data.rewardText}】${task.title}` : '轻跑校园 · 校园跑腿互助',
      path: `/pages/detail/detail?id=${this.data.taskId}`
    };
  }
});
