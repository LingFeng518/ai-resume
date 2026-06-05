const app = getApp();

Page({
  data: {
    avatarUrl: '',
    nickname: '',
    balance: 0,
  },

  onShow() {
    this._loadProfile();
  },

  async _loadProfile() {
    const token = app.globalData.token || wx.getStorageSync('token');
    if (!token) return;

    try {
      const res = await wx.request({
        url: `${app.globalData.baseUrl || 'http://localhost:8000'}/api/v1/users/me`,
        header: { Authorization: `Bearer ${token}` },
      });
      if (res.statusCode === 200) {
        this.setData({
          avatarUrl: res.data.avatar_url || '',
          nickname: res.data.nickname || 'AI 简历用户',
          balance: res.data.balance || 0,
        });
      }
    } catch (e) {
      console.error('加载用户信息失败', e);
    }
  },

  goHistory() {
    wx.navigateTo({ url: '/pages/history/history' });
  },

  goPoints() {
    wx.navigateTo({ url: '/pages/points/points' });
  },
});
