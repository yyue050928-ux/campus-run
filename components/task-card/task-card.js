const { TASK_TYPE_MAP, TASK_STATUS } = require('../../utils/constants');
const { formatRelativeTime, formatCountdown, formatReward } = require('../../utils/format');

Component({
  properties: {
    task: {
      type: Object,
      value: {}
    },
    currentOpenid: {
      type: String,
      value: ''
    },
    showAction: {
      type: Boolean,
      value: true
    }
  },

  data: {
    typeMeta: { label: '跑腿', iconPath: '/assets/icons/cat-other.png', color: '#1B3A6B', bg: 'rgba(27, 58, 107, 0.10)' },
    statusMeta: { label: '待接单', className: 'status-pending' },
    rewardText: '0',
    publishAgo: '',
    countdownText: '',
    isUrgent: false,
    isMine: false,
    canAccept: false
  },

  observers: {
    'task, currentOpenid'(task, currentOpenid) {
      if (!task || !task._id) return;
      const typeMeta = TASK_TYPE_MAP[task.type] || TASK_TYPE_MAP.other;
      const statusMeta = TASK_STATUS[task.status] || TASK_STATUS.pending;
      const cd = formatCountdown(task.expect_time);
      const isMine = Boolean(currentOpenid && task.publisher_openid === currentOpenid);
      const canAccept = task.status === 'pending' && !isMine;

      this.setData({
        typeMeta,
        statusMeta,
        rewardText: formatReward(task.reward),
        publishAgo: formatRelativeTime(task.publish_time),
        countdownText: task.status === 'pending' || task.status === 'doing' ? cd.text : '',
        isUrgent: cd.urgent && (task.status === 'pending' || task.status === 'doing'),
        isMine,
        canAccept
      });
    }
  },

  methods: {
    onTapCard() {
      this.triggerEvent('tapcard', { taskId: this.data.task._id });
    },
    onTapAccept() {
      this.triggerEvent('accept', { taskId: this.data.task._id, task: this.data.task });
    }
  }
});
