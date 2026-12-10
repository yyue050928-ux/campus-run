Component({
  data: {
    selected: 0,
    hidden: false,
    list: [
      {
        pagePath: '/pages/index/index',
        text: '任务池',
        iconPath: '/assets/tabbar/home.png',
        selectedIconPath: '/assets/tabbar/home-active.png'
      },
      {
        pagePath: '/pages/publish/publish',
        text: '发任务',
        iconPath: '/assets/tabbar/publish.png',
        selectedIconPath: '/assets/tabbar/publish-active.png'
      },
      {
        pagePath: '/pages/stats/stats',
        text: '热点榜',
        iconPath: '/assets/tabbar/stats.png',
        selectedIconPath: '/assets/tabbar/stats-active.png'
      },
      {
        pagePath: '/pages/profile/profile',
        text: '我的',
        iconPath: '/assets/tabbar/profile.png',
        selectedIconPath: '/assets/tabbar/profile-active.png'
      }
    ]
  },

  methods: {
    switchTab(e) {
      const { path, index } = e.currentTarget.dataset;
      if (index === this.data.selected) return;
      this.setData({ selected: index });
      wx.switchTab({ url: path });
    }
  }
});
