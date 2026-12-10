Component({
  properties: {
    status: {
      type: String,
      value: 'pending'
    },
    cancelReason: {
      type: String,
      value: ''
    }
  },

  data: {
    steps: [
      { key: 'pending', label: '待接单' },
      { key: 'doing', label: '进行中' },
      { key: 'delivered', label: '待确认' },
      { key: 'done', label: '已完成' }
    ],
    activeIndex: 0
  },

  observers: {
    status(val) {
      const map = { pending: 0, doing: 1, delivered: 2, done: 3, cancelled: -1 };
      this.setData({ activeIndex: map[val] !== undefined ? map[val] : 0 });
    }
  }
});
