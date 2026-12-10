const app = getApp();
const api = require('../../utils/api');
const {
  CAMPUSES,
  CAMPUS_MAP,
  CAMPUS_SPOTS,
  PUBLISH_TYPES,
  TASK_TYPE_MAP,
  REWARD_PRESETS,
  EXPECT_PRESETS
} = require('../../utils/constants');

const RECENT_SPOTS_KEY = 'campusrun_recent_spots_v1';

Page({
  data: {
    campuses: CAMPUSES,
    campusKey: 'qhd',
    campusName: '秦皇岛分校',
    publishTypes: PUBLISH_TYPES,
    rewardPresets: REWARD_PRESETS,
    expectPresets: EXPECT_PRESETS,

    type: 'express',
    typeLabel: '取快递',
    title: '',
    desc: '',
    pickup_addr: '',
    delivery_addr: '',
    pickup_location: null,
    secret_code: '',
    reward: '5',
    expect_minutes: 60,
    images: [],

    // 智能建议悬赏价
    suggestInfo: { avgReward: 5.0, minSuggest: 5, maxSuggest: 6, sampleCount: 0 },

    showSpotPicker: false,
    spotPickerField: 'pickup_addr',
    recentSpotOptions: [],
    spotOptions: [],
    submitting: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1, hidden: false });
    }
    const key = app.globalData.campus || 'qhd';
    const patch = {
      campusKey: key,
      campusName: (CAMPUS_MAP[key] && CAMPUS_MAP[key].name) || '秦皇岛分校'
    };

    // 处理「再发一单」一键复用草稿
    if (app.globalData.republishDraft) {
      const draft = app.globalData.republishDraft;
      app.globalData.republishDraft = null;
      const tKey = draft.type || 'express';
      patch.type = tKey;
      patch.typeLabel = (TASK_TYPE_MAP[tKey] && TASK_TYPE_MAP[tKey].label) || '取快递';
      patch.title = draft.title || '';
      patch.desc = draft.desc || '';
      patch.pickup_addr = draft.pickup_addr || '';
      patch.delivery_addr = draft.delivery_addr || '';
      patch.reward = String(draft.reward || 5);
      wx.showToast({ title: '已一键复用原任务参数', icon: 'none' });
    }

    this.setData(patch, () => {
      this.fetchSuggestedReward();
    });
  },

  onHide() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
  },

  async fetchSuggestedReward() {
    const res = await api.callService('taskService', {
      action: 'suggestReward',
      campus: this.data.campusKey,
      type: this.data.type
    });
    if (res && res.ok) {
      this.setData({
        suggestInfo: {
          avgReward: res.avgReward,
          minSuggest: res.minSuggest,
          maxSuggest: res.maxSuggest,
          sampleCount: res.sampleCount
        }
      });
    }
  },

  onApplySuggestedReward() {
    const val = this.data.suggestInfo.minSuggest || 5;
    this.setData({ reward: String(val) });
    wx.showToast({ title: `已采用建议悬赏 ¥${val}`, icon: 'none' });
  },

  onSwitchCampusInPublish() {
    wx.showActionSheet({
      itemList: CAMPUSES.map(c => `${c.name}（${c.city}）`),
      success: res => {
        const picked = CAMPUSES[res.tapIndex];
        if (!picked) return;
        app.setCampus(picked.key);
        this.setData({
          campusKey: picked.key,
          campusName: picked.name
        }, () => this.fetchSuggestedReward());
        wx.showToast({ title: `已切换：${picked.name}`, icon: 'none' });
      }
    });
  },

  onSelectType(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({
      type: key,
      typeLabel: (TASK_TYPE_MAP[key] && TASK_TYPE_MAP[key].label) || '其他'
    }, () => this.fetchSuggestedReward());
  },

  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [field]: e.detail.value });
  },

  onSelectRewardPreset(e) {
    this.setData({ reward: String(e.currentTarget.dataset.val) });
  },

  onSelectExpect(e) {
    this.setData({ expect_minutes: Number(e.currentTarget.dataset.minutes) });
  },

  getRecentSpots(campusKey, field) {
    try {
      const store = wx.getStorageSync(RECENT_SPOTS_KEY) || {};
      const key = `${campusKey}_${field}`;
      return Array.isArray(store[key]) ? store[key] : [];
    } catch (e) {
      return [];
    }
  },

  recordRecentSpot(campusKey, field, addr) {
    if (!addr || !addr.trim()) return;
    try {
      const store = wx.getStorageSync(RECENT_SPOTS_KEY) || {};
      const key = `${campusKey}_${field}`;
      const prev = Array.isArray(store[key]) ? store[key] : [];
      const next = [addr.trim()].concat(prev.filter(x => x !== addr.trim())).slice(0, 3);
      store[key] = next;
      wx.setStorageSync(RECENT_SPOTS_KEY, store);
    } catch (e) {
      // ignore storage errors
    }
  },

  onOpenSpotPicker(e) {
    const field = e.currentTarget.dataset.field;
    const spots = CAMPUS_SPOTS[this.data.campusKey] || CAMPUS_SPOTS.qhd;
    const recent = this.getRecentSpots(this.data.campusKey, field);
    const allBase = field === 'pickup_addr' ? spots.pickup : spots.delivery;
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden: true });
    }
    this.setData({
      showSpotPicker: true,
      spotPickerField: field,
      recentSpotOptions: recent,
      spotOptions: allBase.filter(s => !recent.includes(s))
    });
  },

  onCloseSpotPicker() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
    this.setData({ showSpotPicker: false });
  },

  onPickSpot(e) {
    const spot = e.currentTarget.dataset.spot;
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden: false });
    }
    this.setData({
      [this.data.spotPickerField]: spot,
      showSpotPicker: false
    });
  },

  onChooseMapLocation(e) {
    const field = e.currentTarget.dataset.field;
    wx.chooseLocation({
      success: res => {
        const label = res.name || res.address;
        const patch = { [field]: label };
        if (field === 'pickup_addr') {
          patch.pickup_location = {
            name: res.name,
            address: res.address,
            latitude: res.latitude,
            longitude: res.longitude
          };
        }
        this.setData(patch);
      },
      fail: () => {
        this.onOpenSpotPicker(e);
      }
    });
  },

  onChooseImages() {
    const remain = 3 - this.data.images.length;
    if (remain <= 0) return;
    wx.chooseMedia({
      count: remain,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: res => {
        const paths = (res.tempFiles || []).map(f => f.tempFilePath);
        this.setData({ images: this.data.images.concat(paths).slice(0, 3) });
      }
    });
  },

  onRemoveImage(e) {
    const idx = e.currentTarget.dataset.idx;
    const next = this.data.images.slice();
    next.splice(idx, 1);
    this.setData({ images: next });
  },

  onPreviewImage(e) {
    wx.previewImage({
      current: e.currentTarget.dataset.url,
      urls: this.data.images
    });
  },

  async onSubmit() {
    if (this.data.submitting) return;
    const { type, title, desc, pickup_addr, delivery_addr, pickup_location, secret_code, reward, expect_minutes, images, campusKey } = this.data;

    if (!title.trim()) {
      return wx.showToast({ title: '请填写任务标题', icon: 'none' });
    }
    if (!pickup_addr.trim()) {
      return wx.showToast({ title: '请填写取件/办理地点', icon: 'none' });
    }
    if (!delivery_addr.trim()) {
      return wx.showToast({ title: '请填写送达地点', icon: 'none' });
    }
    const rewardNum = Number(reward);
    if (isNaN(rewardNum) || rewardNum < 1 || rewardNum > 200) {
      return wx.showToast({ title: '悬赏金额请填 1~200 元', icon: 'none' });
    }

    await api.requestSubscribe(['TASK_ACCEPTED']);

    this.setData({ submitting: true });
    wx.showLoading({ title: '正在发布...', mask: true });

    try {
      const uploadedImages = images.length ? await api.uploadImages(images, 'tasks') : [];
      const res = await api.callService('taskService', {
        action: 'create',
        campus: campusKey,
        type,
        title: title.trim(),
        desc: desc.trim(),
        pickup_addr: pickup_addr.trim(),
        delivery_addr: delivery_addr.trim(),
        pickup_location,
        secret_code: secret_code.trim(),
        reward: rewardNum,
        expect_minutes,
        images: uploadedImages
      });

      wx.hideLoading();
      this.setData({ submitting: false });

      if (res && res.ok) {
        // 自动记录常用取送地标，下次发单自动置顶
        this.recordRecentSpot(campusKey, 'pickup_addr', pickup_addr);
        this.recordRecentSpot(campusKey, 'delivery_addr', delivery_addr);
        app.globalData.needRefreshIndex = true;
        this.setData({
          title: '',
          desc: '',
          pickup_addr: '',
          delivery_addr: '',
          pickup_location: null,
          secret_code: '',
          reward: '5',
          expect_minutes: 60,
          images: []
        });
        wx.showToast({ title: '发布成功！', icon: 'success' });
        setTimeout(() => {
          wx.navigateTo({ url: `/pages/detail/detail?id=${res.taskId}` });
        }, 450);
      } else {
        wx.showToast({ title: (res && res.message) || '发布失败', icon: 'none' });
      }
    } catch (err) {
      wx.hideLoading();
      this.setData({ submitting: false });
      wx.showToast({ title: '图片上传或发布异常', icon: 'none' });
    }
  }
});
