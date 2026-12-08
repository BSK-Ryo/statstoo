// YouTube ページ側。役割は3つ：
//   1. 記録パネル（panel.html）を iframe として右列（関連動画の上）に差し込む
//   2. 動画要素の再生位置を取得・シークする
//   3. 記録用のホットキーだけを横取りしてパネルへ渡す
// 記録データや UI はすべてパネル（panel.js）側にある。
(() => {
    const alive = () => { try { return !!chrome.runtime.id; } catch (e) { return false; } };
    // executeScript で二重注入されても1回だけ動かす。拡張の再読み込みで前のインスタンスが無効になっていたら入れ替わる
    if (window.__mptAlive && window.__mptAlive()) return;
    window.__mptAlive = alive;
    const INSTANCE = Math.random().toString(36).slice(2);

    let port = null, tickTimer = null;
    let keyConfig = { hotkeys: [], pending: false, enabled: true };

    const video = () => document.querySelector('#movie_player video.html5-main-video') || document.querySelector('#movie_player video');
    const videoId = () => (location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : null);
    const isAd = () => !!document.querySelector('#movie_player.ad-showing');
    const title = () => {
        const h = document.querySelector('ytd-watch-metadata h1 yt-formatted-string, h1.ytd-watch-metadata');
        return ((h && h.textContent) || document.title.replace(/ - YouTube$/, '')).trim();
    };

    // =============================
    // 1. パネルの差し込み
    // =============================
    const EMBED_KEY = 'mpt_embed';
    const BOX_ID = 'mpt-embed';
    let embedOpen = false, mountTimer = null;

    const isShown = el => !!(el && el.offsetWidth > 0);
    // 通常は右列（#secondary）。ウィンドウが狭く YouTube が1列表示のときは右列が隠れるので、動画の下（#below）に置く
    function mountTarget() {
        const flexy = document.querySelector('ytd-watch-flexy');
        if (!flexy) return null;
        const secondary = flexy.querySelector('#secondary');
        if (isShown(secondary)) return secondary;
        const below = flexy.querySelector('#below');
        return isShown(below) ? below : null;
    }
    function mount() {
        const target = mountTarget();
        const existing = document.getElementById(BOX_ID);
        if (existing && existing.dataset.owner === INSTANCE && existing.parentElement === target) return true;
        if (!target) return !!(existing && existing.dataset.owner === INSTANCE);
        // 拡張の再読み込み前の古いパネルは中身が無効になっているので作り直す。置き場所が変わったときも作り直す
        if (existing) existing.remove();
        const box = document.createElement('div');
        box.id = BOX_ID;
        box.dataset.owner = INSTANCE;
        // 画面の高さいっぱい（YouTube のヘッダー分を除く）。中身はパネル内でスクロールする
        box.style.cssText = [
            'height:calc(100vh - 80px)', 'min-height:420px', 'margin-bottom:12px', 'border-radius:12px',
            'overflow:hidden', 'background:#faf8f5', 'box-shadow:0 1px 6px rgba(0,0,0,.35)'
        ].join(';');
        const frame = document.createElement('iframe');
        frame.src = chrome.runtime.getURL('panel.html');
        frame.title = 'StatsToo マイプレー計測';
        frame.style.cssText = 'width:100%;height:100%;border:0;display:block;';
        box.appendChild(frame);
        target.prepend(box);
        return true;
    }
    function unmount() { const el = document.getElementById(BOX_ID); if (el && el.dataset.owner === INSTANCE) el.remove(); }
    // YouTube は動画ページの部品を後から描画するので、置き場所ができるまで少し待って再試行する
    function syncEmbed() {
        if (!alive()) return;
        clearInterval(mountTimer); mountTimer = null;
        if (!embedOpen) { unmount(); return; }
        if (mount()) return;
        let tries = 0;
        mountTimer = setInterval(() => { if (!alive() || mount() || ++tries > 40) { clearInterval(mountTimer); mountTimer = null; } }, 500);
    }
    function setEmbedOpen(open) { try { chrome.storage.local.set({ [EMBED_KEY]: open }); } catch (e) { /* 拡張が再読み込みされた */ } }

    chrome.storage.local.get(EMBED_KEY).then(got => { embedOpen = !!got[EMBED_KEY]; syncEmbed(); }).catch(() => {});
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes[EMBED_KEY]) { embedOpen = !!changes[EMBED_KEY].newValue; syncEmbed(); }
    });
    document.addEventListener('yt-navigate-finish', syncEmbed);
    // 1列表示 ⇔ 2列表示の切り替わり（ウィンドウ幅の変更・シアターモード）に追従する
    let resizeTimer = null;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(syncEmbed, 400); });

    // =============================
    // 2. 動画の状態・操作
    // =============================
    function snap() {
        const v = video(), id = videoId();
        return {
            videoId: id, ready: !!(v && id), ad: isAd(), title: id ? title() : '',
            time: v ? v.currentTime : 0,
            duration: v && isFinite(v.duration) ? v.duration : 0,
            paused: v ? v.paused : true,
            rate: v ? v.playbackRate : 1,
            at: Date.now()
        };
    }
    function send() { if (port) { try { port.postMessage({ evt: 'tick', snap: snap() }); } catch (e) { /* 切断済み */ } } }

    function onCommand(m) {
        if (m.cmd === 'config') { keyConfig = Object.assign(keyConfig, m.keys); return; }
        if (m.cmd === 'closeEmbed') { setEmbedOpen(false); return; }
        const v = video();
        if (!v) return;
        const play = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
        switch (m.cmd) {
            case 'seek': v.currentTime = Math.max(0, m.t); if (m.play) play(); break;
            case 'seekBy': v.currentTime = Math.max(0, v.currentTime + m.d); break;
            case 'play': play(); break;
            case 'pause': v.pause(); break;
            case 'toggle': v.paused ? play() : v.pause(); break;
        }
        send();
    }

    // =============================
    // 3. キーの横取り
    // YouTube 自体も K / T / 数字キーなどを使うので、パネル接続中は記録用のキーだけ先に横取りする。
    // スペース・矢印は YouTube 標準の操作に任せる。パネル内にフォーカスがあるときはパネル側で処理される
    // =============================
    function onKeyDown(e) {
        if (!port || !keyConfig.enabled) return;
        const t = e.target;
        if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
        if (e.metaKey || e.altKey) return;
        let match = false;
        if (e.ctrlKey) match = e.code === 'KeyZ';
        else if (keyConfig.pending && (/^Digit[1-9]$/.test(e.code) || e.code === 'Enter' || e.code === 'Escape')) match = true;
        else if (!e.shiftKey && keyConfig.hotkeys.includes(e.code)) match = true;
        if (!match) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        port.postMessage({ evt: 'key', code: e.code, ctrl: e.ctrlKey, snap: snap() });
    }
    window.addEventListener('keydown', onKeyDown, true);

    // メディアイベントはバブリングしないので capture で拾う
    ['play', 'pause', 'seeked', 'loadedmetadata'].forEach(ev => document.addEventListener(ev, send, true));
    document.addEventListener('yt-navigate-finish', send);

    chrome.runtime.onConnect.addListener(p => {
        if (p.name !== 'mpt') return;
        if (port) { try { port.disconnect(); } catch (e) { /* ignore */ } }
        port = p;
        p.onMessage.addListener(onCommand);
        p.onDisconnect.addListener(() => {
            if (port !== p) return;
            port = null;
            clearInterval(tickTimer); tickTimer = null;
        });
        clearInterval(tickTimer);
        tickTimer = setInterval(send, 250);
        send();
    });
})();
