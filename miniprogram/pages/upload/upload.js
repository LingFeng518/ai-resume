const app = getApp();

Page({
  data: {
    state: 'empty', // empty | uploading | pending | parsing | preview
    files: [],
    pendingDocs: [],   // [{docId, fileName, parsed}]
    extractedData: null,
    // 解析进度弹框
    parseModalVisible: false,
    parseProgress: { current: 0, total: 0 },
    parseMessage: '',
    parseAccumulated: { work_count: 0, project_count: 0 },
  },

  async onShow() {
    if (this.data.state === 'preview') return;
    this.setData({
      state: 'empty', files: [], pendingDocs: [],
      extractedData: null, parseModalVisible: false,
    });
    await this._ensureWindow();
  },

  async _ensureWindow() {
    const token = app.globalData.token || wx.getStorageSync('token');
    if (!token) return;

    const existedId = wx.getStorageSync('currentWindowId');
    if (existedId) {
      // 检查现有窗口是否可用（没有关联简历）
      try {
        const baseUrl = app.globalData.baseUrl || 'http://localhost:8000';
        const res = await wx.request({
          url: `${baseUrl}/api/v1/resumes/by-window/${existedId}`,
          header: { Authorization: `Bearer ${token}` },
        });
        if (res.statusCode === 200) {
          // 已有简历，需要新窗口
          wx.removeStorageSync('currentWindowId');
        }
      } catch (e) {
        // 404 等错误说明窗口没有简历，可以使用
      }
    }

    // 没有可用窗口，创建新窗口
    const finalId = wx.getStorageSync('currentWindowId');
    if (finalId) return;

    try {
      const baseUrl = app.globalData.baseUrl || 'http://localhost:8000';
      const res = await wx.request({
        url: `${baseUrl}/api/v1/conversations`,
        method: 'POST',
        header: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (res.statusCode === 200 && res.data.id) {
        wx.setStorageSync('currentWindowId', res.data.id);
      }
    } catch (err) {
      console.error('创建窗口失败', err);
    }
  },

  chooseAlbum() {
    if (!this._checkLogin()) return;
    wx.chooseImage({
      count: 9,
      success: (res) => {
        const files = res.tempFiles.map((f, i) => ({
          path: f.path,
          name: `图片_${i + 1}.${this._detectImageType(f.path)}`,
          size: this._formatSize(f.size),
          rawSize: f.size,
        }));
        this._uploadFiles(files);
      },
    });
  },

  chooseFile() {
    if (!this._checkLogin()) return;
    wx.chooseMessageFile({
      count: 5,
      type: 'file',
      extension: ['pdf', 'docx', 'txt', 'jpg', 'jpeg', 'png'],
      success: (res) => {
        const files = res.tempFiles.map((f) => ({
          path: f.path,
          name: f.name,
          size: this._formatSize(f.size),
          rawSize: f.size,
        }));
        this._uploadFiles(files);
      },
    });
  },

  _checkLogin() {
    if (app.globalData.token || wx.getStorageSync('token')) return true;
    wx.showToast({ title: '请先登录', icon: 'none' });
    wx.navigateTo({ url: '/pages/index/index' });
    return false;
  },

  async _uploadFiles(newFiles) {
    const token = app.globalData.token || wx.getStorageSync('token');
    const windowId = wx.getStorageSync('currentWindowId') || 1;

    // 逐个上传
    const pendingDocs = [...this.data.pendingDocs];
    const oldLen = this.data.files.length;
    const files = [...this.data.files, ...newFiles.map((f) => ({ ...f, status: 'uploading', progress: 0 }))];
    this.setData({ state: 'uploading', files });

    for (let i = oldLen; i < files.length; i++) {
      const f = files[i];
      try {
        const res = await this._uploadOne(f.path, f.name, token, windowId);
        pendingDocs.push({ docId: res.document_id, fileName: f.name, parsed: false });
        files[i].status = 'done';
        files[i].progress = 100;
        this.setData({ files, pendingDocs });
      } catch (err) {
        if (err.statusCode === 401) {
          wx.showToast({ title: '登录已失效', icon: 'none' });
          wx.removeStorageSync('token');
          app.globalData.token = null;
          wx.navigateTo({ url: '/pages/index/index' });
          return;
        }
        files[i].status = 'error';
        files[i].error = err.errMsg || '上传失败';
        this.setData({ files });
      }
    }

    // 全部上传完切换到 pending 状态
    this.setData({ state: pendingDocs.length > 0 ? 'pending' : 'empty' });
  },

  startBatchParse() {
    const docs = this.data.pendingDocs.filter((d) => !d.parsed);
    if (docs.length === 0) return;

    this.setData({
      parseModalVisible: true,
      parseProgress: { current: 0, total: docs.length },
      parseMessage: '准备解析...',
      parseAccumulated: { work_count: 0, project_count: 0 },
      state: 'parsing',
    });

    this._batchParse(docs);
  },

  async _batchParse(docs) {
    const token = app.globalData.token || wx.getStorageSync('token');
    const baseUrl = app.globalData.baseUrl || 'http://localhost:8000';
    const docIds = docs.map((d) => d.docId);

    // 启动全部解析
    try {
      await this._request('POST', `${baseUrl}/api/v1/documents/parse-all`, { ids: docIds }, token);
    } catch (err) {
      this.setData({ parseModalVisible: false });
      wx.showToast({ title: '启动解析失败', icon: 'none' });
      return;
    }

    // 轮询批量状态
    const poll = async () => {
      try {
        const res = await this._request('POST', `${baseUrl}/api/v1/documents/batch-status`, { ids: docIds }, token);
        const s = res.summary;

        this.setData({
          parseProgress: { current: s.done + s.failed, total: s.total },
          parseMessage: this._buildParseMessage(s, res.documents),
          parseAccumulated: { work_count: s.work_count, project_count: s.project_count },
        });

        if (s.done + s.failed >= s.total) {
          // 全部完成
          if (s.done === 0) {
            wx.showToast({ title: '全部解析失败', icon: 'none' });
            this.setData({ parseModalVisible: false });
            return;
          }

          // 聚合所有成功文档的提取数据
          const allExtracted = this._mergeExtracted(res.documents);
          this.setData({
            parseModalVisible: false,
            state: 'preview',
            extractedData: allExtracted,
          });
          return;
        }

        setTimeout(poll, 1500);
      } catch (err) {
        this.setData({ parseModalVisible: false });
        wx.showToast({ title: err.errMsg || '解析异常', icon: 'none' });
      }
    };

    setTimeout(poll, 1000);
  },

  _buildParseMessage(summary, documents) {
    const { current, total } = this.data.parseProgress;
    let msg = `解析进度 ${current}/${total}`;

    // 显示当前正在解析的文件信息
    const parsing = documents.find((d) => d.status === 'parsing');
    if (parsing && parsing.message) {
      msg += `\n${parsing.message}`;
    }

    return msg;
  },

  _mergeExtracted(documents) {
    const merged = {
      personal_info: {},
      work_experience: [],
      projects: [],
      skills: [],
      education: [],
      uncertain_fields: [],
    };

    documents.forEach((doc) => {
      if (doc.status === 'done' && doc.extracted) {
        const ext = doc.extracted;
        // 个人信息：取第一个非空的
        if (ext.personal_info && !merged.personal_info.name) {
          merged.personal_info = ext.personal_info;
        }
        merged.work_experience.push(...(ext.work_experience || []));
        merged.projects.push(...(ext.projects || []));
        merged.skills.push(...(ext.skills || []));
        merged.education.push(...(ext.education || []));
        merged.uncertain_fields.push(...(ext.uncertain_fields || []));
      }
    });

    return merged;
  },

  _uploadOne(filePath, fileName, token, windowId) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const uploadTask = wx.uploadFile({
        url: `${app.globalData.baseUrl || 'http://localhost:8000'}/api/v1/documents/upload`,
        filePath,
        name: 'file',
        formData: { window_id: String(windowId) },
        header: { Authorization: `Bearer ${token}` },
        success: (res) => {
          if (settled) return;
          settled = true;
          if (res.statusCode === 200) {
            try { resolve(JSON.parse(res.data)); }
            catch (e) { reject({ errMsg: '解析响应失败' }); }
          } else if (res.statusCode === 401) {
            reject({ statusCode: 401, errMsg: '登录已失效' });
          } else {
            reject({ errMsg: '上传失败' });
          }
        },
        fail: (err) => {
          if (settled) return;
          settled = true;
          reject({ errMsg: err.errMsg || '上传失败' });
        },
      });

      uploadTask.onProgressUpdate((progressRes) => {
        const files = [...this.data.files];
        const idx = files.findIndex((f) => f.path === filePath);
        if (idx !== -1) {
          files[idx].progress = progressRes.progress;
          this.setData({ files });
        }
      });

      setTimeout(() => {
        if (settled) return;
        settled = true;
        reject({ errMsg: '上传超时，请重试' });
      }, 30000);
    });
  },

  _request(method, url, data, token) {
    return new Promise((resolve, reject) => {
      wx.request({
        url, method, data,
        header: {
          Authorization: token ? `Bearer ${token}` : '',
          'Content-Type': 'application/json',
        },
        success: (res) => {
          if (res.statusCode === 200) resolve(res.data);
          else if (res.statusCode === 401) reject({ statusCode: 401, errMsg: '登录已失效' });
          else reject({ errMsg: res.data?.message || '请求失败' });
        },
        fail: (err) => reject({ errMsg: `网络请求失败: ${err.errMsg}` }),
      });
    });
  },

  retryUpload(e) {
    const idx = e.currentTarget.dataset.index;
    const file = this.data.files[idx];
    if (!file) return;
    // 重试：从 pendingDocs 中移除之前的上传记录
    const pendingDocs = this.data.pendingDocs.filter((d) => d.fileName !== file.name);
    this.setData({ pendingDocs });
    const token = app.globalData.token || wx.getStorageSync('token');
    const windowId = wx.getStorageSync('currentWindowId') || 1;
    this._uploadFiles([file]);
  },

  async goToEditor() {
    const windowId = wx.getStorageSync('currentWindowId') || 1;
    const data = this.data.extractedData;
    if (!data) {
      wx.navigateTo({ url: `/pages/editor/editor?window_id=${windowId}` });
      return;
    }

    wx.showLoading({ title: '正在生成简历...' });

    try {
      const token = app.globalData.token || wx.getStorageSync('token');
      const baseUrl = app.globalData.baseUrl || 'http://localhost:8000';
      const res = await this._request('POST', `${baseUrl}/api/v1/resumes/generate`, {
        window_id: windowId,
        personal_info: data.personal_info || {},
        work_experience: data.work_experience || [],
        projects: data.projects || [],
        education: data.education || [],
        skills: data.skills || [],
      }, token);

      wx.hideLoading();
      wx.navigateTo({ url: `/pages/editor/editor?window_id=${windowId}` });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.errMsg || '生成失败', icon: 'none' });
    }
  },

  _formatSize(bytes) {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  },

  _detectImageType(path) {
    if (path.endsWith('.png')) return 'png';
    return 'jpg';
  },
});
