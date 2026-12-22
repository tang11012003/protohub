/**
 * ProtoHub 桌面端与 Web 端工作台主逻辑 (100% 官方原生引擎运行时直载)
 */
class WorkbenchApp {
  constructor() {
    this.serverPort = (window.location.protocol.startsWith('http') && window.location.port) ? Number(window.location.port) : 9000;
    this.apiBase = window.location.protocol.startsWith('http') ? window.location.origin : `http://127.0.0.1:${this.serverPort}`;
    this.currentWorkspace = null;
    this.projectInfo = null;
    this.token = '';
    this.activePage = null;
    this.currentAnnotations = [];
    this.isInspectMode = false;
    this.isServerMode = false;
    this.viewMode = 'mobile'; // 'mobile' | 'pc'

    this.exporter = new Exporter(this.apiBase);
    this.engine = new WebAnnotationEngine();

    this.initDOMElements();
    this.bindEvents();
    this.initPanelResizers();
    this.initApp();
  }

  initDOMElements() {
    this.dom = {
      launcherScreen: document.getElementById('launcher-screen'),
      btnOpenFolder: document.getElementById('btn-open-folder'),
      btnLoadDemo: document.getElementById('btn-load-demo'),
      webFolderInput: document.getElementById('web-folder-input'),
      recentList: document.getElementById('recent-list'),
      
      folderName: document.getElementById('project-folder-name'),
      btnSwitchProject: document.getElementById('btn-switch-project'),
      tabsContainer: document.getElementById('tabs-container'),
      previewIframe: document.getElementById('preview-iframe'),
      frameContainer: document.getElementById('device-frame-container'),
      
      btnToggleInspect: document.getElementById('btn-toggle-inspect'),
      btnManagePages: document.getElementById('btn-manage-pages'),
      btnShareLan: document.getElementById('btn-share-lan'),
      btnSaveCurrent: document.getElementById('btn-save-current'),
      btnExportSingle: document.getElementById('btn-export-single'),
      btnViewMobile: document.getElementById('btn-view-mobile'),
      btnViewPc: document.getElementById('btn-view-pc'),
      
      annotationList: document.getElementById('annotation-list'),
      annotationCount: document.getElementById('annotation-count'),
      sidebar: document.querySelector('.studio-sidebar'),
      docsSidebar: document.getElementById('docs-sidebar'),
      docsSidebarContent: document.getElementById('docs-content-list'),

      // 页面管理弹窗
      modalPages: document.getElementById('modal-pages'),
      pageManageList: document.getElementById('page-manage-list'),
      inputNewPagePath: document.getElementById('new-page-path'),
      inputNewPageName: document.getElementById('new-page-name'),
      btnAddCustomPage: document.getElementById('btn-add-custom-page'),
      btnClosePagesModal: document.getElementById('btn-close-pages-modal'),
      btnSavePagesConfig: document.getElementById('btn-save-pages-config'),

      // 手机扫码与演示弹窗
      modalShare: document.getElementById('modal-share'),
      qrImage: document.getElementById('share-qrcode-img'),
      shareUrlInput: document.getElementById('share-url-input'),
      sharePageTag: document.getElementById('share-page-tag'),
      shareTabDirect: document.getElementById('share-tab-direct'),
      shareTabHub: document.getElementById('share-tab-hub'),
      btnCopyShareUrl: document.getElementById('btn-copy-share-url'),
      btnOpenShareUrl: document.getElementById('btn-open-share-url'),
      btnCloseShareModal: document.getElementById('btn-close-share-modal'),

      // GitHub Pages 弹窗
      btnOpenGithub: document.getElementById('btn-open-github'),
      modalGithub: document.getElementById('modal-github'),
      btnCloseGithubModal: document.getElementById('btn-close-github-modal'),
      ghUser: document.getElementById('gh-user'),
      ghRepoName: document.getElementById('gh-repo-name'),
      ghRepoUrl: document.getElementById('gh-repo-url'),
      btnGhNewRepo: document.getElementById('btn-gh-new-repo'),
      btnGhGetToken: document.getElementById('btn-gh-get-token'),
      ghBranch: document.getElementById('gh-branch'),
      ghSubdir: document.getElementById('gh-subdir'),
      ghToken: document.getElementById('gh-token'),
      ghPageCount: document.getElementById('gh-page-count'),
      ghOpenManagePages: document.getElementById('gh-open-manage-pages'),
      ghDeployStatus: document.getElementById('gh-deploy-status'),
      btnTestGhConfig: document.getElementById('btn-test-gh-config'),
      btnStartGhDeploy: document.getElementById('btn-start-gh-deploy'),

      // 语言切换
      btnToggleLang: document.getElementById('btn-toggle-lang')
    };
  }

  initCloudShareModal() {
    const modal = document.getElementById('modal-cloud-share');
    const btnOpen = document.getElementById('btn-open-cloud-share');
    const btnClose = document.getElementById('btn-close-cloud-modal');
    const endpointInput = document.getElementById('cloud-endpoint-input');
    const licenseInput = document.getElementById('cloud-license-input');
    const btnVerify = document.getElementById('btn-verify-polar-license');
    const licenseMsg = document.getElementById('cloud-license-msg');
    const proBadge = document.getElementById('cloud-pro-badge');
    const passcodeInput = document.getElementById('cloud-passcode-input');
    const removeWatermarkInput = document.getElementById('cloud-remove-watermark');
    const btnUpload = document.getElementById('btn-upload-cloud-share');
    const resultBox = document.getElementById('cloud-share-result');
    const resultUrlInput = document.getElementById('cloud-result-url');
    const btnCopyUrl = document.getElementById('btn-copy-cloud-url');
    const btnOpenUrl = document.getElementById('btn-open-cloud-url');
    const btnPullComments = document.getElementById('btn-pull-cloud-comments');
    const commentsPrompt = document.getElementById('cloud-comments-prompt');
    const errBox = document.getElementById('cloud-share-error');

    if (!modal || !btnOpen) return;

    let lastCommentsApiUrl = '';

    const DEFAULT_CLOUD_ENDPOINT = 'https://protohub-cloud.tangyunlizb.workers.dev';
    const loadSavedCloudPrefs = () => {
      const savedEndpoint = localStorage.getItem('protohub_cloud_endpoint') || DEFAULT_CLOUD_ENDPOINT;
      const savedLicense = localStorage.getItem('protohub_polar_license') || '';
      if (endpointInput) endpointInput.value = savedEndpoint;
      if (licenseInput) licenseInput.value = savedLicense;
      if (savedLicense && proBadge) {
        proBadge.textContent = 'Pro Key Saved';
        proBadge.style.background = '#dcfce7';
        proBadge.style.color = '#166534';
      }
    };

    btnOpen.addEventListener('click', () => {
      loadSavedCloudPrefs();
      if (errBox) errBox.classList.add('hidden');
      modal.classList.remove('hidden');
    });

    if (btnClose) btnClose.addEventListener('click', () => modal.classList.add('hidden'));

    if (btnVerify) {
      btnVerify.addEventListener('click', async () => {
        const endpoint = (endpointInput?.value || '').trim().replace(/\/+$/, '');
        const key = (licenseInput?.value || '').trim();
        if (!endpoint) {
          if (licenseMsg) licenseMsg.textContent = 'Please enter your Cloud Worker Endpoint first.';
          return;
        }
        localStorage.setItem('protohub_cloud_endpoint', endpoint);
        if (!key) {
          localStorage.removeItem('protohub_polar_license');
          if (proBadge) { proBadge.textContent = 'Free (7-day link)'; proBadge.style.background = '#f1f5f9'; proBadge.style.color = '#475569'; }
          if (licenseMsg) licenseMsg.textContent = 'License cleared. Using Free tier.';
          return;
        }
        if (licenseMsg) licenseMsg.textContent = 'Verifying with Polar.sh...';
        try {
          const res = await fetch(`${endpoint}/api/license/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ licenseKey: key })
          });
          const data = await res.json();
          if (data.valid) {
            localStorage.setItem('protohub_polar_license', key);
            if (proBadge) { proBadge.textContent = '👑 Pro Active'; proBadge.style.background = '#dcfce7'; proBadge.style.color = '#166534'; }
            if (licenseMsg) licenseMsg.textContent = '✅ Polar.sh Pro license verified!';
          } else {
            if (proBadge) { proBadge.textContent = 'Free (7-day link)'; proBadge.style.background = '#f1f5f9'; proBadge.style.color = '#475569'; }
            if (licenseMsg) licenseMsg.textContent = `❌ ${data.reason || 'Invalid license key'}`;
          }
        } catch (err) {
          if (licenseMsg) licenseMsg.textContent = `❌ Network error: ${err.message}`;
        }
      });
    }

    if (btnUpload) {
      btnUpload.addEventListener('click', async () => {
        if (errBox) errBox.classList.add('hidden');
        const endpoint = (endpointInput?.value || '').trim().replace(/\/+$/, '');
        if (!endpoint) {
          if (errBox) {
            errBox.textContent = 'Please enter your deployed Cloudflare Worker URL (see cloud-worker/README.md for 3-min setup).';
            errBox.classList.remove('hidden');
          }
          return;
        }
        if (!this.activePage) return;
        localStorage.setItem('protohub_cloud_endpoint', endpoint);
        const licenseKey = (licenseInput?.value || '').trim();
        if (licenseKey) localStorage.setItem('protohub_polar_license', licenseKey);

        btnUpload.disabled = true;
        try {
          let htmlPayload = '';
          if (this.hasBackendServer() && !this.isWebMode) {
            const rawRes = await fetch(`${this.apiBase}/${this.activePage.path}`);
            const rawHtml = await rawRes.text();
            htmlPayload = this.engine.prepareHtmlForReview(
              rawHtml,
              this.activePage.path,
              this.currentAnnotations || [],
              this.activePage.globalSections || [],
              this.projectInfo?.pages || [],
              this.viewMode
            );
          } else {
            const sourceHtml = this.activePage.originalHtml || this.activePage.htmlContent || '';
            htmlPayload = this.engine.prepareHtmlForReview(
              sourceHtml,
              this.activePage.path,
              this.currentAnnotations || [],
              this.activePage.globalSections || [],
              this.projectInfo?.pages || [],
              this.viewMode
            );
          }

          const res = await fetch(`${endpoint}/api/shares`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(licenseKey ? { 'X-ProtoHub-License': licenseKey } : {})
            },
            body: JSON.stringify({
              title: this.activePage.name || this.activePage.path,
              html: htmlPayload,
              password: (passcodeInput?.value || '').trim() || undefined,
              removeWatermark: Boolean(removeWatermarkInput?.checked)
            })
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            throw new Error(data.error || `Upload failed (${res.status})`);
          }
          lastCommentsApiUrl = data.commentsApiUrl || '';
          if (resultUrlInput) resultUrlInput.value = data.shareUrl;
          if (resultBox) resultBox.classList.remove('hidden');
          if (commentsPrompt) commentsPrompt.classList.add('hidden');
        } catch (err) {
          if (errBox) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
          }
        } finally {
          btnUpload.disabled = false;
        }
      });
    }

    if (btnCopyUrl) {
      btnCopyUrl.addEventListener('click', () => {
        if (resultUrlInput?.value) {
          navigator.clipboard.writeText(resultUrlInput.value);
          btnCopyUrl.textContent = 'Copied!';
          setTimeout(() => { btnCopyUrl.textContent = 'Copy'; }, 1500);
        }
      });
    }

    if (btnOpenUrl) {
      btnOpenUrl.addEventListener('click', () => {
        if (resultUrlInput?.value) window.open(resultUrlInput.value, '_blank');
      });
    }

    if (btnPullComments) {
      btnPullComments.addEventListener('click', async () => {
        if (!lastCommentsApiUrl) return;
        try {
          const res = await fetch(lastCommentsApiUrl);
          const data = await res.json();
          const items = data.comments || [];
          const formatted = items.length
            ? `Apply the following stakeholder review feedback to ${this.activePage?.path || 'prototype.html'}:\n\n` +
              items.map((c, i) => `${i + 1}. [${c.author}] (${(c.createdAt || '').slice(0, 10)}): ${c.body}`).join('\n')
            : 'No stakeholder comments posted on this link yet.';
          if (commentsPrompt) {
            commentsPrompt.value = formatted;
            commentsPrompt.classList.remove('hidden');
          }
        } catch (err) {
          if (errBox) { errBox.textContent = err.message; errBox.classList.remove('hidden'); }
        }
      });
    }
  }

  initPanelResizers() {
    const leftPane = this.dom.docsSidebar;
    const rightPane = this.dom.sidebar;
    const resizerLeft = document.getElementById('resizer-left');
    const resizerRight = document.getElementById('resizer-right');
    const btnCollapseLeft = document.getElementById('btn-collapse-left');
    const btnCollapseRight = document.getElementById('btn-collapse-right');
    const btnExpandLeft = document.getElementById('btn-expand-left');
    const btnExpandRight = document.getElementById('btn-expand-right');
    const iframe = this.dom.previewIframe;

    const savedLeft = localStorage.getItem('protohub_left_width');
    const savedRight = localStorage.getItem('protohub_right_width');
    if (leftPane && savedLeft) leftPane.style.width = `${savedLeft}px`;
    if (rightPane && savedRight) rightPane.style.width = `${savedRight}px`;

    const bindDrag = (resizer, pane, side, storageKey, minW, maxW) => {
      if (!resizer || !pane) return;

      resizer.addEventListener('dblclick', () => {
        pane.style.width = '';
        localStorage.removeItem(storageKey);
      });

      resizer.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const startX = e.clientX;
        const startWidth = pane.getBoundingClientRect().width;
        resizer.classList.add('is-dragging');
        pane.classList.add('is-resizing');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        if (iframe) iframe.style.pointerEvents = 'none';

        const onMove = (ev) => {
          const delta = side === 'left' ? (ev.clientX - startX) : (startX - ev.clientX);
          const next = Math.max(minW, Math.min(maxW, Math.round(startWidth + delta)));
          pane.style.width = `${next}px`;
        };

        const onUp = () => {
          resizer.classList.remove('is-dragging');
          pane.classList.remove('is-resizing');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
          if (iframe) iframe.style.pointerEvents = '';
          const finalW = Math.round(pane.getBoundingClientRect().width);
          localStorage.setItem(storageKey, String(finalW));
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    };

    bindDrag(resizerLeft, leftPane, 'left', 'protohub_left_width', 180, 560);
    bindDrag(resizerRight, rightPane, 'right', 'protohub_right_width', 200, 560);

    const setCollapsed = (side, collapsed) => {
      const pane = side === 'left' ? leftPane : rightPane;
      const resizer = side === 'left' ? resizerLeft : resizerRight;
      const expandBtn = side === 'left' ? btnExpandLeft : btnExpandRight;
      if (!pane) return;
      pane.classList.toggle('is-collapsed', collapsed);
      if (resizer) resizer.classList.toggle('hidden', collapsed);
      if (expandBtn) expandBtn.classList.toggle('hidden', !collapsed);
    };

    if (btnCollapseLeft) btnCollapseLeft.addEventListener('click', () => setCollapsed('left', true));
    if (btnExpandLeft) btnExpandLeft.addEventListener('click', () => setCollapsed('left', false));
    if (btnCollapseRight) btnCollapseRight.addEventListener('click', () => setCollapsed('right', true));
    if (btnExpandRight) btnExpandRight.addEventListener('click', () => setCollapsed('right', false));
  }

  hasBackendServer() {
    return Boolean(window.electronAPI || this.isServerMode);
  }

  async initApp() {
    if (window.electronAPI) {
      this.loadRecentProjects();
    } else if (window.location.protocol.startsWith('http')) {
      // Auto-connect to local CLI server (`npx protohub`) when served via /studio
      let connectedServer = false;
      try {
        const res = await fetch(`${this.apiBase}/api/project/info`);
        if (res.ok) {
          const info = await res.json();
          if (info && info.workspaceDir && Array.isArray(info.pages) && info.pages.length > 0) {
            this.isServerMode = true;
            this.isWebMode = false;
            connectedServer = true;
            await this.loadProjectInfo();
            if (this.dom.launcherScreen) this.dom.launcherScreen.classList.add('hidden');
          }
        }
      } catch (e) {}
      if (!connectedServer) {
        const autoDemo = window.__PROTOHUB_AUTO_DEMO__ || new URLSearchParams(window.location.search).get('demo') === '1';
        if (autoDemo) {
          this.loadDemoProject();
          if (this.dom.launcherScreen) this.dom.launcherScreen.classList.add('hidden');
        }
      }
    }
  }

  async loadRecentProjects() {
    if (!window.electronAPI) return;
    const recents = await window.electronAPI.getRecentProjects();
    if (!recents || recents.length === 0) {
      if (this.dom.recentList) {
        this.dom.recentList.innerHTML = '<div style="color:#64748b;font-size:12px;padding:8px 0;">暂无历史打开项目</div>';
      }
      return;
    }
    if (this.dom.recentList) {
      this.dom.recentList.innerHTML = recents.map(p => `
        <div class="recent-item" data-path="${p}">
          <span style="font-weight:600;">📁 ${p.split(/[\\/]/).pop()}</span>
          <span style="font-size:11px;color:#94a3b8;">${p}</span>
        </div>
      `).join('');

      this.dom.recentList.querySelectorAll('.recent-item').forEach(el => {
        el.addEventListener('click', () => {
          const p = el.getAttribute('data-path');
          this.openWorkspace(p);
        });
      });
    }
  }

  bindEvents() {
    if (this.dom.btnOpenFolder) {
      this.dom.btnOpenFolder.addEventListener('click', async () => {
        if (window.electronAPI) {
          const res = await window.electronAPI.openDirectoryDialog();
          if (res && res.success) {
            this.serverPort = res.port;
            this.apiBase = `http://127.0.0.1:${this.serverPort}`;
            this.exporter.apiBase = this.apiBase;
            await this.loadProjectInfo();
            if (this.dom.launcherScreen) this.dom.launcherScreen.classList.add('hidden');
          }
        } else {
          this.handleOpenFolderWeb();
        }
      });
    }

    if (this.dom.btnSwitchProject) {
      this.dom.btnSwitchProject.addEventListener('click', async () => {
        if (window.electronAPI) {
          const res = await window.electronAPI.openDirectoryDialog();
          if (res && res.success) {
            this.serverPort = res.port;
            this.apiBase = `http://127.0.0.1:${this.serverPort}`;
            this.exporter.apiBase = this.apiBase;
            await this.loadProjectInfo();
          }
        } else {
          this.handleOpenFolderWeb();
        }
      });
    }

    // 暴露给 iframe 运行时或外部调用的页面切换桥梁
    window.switchPage = (pageIdOrPath) => {
      if (!this.projectInfo || !this.projectInfo.pages) return;
      const target = this.projectInfo.pages.find(p => p.id === pageIdOrPath || p.path === pageIdOrPath || p.path.endsWith(pageIdOrPath));
      if (target) {
        this.switchPage(target);
      }
    };
    window.openModal = () => {
      this.openPagesModal();
    };

    if (this.dom.btnLoadDemo) {
      this.dom.btnLoadDemo.addEventListener('click', () => this.loadDemoProject());
    }

    if (this.dom.webFolderInput) {
      this.dom.webFolderInput.addEventListener('change', (e) => this.handleWebFileInput(e));
    }

    // 设备视图切换
    this.dom.btnViewMobile.addEventListener('click', () => this.setViewMode('mobile'));
    this.dom.btnViewPc.addEventListener('click', () => this.setViewMode('pc'));

    // 标注模式开关
    this.dom.btnToggleInspect.addEventListener('click', () => this.toggleInspectMode());

    // 页面管理弹窗
    this.dom.btnManagePages.addEventListener('click', () => this.openPagesModal());
    this.dom.btnClosePagesModal.addEventListener('click', () => this.dom.modalPages.classList.add('hidden'));
    this.dom.btnAddCustomPage.addEventListener('click', () => this.addCustomPage());
    this.dom.btnSavePagesConfig.addEventListener('click', () => this.savePagesConfig());

    // 手机扫码与演示弹窗
    this.dom.btnShareLan.addEventListener('click', () => this.openShareModal());
    this.dom.btnCloseShareModal.addEventListener('click', () => this.dom.modalShare.classList.add('hidden'));
    this.dom.btnCopyShareUrl.addEventListener('click', () => {
      const val = this.dom.shareUrlInput ? this.dom.shareUrlInput.value.trim() : '';
      if (val) {
        navigator.clipboard.writeText(val);
        alert('🎉 直达链接已复制到剪贴板！');
      }
    });
    if (this.dom.btnOpenShareUrl) {
      this.dom.btnOpenShareUrl.addEventListener('click', () => {
        const val = this.dom.shareUrlInput ? this.dom.shareUrlInput.value.trim() : '';
        if (val) window.open(val, '_blank');
      });
    }

    // 监听 URL Hash 变化实现多页面无刷新同步
    window.addEventListener('hashchange', () => {
      if (this.projectInfo?.pages) {
        const target = this.checkInitialHashPage(this.projectInfo.pages);
        if (target && target.id !== this.activePage?.id) {
          this.switchPage(target, false);
        }
      }
    });

    // GitHub Pages 弹窗
    this.dom.btnOpenGithub.addEventListener('click', () => this.openGithubModal());
    this.dom.btnCloseGithubModal.addEventListener('click', () => this.dom.modalGithub.classList.add('hidden'));
    this.dom.ghOpenManagePages.addEventListener('click', () => {
      this.dom.modalGithub.classList.add('hidden');
      this.openPagesModal();
    });
    this.dom.btnTestGhConfig.addEventListener('click', () => this.testGitEnv());
    this.dom.btnStartGhDeploy.addEventListener('click', () => this.startGithubDeploy());

    // GitHub 快捷创建仓库与获取 Token
    const syncRepoUrl = () => {
      const user = this.dom.ghUser.value.trim();
      const repo = this.dom.ghRepoName.value.trim();
      if (user && repo) {
        this.dom.ghRepoUrl.value = `https://github.com/${user}/${repo}.git`;
      }
    };
    this.dom.ghUser.addEventListener('input', syncRepoUrl);
    this.dom.ghRepoName.addEventListener('input', syncRepoUrl);

    this.dom.ghRepoUrl.addEventListener('input', () => {
      const val = this.dom.ghRepoUrl.value.trim();
      const m = val.match(/github\.com\/([^\/]+)\/([^\/\.]+)/);
      if (m) {
        this.dom.ghUser.value = m[1];
        this.dom.ghRepoName.value = m[2];
      }
    });

    this.dom.btnGhNewRepo.addEventListener('click', () => {
      const repo = this.dom.ghRepoName.value.trim();
      const targetUrl = repo ? `https://github.com/new?name=${encodeURIComponent(repo)}` : 'https://github.com/new';
      if (window.electronAPI?.openExternal) {
        window.electronAPI.openExternal(targetUrl);
      } else {
        window.open(targetUrl, '_blank');
      }
    });

    this.dom.btnGhGetToken.addEventListener('click', () => {
      const tokenUrl = 'https://github.com/settings/tokens/new?scopes=repo&description=ProtoHub_Deployer';
      if (window.electronAPI?.openExternal) {
        window.electronAPI.openExternal(tokenUrl);
      } else {
        window.open(tokenUrl, '_blank');
      }
    });

    // 语言切换
    if (this.dom.btnToggleLang && window.protoHubI18n) {
      this.dom.btnToggleLang.addEventListener('click', () => window.protoHubI18n.toggleLang());
    }

      // 统一 Share / Export 下拉菜单
    const btnShareMenu = document.getElementById('btn-share-menu');
    const shareDropdown = document.getElementById('share-dropdown-menu');
    if (btnShareMenu && shareDropdown) {
      btnShareMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        shareDropdown.classList.toggle('hidden');
      });
      shareDropdown.addEventListener('click', () => {
        shareDropdown.classList.add('hidden');
      });
      document.addEventListener('click', () => {
        shareDropdown.classList.add('hidden');
      });
    }

    // Cloud Share (Pro) 弹窗绑定
    this.initCloudShareModal();

        // 物理保存当前页
    if (this.dom.btnSaveCurrent) {
      this.dom.btnSaveCurrent.addEventListener('click', () => this.saveCurrentPage(true));
    }

    // 全局快捷键 Ctrl+S / Cmd+S 拦截保存
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        this.saveCurrentPage(true);
      }
    });

    // 导出单文件 HTML
    this.dom.btnExportSingle.addEventListener('click', () => this.exportSingleHtml());

    // 监听预览 iframe 加载完成，自动在非编辑态渲染标注序号圆点
    if (this.dom.previewIframe) {
      this.dom.previewIframe.addEventListener('load', () => {
        if (!this.isInspectMode) {
          this.renderPreviewPinOverlays();
        }
      });
    }

    // 监听官方标注编辑器与审阅引擎事件
    window.addEventListener('message', async (e) => {
      if (!e.data) return;
      if (e.data.type === 'APPLY_ANNOTATIONS') {
        const nextData = e.data.nextData;
        if (this.activePage) {
          this.activePage.annotations = nextData.annotations || [];
          if (nextData.globalSections) this.activePage.globalSections = nextData.globalSections;
          if (nextData.globalDoc) this.activePage.globalDoc = nextData.globalDoc;
          const baseHtml = this.activePage.originalHtml || this.activePage.htmlContent;
          const updatedHtml = this.engine.injectDataOnly(baseHtml, nextData);
          this.activePage.originalHtml = updatedHtml;
          this.activePage.htmlContent = updatedHtml;
        }
        this.currentAnnotations = this.activePage?.annotations || [];
        this.renderGlobalDocs();
        this.renderAnnotations();
        await this.saveCurrentPage(false);
        alert('🎉 原型标注与需求说明已成功保存并写回本地物理文件！');
      } else if (e.data.type === 'SYNC_SESSION_DRAFT') {
        const sess = e.data.session;
        if (sess && this.activePage) {
          if (Array.isArray(sess.workingAnnotations)) {
            this.activePage.annotations = sess.workingAnnotations
              .filter(n => n._editState !== 'deleted')
              .map(n => {
                const c = { ...n };
                delete c._editState;
                delete c._contentPolicy;
                delete c._aiContent;
                delete c._aiFormat;
                delete c._route;
                return c;
              });
            this.currentAnnotations = this.activePage.annotations;
            this.renderAnnotations();
          }
          if (Array.isArray(sess.workingGlobalSections)) {
            this.activePage.globalSections = sess.workingGlobalSections
              .filter(s => s._editState !== 'deleted')
              .map(s => {
                const c = { ...s };
                delete c._editState;
                delete c._contentPolicy;
                delete c._aiContent;
                delete c._aiFormat;
                delete c._route;
                return c;
              });
            this.renderGlobalDocs();
          }
        }
      } else if (e.data.type === 'SELECT_PIN') {
        const idx = e.data.index;
        this.highlightAnnotationCard(idx);
      }
    });
  }

  async handleOpenFolderWeb() {
    if ('showDirectoryPicker' in window) {
      try {
        const dirHandle = await window.showDirectoryPicker();
        await this.loadWebDirectoryHandle(dirHandle);
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    if (this.dom.webFolderInput) {
      this.dom.webFolderInput.click();
    }
  }

  async handleWebFileInput(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const htmlFiles = files.filter(f => f.name.endsWith('.html'));
    if (htmlFiles.length === 0) {
      alert('所选文件夹中未找到 .html 原型页面文件，请选择包含 HTML 的原型目录。');
      return;
    }

    const rawFiles = [];
    for (const f of htmlFiles) {
      const text = await f.text();
      rawFiles.push({
        filename: f.name,
        name: f.name.replace(/\.html$/, ''),
        htmlContent: text
      });
    }

    const pages = this.processScannedPages(rawFiles);
    const folderName = files[0].webkitRelativePath ? files[0].webkitRelativePath.split('/')[0] : '本地原型项目';
    this.initWebProject(folderName, pages);
  }

  async loadWebDirectoryHandle(dirHandle) {
    this.dirHandle = dirHandle;
    const rawFiles = [];
    for await (const entry of dirHandle.values()) {
      if (entry.kind === 'file' && entry.name.endsWith('.html')) {
        const file = await entry.getFile();
        const text = await file.text();
        rawFiles.push({
          filename: entry.name,
          name: entry.name.replace(/\.html$/, ''),
          htmlContent: text,
          fileHandle: entry
        });
      }
    }

    if (rawFiles.length === 0) {
      alert('所选文件夹中未找到 .html 原型页面文件');
      return;
    }

    const pages = this.processScannedPages(rawFiles);
    this.initWebProject(dirHandle.name, pages);
  }

  extractAnnotationsFromHtml(htmlContent) {
    let annotations = [];
    let globalSections = [];
    let globalDoc = { title: '', summary: '', targetAudience: '' };
    let mobile = null;

    const mProtoData = htmlContent.match(/<script\s+id=["']prototypeAnnotationData["'][^>]*>(.*?)<\/script>/s);
    if (mProtoData) {
      try {
        const data = JSON.parse(mProtoData[1]);
        if (Array.isArray(data.annotations)) annotations = data.annotations;
        if (Array.isArray(data.globalSections)) globalSections = data.globalSections;
        if (data.globalDoc) globalDoc = data.globalDoc;
        if (data.mobile) mobile = data.mobile;
        return { annotations, globalSections, globalDoc, mobile, rawData: data };
      } catch (e) {}
    }

    const mDiff = htmlContent.match(/const\s+DIFF_CHANGESET\s*=\s*(\[[^;]+\]);/s)
      || htmlContent.match(/var\s+DIFF_CHANGESET\s*=\s*(\[[^;]+\]);/s);
    if (mDiff) {
      try {
        annotations = new Function(`return ${mDiff[1]};`)();
        return { annotations, globalSections, globalDoc, mobile, rawData: null };
      } catch (e) {}
    }

    const mOld = htmlContent.match(/window\.__PROTOTYPE_ANNOTATIONS__\s*=\s*(\[[^;]+\]);/);
    if (mOld) {
      try {
        annotations = JSON.parse(mOld[1]);
        return { annotations, globalSections, globalDoc, mobile, rawData: null };
      } catch (e) {}
    }

    return { annotations, globalSections, globalDoc, mobile, rawData: null };
  }

  processScannedPages(rawFiles) {
    let defaultPagesFromHub = null;
    const hubFile = rawFiles.find(f => f.filename.toLowerCase() === 'index.html');
    if (hubFile) {
      const match = hubFile.htmlContent.match(/const\s+DEFAULT_PAGES\s*=\s*(\[[^;]+\]);/s);
      if (match) {
        try { defaultPagesFromHub = JSON.parse(match[1]); } catch (e) {}
      }
    }

    const pages = [];
    for (const f of rawFiles) {
      const lowerName = f.filename.toLowerCase();
      const isWrapperHub = lowerName === 'index.html' && (
        f.htmlContent.includes('launcher-screen') ||
        f.htmlContent.includes('DEFAULT_PAGES') ||
        f.htmlContent.includes('ProtoHub')
      );

      const { annotations, globalSections, globalDoc, mobile } = this.extractAnnotationsFromHtml(f.htmlContent);

      let title = f.name;
      const m = f.htmlContent.match(/<title>([^<]+)<\/title>/i);
      if (m && m[1].trim()) {
        title = m[1].trim().split('·')[0].split('-')[0].trim();
      }

      pages.push({
        id: f.filename.replace(/\.html$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_'),
        name: title,
        path: f.filename,
        filename: f.filename,
        originalHtml: f.htmlContent,
        htmlContent: f.htmlContent,
        fileHandle: f.fileHandle || null,
        isWrapperHub: isWrapperHub,
        annotations: annotations || [],
        globalSections: globalSections || [],
        globalDoc: globalDoc || {},
        visible: !isWrapperHub
      });
    }

    if (defaultPagesFromHub && Array.isArray(defaultPagesFromHub) && defaultPagesFromHub.length > 0) {
      const merged = [];
      for (const dp of defaultPagesFromHub) {
        const exists = pages.find(f => f.path === dp.path || f.id === dp.id);
        if (exists) {
          merged.push({
            ...exists,
            id: dp.id,
            name: dp.name || exists.name,
            visible: dp.visible !== false
          });
        }
      }
      for (const f of pages) {
        if (!merged.find(m => m.path === f.path) && !f.isWrapperHub) {
          f.visible = false;
          merged.push(f);
        }
      }
      if (merged.length > 0) return merged;
    }

    pages.sort((a, b) => {
      if (a.isWrapperHub && !b.isWrapperHub) return 1;
      if (!a.isWrapperHub && b.isWrapperHub) return -1;
      if (a.annotations.length && !b.annotations.length) return -1;
      if (!a.annotations.length && b.annotations.length) return 1;
      return 0;
    });

    return pages;
  }

  initWebProject(name, pages) {
    this.isWebMode = true;
    this.currentWorkspace = name;
    this.projectInfo = {
      workspaceDir: name,
      pages: pages
    };

    window.__PRD_PAGES_REGISTRY__ = pages.map(p => ({
      id: p.id,
      name: p.name,
      path: p.path,
      visible: p.visible !== false
    }));

    this.dom.folderName.textContent = name;
    this.dom.folderName.title = name;
    this.renderTabs();
    const targetPage = this.checkInitialHashPage(pages);
    if (targetPage) {
      this.switchPage(targetPage, false);
    }
    if (this.dom.launcherScreen) this.dom.launcherScreen.classList.add('hidden');
  }

  checkInitialHashPage(pages) {
    if (!pages || pages.length === 0) return null;
    const hash = (typeof window !== 'undefined' && window.location.hash) ? window.location.hash.replace(/^#page=/, '').trim() : '';
    if (hash) {
      const decoded = decodeURIComponent(hash);
      const match = pages.find(p => p.id === decoded || p.path === decoded || p.path.endsWith(decoded) || p.name === decoded);
      if (match && match.visible !== false) return match;
    }
    const visible = pages.filter(p => p.visible !== false);
    return visible[0] || pages[0];
  }

  loadDemoProject() {
    const demoPages = [
      {
        id: 'saas_billing',
        name: 'SaaS Billing & Seats',
        path: 'billing.html',
        htmlContent: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SaaS Billing &amp; Seats</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; }
    .hero { background: linear-gradient(135deg, #1d4ed8, #4f46e5); color: #fff; border-radius: 14px; padding: 20px; }
    .hero h2 { margin: 0 0 6px 0; font-size: 18px; }
    .hero p { margin: 0; opacity: 0.9; font-size: 13px; }
    .card { background: #fff; border-radius: 12px; padding: 16px; border: 1px solid #e2e8f0; margin-top: 14px; }
    .row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    .row:last-child { border-bottom: none; }
    .tag { display: inline-block; background: #dbeafe; color: #1d4ed8; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .btn { background: #0f172a; color: #fff; border: none; padding: 11px 16px; border-radius: 8px; font-weight: 600; width: 100%; cursor: pointer; font-size: 14px; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="hero">
    <h2>Acme AI — Team Billing</h2>
    <p>Pro Plan · 12 Active Seats · Next invoice: Jan 1, 2027</p>
  </div>
  <div class="card">
    <div style="font-weight:700; margin-bottom:10px; font-size:14px;">Usage &amp; Quota Summary</div>
    <div class="row"><span>AI Tokens Used</span><span class="tag">84.2% (842k / 1M)</span></div>
    <div class="row"><span>Cloud Prototype Shares</span><span>19 / Unlimited</span></div>
    <div class="row"><span>Estimated Proration</span><span>$38.40 USD</span></div>
    <button class="btn" id="btn-upgrade-seats" onclick="alert('Opens prorated seat upgrade checkout')">Upgrade Seats (+5)</button>
  </div>
</body>
</html>`,
        globalSections: [
          { id: 'sec_1', title: '1. Business Context', content: 'Self-serve workspace billing page for Team & Pro plans. Handles mid-cycle seat upgrades, usage overage warnings, and Stripe/Polar invoice sync.' },
          { id: 'sec_2', title: '2. Role & Permission Matrix', content: '- Workspace Owner & Billing Admin: can add/remove seats and view invoices.\n- Standard Member: read-only quota banner; Upgrade CTA is disabled with tooltip.' }
        ],
        annotations: [
          {
            type: 'rule',
            typeLabel: 'Business Rule',
            title: 'Mid-cycle seat upgrade proration formula',
            desc: 'Adding seats mid-cycle charges `(remaining_days / total_cycle_days) * seat_price * added_seats` immediately via Polar/Stripe invoice item. Downgrades take effect on next renewal.',
            sdd: { blockId: 'SEC-3.1 Billing Proration' }
          },
          {
            type: 'logic',
            typeLabel: 'API / State',
            title: 'Soft warning at 80% token quota',
            desc: 'When workspace token usage exceeds 80%, badge switches to amber and fires webhook `quota.warning.80`. Hard throttle only triggers at 105% grace buffer.',
            sdd: { blockId: 'SEC-4.2 Quota Guardrails' }
          }
        ]
      },
      {
        id: 'mobile_transfer',
        name: 'Instant Transfer (Mobile)',
        path: 'transfer.html',
        htmlContent: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Instant Transfer</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; }
    .header-bar { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }
    .badge { background: #dcfce7; color: #166534; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight:700; }
    .table-box { width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; }
    .table-box th, .table-box td { border-bottom: 1px solid #e2e8f0; padding: 10px 12px; text-align: left; }
    .table-box th { background: #f1f5f9; font-weight: 600; }
  </style>
</head>
<body>
  <div class="header-bar">
    <h3 style="margin:0;">USD → EUR Payout</h3>
    <span class="badge">FX Locked: 15m</span>
  </div>
  <table class="table-box">
    <thead>
      <tr><th>Fee Breakdown</th><th>Amount</th></tr>
    </thead>
    <tbody>
      <tr><td>Transfer Principal</td><td>$1,200.00</td></tr>
      <tr><td>Guaranteed FX Rate</td><td>0.9245 EUR</td></tr>
      <tr><td>Platform Fee (0.4%)</td><td>$4.80</td></tr>
      <tr><td><b>Recipient Gets</b></td><td><b>€1,104.96</b></td></tr>
    </tbody>
  </table>
</body>
</html>`,
        globalSections: [
          { id: 'sec_1', title: '1. FX Lock Spec', content: 'Exchange rate quote is locked for 15 minutes once the user lands on the confirmation screen. Expired quotes require explicit re-confirmation.' }
        ],
        annotations: [
          {
            type: 'modify',
            typeLabel: 'Edge Case',
            title: 'Auto-refresh expired FX quote',
            desc: 'If the 15-minute countdown hits 0 before biometric confirmation, disable the Submit CTA and show an inline banner with the updated rate delta.',
            sdd: { blockId: 'SEC-5.1 FX Quote Expiry' }
          }
        ]
      }
    ];

    this.initWebProject('ProtoHub Interactive Demo', demoPages);
  }

  async openWorkspace(dirPath) {
    if (window.electronAPI) {
      const res = await window.electronAPI.loadWorkspace(dirPath);
      if (res && res.success) {
        this.serverPort = res.port;
        this.apiBase = `http://127.0.0.1:${this.serverPort}`;
        this.exporter.apiBase = this.apiBase;
        await this.loadProjectInfo();
        if (this.dom.launcherScreen) this.dom.launcherScreen.classList.add('hidden');
      }
    }
  }

  async loadProjectInfo() {
    const res = await fetch(`${this.apiBase}/api/project/info`);
    this.projectInfo = await res.json();
    this.currentWorkspace = this.projectInfo.workspaceDir;
    this.token = this.projectInfo.token || '';
    window.__PRD_PAGES_REGISTRY__ = (this.projectInfo.pages || []).map(p => ({
      id: p.id,
      name: p.name,
      path: p.path,
      visible: p.visible !== false
    }));
    const folderName = this.currentWorkspace.split(/[\\/]/).pop();
    this.dom.folderName.removeAttribute('data-i18n');
    this.dom.folderName.textContent = folderName;
    this.dom.folderName.title = this.currentWorkspace;
    this.renderTabs();
    const targetPage = this.checkInitialHashPage(this.projectInfo.pages);
    if (targetPage) {
      this.switchPage(targetPage, false);
    }
  }

  renderTabs() {
    if (!this.projectInfo || !this.projectInfo.pages) return;
    const visiblePages = this.projectInfo.pages.filter(p => p.visible !== false);
    this.dom.tabsContainer.innerHTML = visiblePages.map((page, idx) => `
      <div class="page-tab-item ${this.activePage?.id === page.id ? 'is-active' : ''}" data-id="${page.id}">
        <span>${page.name}</span>
      </div>
    `).join('');

    this.dom.tabsContainer.querySelectorAll('.page-tab-item').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-id');
        const targetPage = this.projectInfo.pages.find(p => p.id === id);
        if (targetPage) {
          this.switchPage(targetPage);
        }
      });
    });
  }

  switchPage(page, updateHash = true) {
    this.activePage = page;
    if (updateHash && typeof window !== 'undefined' && page?.id) {
      try {
        history.replaceState(null, '', '#page=' + encodeURIComponent(page.id));
      } catch (e) {
        window.location.hash = 'page=' + encodeURIComponent(page.id);
      }
    }
    this.renderTabs();
    this.updateIframeSrc();
    this.renderGlobalDocs();
    this.loadAnnotations(page.path);
  }

  updateIframeSrc() {
    if (!this.activePage) return;

    if (this.isWebMode || !this.hasBackendServer()) {
      const sourceHtml = this.activePage.originalHtml || this.activePage.htmlContent;
      if (sourceHtml) {
        if (this.isInspectMode) {
          // 运行官方原生可视化标注编辑器
          this.dom.previewIframe.srcdoc = this.engine.prepareHtmlForEditing(
            sourceHtml,
            this.activePage.path,
            this.activePage.annotations || [],
            this.activePage.globalSections || [],
            this.projectInfo?.pages || [],
            this.viewMode
          );
          this.dom.frameContainer.className = 'device-frame-container pc-view';
          if (this.dom.docsSidebar) this.dom.docsSidebar.style.display = 'none';
          if (this.dom.sidebar) this.dom.sidebar.style.display = 'none';
        } else {
          // 运行官方原生审阅运行时
          this.dom.previewIframe.srcdoc = this.engine.prepareHtmlForReview(
            sourceHtml,
            this.activePage.path,
            this.activePage.annotations || [],
            this.activePage.globalSections || [],
            this.projectInfo?.pages || [],
            this.viewMode
          );
          this.setViewMode(this.viewMode);
          if (this.dom.docsSidebar) this.dom.docsSidebar.style.display = 'flex';
          if (this.dom.sidebar) this.dom.sidebar.style.display = 'flex';
        }
      }
      return;
    }

    // 桌面客户端 / 本地 CLI 服务模式
    const resizerLeft = document.getElementById('resizer-left');
    const resizerRight = document.getElementById('resizer-right');
    if (this.isInspectMode) {
      this.dom.previewIframe.src = `${this.apiBase}/prototype?file=${encodeURIComponent(this.activePage.path)}&protoWeb-mode=edit&protoWeb-token=${this.token}`;
      this.dom.frameContainer.className = 'device-frame-container pc-view';
      if (this.dom.docsSidebar) this.dom.docsSidebar.style.display = 'none';
      if (this.dom.sidebar) this.dom.sidebar.style.display = 'none';
      if (resizerLeft) resizerLeft.style.display = 'none';
      if (resizerRight) resizerRight.style.display = 'none';
    } else {
      this.dom.previewIframe.src = `${this.apiBase}/${this.activePage.path}`;
      this.setViewMode(this.viewMode);
      if (this.dom.docsSidebar) this.dom.docsSidebar.style.display = 'flex';
      if (this.dom.sidebar) this.dom.sidebar.style.display = 'flex';
      if (resizerLeft) resizerLeft.style.display = '';
      if (resizerRight) resizerRight.style.display = '';
    }
  }

  renderGlobalDocs() {
    if (!this.dom.docsSidebarContent) return;
    const sections = this.activePage?.globalSections || [];
    
    if (sections.length === 0) {
      this.dom.docsSidebarContent.innerHTML = `
        <div style="text-align:center; padding: 36px 16px; color: #94a3b8; font-size:12.5px;">
          <div style="font-size: 28px; margin-bottom: 8px;">📖</div>
          <div style="font-weight:600; color:#64748b; margin-bottom:4px;">暂无页面全局业务说明</div>
          <div style="font-size:11.5px; color:#94a3b8; line-height:1.5;">开启上方「🎯 标注模式」可在左侧文档栏编写产品背景、功能目标与业务流程。</div>
        </div>
      `;
      return;
    }

    this.dom.docsSidebarContent.innerHTML = sections.map((sec, idx) => `
      <div class="doc-section-card">
        <div class="doc-section-title">
          <span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:#2563eb;"></span>
          <span>${sec.title || `章节 ${idx + 1}`}</span>
        </div>
        <div class="doc-section-body">${sec.content || '暂无详细描述'}</div>
      </div>
    `).join('');
  }

  async loadAnnotations(pagePath) {
    if (this.isWebMode || !this.hasBackendServer()) {
      this.currentAnnotations = this.activePage?.annotations || [];
      this.renderAnnotations();
      return;
    }

    try {
      const res = await fetch(`${this.apiBase}/api/annotations?file=${encodeURIComponent(pagePath)}`);
      const data = await res.json();
      this.currentAnnotations = data.annotations || [];
      if (this.activePage && Array.isArray(data.globalSections)) {
        this.activePage.globalSections = data.globalSections;
        this.renderGlobalDocs();
      }
    } catch (e) {
      this.currentAnnotations = this.activePage?.annotations || [];
    }
    this.renderAnnotations();
    if (!this.isInspectMode) {
      this.renderPreviewPinOverlays();
    }
  }

  renderPreviewPinOverlays(activeIdx = -1) {
    if (this.isInspectMode || !this.dom.previewIframe) return;
    let doc, win;
    try {
      doc = this.dom.previewIframe.contentDocument;
      win = this.dom.previewIframe.contentWindow;
    } catch (e) {
      return;
    }
    if (!doc || !doc.body) return;
    if (doc.getElementById('prototypeAnnotationRoot')) return;

    let styleEl = doc.getElementById('protohub-preview-pin-style');
    if (!styleEl) {
      styleEl = doc.createElement('style');
      styleEl.id = 'protohub-preview-pin-style';
      styleEl.textContent = `
        #protohub-preview-pins { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; }
        .protohub-pin-dot {
          position: fixed; pointer-events: auto;
          width: 24px; height: 24px; border-radius: 999px;
          background: #2563eb; color: #fff; border: 2px solid #fff;
          box-shadow: 0 3px 10px rgba(37, 99, 235, 0.45);
          font: 700 12px/20px system-ui, -apple-system, sans-serif;
          text-align: center; cursor: pointer; user-select: none;
          transform: translate(-50%, -50%);
          transition: transform 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
        }
        .protohub-pin-dot:hover { transform: translate(-50%, -50%) scale(1.16); background: #1d4ed8; }
        .protohub-pin-dot.is-active {
          transform: translate(-50%, -50%) scale(1.28);
          background: #f59e0b;
          box-shadow: 0 0 0 6px rgba(245, 158, 11, 0.28), 0 4px 14px rgba(245, 158, 11, 0.5);
          z-index: 2;
        }
      `;
      doc.head.appendChild(styleEl);
    }

    let layer = doc.getElementById('protohub-preview-pins');
    if (!layer) {
      layer = doc.createElement('div');
      layer.id = 'protohub-preview-pins';
      doc.body.appendChild(layer);
    }

    const annotations = this.currentAnnotations || [];
    const positionPins = () => {
      layer.innerHTML = '';
      annotations.forEach((item, idx) => {
        const selector = item.target || item.selector;
        if (!selector) return;
        let targetEl = null;
        try { targetEl = doc.querySelector(selector); } catch (e) {}
        if (!targetEl) return;
        const rect = targetEl.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;

        const rx = typeof item.x === 'number' ? item.x : 0.92;
        const ry = typeof item.y === 'number' ? item.y : 0.15;
        const left = Math.max(14, Math.min(win.innerWidth - 14, rect.left + rect.width * rx));
        const top = Math.max(14, Math.min(win.innerHeight - 14, rect.top + rect.height * ry));

        const dot = doc.createElement('button');
        dot.type = 'button';
        dot.className = 'protohub-pin-dot' + (idx === activeIdx ? ' is-active' : '');
        dot.textContent = String(idx + 1);
        dot.title = item.title || `Annotation #${idx + 1}`;
        dot.style.left = `${left}px`;
        dot.style.top = `${top}px`;
        dot.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.highlightAnnotationCard(idx);
          this.renderPreviewPinOverlays(idx);
        });
        layer.appendChild(dot);
      });
    };

    positionPins();
    if (!win.__protohubPinsBound) {
      win.__protohubPinsBound = true;
      win.addEventListener('scroll', () => this.renderPreviewPinOverlays(), true);
      win.addEventListener('resize', () => this.renderPreviewPinOverlays());
    }
  }

  renderAnnotations() {
    this.dom.annotationCount.textContent = `${this.currentAnnotations.length}`;
    if (this.currentAnnotations.length === 0) {
      this.dom.annotationList.innerHTML = `
        <div style="text-align:center; padding: 40px 16px; color: #94a3b8; font-size:13px;">
          <div style="font-size: 32px; margin-bottom: 8px;">📝</div>
          <div>No annotations on this page yet</div>
          <div style="font-size:11.5px; margin-top:4px; color:#2563eb;">Click "Annotate" above to pin specs directly onto elements</div>
        </div>
      `;
      return;
    }

    this.dom.annotationList.innerHTML = this.currentAnnotations.map((item, idx) => `
      <div class="annotation-card" data-idx="${idx}" style="cursor:pointer; position:relative;">
        <div class="card-top">
          <span class="card-tag ${item.type || 'modify'}">${item.typeLabel || (item.type === 'add' ? '新增功能' : (item.type === 'rule' ? '业务规则' : '修改逻辑'))}</span>
          <span style="font-size:11px; color:#94a3b8; font-weight:700;">#${idx + 1}</span>
        </div>
        <div class="card-title">${item.title || item.name || '需求项'}</div>
        <div class="card-desc">${item.desc || item.content || item.summary || ''}</div>
        ${item.sdd?.blockId ? `
          <div class="card-sdd-link">
            <span>🔗 SDD: ${item.sdd.blockId}</span>
          </div>
        ` : ''}
      </div>
    `).join('');

    // 点击卡片联动高亮 iframe 内的对应标注点
    this.dom.annotationList.querySelectorAll('.annotation-card').forEach(el => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.getAttribute('data-idx'), 10);
        this.highlightAnnotationCard(idx);
        this.renderPreviewPinOverlays(idx);
        this.dom.previewIframe.contentWindow?.postMessage({ type: 'HIGHLIGHT_PIN', index: idx }, '*');
      });
    });
  }

  highlightAnnotationCard(idx) {
    this.dom.annotationList.querySelectorAll('.annotation-card').forEach((c, i) => {
      c.style.borderColor = i === idx ? '#2563eb' : '';
      c.style.backgroundColor = i === idx ? '#eff6ff' : '';
      if (i === idx) {
        c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  setViewMode(mode) {
    const modeChanged = this.viewMode !== mode;
    this.viewMode = mode;
    this.dom.btnViewMobile.classList.toggle('is-active', mode === 'mobile');
    this.dom.btnViewPc.classList.toggle('is-active', mode === 'pc');
    if (!this.isInspectMode) {
      this.dom.frameContainer.className = `device-frame-container ${mode === 'mobile' ? 'mobile-view' : 'pc-view'}`;
      if (modeChanged) this.updateIframeSrc();
    }
  }

  toggleInspectMode(forceState) {
    // Open-source core: no license gate
    this.isInspectMode = typeof forceState === 'boolean' ? forceState : !this.isInspectMode;
    this.dom.btnToggleInspect.classList.toggle('is-active', this.isInspectMode);
    this.dom.btnToggleInspect.classList.toggle('active', this.isInspectMode);
    const i18nKey = this.isInspectMode ? 'exitInspectMode' : 'inspectMode';
    const label = window.protoHubI18n ? window.protoHubI18n.t(i18nKey) : (this.isInspectMode ? 'Exit Edit' : 'Annotate');
    this.dom.btnToggleInspect.innerHTML = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg><span data-i18n="${i18nKey}">${label}</span>`;
    this.updateIframeSrc();
    if (this.activePage) {
      this.renderGlobalDocs();
      this.loadAnnotations(this.activePage.path);
    }
  }

  openPagesModal() {
    // Open-source core: no license gate
    const pages = this.projectInfo?.pages || [];
    this.dom.pageManageList.innerHTML = pages.map((p, idx) => `
      <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 0; border-bottom:1px solid #f1f5f9;">
        <label style="display:flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
          <input type="checkbox" data-idx="${idx}" ${p.visible !== false ? 'checked' : ''}>
          <span>${p.name} <span style="color:#94a3b8; font-size:11.5px;">(${p.path})</span></span>
        </label>
      </div>
    `).join('');
    this.dom.modalPages.classList.remove('hidden');
  }

  addCustomPage() {
    const pathVal = this.dom.inputNewPagePath.value.trim();
    const nameVal = this.dom.inputNewPageName.value.trim() || pathVal;
    if (!pathVal) return;

    if (!this.projectInfo) this.projectInfo = { pages: [] };
    this.projectInfo.pages.push({
      id: pathVal.replace(/\.html$/i, ''),
      name: nameVal,
      path: pathVal.startsWith('/') ? pathVal.slice(1) : pathVal,
      visible: true
    });

    this.dom.inputNewPagePath.value = '';
    this.dom.inputNewPageName.value = '';
    this.openPagesModal();
  }

  async savePagesConfig() {
    const checkboxes = this.dom.pageManageList.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => {
      const idx = parseInt(cb.getAttribute('data-idx'), 10);
      if (this.projectInfo.pages[idx]) {
        this.projectInfo.pages[idx].visible = cb.checked;
      }
    });

    window.__PRD_PAGES_REGISTRY__ = this.projectInfo.pages;
    try {
      localStorage.setItem('PRD_PAGES_REGISTRY_UNIFIED', JSON.stringify(this.projectInfo.pages));
      localStorage.setItem('PRD_HUB_PAGES_V2', JSON.stringify(this.projectInfo.pages));
    } catch (e) {}

    // 通知内部 iframe 同步最新页面清单
    try {
      this.dom.previewIframe.contentWindow?.postMessage({
        type: 'PRD_PAGES_UPDATED',
        pages: this.projectInfo.pages
      }, '*');
    } catch (e) {}

    if (this.hasBackendServer()) {
      await fetch(`${this.apiBase}/api/project/pages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages: this.projectInfo.pages })
      });
    }

    this.dom.modalPages.classList.add('hidden');
    this.renderTabs();
    if (this.activePage && this.activePage.visible === false) {
      const firstVisible = this.projectInfo.pages.find(p => p.visible !== false);
      if (firstVisible) this.switchPage(firstVisible);
    } else {
      this.updateIframeSrc();
    }
  }

  updateShareQrCode(url) {
    if (!this.dom.qrImage) return;
    const cleanUrl = url.trim();
    this.dom.qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(cleanUrl)}`;
  }

  async openShareModal() {
    // Open-source core: no license gate
    const curOrigin = (typeof window !== 'undefined' && window.location.origin && window.location.origin !== 'null') ? window.location.origin : (this.apiBase || 'http://127.0.0.1:9000');
    const curPath = window.location.pathname || '/';
    const activeId = this.activePage?.id || '';

    let directUrl = '';
    let hubUrl = '';

    if (this.hasBackendServer()) {
      try {
        const idParam = this.activePage ? `?id=${encodeURIComponent(this.activePage.id)}` : '';
        const res = await fetch(`${this.apiBase}/api/share/info${idParam}`);
        const data = await res.json();
        directUrl = data.shareUrl;
        hubUrl = directUrl.split('#')[0];
      } catch (e) {}
    }

    if (!directUrl) {
      directUrl = activeId ? `${curOrigin}${curPath}#page=${encodeURIComponent(activeId)}` : `${curOrigin}${curPath}`;
      hubUrl = `${curOrigin}${curPath}`;
    }

    this.shareMode = 'direct';
    this.shareUrls = {
      direct: directUrl,
      hub: hubUrl
    };

    if (this.dom.sharePageTag) {
      this.dom.sharePageTag.textContent = this.activePage ? `当前: ${this.activePage.name}` : '';
    }

    const setShareTab = (mode) => {
      this.shareMode = mode;
      if (this.dom.shareTabDirect && this.dom.shareTabHub) {
        if (mode === 'direct') {
          this.dom.shareTabDirect.style.background = '#fff';
          this.dom.shareTabDirect.style.color = '#2563eb';
          this.dom.shareTabDirect.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)';
          this.dom.shareTabHub.style.background = 'transparent';
          this.dom.shareTabHub.style.color = '#64748b';
          this.dom.shareTabHub.style.boxShadow = 'none';
        } else {
          this.dom.shareTabHub.style.background = '#fff';
          this.dom.shareTabHub.style.color = '#2563eb';
          this.dom.shareTabHub.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)';
          this.dom.shareTabDirect.style.background = 'transparent';
          this.dom.shareTabDirect.style.color = '#64748b';
          this.dom.shareTabDirect.style.boxShadow = 'none';
        }
      }
      const targetUrl = this.shareUrls[mode];
      if (this.dom.shareUrlInput) {
        this.dom.shareUrlInput.value = targetUrl;
      }
      this.updateShareQrCode(targetUrl);
    };

    if (this.dom.shareTabDirect) {
      this.dom.shareTabDirect.onclick = () => setShareTab('direct');
    }
    if (this.dom.shareTabHub) {
      this.dom.shareTabHub.onclick = () => setShareTab('hub');
    }

    if (this.dom.shareUrlInput) {
      this.dom.shareUrlInput.oninput = () => {
        const val = this.dom.shareUrlInput.value.trim();
        if (val) this.updateShareQrCode(val);
      };
    }

    setShareTab('direct');
    this.dom.modalShare.classList.remove('hidden');
  }

      /**
   * 获取当前页面的完整原生源码并注入最新标注数据
   */
  getPreparedCurrentPageHtml() {
    if (!this.activePage) return '';
    let baseHtml = this.activePage.originalHtml || this.activePage.htmlContent || '';
    
    // 如果内存中为空，尝试从 iframe 中安全提取
    if (!baseHtml.trim()) {
      try {
        const iframeDoc = this.dom.previewIframe?.contentDocument;
        if (iframeDoc && typeof window !== 'undefined' && window.HtmlSerializer) {
          baseHtml = window.HtmlSerializer.serializeDocument(iframeDoc);
        }
      } catch (e) {}
    }

    if (typeof window !== 'undefined' && window.HtmlSerializer) {
      const finalHtml = window.HtmlSerializer.injectAnnotationData(baseHtml, {
        prototypeId: this.activePage.id || 'page',
        annotations: this.activePage.annotations || this.currentAnnotations || [],
        globalSections: this.activePage.globalSections || [],
        globalDoc: this.activePage.globalDoc || {}
      });
      this.activePage.originalHtml = finalHtml;
      this.activePage.htmlContent = finalHtml;
      return finalHtml;
    }
    return baseHtml;
  }

  /**
   * 物理保存当前页面（支持 File System Access API 原地写回或弹出另存为）
   */
  async saveCurrentPage(notify = true, forcePicker = false) {
    if (!this.activePage) {
      alert('请先选择或打开一个原型页面。');
      return false;
    }

    const finalHtml = this.getPreparedCurrentPageHtml();
    if (!finalHtml || finalHtml.length < 20) {
      alert('⚠️ 页面源码为空，无法执行保存。');
      return false;
    }

    const page = this.activePage;
    let saved = false;
    let chosenName = page.path || `${page.name || 'page'}.html`;

    // 途径 A: 如果用户要求选择位置，或者没有原有文件句柄，弹出系统另存为选择框
    if (forcePicker || !page.fileHandle) {
      if (typeof window !== 'undefined' && window.ProtoFileManager) {
        const res = await window.ProtoFileManager.saveFileAsWithPicker(finalHtml, chosenName, 'HTML 原型文件 (.html)');
        if (res.aborted) return false;
        if (res.handle) {
          page.fileHandle = res.handle;
        }
        chosenName = res.chosenName || chosenName;
        saved = res.success;
      }
    } else if (page.fileHandle && typeof window !== 'undefined' && window.ProtoFileManager) {
      // 途径 B: 原地物理覆写本地文件 (真正保存)
      saved = await window.ProtoFileManager.saveToFileHandle(page.fileHandle, finalHtml);
    }

    // 途径 C: Electron 桌面模式后端写回
    if (!saved && this.hasBackendServer() && this.apiBase) {
      try {
        const res = await fetch(`${this.apiBase}/api/page/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: page.path,
            content: finalHtml
          })
        });
        if (res.ok) saved = true;
      } catch (err) {}
    }

    if (notify) {
      if (saved) {
        alert(`🎉 成功保存并物理写回文件：
${chosenName}`);
      } else {
        alert(`⚠️ 未能完成文件写入。`);
      }
    }
    return saved;
  }

  /**
   * 导出独立自包含的离线单文件交付物（支持自由选择保存位置）
   */
  async exportSingleHtml() {
    // Open-source core: no license gate
    if (!this.projectInfo || !this.projectInfo.pages || this.projectInfo.pages.length === 0) {
      alert('当前项目无可用页面，请先打开原型文件夹。');
      return;
    }

    // 1. 同步当前活跃页面的最新标注与源码
    this.getPreparedCurrentPageHtml();

    // 2. 循环处理所有页面，确保源码完备
    const pagesToExport = this.projectInfo.pages.filter(p => p.visible !== false);
    for (const p of pagesToExport) {
      if (!p.htmlContent && p.originalHtml) {
        p.htmlContent = p.originalHtml;
      }
      if (typeof window !== 'undefined' && window.HtmlSerializer) {
        p.htmlContent = window.HtmlSerializer.injectAnnotationData(p.htmlContent || p.originalHtml || '', {
          prototypeId: p.id || 'page',
          annotations: p.annotations || [],
          globalSections: p.globalSections || [],
          globalDoc: p.globalDoc || {}
        });
      }
    }

    // 3. 生成自包含离线交付包
    const bundleHtml = await this.exporter.generateSingleHtmlBundle(pagesToExport);
    const folderTitle = (this.dom.folderName?.textContent || 'ProtoHub').replace(/[\/:*?"<>|]/g, '_');
    const defaultFilename = `${folderTitle}_交付原型.html`;

    // 4. 弹出系统保存位置选择器
    if (typeof window !== 'undefined' && window.ProtoFileManager) {
      const res = await window.ProtoFileManager.saveFileAsWithPicker(bundleHtml, defaultFilename, 'ProtoHub 独立交付原型 (.html)');
      if (res.aborted) return;
      if (res.success) {
        setTimeout(() => alert(`🎉 独立交付原型已成功保存！
文件名：${res.chosenName || defaultFilename}
研发和业务双击即可直接离线查看。`), 200);
        return;
      }
    }

    // 降级直接下载
    const blob = new Blob([bundleHtml], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = defaultFilename;
    a.click();
    setTimeout(() => alert('🎉 独立单文件 HTML 导出成功！'), 200);
  }

  async openGithubModal() {
    // Open-source core: no license gate
    if (!this.projectInfo) return;
    const visibleCount = this.projectInfo.pages.filter(p => p.visible !== false).length;
    this.dom.ghPageCount.textContent = visibleCount;
    this.dom.ghDeployStatus.className = 'hidden';
    this.dom.ghDeployStatus.innerHTML = '';

    if (this.hasBackendServer()) {
      try {
        const res = await fetch(`${this.apiBase}/api/deploy/github/config`);
        const data = await res.json();
        if (data.savedConfig) {
          if (data.savedConfig.repoUrl) {
            this.dom.ghRepoUrl.value = data.savedConfig.repoUrl;
            const m = data.savedConfig.repoUrl.match(/github\.com\/([^\/]+)\/([^\/\.]+)/);
            if (m) {
              this.dom.ghUser.value = m[1];
              this.dom.ghRepoName.value = m[2];
            }
          }
          if (data.savedConfig.branch) this.dom.ghBranch.value = data.savedConfig.branch;
          if (data.savedConfig.subDir) this.dom.ghSubdir.value = data.savedConfig.subDir;
          if (data.savedConfig.token) this.dom.ghToken.value = data.savedConfig.token;
        }
      } catch (e) {}
    }

    this.dom.modalGithub.classList.remove('hidden');
  }

  async testGitEnv() {
    this.dom.ghDeployStatus.className = '';
    this.dom.ghDeployStatus.style.background = '#f8fafc';
    this.dom.ghDeployStatus.style.border = '1px solid #cbd5e1';
    this.dom.ghDeployStatus.style.color = '#334155';
    this.dom.ghDeployStatus.innerHTML = '🔍 正在检测系统 Git 环境...';

    if (!this.hasBackendServer()) {
      this.dom.ghDeployStatus.style.background = '#f0fdf4';
      this.dom.ghDeployStatus.style.border = '1px solid #86efac';
      this.dom.ghDeployStatus.style.color = '#15803d';
      this.dom.ghDeployStatus.innerHTML = `✅ GitHub API 在线直连模式正常就绪。<br><span style="font-size:11.5px;color:#166534;">Web 版将通过 GitHub REST API 自动提交文件至 gh-pages 分支。</span>`;
      return;
    }

    try {
      const res = await fetch(`${this.apiBase}/api/deploy/github/config`);
      const data = await res.json();
      if (data.gitAvailable) {
        this.dom.ghDeployStatus.style.background = '#f0fdf4';
        this.dom.ghDeployStatus.style.border = '1px solid #86efac';
        this.dom.ghDeployStatus.style.color = '#15803d';
        this.dom.ghDeployStatus.innerHTML = `✅ Git 环境正常：<b>${data.gitVersion}</b><br><span style="font-size:11.5px;color:#166534;">已具备推送到 GitHub Pages 的原生命令支持。</span>`;
      } else {
        this.dom.ghDeployStatus.style.background = '#fef2f2';
        this.dom.ghDeployStatus.style.border = '1px solid #fca5a5';
        this.dom.ghDeployStatus.style.color = '#991b1b';
        this.dom.ghDeployStatus.innerHTML = '❌ 未检测到系统 Git。请确保电脑已安装 Git 并添加至 PATH 环境变量。';
      }
    } catch (e) {
      this.dom.ghDeployStatus.innerHTML = `⚠️ 检测出错: ${e.message}`;
    }
  }

  async startGithubDeploy() {
    // Open-source core: no license gate
    const repoUrl = this.dom.ghRepoUrl.value.trim();
    const branch = this.dom.ghBranch.value.trim() || 'gh-pages';
    const subDir = this.dom.ghSubdir.value.trim();
    const token = this.dom.ghToken.value.trim();

    if (!repoUrl) {
      alert('请填写 GitHub 用户名与仓库名称或完整仓库地址！');
      this.dom.ghRepoUrl.focus();
      return;
    }

    this.dom.btnStartGhDeploy.disabled = true;
    this.dom.btnStartGhDeploy.innerHTML = '⏳ 正在发布中...';
    this.dom.ghDeployStatus.className = '';
    this.dom.ghDeployStatus.style.background = '#eff6ff';
    this.dom.ghDeployStatus.style.border = '1px solid #93c5fd';
    this.dom.ghDeployStatus.style.color = '#1d4ed8';
    this.dom.ghDeployStatus.innerHTML = `
      <div style="font-weight:600;margin-bottom:4px;">🚀 正在打包并推送到 GitHub Pages...</div>
      <div style="font-size:11.5px;color:#2563eb;">1. 正在提取已勾选的 ${this.dom.ghPageCount.textContent} 个页面与变更批注<br>2. 正在执行 Git 初始化与自动分支部署...</div>
    `;

    try {
      const res = await fetch(`${this.apiBase}/api/deploy/github`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoUrl,
          branch,
          subDir,
          token,
          pages: this.projectInfo.pages
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        this.dom.ghDeployStatus.style.background = '#f0fdf4';
        this.dom.ghDeployStatus.style.border = '1px solid #86efac';
        this.dom.ghDeployStatus.style.color = '#15803d';
        this.dom.ghDeployStatus.innerHTML = `
          <div style="font-weight:700; font-size:14px; margin-bottom:6px;">🎉 代码已成功推送到 ${data.branch} 分支！</div>
          
          <div style="background:#ffffff; border:1px solid #bbf7d0; border-radius:8px; padding:10px; margin-bottom:10px;">
            <div style="font-size:11.5px; color:#166534; font-weight:600; margin-bottom:3px;">🔗 在线公开访问地址：</div>
            <a href="${data.pagesUrl}" target="_blank" style="color:#2563eb; font-weight:700; font-size:13px; word-break:break-all; text-decoration:underline;">${data.pagesUrl}</a>
            
            <div style="display:flex; gap:8px; align-items:center; margin-top:8px;">
              <button class="tool-btn" id="btn-copy-gh-url" style="background:#f8fafc; font-size:11.5px; padding:4px 10px;">📋 复制链接</button>
              <button class="tool-btn" id="btn-open-gh-browser" style="background:#f8fafc; font-size:11.5px; padding:4px 10px;">🌐 浏览器打开</button>
              <button class="tool-btn" id="btn-probe-gh-status" style="background:#f8fafc; font-size:11.5px; padding:4px 10px; color:#2563eb;">🔄 检测是否生效 (防404)</button>
            </div>
            <div id="probe-status-text" style="font-size:11px; color:#64748b; margin-top:4px;"></div>
          </div>

          <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:8px; padding:10px; margin-bottom:10px; color:#92400e;">
            <div style="font-size:12px; font-weight:700; margin-bottom:4px; display:flex; justify-content:space-between; align-items:center;">
              <span>⚠️ 首次发布必读（若打开显示 404）</span>
              <button class="tool-btn" id="btn-open-gh-settings" style="font-size:11px; padding:2px 8px; background:#fff; color:#b45309; border-color:#fcd34d;">
                直达 GitHub Pages 设置页 ↗
              </button>
            </div>
            <div style="font-size:11.5px; line-height:1.5;">
              1. 点击上方按钮直达 GitHub 仓库的 <b>Settings -> Pages</b> 页面<br>
              2. 在 <b>Branch</b> 下拉框中选中 <b><code>${data.branch}</code></b> 分支，点击 <b>Save</b><br>
              3. 保存后 GitHub 服务端通常需要 <b>1~2 分钟</b> 部署生效，无需重复推送。
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:12px; padding-top:4px;">
            <img src="${data.qrDataUrl}" style="width:68px; height:68px; border-radius:6px; border:1px solid #86efac; background:#fff;" alt="Online QR">
            <div style="font-size:11.5px; color:#166534; line-height:1.4;">
              <b>📱 手机端扫码体验：</b><br>
              待 GitHub Pages 生效后，团队成员即可直接扫码访问多页面 PRD。
            </div>
          </div>
        `;

        document.getElementById('btn-copy-gh-url')?.addEventListener('click', () => {
          navigator.clipboard.writeText(data.pagesUrl);
          alert('GitHub Pages 在线体验链接已复制！');
        });
        document.getElementById('btn-open-gh-browser')?.addEventListener('click', () => {
          if (window.electronAPI?.openExternal) {
            window.electronAPI.openExternal(data.pagesUrl);
          } else {
            window.open(data.pagesUrl, '_blank');
          }
        });
        document.getElementById('btn-open-gh-settings')?.addEventListener('click', () => {
          if (window.electronAPI?.openExternal) {
            window.electronAPI.openExternal(data.settingsPagesUrl);
          } else {
            window.open(data.settingsPagesUrl, '_blank');
          }
        });

        const probeBtn = document.getElementById('btn-probe-gh-status');
        const probeText = document.getElementById('probe-status-text');
        if (probeBtn && probeText) {
          probeBtn.addEventListener('click', async () => {
            probeText.textContent = '⏳ 正在探测 GitHub Pages 服务器状态...';
            try {
              const probeRes = await fetch(`${this.apiBase}/api/deploy/github/check-status?url=${encodeURIComponent(data.pagesUrl)}&owner=${encodeURIComponent(data.owner)}&repo=${encodeURIComponent(data.repo)}&token=${encodeURIComponent(token)}`);
              const probeData = await probeRes.json();
              if (probeData.isReady) {
                probeText.innerHTML = '<span style="color:#15803d;font-weight:600;">✅ GitHub Pages 已成功上线生效 (HTTP 200)！可正常访问。</span>';
              } else {
                probeText.innerHTML = `<span style="color:#b45309;">⏳ 当前状态码 ${probeData.statusCode || '404'}：GitHub 正在构建部署中，或 Pages 服务尚未在设置中开启。请先确认 Settings -> Pages 已选择 ${data.branch} 分支。</span>`;
              }
            } catch (e) {
              probeText.textContent = '探测失败: ' + e.message;
            }
          });
        }
      } else {
        this.dom.ghDeployStatus.style.background = '#fef2f2';
        this.dom.ghDeployStatus.style.border = '1px solid #fca5a5';
        this.dom.ghDeployStatus.style.color = '#991b1b';
        this.dom.ghDeployStatus.innerHTML = `
          <div style="font-weight:700;margin-bottom:4px;">❌ 发布失败</div>
          <div style="font-size:11.5px;line-height:1.4;">${data.error || '推送出错，请检查仓库权限或 Token 配置'}</div>
        `;
      }
    } catch (err) {
      this.dom.ghDeployStatus.style.background = '#fef2f2';
      this.dom.ghDeployStatus.style.border = '1px solid #fca5a5';
      this.dom.ghDeployStatus.style.color = '#991b1b';
      this.dom.ghDeployStatus.innerHTML = `❌ 请求异常: ${err.message}`;
    } finally {
      this.dom.btnStartGhDeploy.disabled = false;
      this.dom.btnStartGhDeploy.innerHTML = '🚀 Build & Push to GitHub';
    }
  }
}

function initWorkbenchApp() {
  if (!window.app) {
    try {
      window.app = new WorkbenchApp();
      console.log('[ProtoHub] ✅ 工作台已成功初始化');
    } catch (e) {
      console.error('[ProtoHub] 初始化异常:', e);
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initWorkbenchApp);
} else {
  initWorkbenchApp();
}
