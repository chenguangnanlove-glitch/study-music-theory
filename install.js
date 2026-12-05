// 简乐 · 「安装到桌面」入口
//
// 这段代码解决的正是「网页里显示下载、装好之后不再显示」这件事。
// 判断依据有四层，任何一层命中就不再提示安装：
//
//   1. display-mode: standalone  —— 从桌面图标打开时为 true（安卓/桌面 Chrome）
//   2. display-mode: window-controls-overlay / minimal-ui —— 桌面已安装窗口
//   3. navigator.standalone      —— iOS 添加到主屏幕后为 true
//   4. appinstalled 事件         —— 本次会话里刚装完，立即隐藏
//
// 安装入口本身：
//   - Chrome / Edge：监听 beforeinstallprompt，拿到事件后才能一键安装。
//     这个事件浏览器只在「尚未安装」时派发，装过之后永远不触发 ——
//     这就是「桌面版不会再显示下载」的底层原因。
//   - iOS Safari：没有 beforeinstallprompt，只能给手动指引。
//   - 其他浏览器：给浏览器菜单的操作说明。
//
// 另外完全不侵入 interval-app.js：用 MutationObserver 等「我的」页面渲染完，
// 再把入口插进去。主程序的渲染逻辑一行都不用改。

(() => {
  'use strict';

  const STORAGE_HIDE = 'jianle-install-hint-hidden';
  const STORAGE_INSTALLED = 'jianle-installed-at';

  // ---------- 运行环境判断 ----------

  const mq = (q) => {
    try { return window.matchMedia(q).matches; } catch { return false; }
  };

  /** 是否已经作为独立 App 运行（从桌面图标打开） */
  function isStandalone() {
    return (
      mq('(display-mode: standalone)') ||
      mq('(display-mode: window-controls-overlay)') ||
      mq('(display-mode: minimal-ui)') ||
      window.navigator.standalone === true
    );
  }

  const ua = navigator.userAgent;

  // iPadOS 13+ 默认用桌面 UA（MacIntel + 触摸点），要和真 Mac 区分开。
  // Mac 上不会有触摸屏，但 Chrome 桌面版 UA 带 "Chrome"，据此排除误判。
  const looksLikeIPadDesktop = navigator.platform === 'MacIntel' &&
                               navigator.maxTouchPoints > 1 &&
                               !/Chrome\/|Chromium\/|Edg\//.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) || looksLikeIPadDesktop;
  // iOS 上只有 Safari 支持添加到主屏幕；Chrome/Firefox/Edge 的 iOS 版不行
  const isIOSSafari = isIOS && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger/.test(ua);
  const isWeChat = /MicroMessenger/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  // ---------- 安装事件 ----------

  let deferredPrompt = null;
  let justInstalled = false;

  window.addEventListener('beforeinstallprompt', (e) => {
    // 必须阻止默认，否则浏览器会在不合适的时候弹出自己的迷你提示
    e.preventDefault();
    deferredPrompt = e;
    scheduleRefresh();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    justInstalled = true;
    try { localStorage.setItem(STORAGE_INSTALLED, String(Date.now())); } catch {}
    removeEntry();
  });

  // 从桌面图标切回来时，standalone 媒体查询会变化
  try {
    window.matchMedia('(display-mode: standalone)').addEventListener('change', scheduleRefresh);
  } catch {}

  /** 当前是否应该显示安装入口 */
  function shouldShow() {
    // 顺序很重要：先排除「装好后不该再提示」与「根本装不了」的环境，
    // 最后才看有没有一键安装能力。否则浏览器在微信里也会派发
    // beforeinstallprompt，导致微信里错误地出现安装入口。

    if (isStandalone() || justInstalled) return false;          // 已经是独立 App
    if (localStorage.getItem(STORAGE_HIDE) === '1') return false; // 用户选了「不再提示」
    if (isWeChat) return false;                                  // 微信里装不了

    if (deferredPrompt) return true;   // Chrome/Edge 判定可安装，能一键装
    if (isIOSSafari) return true;      // iOS 有手动入口，值得引导

    // 其余情况（已装过的 Chrome 不再派发 prompt、或不支持 PWA 的浏览器）不提示。
    // 保守选择：beforeinstallprompt 不触发通常意味着已经装过或不支持，
    // 两种都不该再说「下载到桌面」。
    return false;
  }

  // ---------- 界面 ----------

  // Material Symbols "download"，与主程序其余图标同风格（填充式）
  const ICON_DOWNLOAD = '<svg class="ui-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false"><path d="M12 16 7 11l1.4-1.4L11 12.2V4h2v8.2l2.6-2.6L17 11l-5 5Zm-6 3v-2h12v2H6Z"/></svg>';
  const ICON_CHEVRON = '<svg class="ui-icon row-chevron" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false"><path d="M9.4 6.4 15 12l-5.6 5.6L8 16.2 12.2 12 8 7.8z"/></svg>';

  function buildEntry() {
    const wrap = document.createElement('div');
    wrap.className = 'menu-group install-group';
    wrap.id = 'install-entry';

    const btn = document.createElement('button');
    btn.className = 'menu-row install-row';
    btn.type = 'button';
    btn.setAttribute('data-act', 'install-app');
    btn.innerHTML =
      '<span class="row-icon">' + ICON_DOWNLOAD + '</span>' +
      '<span class="row-copy">安装到桌面' +
        '<span class="tiny install-sub">全屏使用，断网也能练</span>' +
      '</span>' +
      ICON_CHEVRON;

    btn.addEventListener('click', onInstallClick);
    wrap.appendChild(btn);
    return wrap;
  }

  function removeEntry() {
    const el = document.getElementById('install-entry');
    if (el) el.remove();
  }

  /** 「我的」页面渲染完后把入口挂上去 */
  function injectEntry() {
    const view = document.querySelector('.view-mine');
    if (!view) { removeEntry(); return; }

    if (!shouldShow()) { removeEntry(); return; }
    if (document.getElementById('install-entry')) return; // 已经在

    // 挂在最后一个 menu-group 之后，视觉上和其它设置项并列
    const groups = view.querySelectorAll('.menu-group');
    const entry = buildEntry();
    if (groups.length) {
      groups[groups.length - 1].after(entry);
    } else {
      view.appendChild(entry);
    }
  }

  // ---------- 点击行为 ----------

  async function onInstallClick() {
    // 1) Chrome / Edge：能直接弹安装框
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      try {
        prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === 'accepted') {
          justInstalled = true;
          removeEntry();
        } else {
          // 用户取消了：本次会话先不打扰，下次打开还会出现
          deferredPrompt = prompt;
        }
      } catch (err) {
        toast('安装没能完成，可以刷新页面再试一次。');
      }
      return;
    }

    // 2) iOS Safari：给手动步骤
    if (isIOSSafari) {
      openGuide({
        title: '添加到主屏幕',
        steps: [
          '点底部中间的「分享」按钮（方框带向上箭头）',
          '在列表里往下滑，选「添加到主屏幕」',
          '右上角点「添加」',
        ],
        note: '必须用 Safari 打开。微信里打开的话，请点右上角「…」→「在 Safari 中打开」。',
      });
      return;
    }

    // 3) 其他浏览器：给菜单路径
    openGuide({
      title: '安装到桌面',
      steps: [
        isAndroid
          ? '点浏览器右上角「⋮」'
          : '点浏览器右上角的菜单按钮',
        '选「安装应用」或「添加到主屏幕」',
        '确认后，桌面会出现「简乐」图标',
      ],
      note: '如果菜单里没有这一项，说明这个浏览器不支持。安卓请用 Chrome，iPhone 请用 Safari。',
    });
  }

  function toast(msg) {
    // 与主程序 toast() 保持同一机制：直接切 display，不用 class
    const el = document.querySelector('#toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2800);
  }

  /** 通用说明弹层，复用页面既有的 dialog 样式 */
  function openGuide({ title, steps, note }) {
    document.getElementById('install-guide')?.remove();

    const dlg = document.createElement('dialog');
    dlg.id = 'install-guide';
    dlg.className = 'install-guide';
    dlg.innerHTML =
      '<h2>' + title + '</h2>' +
      '<ol class="install-steps">' + steps.map(s => '<li>' + s + '</li>').join('') + '</ol>' +
      (note ? '<p class="tiny install-note">' + note + '</p>' : '') +
      '<button class="primary" type="button" data-close>知道了</button>' +
      '<button class="tiny install-later" type="button" data-hide>不再提示</button>';

    dlg.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-close') || e.target === dlg) dlg.close();
      if (e.target.hasAttribute('data-hide')) {
        try { localStorage.setItem(STORAGE_HIDE, '1'); } catch {}
        dlg.close();
        removeEntry();
      }
    });

    document.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  // ---------- 观察页面变化 ----------

  let pending = null;
  function scheduleRefresh() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = null;
      injectEntry();
    });
  }

  function start() {
    const app = document.getElementById('app');
    if (!app) return;

    const mo = new MutationObserver(scheduleRefresh);
    mo.observe(app, { childList: true, subtree: false });

    // 首次可能已经渲染完成（缓存命中时会很快）
    scheduleRefresh();

    // 页面从后台切回前台时重新判断一次（可能刚在别处装完）
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleRefresh();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
