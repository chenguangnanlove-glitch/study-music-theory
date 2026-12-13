// 简乐 · 使用说明提供固定入口，「我的」按需显示安装提示。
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
    try { if (localStorage.getItem(STORAGE_HIDE) === '1') return false; } catch {}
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

  function buildEntry(inHelp) {
    const wrap = document.createElement('div');
    wrap.className = 'menu-group install-group';
    wrap.id = 'install-entry';

    const btn = document.createElement('button');
    btn.className = 'menu-row install-row';
    btn.type = 'button';
    btn.setAttribute('data-act', 'install-app');
    if (inHelp) {
      wrap.classList.add('help-install');
      btn.innerHTML = ICON_DOWNLOAD + '<span>安装到手机桌面</span>';
      btn.addEventListener('click', onInstallClick);
      wrap.appendChild(btn);
      return wrap;
    }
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

  function injectEntry() {
    const help = document.querySelector('.view-help .help-content');
    const mine = document.querySelector('.view-mine');
    if (isStandalone() || justInstalled) {
      removeEntry();
      return;
    }
    if (help) {
      if (!document.getElementById('install-entry')) help.before(buildEntry(true));
      return;
    }
    if (!mine || !shouldShow()) {
      removeEntry();
      return;
    }
    if (!document.getElementById('install-entry')) mine.appendChild(buildEntry(false));
  }

  let prompting = false;
  async function onInstallClick() {
    if (prompting || justInstalled || isStandalone()) return;
    if (deferredPrompt && !isWeChat) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      prompting = true;
      try {
        const result = await prompt.prompt();
        const choice = result || await prompt.userChoice;
        if (choice.outcome === 'accepted') justInstalled = true;
        return;
      } catch {
        // A consumed or expired browser prompt falls back to manual steps.
      } finally {
        prompting = false;
        scheduleRefresh();
      }
    }
    if (isWeChat) {
      openGuide('先用浏览器打开', [
        '点微信右上角的「…」。',
        isIOS ? '选择「在 Safari 中打开」。' : '选择「在浏览器打开」，建议使用 Chrome。',
        '进入「我的」→「使用说明」，点「安装到手机桌面」。'
      ]);
    } else if (isIOS) {
      const steps = ['点「分享」，选择「添加到主屏幕」。', '如有「作为网页 App 打开」，请开启，再点「添加」。'];
      if (!isIOSSafari) steps.unshift('用 Safari 打开当前网址。');
      openGuide('添加到主屏幕', steps);
    } else if (isAndroid) {
      openGuide('安装到手机桌面', [
        '用 Chrome 打开简乐，点右上角的「⋮」。',
        '选择「添加到主屏幕」或「安装应用」。',
        '按提示点「安装」或「添加」。'
      ]);
    } else {
      openGuide('安装到手机桌面', [
        '用手机浏览器打开 study-music-theory.pages.dev。',
        '安卓手机点 Chrome 菜单，选择「添加到主屏幕」或「安装应用」。',
        'iPhone 点 Safari 的「分享」，选择「添加到主屏幕」。'
      ]);
    }
  }

  function openGuide(title, steps) {
    document.getElementById('install-guide')?.remove();
    const dlg = document.createElement('dialog');
    dlg.id = 'install-guide';
    dlg.className = 'install-guide';
    dlg.setAttribute('aria-labelledby', 'install-title');
    dlg.innerHTML =
      '<h2 id="install-title">' + title + '</h2>' +
      '<ol class="install-steps">' + steps.map(s => '<li>' + s + '</li>').join('') + '</ol>' +
      '<button class="primary" type="button" data-close>知道了</button>';
    if (document.querySelector('.view-mine')) {
      dlg.insertAdjacentHTML('beforeend','<button class="tiny install-later" type="button" data-hide>不再提示</button>');
    }
    dlg.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-hide')) {
        try { localStorage.setItem(STORAGE_HIDE, '1'); } catch {}
        removeEntry();
      } else if (!e.target.hasAttribute('data-close') && e.target !== dlg) return;
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.remove();
    });
    dlg.addEventListener('close', () => dlg.remove());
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
