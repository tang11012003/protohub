/**
 * Lightweight i18n helper for ProtoHub Studio (English default + Simplified Chinese)
 */
(function () {
  const DICT = {
    en: {
      pageTitle: 'ProtoHub — Spec & Annotation Studio for HTML Prototypes',
      launcherDesc: 'The missing spec & annotation layer for AI-generated HTML prototypes.<br>Multi-page management · WYSIWYG pin annotations · SDD deep links · Single-file export',
      openFolder: 'Open Prototype Folder',
      loadDemo: 'Load Interactive Demo (Quick Start)',
      recentTitle: 'Recent Projects',
      noRecent: 'No recent projects yet',
      switchProject: 'Switch',
      unloaded: 'No project',
      viewMobile: 'Mobile',
      viewPc: 'Desktop',
      inspectMode: 'Annotate',
      exitInspectMode: 'Exit Edit',
      managePages: 'Pages',
      shareMenu: 'Share',
      cloudShare: 'Cloud Share',
      cloudShareSub: 'Hosted link, passcode & comments',
      modalCloudTitle: '☁️ ProtoHub Cloud Share',
      cloudEndpointLabel: 'Cloud Worker Endpoint',
      proLicenseLabel: 'Polar.sh Pro License Key (Optional)',
      upgradeProCta: 'Get Pro ($15/mo · $49 Early Bird) ↗',
      verifyLicenseBtn: 'Verify',
      cloudPasscodeLabel: 'Access Passcode (Pro)',
      removeWatermarkLabel: 'Remove Watermark (Pro)',
      uploadCloudBtn: 'Upload & Generate Link',
      shareLan: 'Mobile QR & LAN',
      shareLanSub: 'Preview live on any phone',
      publishGithub: 'GitHub Pages',
      publishGithubSub: '1-click public review site',
      saveCurrent: 'Save',
      exportSingle: 'Export Single HTML',
      exportSingleSub: 'Self-contained offline spec',
      docsTitle: 'Global Spec & Rules',
      annoTitle: 'Spec Annotations',
      modalAnnoTitle: 'Add Spec Annotation',
      annoTypeLabel: 'Change Type',
      annoTypeAdd: 'New Feature / UI',
      annoTypeModify: 'Logic / Interaction Update',
      annoTypeRule: 'Business Rule / Formula',
      annoTypeLogic: 'API / Data Binding',
      annoTypeDelete: 'Deprecate / Remove',
      annoTitleLabel: 'Annotation Title',
      annoTitlePlaceholder: 'e.g., Prorated seat upgrade calculation',
      annoSelectorLabel: 'Target Selector (Auto-captured)',
      annoDescLabel: 'Specification Details',
      annoDescPlaceholder: 'Document edge cases, permissions, validation rules, or API contract...',
      annoSddLabel: 'Linked PRD / SDD Section ID (Optional)',
      annoSddPlaceholder: 'e.g., SEC-3.2 Billing Proration',
      deleteAnno: 'Delete',
      saveAnno: 'Save to HTML File',
      modalPagesTitle: 'Page Manager',
      modalPagesHint: 'Select pages to display in the top tab bar:',
      addCustomPageTitle: 'Add custom page path (e.g., checkout.html)',
      addBtn: 'Add',
      applyPagesConfig: 'Apply & Save',
      modalShareTitle: 'Mobile QR & Live Preview',
      shareTabDirect: 'Current Page Direct',
      shareTabHub: 'Multi-page Workbench',
      shareUrlLabel: 'Shareable URL (editable host/IP)',
      shareTip: 'Tip: Scan with any phone on the same Wi-Fi, or deploy to GitHub Pages / Cloudflare for public access.',
      copyLink: 'Copy URL',
      openNewTab: 'Open in New Tab',
      modalGhTitle: 'Publish to GitHub Pages',
      ghStep1: '1. Connect GitHub Repository',
      ghNewRepo: 'Create Repo on GitHub',
      ghUserLabel: 'GitHub Username',
      ghRepoNameLabel: 'Repository Name',
      ghRepoUrlLabel: 'Git Repository URL (auto-filled)',
      ghBranchLabel: 'Deploy Branch',
      ghSubdirLabel: 'Subdirectory (Optional)',
      ghTokenLabel: 'Personal Access Token (PAT, optional for auto Pages setup)',
      ghGetToken: 'Generate Token ↗',
      ghTokenHint: 'A token with repo scope enables zero-config push and automatic GitHub Pages activation.',
      ghTestEnv: 'Check Git Env',
      ghStartDeploy: 'Build & Push to GitHub'
    },
    zh: {
      pageTitle: 'ProtoHub - AI 原型与需求规格标注工作台',
      launcherDesc: '面向 AI 时代产品经理与开发者的 HTML 原型规格与标注工作台<br>支持多页面管理 · 所见即所得打点标注 · SDD 章节深链 · 单文件离线交付',
      openFolder: '打开原型项目文件夹',
      loadDemo: '载入内置示例项目 (快速体验)',
      recentTitle: '最近打开的项目',
      noRecent: '暂无历史打开项目',
      switchProject: '切换项目',
      unloaded: '未载入',
      viewMobile: '移动端',
      viewPc: 'PC',
      inspectMode: '标注模式',
      exitInspectMode: '退出标注',
      managePages: '页面管理',
      shareMenu: '分享与导出',
      cloudShare: '云端一键托管分享',
      cloudShareSub: '公网直达链接、密码保护与在线评论',
      modalCloudTitle: '☁️ ProtoHub 云端分享 (Pro)',
      cloudEndpointLabel: 'Cloudflare Worker 服务地址',
      proLicenseLabel: 'Polar.sh Pro 授权码（可选）',
      upgradeProCta: '升级 Pro（$15/月 · $49 早鸟买断）↗',
      verifyLicenseBtn: '验证',
      cloudPasscodeLabel: '访问密码（Pro 专享）',
      removeWatermarkLabel: '去除水印（Pro 专享）',
      uploadCloudBtn: '一键上传并生成链接',
      shareLan: '手机扫码与局域网预览',
      shareLanSub: '同一 Wi-Fi 手机扫码直达',
      publishGithub: '发布到 GitHub Pages',
      publishGithubSub: '一键生成在线公开审阅站',
      saveCurrent: '保存当前页',
      exportSingle: '导出单文件 HTML',
      exportSingleSub: '零依赖离线自包含交付物',
      docsTitle: '业务说明与全局文档',
      annoTitle: '需求变更与功能导览',
      modalAnnoTitle: '添加需求变更标注',
      annoTypeLabel: '变更类型',
      annoTypeAdd: '新增功能 / UI',
      annoTypeModify: '修改逻辑 / 交互',
      annoTypeRule: '业务规则 / 口径',
      annoTypeLogic: '前后端数据联动',
      annoTypeDelete: '下线 / 移除功能',
      annoTitleLabel: '变更标题',
      annoTitlePlaceholder: '例如：按天折算席位升级费用口径',
      annoSelectorLabel: '选中元素选择器 (自动捕获)',
      annoDescLabel: '需求说明与变更细节',
      annoDescPlaceholder: '详细交代边界条件、角色权限、校验规则或接口字段要求...',
      annoSddLabel: '关联 SDD / PRD 章节 ID (可选)',
      annoSddPlaceholder: '如：SEC-3.2 计费折算规则',
      deleteAnno: '删除此标注',
      saveAnno: '保存并写回物理文件',
      modalPagesTitle: '页面管理 (勾选可见与添加)',
      modalPagesHint: '勾选需要在顶部 Tab 演示的页面：',
      addCustomPageTitle: '添加自定义页面路径 (如 checkout.html)',
      addBtn: '添加',
      applyPagesConfig: '应用并保存设置',
      modalShareTitle: '手机扫码与在线演示',
      shareTabDirect: '当前页面直达演示',
      shareTabHub: '多页面总控工作台',
      shareUrlLabel: '分享访问链接 (支持自主修改域名/IP)',
      shareTip: '提示：手机在同一 Wi-Fi 下扫码直达；发布到 GitHub Pages 或 Cloudflare 后任意网络均可秒开。',
      copyLink: '复制直达链接',
      openNewTab: '在新窗口打开',
      modalGhTitle: '发布与分享到 GitHub Pages',
      ghStep1: '1. 绑定 GitHub 仓库',
      ghNewRepo: '前往 GitHub 新建仓库',
      ghUserLabel: 'GitHub 用户名',
      ghRepoNameLabel: '仓库名称 (Repo Name)',
      ghRepoUrlLabel: '完整 Git 仓库地址 (自动拼装)',
      ghBranchLabel: '发布分支 (默认无需改动)',
      ghSubdirLabel: '子目录路径 (可选)',
      ghTokenLabel: 'Personal Access Token (PAT，推荐填写以自动开启 Pages)',
      ghGetToken: '一键获取 Token ↗',
      ghTokenHint: '填写具备 repo 权限的 Token 可实现全自动免密推送并自动开通 Pages 服务。',
      ghTestEnv: '检测 Git 环境',
      ghStartDeploy: '立即打包并推送到 GitHub'
    }
  };

  let currentLang = localStorage.getItem('protohub_lang') || 'en';
  if (!DICT[currentLang]) currentLang = 'en';

  function t(key) {
    return (DICT[currentLang] && DICT[currentLang][key]) || DICT.en[key] || key;
  }

  function applyI18n() {
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    document.title = t('pageTitle');
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      if (key) el.innerHTML = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    const langBtn = document.getElementById('btn-toggle-lang');
    if (langBtn) {
      langBtn.textContent = currentLang === 'en' ? 'EN/中' : '中/EN';
    }
    const previewIframe = document.getElementById('preview-iframe');
    if (previewIframe && previewIframe.contentWindow) {
      try {
        previewIframe.contentWindow.postMessage({ type: 'PROTOHUB_SET_LANG', lang: currentLang }, '*');
      } catch (_) {}
    }
  }

  window.protoHubI18n = {
    t,
    getLang: () => currentLang,
    setLang: (lang) => {
      if (!DICT[lang]) return;
      currentLang = lang;
      localStorage.setItem('protohub_lang', lang);
      applyI18n();
    },
    toggleLang: () => {
      const next = currentLang === 'en' ? 'zh' : 'en';
      window.protoHubI18n.setLang(next);
    },
    apply: applyI18n
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyI18n);
  } else {
    applyI18n();
  }
})();
