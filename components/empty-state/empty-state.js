Component({
  properties: {
    icon: {
      type: String,
      value: '🎒'
    },
    title: {
      type: String,
      value: '这里空空如也'
    },
    desc: {
      type: String,
      value: '换个筛选条件试试，或者去发一个新任务吧'
    },
    btnText: {
      type: String,
      value: ''
    }
  },
  methods: {
    onTapBtn() {
      this.triggerEvent('action');
    }
  }
});
