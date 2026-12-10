const app = getApp();
const api = require('../../utils/api');
const { EVAL_TAGS_FOR_RUNNER, EVAL_TAGS_FOR_PUBLISHER } = require('../../utils/constants');
const { formatDateTime } = require('../../utils/format');

const STAR_LABELS = ['', '很不满意', '有待改进', '整体还行', '比较满意', '非常满意，超靠谱！'];

Page({
  data: {
    taskId: '',
    loading: true,
    task: null,
    targetUser: null,
    targetRoleText: '',
    myEvaluated: false,
    evaluations: [],

    stars: 5,
    starLabel: STAR_LABELS[5],
    tagOptions: [],
    selectedTags: [],
    content: '',
    submitting: false
  },

  onLoad(options) {
    if (!options.taskId) {
      wx.showToast({ title: '缺少任务ID', icon: 'none' });
      return;
    }
    this.setData({ taskId: options.taskId });
    this.loadEvalData();
  },

  async loadEvalData() {
    this.setData({ loading: true });
    const res = await api.callService('taskService', {
      action: 'detail',
      taskId: this.data.taskId
    });
    if (!res || !res.ok || !res.task) {
      this.setData({ loading: false });
      return wx.showToast({ title: '加载失败', icon: 'none' });
    }

    const task = res.task;
    const isPublisher = task.publisher_openid === res.currentOpenid;
    const targetUser = isPublisher ? task.runner_info : task.publisher_info;
    const targetRoleText = isPublisher ? '跑腿员' : '发单同学';
    const rawTags = isPublisher ? EVAL_TAGS_FOR_RUNNER : EVAL_TAGS_FOR_PUBLISHER;

    const evaluations = (res.evaluations || []).map(e => Object.assign({}, e, {
      timeText: formatDateTime(e.time),
      roleLabel: e.from_role === 'publisher' ? '发单同学评' : '跑腿员评'
    }));

    this.setData({
      loading: false,
      task,
      targetUser,
      targetRoleText,
      myEvaluated: Boolean(res.myEvaluated),
      evaluations,
      tagOptions: rawTags.map(label => ({ label, selected: false }))
    });
  },

  onSelectStar(e) {
    const val = Number(e.currentTarget.dataset.star);
    this.setData({
      stars: val,
      starLabel: STAR_LABELS[val]
    });
  },

  onToggleTag(e) {
    const idx = e.currentTarget.dataset.idx;
    const tagOptions = this.data.tagOptions.slice();
    tagOptions[idx].selected = !tagOptions[idx].selected;
    const selectedTags = tagOptions.filter(t => t.selected).map(t => t.label);
    this.setData({ tagOptions, selectedTags });
  },

  onInputContent(e) {
    this.setData({ content: e.detail.value });
  },

  async onSubmit() {
    if (this.data.submitting || this.data.myEvaluated) return;
    this.setData({ submitting: true });
    wx.showLoading({ title: '提交评价中...', mask: true });

    const res = await api.callService('evalService', {
      action: 'submit',
      taskId: this.data.taskId,
      stars: this.data.stars,
      tags: this.data.selectedTags,
      content: this.data.content.trim()
    });

    wx.hideLoading();
    this.setData({ submitting: false });

    if (res && res.ok) {
      app.refreshUser();
      wx.showToast({ title: '评价成功！', icon: 'success' });
      this.loadEvalData();
    } else {
      wx.showToast({ title: (res && res.message) || '提交失败', icon: 'none' });
    }
  }
});
