const app = getApp();

function request(method, url, data) {
  const token = app.globalData.token || wx.getStorageSync('token');
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      method,
      data,
      header: {
        Authorization: token ? `Bearer ${token}` : '',
        'Content-Type': 'application/json',
      },
      success: (res) => {
        if (res.statusCode === 401) {
          wx.removeStorageSync('token');
          app.globalData.token = null;
          reject(new Error('登录已过期'));
        } else {
          resolve(res);
        }
      },
      fail: (err) => reject(new Error(`网络请求失败: ${err.errMsg}`)),
    });
  });
}

function wxLogin() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (res) => resolve(res),
      fail: (err) => reject(new Error(`wx.login 失败: ${err.errMsg}`)),
    });
  });
}

Page({
  data: {
    loggedIn: false,
    loggingIn: false,
    state: 'empty',
    windows: [],
  },

  onShow() {
    const token = app.globalData.token || wx.getStorageSync('token');
    if (token) {
      this.setData({ loggedIn: true });
      this._loadWindows();
    } else {
      this.setData({ loggedIn: false });
    }
  },

  handleLogin(e) {
    // 用户拒绝授权
    if (e.detail && e.detail.errMsg && e.detail.errMsg.indexOf('fail') !== -1) {
      wx.showToast({ title: '需要授权才能登录', icon: 'none' });
      return;
    }
    this._doLogin(e.detail?.userInfo);
  },

  async _doLogin(userInfo) {
    if (this.data.loggingIn) return;
    this.setData({ loggingIn: true });

    try {
      const loginRes = await wxLogin();
      if (!loginRes.code) {
        throw new Error('wx.login 未返回 code');
      }

      const res = await request('POST',
        `${app.globalData.baseUrl || 'http://localhost:8000'}/api/v1/auth/login`,
        {
          code: loginRes.code,
          nickname: userInfo?.nickName || null,
          avatar_url: userInfo?.avatarUrl || null,
        },
      );

      if (res.statusCode === 200) {
        const { token, user_id } = res.data;
        wx.setStorageSync('token', token);
        wx.setStorageSync('userId', user_id);
        app.globalData.token = token;
        app.globalData.userId = user_id;

        // 保存用户头像昵称
        if (userInfo) {
          wx.setStorageSync('userAvatar', userInfo.avatarUrl);
          wx.setStorageSync('userNickname', userInfo.nickName);
          app.globalData.userAvatar = userInfo.avatarUrl;
          app.globalData.userNickname = userInfo.nickName;
        }

        this.setData({ loggedIn: true, loggingIn: false });
        this._loadWindows();
      } else {
        throw new Error(res.data?.message || '登录失败');
      }
    } catch (err) {
      console.error('登录失败', err);
      wx.showToast({ title: err.message || '登录失败，请重试', icon: 'none' });
      this.setData({ loggingIn: false });
    }
  },

  async _loadWindows() {
    try {
      const res = await request('GET',
        `${app.globalData.baseUrl || 'http://localhost:8000'}/api/v1/conversations`,
      );

      if (res.statusCode === 200) {
        const windows = res.data.windows || [];
        this.setData({
          state: windows.length > 0 ? 'list' : 'empty',
          windows,
        });
      }
    } catch (err) {
      console.error('加载窗口失败', err);
    }
  },

  goUpload() {
    wx.navigateTo({ url: '/pages/upload/upload' });
  },

  goHistory() {
    wx.navigateTo({ url: '/pages/history/history' });
  },

  goPoints() {
    wx.navigateTo({ url: '/pages/points/points' });
  },

  goProfile() {
    wx.navigateTo({ url: '/pages/profile/profile' });
  },

  openWindow(e) {
    const { id, mode } = e.currentTarget.dataset;
    wx.setStorageSync('currentWindowId', id);
    if (mode === 'interview') {
      wx.navigateTo({ url: `/pages/interview/interview?window_id=${id}` });
    } else {
      wx.navigateTo({ url: `/pages/editor/editor?window_id=${id}` });
    }
  },
});
