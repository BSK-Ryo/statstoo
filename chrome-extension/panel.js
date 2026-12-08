// =============================
// 🏷️ プレー定義（tools/my-play-tracker と同じ内容。ここを編集すればボタン・チップ・集計が追従する）
//   group : 'on' = ボール保持（タッチとして数える）/ 'off' = オフボール / 'def' = ディフェンス / 'other'
//   quick : 記録直後に聞く軸（順番に聞く）
//   good  : 「良い結末」とみなす outcome の値
//   axes  : 詳細エディタで付けられる軸。missOnly はシュートミス時のみ表示
// =============================
const PLAY_TYPES = [
    {
        key: 'shot', label: 'シュート', emoji: '🏀', group: 'on', hotkey: 'KeyS', color: '#3b82f6',
        quick: ['outcome'], good: ['2P成功', '3P成功', 'FT成功'], goodLabel: '成功率',
        axes: [
            { key: 'outcome', label: '結果', options: ['2P成功', '2Pミス', '3P成功', '3Pミス', 'FT成功', 'FTミス'] },
            { key: 'play', label: '打ち方', options: ['キャッチ&シュート', 'プルアップ', 'ステップバック', 'ドライブ', 'カットイン', 'ポストアップ', 'フローター', 'レイアップ'] },
            { key: 'origin', label: 'きっかけ', options: ['セットから', 'キックアウト', 'ピック&ロール', 'ハンドオフ', 'オフスクリーン', '速攻', 'アイソ', 'オフェンスリバウンド'] },
            { key: 'zone', label: 'ゾーン', options: ['左コーナー', '左ウィング', 'トップ', '右ウィング', '右コーナー', 'ミドル', 'ペイント'] },
            { key: 'contest', label: 'DFの寄り', options: ['ノーマーク', '軽い', 'タイト', 'ブロックされた'] },
            { key: 'miss', label: '外れ方', options: ['ショート', 'オーバー', '左', '右'], missOnly: true }
        ]
    },
    {
        key: 'pass', label: 'パス', emoji: '🎯', group: 'on', hotkey: 'KeyP', color: '#22c55e',
        quick: ['outcome'], good: ['アシスト', 'ホッケーアシスト'], goodLabel: 'アシスト率',
        axes: [
            { key: 'outcome', label: '結末', options: ['アシスト', 'ホッケーアシスト', 'つないだ', '味方がミス', 'TO'] },
            { key: 'kind', label: '種類', options: ['キックアウト', 'ポケット', 'ロブ', 'スキップ', 'エントリー', 'アウトレット', 'ハンドオフ', '速攻リード', 'エクストラ'] },
            { key: 'situation', label: '状況', options: ['ノープレッシャー', 'プレッシャー下', 'ドライブ中', 'ジャンプパス'] },
            { key: 'hand', label: '手', options: ['右', '左', '両手'] }
        ]
    },
    {
        key: 'drive', label: 'ドライブ', emoji: '🚀', group: 'on', hotkey: 'KeyD', color: '#EA580C',
        quick: ['outcome'], good: ['フィニッシュ', 'キックアウト', 'ファウルもらい'], goodLabel: '成功率',
        axes: [
            { key: 'outcome', label: '結末', options: ['フィニッシュ', 'キックアウト', 'ファウルもらい', 'ドリブルアウト', 'TO'] },
            { key: 'dir', label: '方向', options: ['右', '左'] },
            { key: 'from', label: '開始位置', options: ['トップ', '左ウィング', '右ウィング', '左コーナー', '右コーナー', 'ポスト', 'ハーフライン'] },
            { key: 'trigger', label: 'きっかけ', options: ['クローズアウト', 'ピック&ロール', 'アイソ', 'トランジション', 'ハンドオフ', 'ミスマッチ'] },
            { key: 'move', label: '技', options: ['ストレート', 'クロスオーバー', 'ヘジテーション', 'スピン', 'ユーロステップ', 'インアウト', 'ビハインド'] },
            { key: 'help', label: 'ヘルプ', options: ['来た', '来なかった'] }
        ]
    },
    {
        key: 'handle', label: 'キープ/P&R', emoji: '🌀', group: 'on', hotkey: 'KeyK', color: '#8b5cf6',
        quick: ['kind'],
        axes: [
            { key: 'kind', label: '種類', options: ['P&Rハンドラー', 'ポストアップ', 'アイソ(1on1)', 'ボール運び', 'ドリブル待ち', 'インバウンド'] },
            { key: 'pressure', label: 'プレッシャー', options: ['強い', '普通', 'なし'] },
            { key: 'outcome', label: 'その後', options: ['シュートへ', 'パスへ', 'ドライブへ', 'リセット', 'TO'] }
        ]
    },
    {
        key: 'to', label: 'TO', emoji: '❌', group: 'on', hotkey: 'KeyT', color: '#ef4444',
        quick: ['kind'],
        hint: 'パス・ドライブ中のTOはそれぞれの「結末」で記録。ここはそれ以外（トラベリング等）用',
        axes: [
            { key: 'kind', label: '種類', options: ['トラベリング', 'キャッチミス', 'ドリブルミス', 'パスミス', 'オフェンスファウル', 'バイオレーション', 'アウトオブバウンズ'] },
            { key: 'cause', label: '原因', options: ['プレッシャー', '判断ミス', '連携ミス', '技術ミス', '不注意'] }
        ]
    },
    {
        key: 'reb', label: 'リバウンド', emoji: '🙌', group: 'other', hotkey: 'KeyR', color: '#f59e0b',
        quick: ['kind'],
        axes: [
            { key: 'kind', label: '種類', options: ['オフェンス', 'ディフェンス'] },
            { key: 'how', label: '取り方', options: ['ボックスアウト後', '飛び込み', 'こぼれ球', 'チップ', 'ロングリバウンド'] }
        ]
    },
    {
        key: 'offball', label: 'オフボール', emoji: '🏃', group: 'off', hotkey: 'KeyO', color: '#14b8a6',
        quick: ['kind', 'outcome'], good: ['味方フリーに', 'パスもらえた', '得点につながった', 'リバウンド獲得', 'ファウルもらい'], goodLabel: '効果あり率',
        axes: [
            { key: 'kind', label: '種類', options: ['オンボールスクリーン', 'オフボールスクリーン', 'カット', 'リロケート', 'スクリーン使用', 'OFリバウンド飛び込み', 'ボックスアウト(OF)'] },
            { key: 'outcome', label: '結果', options: ['味方フリーに', 'パスもらえた', '得点につながった', 'リバウンド獲得', 'ファウルもらい', '効果なし', 'イリーガルスクリーン'] },
            { key: 'zone', label: 'エリア', options: ['トップ', 'ウィング', 'コーナー', 'エルボー', 'ペイント'] }
        ]
    },
    {
        key: 'def', label: 'ディフェンス', emoji: '🛡️', group: 'def', hotkey: 'KeyX', color: '#334155',
        quick: ['kind', 'outcome'], good: ['止めた', 'ミスさせた', 'ボール獲得', 'TOさせた'], goodLabel: '成功率',
        axes: [
            { key: 'kind', label: '種類', options: ['コンテスト', 'ディフレクション', 'スティール', 'ブロック', 'ボックスアウト', 'ヘルプ', 'クローズアウト', 'オンボールバンプ', 'ルーズボール', 'チャージ', 'スイッチ'] },
            { key: 'outcome', label: '結果', options: ['止めた', 'ミスさせた', 'ボール獲得', 'TOさせた', '決められた', '抜かれた', 'ファウルした', '影響なし'] },
            { key: 'situation', label: '状況', options: ['マッチアップ', 'ヘルプ', 'トランジション', 'スイッチ後', 'P&R'] },
            { key: 'zone', label: 'エリア', options: ['バックコート', '3Pライン外', '3Pライン内', 'ペイント'] }
        ]
    }
];
const TYPE_MAP = Object.fromEntries(PLAY_TYPES.map(t => [t.key, t]));
const ON_BALL = new Set(PLAY_TYPES.filter(t => t.group === 'on').map(t => t.key));
const TOUCH_END = new Set(['shot', 'pass', 'to']);
const GROUP_LANE = { on: 28, off: 50, other: 50, def: 72 };

function typeDef(k) { return TYPE_MAP[k]; }
function axisDefOf(typeKey, axisKey) { return typeDef(typeKey).axes.find(a => a.key === axisKey); }
function axisApplies(axis, e) { if (axis.missOnly) return /ミス/.test((e.tags && e.tags.outcome) || ''); return true; }
function emptyTagsFor(typeKey) { const o = {}; typeDef(typeKey).axes.forEach(a => { o[a.key] = null; }); return o; }
function axisOptions(typeKey, axisKey) {
    const base = axisDefOf(typeKey, axisKey).options;
    const extra = customOptions[`${typeKey}.${axisKey}`] || [];
    return [...base, ...extra.filter(x => !base.includes(x))];
}
function ensureEntry(e) {
    if (!typeDef(e.type)) e.type = 'handle';
    e.tags = Object.assign(emptyTagsFor(e.type), e.tags || {});
    if (typeof e.memo !== 'string') e.memo = '';
    return e;
}
function outcomeOf(e) { return (e.tags && e.tags.outcome) || null; }
function isGood(e) { const t = typeDef(e.type); const o = outcomeOf(e); return !!(t.good && o && t.good.includes(o)); }
function isTO(e) { return e.type === 'to' || outcomeOf(e) === 'TO'; }
function isUntagged(e) { return Object.values(e.tags || {}).every(v => !v); }
function keyLabel(code) { return (code || '').replace(/^Key|^Digit/, ''); }
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function pct(n, d) { return d > 0 ? Math.round(n / d * 100) + '%' : '-'; }
function today() { return new Date().toISOString().slice(0, 10); }
function formatTime(s) { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`; }
function byTime(a, b) { const ta = a.videoTime == null ? Infinity : a.videoTime, tb = b.videoTime == null ? Infinity : b.videoTime; return (ta - tb) || (a.id - b.id); }
const $ = id => document.getElementById(id);

// =============================
// 🗂️ 状態
// 記録は動画IDごとの「セッション」として chrome.storage.local に自動保存する（キー: mpt_s_<videoId>）
// =============================
const SESSION_PREFIX = 'mpt_s_';
const SETTINGS_KEY = 'mpt_settings';
const CUSTOM_KEY = 'mpt_custom';
const settings = { autoPause: true, seekOffset: 3, touchGap: 8, hotkeysEnabled: true, myName: '' };
let customOptions = {};
let session = null;          // { videoId, title, duration, log, counter, gameInfo, updatedAt }
let switching = false;
let pending = null;          // { id, step, resume }
const logFilter = { type: 'all', untagged: false, order: 'desc' };
let editingId = null, editingTags = {}, editingType = null, customInputAxis = null;

// YouTube タブとの接続
let port = null, tabId = null, lastSnap = null, reconnectTimer = null;

function newSession(videoId, title) {
    return { videoId, title: title || '', duration: 0, log: [], counter: 0, gameInfo: { opponent: '', event: '', date: today() }, updatedAt: Date.now() };
}
async function loadPrefs() {
    const got = await chrome.storage.local.get([SETTINGS_KEY, CUSTOM_KEY]);
    Object.assign(settings, got[SETTINGS_KEY] || {});
    customOptions = got[CUSTOM_KEY] || {};
}
function savePrefs() { chrome.storage.local.set({ [SETTINGS_KEY]: settings }); }
function saveCustom() { chrome.storage.local.set({ [CUSTOM_KEY]: customOptions }); }

let saveTimer = null;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 300); }
async function persist() {
    clearTimeout(saveTimer);
    if (!session) return;
    const key = SESSION_PREFIX + session.videoId;
    if (session.log.length === 0) { await chrome.storage.local.remove(key); }
    else { session.updatedAt = Date.now(); await chrome.storage.local.set({ [key]: session }); }
    if ($('videos-details').open) renderVideoList();
}
async function switchSession(videoId, title) {
    switching = true;
    pending = null;
    closeEditor();
    await persist();
    if (!videoId) session = null;
    else {
        const key = SESSION_PREFIX + videoId;
        const got = await chrome.storage.local.get(key);
        session = got[key] || newSession(videoId, title);
        session.log = (session.log || []).map(ensureEntry);
        if (got[key] && session.log.length) showToast(`この動画の記録 ${session.log.length}件 を読み込みました`);
    }
    switching = false;
    writeGameInfo();
    render();
}

// =============================
// 🔌 YouTube タブとの接続
// =============================
// パネルは YouTube ページ内の iframe なので、つなぐ先は常に「自分が載っているタブ」
async function getOwnTabId() {
    try { const t = await chrome.tabs.getCurrent(); if (t && t.id != null) return t.id; } catch (e) { /* 取れない環境もある */ }
    try { const r = await chrome.runtime.sendMessage({ type: 'whoami' }); return r ? r.tabId : null; } catch (e) { return null; }
}
async function connect() {
    disconnect();
    if (tabId == null) tabId = await getOwnTabId();
    if (tabId == null) { setStatus('YouTube のタブを特定できませんでした。ページを再読み込みしてください', 'warn'); return; }
    setStatus('接続中…');
    let p;
    try { p = chrome.tabs.connect(tabId, { name: 'mpt' }); } catch (e) { scheduleReconnect(); return; }
    port = p;
    p.onMessage.addListener(onContentMessage);
    p.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        if (port !== p) return;
        port = null;
        setStatus('再接続中…', 'warn');
        scheduleReconnect();
    });
    lastKeyConfig = '';
    sendKeyConfig();
}
function disconnect() {
    clearTimeout(reconnectTimer);
    if (port) { const p = port; port = null; try { p.disconnect(); } catch (e) { /* ignore */ } }
}
function scheduleReconnect() { clearTimeout(reconnectTimer); reconnectTimer = setTimeout(connect, 1000); }
function cmd(m) { if (port) { try { port.postMessage(m); } catch (e) { /* ignore */ } } }

let lastKeyConfig = '';
function sendKeyConfig() {
    const keys = { hotkeys: PLAY_TYPES.map(t => t.hotkey), pending: !!pending, enabled: !!settings.hotkeysEnabled };
    const s = JSON.stringify(keys);
    if (s === lastKeyConfig) return;
    lastKeyConfig = s;
    cmd({ cmd: 'config', keys });
}

function onContentMessage(m) {
    if (m.evt === 'tick') onSnap(m.snap);
    else if (m.evt === 'key') { onSnap(m.snap); handleKey(m.code, { ctrl: m.ctrl }, m.snap); }
}
function onSnap(s) {
    lastSnap = s;
    const vid = s && s.videoId ? s.videoId : null;
    if (!switching && vid !== (session ? session.videoId : null)) { switchSession(vid, s && s.title); return; }
    if (session && s && !s.ad) {
        let changed = false;
        if (s.title && session.title !== s.title) { session.title = s.title; changed = true; }
        if (s.duration && Math.abs((session.duration || 0) - s.duration) > 1) { session.duration = s.duration; changed = true; renderTimeline(); }
        if (changed && session.log.length) saveSoon();
    }
    updateLive();
}
// 最後に受け取った時刻から、今の再生位置を推定する（パネル側でボタンを押したとき用）
function liveSnap() {
    if (!lastSnap || !port) return null;
    const s = Object.assign({}, lastSnap);
    if (!s.paused) s.time += (Date.now() - s.at) / 1000 * (s.rate || 1);
    return s;
}
function isLive() { return !!(port && lastSnap && lastSnap.ready && session); }

function setStatus(text, cls) { const el = $('status'); el.textContent = text; el.className = 'status ' + (cls || ''); }
function updateLive() {
    const s = liveSnap();
    // 未接続時の文言は connect / onDisconnect 側で出す
    if (port) {
        if (!s || !s.videoId) setStatus('動画を再生するページ（/watch）を開いてください', 'warn');
        else if (s.ad) setStatus('広告の再生中（記録できません）', 'warn');
        else setStatus('接続中：キーボードでもボタンでも記録できます', 'ok');
    }
    $('video-title').textContent = session ? (session.title || session.videoId) : '';
    $('current-time').textContent = s && s.ready && !s.ad ? formatTime(s.time) : '--:--';
    $('play-pause').textContent = s && s.ready && !s.paused ? '⏸ 停止' : '▶ 再生';
    const live = isLive();
    document.querySelectorAll('.play-btn, .ctl[data-act="seekBy"], #play-pause').forEach(b => { b.disabled = !live; });
    updatePlayhead();
}

// =============================
// 🎬 動画操作
// =============================
function adjTime(t) { return t == null ? null : Math.max(0, t - settings.seekOffset); }
function seekToTime(t, autoplay) {
    if (!isLive()) { showToast('YouTube の動画ページを開いてください'); return; }
    cmd({ cmd: 'seek', t, play: autoplay !== false });
}

// =============================
// 🕒 タイムライン
// =============================
function timelineScale() {
    if (!session) return 0;
    if (session.duration > 0) return session.duration;
    const maxT = session.log.reduce((m, e) => Math.max(m, e.videoTime || 0), 0);
    return maxT > 0 ? maxT * 1.1 : 0;
}
function renderTimeline() {
    const el = $('timeline-marks'), hint = $('timeline-hint');
    const scale = timelineScale();
    const marks = session ? session.log.filter(e => e.videoTime != null) : [];
    renderTimelineLegend();
    if (!scale || marks.length === 0) { el.innerHTML = ''; hint.textContent = marks.length === 0 ? '記録するとここに点が並びます' : ''; return; }
    hint.textContent = `${marks.length}件 / ${formatTime(scale)}`;
    el.innerHTML = marks.map(e => {
        const t = typeDef(e.type);
        const left = Math.min(100, e.videoTime / scale * 100).toFixed(2);
        const dim = logFilter.type !== 'all' && logFilter.type !== e.type;
        const title = `${formatTime(e.videoTime)} ${t.label}${outcomeOf(e) ? ' ' + outcomeOf(e) : ''}`;
        return `<div class="tl-mark ${dim ? 'dim' : ''}" data-act="jump" data-arg="${adjTime(e.videoTime)}" style="left:${left}%; top:${GROUP_LANE[t.group] || 50}%; background:${t.color}" title="${escapeHtml(title)}"></div>`;
    }).join('');
}
function renderTimelineLegend() {
    const counts = {};
    (session ? session.log : []).forEach(e => { counts[e.type] = (counts[e.type] || 0) + 1; });
    $('timeline-legend').innerHTML = PLAY_TYPES.map(t =>
        `<button data-act="toggleTypeFilter" data-arg="${t.key}" class="${logFilter.type === t.key ? 'active' : ''}"><span class="dot" style="background:${t.color}"></span>${escapeHtml(t.label)} <b>${counts[t.key] || 0}</b></button>`
    ).join('');
}
function updatePlayhead() {
    const scale = timelineScale(), ph = $('timeline-playhead'), s = liveSnap();
    ph.style.left = (scale && s && s.ready && !s.ad) ? Math.min(100, s.time / scale * 100) + '%' : '0%';
}
function onTimelineClick(ev) {
    if (ev.target.closest('[data-act]')) return;
    const scale = timelineScale();
    if (!scale || !isLive()) return;
    const rect = ev.currentTarget.getBoundingClientRect();
    cmd({ cmd: 'seek', t: Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width)) * scale });
}

// =============================
// ✍️ 記録（1タップ → 結末チップ → 自動再開）
// =============================
function recordPlay(typeKey, snapAtKey) {
    const t = typeDef(typeKey);
    if (!t) return;
    const s = snapAtKey || liveSnap();
    if (!s || !s.ready || !session || switching) { showToast('YouTube の動画ページを開いてください'); return; }
    if (s.ad) { showToast('広告の再生中は記録できません'); return; }
    const wasPlaying = !s.paused;
    let resume = wasPlaying;
    if (pending) { resume = resume || pending.resume; finishPending(false); }
    if (settings.autoPause && wasPlaying) cmd({ cmd: 'pause' });
    const entry = { id: ++session.counter, type: typeKey, videoTime: s.time, videoId: s.videoId, tags: emptyTagsFor(typeKey), memo: '', createdAt: Date.now() };
    session.log.push(entry);
    if (t.quick && t.quick.length) pending = { id: entry.id, step: 0, resume: settings.autoPause && resume };
    else { pending = null; if (settings.autoPause && resume) cmd({ cmd: 'play' }); }
    render();
    showToast(`${t.emoji} ${t.label} を記録 (${formatTime(entry.videoTime)})`);
}
function pendingEntry() { return pending && session ? session.log.find(e => e.id === pending.id) : null; }
function currentQuickAxis() {
    const e = pendingEntry(); if (!e) return null;
    const k = typeDef(e.type).quick[pending.step];
    return k ? axisDefOf(e.type, k) : null;
}
function quickSelectIndex(i) {
    const e = pendingEntry(), a = currentQuickAxis();
    if (!e || !a) return;
    const o = axisOptions(e.type, a.key)[i];
    if (!o) return;
    e.tags[a.key] = o;
    pending.step += 1;
    if (pending.step >= typeDef(e.type).quick.length) finishPending(true); else render();
}
function quickSkip() {
    const e = pendingEntry(); if (!e) return;
    pending.step += 1;
    if (pending.step >= typeDef(e.type).quick.length) finishPending(true); else render();
}
function quickDetail() { const e = pendingEntry(); if (!e) return; const id = e.id; finishPending(false); openEditor(id); }
function finishPending(resumeVideo) {
    if (!pending) return;
    const p = pending; pending = null;
    if (resumeVideo && p.resume && isLive()) cmd({ cmd: 'play' });
    render();
}
function renderQuickStrip() {
    const el = $('quick-strip');
    const e = pendingEntry(), a = currentQuickAxis();
    if (!e || !a) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    const t = typeDef(e.type);
    const chips = axisOptions(e.type, a.key).map((o, i) =>
        `<button data-act="quick" data-arg="${i}" class="chip">${i < 9 ? `<span class="num">${i + 1}</span>` : ''}${escapeHtml(o)}</button>`
    ).join('');
    el.innerHTML = `
        <div class="quick-head">
            <div><span style="color:${t.color}">${t.emoji} ${escapeHtml(t.label)}</span>
                <span class="time muted">${formatTime(e.videoTime)}</span> — ${escapeHtml(a.label)}は？
                <span class="muted">(${pending.step + 1}/${t.quick.length})</span></div>
            <div class="quick-actions">
                <button data-act="quickDetail" class="btn-sub">詳細…</button>
                <button data-act="quickSkip" class="btn-sub">スキップ ⏎</button>
            </div>
        </div>
        <div class="chips">${chips}</div>
        ${t.hint ? `<p class="hint">${escapeHtml(t.hint)}</p>` : ''}`;
    el.classList.remove('hidden');
}
function renderPlayButtons() {
    $('play-buttons').innerHTML = PLAY_TYPES.map(t =>
        `<button data-act="record" data-arg="${t.key}" class="play-btn" style="background:${t.color}" title="${escapeHtml(t.label)}（${keyLabel(t.hotkey)}キー）">
            <span class="key">${keyLabel(t.hotkey)}</span>
            <span class="count" data-count-for="${t.key}"></span>
            <span class="emoji">${t.emoji}</span>
            <span>${escapeHtml(t.label)}</span>
        </button>`
    ).join('');
    $('hotkey-help').innerHTML = PLAY_TYPES.map(t => `<span><kbd>${keyLabel(t.hotkey)}</kbd> ${escapeHtml(t.label)}</span>`).join('')
        + '<span><kbd>1-9</kbd> 結末</span><span><kbd>Enter</kbd> スキップ</span><span><kbd>Ctrl+Z</kbd> 取消</span>';
}
function updatePlayCounts() {
    const counts = {};
    (session ? session.log : []).forEach(e => { counts[e.type] = (counts[e.type] || 0) + 1; });
    document.querySelectorAll('[data-count-for]').forEach(el => { const n = counts[el.dataset.countFor] || 0; el.textContent = n ? String(n) : ''; });
    $('undo-btn').disabled = !session || session.log.length === 0;
}
function undoLast() {
    if (!session || session.log.length === 0) return;
    const l = session.log.pop();
    if (pending && pending.id === l.id) pending = null;
    render();
    showToast(`取り消し: ${typeDef(l.type).label}`);
}
function deleteEntry(id) {
    session.log = session.log.filter(e => e.id !== id);
    if (pending && pending.id === id) pending = null;
    render();
}

// =============================
// 🏷️ 詳細エディタ
// =============================
function openEditor(id) {
    const e = session && session.log.find(x => x.id === id);
    if (!e) return;
    ensureEntry(e);
    editingId = id; editingType = e.type; editingTags = Object.assign({}, e.tags); customInputAxis = null;
    $('editor-type').innerHTML = PLAY_TYPES.map(t => `<option value="${t.key}" ${t.key === e.type ? 'selected' : ''}>${t.emoji} ${escapeHtml(t.label)}</option>`).join('');
    $('editor-time').textContent = e.videoTime != null ? formatTime(e.videoTime) : '--:--';
    $('editor-memo').value = e.memo || '';
    renderEditorAxes();
    $('editor').classList.remove('hidden');
}
function isEditorOpen() { return !$('editor').classList.contains('hidden'); }
function changeEditorType(k) { if (!typeDef(k) || k === editingType) return; editingType = k; editingTags = emptyTagsFor(k); customInputAxis = null; renderEditorAxes(); }
function renderEditorAxes() {
    const fake = { type: editingType, tags: editingTags };
    $('editor-axes').innerHTML = typeDef(editingType).axes.filter(a => axisApplies(a, fake)).map(a => {
        const cur = editingTags[a.key] || null;
        const opts = axisOptions(editingType, a.key).map((o, i) =>
            `<button data-act="axisOpt" data-arg="${a.key}|${i}" class="opt ${cur === o ? 'on' : ''}">${escapeHtml(o)}</button>`).join('');
        const custom = customInputAxis === a.key
            ? `<div class="custom-input"><input type="text" id="custom-input" placeholder="追加する選択肢"><button data-act="customAdd" data-arg="${a.key}" class="btn-sub">追加</button></div>` : '';
        return `<div class="axis">
            <div class="axis-head">
                <span class="axis-label">${escapeHtml(a.label)}</span>
                <span class="axis-tools">
                    ${cur ? `<button data-act="axisOpt" data-arg="${a.key}|-1">クリア</button>` : ''}
                    <button data-act="customOpen" data-arg="${a.key}">＋選択肢を追加</button>
                </span>
            </div>
            <div class="opts">${opts}</div>${custom}
        </div>`;
    }).join('');
    if (customInputAxis) { const inp = $('custom-input'); if (inp) inp.focus(); }
}
function selectAxisOption(arg) {
    const [axisKey, idxStr] = arg.split('|'), idx = parseInt(idxStr, 10);
    if (idx < 0) editingTags[axisKey] = null;
    else { const o = axisOptions(editingType, axisKey)[idx]; editingTags[axisKey] = editingTags[axisKey] === o ? null : o; }
    renderEditorAxes();
}
function addCustomOption(axisKey) {
    const inp = $('custom-input');
    const v = ((inp && inp.value) || '').trim().replace(/[<>"|]/g, '');
    if (!v) return;
    const k = `${editingType}.${axisKey}`;
    if (!customOptions[k]) customOptions[k] = [];
    if (!axisOptions(editingType, axisKey).includes(v)) customOptions[k].push(v);
    saveCustom();
    editingTags[axisKey] = v;
    customInputAxis = null;
    renderEditorAxes();
}
function setEditorTimeToCurrent() {
    const s = liveSnap();
    if (!s || !s.ready || s.ad) { showToast('動画の時間を取得できません'); return; }
    const e = session.log.find(x => x.id === editingId);
    if (!e) return;
    e.videoTime = s.time; e.videoId = s.videoId;
    $('editor-time').textContent = formatTime(e.videoTime);
}
function nextUntagged(fromId) {
    const sorted = [...session.log].sort(byTime);
    const idx = sorted.findIndex(x => x.id === fromId);
    return sorted.slice(idx + 1).find(isUntagged) || sorted.slice(0, Math.max(0, idx)).find(isUntagged) || null;
}
function saveEditor(gotoNext) {
    const e = session && session.log.find(x => x.id === editingId);
    if (e) { e.type = editingType; e.tags = Object.assign(emptyTagsFor(editingType), editingTags); e.memo = $('editor-memo').value.trim(); }
    const savedId = editingId;
    closeEditor();
    render();
    if (!gotoNext) { showToast('保存しました'); return; }
    const next = nextUntagged(savedId);
    if (!next) { showToast('未タグのプレーはもうありません 🎉'); return; }
    if (next.videoTime != null) seekToTime(adjTime(next.videoTime), false);
    openEditor(next.id);
}
function closeEditor() { $('editor').classList.add('hidden'); editingId = null; editingTags = {}; editingType = null; customInputAxis = null; }

// =============================
// 📝 プレーログ
// =============================
function passesLogFilter(e) {
    if (logFilter.type !== 'all' && e.type !== logFilter.type) return false;
    if (logFilter.untagged && !isUntagged(e)) return false;
    return true;
}
function filteredSorted() { const rows = (session ? session.log : []).filter(passesLogFilter).sort(byTime); return logFilter.order === 'desc' ? rows.reverse() : rows; }
function renderLog() {
    const el = $('play-log'), total = session ? session.log.length : 0, rows = filteredSorted();
    const isFiltered = logFilter.type !== 'all' || logFilter.untagged;
    $('log-count').textContent = total === 0 ? '' : (isFiltered ? `(${rows.length}/${total}件)` : `(${total}件)`);
    if (total === 0) { el.innerHTML = '<p class="empty">まだ記録がありません。上のボタンかキーでプレーを記録してください</p>'; return; }
    if (rows.length === 0) { el.innerHTML = '<p class="empty">条件に合う記録がありません</p>'; return; }
    el.innerHTML = rows.slice(0, 200).map(e => {
        const t = typeDef(e.type), jt = adjTime(e.videoTime), o = outcomeOf(e);
        const outcome = o ? `<span class="tag ${isGood(e) ? 'tag-good' : isTO(e) ? 'tag-bad' : 'tag-neutral'}">${escapeHtml(o)}</span>` : '';
        const others = t.axes.filter(a => a.key !== 'outcome' && e.tags[a.key]).map(a => `<span class="tag">${escapeHtml(e.tags[a.key])}</span>`).join('');
        const memo = e.memo ? `<span class="memo-text">${escapeHtml(e.memo)}</span>` : '';
        const untagged = isUntagged(e);
        return `<div class="log-row ${pending && pending.id === e.id ? 'pending' : ''}">
            <button data-act="jump" data-arg="${jt}" class="jump" title="${settings.seekOffset > 0 ? `記録の${settings.seekOffset}秒手前にジャンプ` : 'この瞬間にジャンプ'}">▶ ${formatTime(jt)}</button>
            <span class="tag tag-type" style="background:${t.color}">${t.emoji} ${escapeHtml(t.label)}</span>
            ${outcome}${others}${memo}
            <button data-act="edit" data-arg="${e.id}" class="edit ${untagged ? '' : 'tagged'}">${untagged ? '＋タグ' : '✎ 編集'}</button>
        </div>`;
    }).join('');
}
async function copyLinks() {
    const rows = filteredSorted().filter(e => e.videoTime != null);
    const lines = rows.map(e => {
        const t = typeDef(e.type), jt = adjTime(e.videoTime), vid = e.videoId || session.videoId;
        return `${formatTime(jt)} ${t.label}${outcomeOf(e) ? ' ' + outcomeOf(e) : ''} https://youtu.be/${vid}?t=${Math.floor(jt)}`;
    });
    if (!lines.length) { showToast('コピーできるプレーがありません'); return; }
    try { await navigator.clipboard.writeText(lines.join('\n')); showToast(`${lines.length}件のリンクをコピーしました`); }
    catch (e) { showToast('コピーできませんでした'); }
}

// =============================
// 📊 集計
// =============================
function groupTouches(log) {
    const on = log.filter(e => ON_BALL.has(e.type)).sort(byTime);
    const groups = [];
    let cur = null, lastT = null, closed = true;
    on.forEach(e => {
        const t = e.videoTime;
        const gap = (t == null || lastT == null) ? Infinity : t - lastT;
        if (closed || gap > settings.touchGap) { cur = []; groups.push(cur); }
        cur.push(e);
        lastT = t;
        closed = TOUCH_END.has(e.type) || isTO(e);
    });
    return groups;
}
function computeSummary(log) {
    const s = { plays: log.length, p2m: 0, p2a: 0, p3m: 0, p3a: 0, ftm: 0, fta: 0, shotsNoResult: 0, passes: 0, ast: 0, hockey: 0, drives: 0, drivesGood: 0, handle: 0, to: 0, oreb: 0, dreb: 0, reb: 0, offball: 0, offballGood: 0, def: 0, defGood: 0, endShot: 0, endPass: 0, endTO: 0, endKeep: 0, touches: 0 };
    log.forEach(e => {
        const o = outcomeOf(e);
        switch (e.type) {
            case 'shot':
                if (!o) { s.shotsNoResult++; break; }
                if (o.startsWith('2P')) { s.p2a++; if (o === '2P成功') s.p2m++; }
                else if (o.startsWith('3P')) { s.p3a++; if (o === '3P成功') s.p3m++; }
                else if (o.startsWith('FT')) { s.fta++; if (o === 'FT成功') s.ftm++; }
                break;
            case 'pass': s.passes++; if (o === 'アシスト') s.ast++; if (o === 'ホッケーアシスト') s.hockey++; break;
            case 'drive': s.drives++; if (isGood(e)) s.drivesGood++; break;
            case 'handle': s.handle++; break;
            case 'reb': s.reb++; if (e.tags.kind === 'オフェンス') s.oreb++; else if (e.tags.kind === 'ディフェンス') s.dreb++; break;
            case 'offball': s.offball++; if (isGood(e)) s.offballGood++; break;
            case 'def': s.def++; if (isGood(e)) s.defGood++; break;
        }
        if (isTO(e)) s.to++;
    });
    s.fgm = s.p2m + s.p3m; s.fga = s.p2a + s.p3a;
    s.pts = s.p2m * 2 + s.p3m * 3 + s.ftm;
    const touches = groupTouches(log);
    s.touches = touches.length;
    touches.forEach(g => {
        const last = g[g.length - 1];
        if (isTO(last)) s.endTO++;
        else if (last.type === 'shot') s.endShot++;
        else if (last.type === 'pass') s.endPass++;
        else s.endKeep++;
    });
    return s;
}
function tile(label, value, sub, color) {
    return `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value" style="color:${color || '#1e293b'}">${value}</div>${sub ? `<div class="tile-sub">${sub}</div>` : ''}</div>`;
}
function renderSummary() {
    const s = computeSummary(session ? session.log : []);
    const ppt = s.touches > 0 ? (s.pts / s.touches).toFixed(2) : '-';
    $('summary-tiles').innerHTML = [
        tile('🤲 タッチ', s.touches, `1タッチあたり ${ppt} 点`),
        tile('🏀 PTS', s.pts, `FG ${s.fgm}/${s.fga} (${pct(s.fgm, s.fga)}) ・ 3P ${s.p3m}/${s.p3a} ・ FT ${s.ftm}/${s.fta}${s.shotsNoResult ? ` ・ 結果未入力 ${s.shotsNoResult}` : ''}`, '#3b82f6'),
        tile('🎯 AST', s.ast, `ホッケー ${s.hockey} ・ パス ${s.passes}本`, '#22c55e'),
        tile('🚀 ドライブ', s.drives, `成功率 ${pct(s.drivesGood, s.drives)}`, '#EA580C'),
        tile('❌ TO', s.to, s.touches > 0 ? `タッチあたり ${pct(s.to, s.touches)}` : '', '#ef4444'),
        tile('🙌 REB', s.reb, `OR ${s.oreb} ・ DR ${s.dreb}`, '#f59e0b'),
        tile('🏃 オフボール', s.offball, `効果あり ${pct(s.offballGood, s.offball)}`, '#14b8a6'),
        tile('🛡️ DEF', s.def, `成功率 ${pct(s.defGood, s.def)}`, '#334155')
    ].join('');
    const tb = $('touch-breakdown');
    if (s.touches === 0) { tb.innerHTML = '<p class="empty">ボール保持プレー（シュート・パス・ドライブ・キープ・TO）を記録すると集計されます</p>'; return; }
    const segs = [
        { l: 'シュート', n: s.endShot, c: '#3b82f6' }, { l: 'パス', n: s.endPass, c: '#22c55e' },
        { l: 'TO', n: s.endTO, c: '#ef4444' }, { l: 'キープのみ', n: s.endKeep, c: '#8b5cf6' }
    ].filter(x => x.n > 0);
    tb.innerHTML = `<div class="bar">${segs.map(x => `<div style="width:${(x.n / s.touches * 100).toFixed(1)}%; background:${x.c}" title="${x.l} ${x.n}"></div>`).join('')}</div>
        <div class="bar-legend">${segs.map(x => `<span><span class="dot" style="background:${x.c}"></span> ${x.l} <b>${x.n}</b> <span class="muted">(${pct(x.n, s.touches)})</span></span>`).join('')}</div>`;
}

// =============================
// 🧾 試合情報・設定・記録した動画
// =============================
function writeGameInfo() {
    const gi = (session && session.gameInfo) || {};
    $('game-opponent').value = gi.opponent || '';
    $('game-event').value = gi.event || '';
    $('game-date').value = gi.date || '';
    document.querySelectorAll('[data-field]').forEach(el => { el.disabled = !session; });
}
function applySettingsToUI() {
    $('my-name').value = settings.myName || '';
    $('auto-pause').checked = !!settings.autoPause;
    $('seek-offset').value = settings.seekOffset;
    $('touch-gap').value = settings.touchGap;
    $('hotkeys-enabled').checked = !!settings.hotkeysEnabled;
}
async function renderVideoList() {
    const all = await chrome.storage.local.get(null);
    const list = Object.keys(all).filter(k => k.startsWith(SESSION_PREFIX)).map(k => all[k]).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const el = $('video-list');
    if (list.length === 0) { el.innerHTML = '<p class="empty">まだ記録した動画はありません</p>'; return; }
    el.innerHTML = list.map(v => {
        const s = computeSummary((v.log || []).map(ensureEntry));
        const gi = v.gameInfo || {};
        const meta = [gi.date, gi.opponent ? `vs ${gi.opponent}` : ''].filter(Boolean).join(' ');
        const cur = session && session.videoId === v.videoId;
        return `<div class="video-row ${cur ? 'current' : ''}">
            <div class="info">
                <div class="t" title="${escapeHtml(v.title || v.videoId)}">${escapeHtml(v.title || v.videoId)}</div>
                <div class="s">${escapeHtml(meta)}${meta ? ' ・ ' : ''}${s.plays}プレー ・ ${s.pts}点 ・ AST ${s.ast} ・ TO ${s.to}</div>
            </div>
            ${cur ? '' : `<button data-act="openVideo" data-arg="${escapeHtml(v.videoId)}" class="btn-sub">開く</button>`}
            <button data-act="deleteVideo" data-arg="${escapeHtml(v.videoId)}" class="btn-danger">削除</button>
        </div>`;
    }).join('');
}
function openVideo(videoId) {
    if (tabId == null) return;
    chrome.tabs.update(tabId, { url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}` });
}
async function deleteVideo(videoId, btn) {
    if (!confirmTwice(btn)) return;
    if (session && session.videoId === videoId) { session.log = []; session.counter = 0; pending = null; render(); }
    await chrome.storage.local.remove(SESSION_PREFIX + videoId);
    renderVideoList();
    showToast('削除しました');
}
function resetSession(btn) {
    if (!session || session.log.length === 0) { showToast('記録がありません'); return; }
    if (!confirmTwice(btn)) return;
    session.log = []; session.counter = 0; pending = null;
    render();
    showToast('この動画の記録をリセットしました');
}
// confirm() に頼らず「もう一度押すと実行」にする（ページ内に埋め込んだパネルではダイアログが使いにくいため）
function confirmTwice(btn) {
    if (btn.classList.contains('armed')) { btn.classList.remove('armed'); btn.textContent = btn.dataset.label; return true; }
    btn.dataset.label = btn.textContent;
    btn.classList.add('armed');
    btn.textContent = 'もう一度押すと実行';
    setTimeout(() => { if (btn.classList.contains('armed')) { btn.classList.remove('armed'); btn.textContent = btn.dataset.label; } }, 3000);
    return false;
}

// =============================
// 📥 CSV
// =============================
function exportCSV() {
    if (!session || session.log.length === 0) { showToast('記録がありません'); return; }
    const gi = session.gameInfo || {}, s = computeSummary(session.log);
    const esc = v => { const str = String(v == null ? '' : v); return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str; };
    let csv = '=== 試合情報 ===\n';
    csv += `日付,${esc(gi.date)}\n選手,${esc(settings.myName)}\n相手,${esc(gi.opponent)}\n大会・会場,${esc(gi.event)}\n動画,${esc(session.title)}\n動画URL,https://youtu.be/${session.videoId}\n\n`;
    csv += '=== サマリー ===\n';
    [['タッチ', s.touches], ['PTS', s.pts], ['FG成功', s.fgm], ['FG試投', s.fga], ['2P成功', s.p2m], ['2P試投', s.p2a], ['3P成功', s.p3m], ['3P試投', s.p3a], ['FT成功', s.ftm], ['FT試投', s.fta],
     ['AST', s.ast], ['ホッケーAST', s.hockey], ['パス本数', s.passes], ['ドライブ', s.drives], ['ドライブ成功', s.drivesGood], ['TO', s.to], ['OR', s.oreb], ['DR', s.dreb],
     ['オフボール', s.offball], ['オフボール効果あり', s.offballGood], ['DEF', s.def], ['DEF成功', s.defGood],
     ['タッチ終了:シュート', s.endShot], ['タッチ終了:パス', s.endPass], ['タッチ終了:TO', s.endTO], ['タッチ終了:キープのみ', s.endKeep]
    ].forEach(r => { csv += `${esc(r[0])},${esc(r[1])}\n`; });
    csv += '\n=== プレーログ ===\n';
    csv += ['動画時間', 'プレー', '結末', '種類', 'その他タグ', 'メモ', '動画URL(頭出し)'].map(esc).join(',') + '\n';
    [...session.log].sort(byTime).forEach(e => {
        const t = typeDef(e.type), jt = adjTime(e.videoTime), vid = e.videoId || session.videoId;
        const url = (vid && jt != null) ? `https://youtu.be/${vid}?t=${Math.floor(jt)}` : '';
        const others = t.axes.filter(a => a.key !== 'outcome' && a.key !== 'kind' && e.tags[a.key]).map(a => `${a.label}=${e.tags[a.key]}`).join(' / ');
        csv += [jt != null ? formatTime(jt) : '-', t.label, e.tags.outcome || '', e.tags.kind || '', others, e.memo || '', url].map(esc).join(',') + '\n';
    });
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `my_play_${gi.date || today()}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast('CSVをダウンロードしました');
}

// =============================
// ⌨️ キー操作（YouTube 側から転送されたキーと、パネル上で押したキーの両方をここで処理）
// =============================
function handleKey(code, mods, snapAtKey) {
    if (code === 'Escape') { if (isEditorOpen()) closeEditor(); else if (pending) finishPending(true); return true; }
    if (isEditorOpen()) return false;
    if (mods.ctrl) { if (code === 'KeyZ') { undoLast(); return true; } return false; }
    if (pending) {
        const m = code.match(/^Digit([1-9])$/);
        if (m) { quickSelectIndex(parseInt(m[1], 10) - 1); return true; }
        if (code === 'Enter') { quickSkip(); return true; }
    }
    const t = PLAY_TYPES.find(x => x.hotkey === code);
    if (t && !mods.shift) { recordPlay(t.key, snapAtKey); return true; }
    return false;
}
function onPanelKeyDown(e) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
        if (e.code === 'Enter' && e.target.id === 'custom-input') { e.preventDefault(); addCustomOption(customInputAxis); }
        return;
    }
    if (e.metaKey || e.altKey) return;
    if (!isEditorOpen() && !e.ctrlKey) {
        if (e.code === 'Space') { e.preventDefault(); cmd({ cmd: 'toggle' }); return; }
        if (e.code === 'ArrowLeft') { e.preventDefault(); cmd({ cmd: 'seekBy', d: -5 }); return; }
        if (e.code === 'ArrowRight') { e.preventDefault(); cmd({ cmd: 'seekBy', d: 5 }); return; }
    }
    if (handleKey(e.code, { ctrl: e.ctrlKey, shift: e.shiftKey }, null)) e.preventDefault();
}

// =============================
// 🖱️ クリック（拡張機能のページはインラインの onclick が使えないので data-act で振り分ける）
// =============================
const ACTIONS = {
    record: k => recordPlay(k),
    quick: i => quickSelectIndex(parseInt(i, 10)),
    quickSkip, quickDetail,
    toggle: () => cmd({ cmd: 'toggle' }),
    seekBy: d => cmd({ cmd: 'seekBy', d: parseFloat(d) }),
    undo: undoLast,
    jump: t => seekToTime(parseFloat(t)),
    edit: id => openEditor(parseInt(id, 10)),
    toggleTypeFilter: k => { logFilter.type = logFilter.type === k ? 'all' : k; $('filter-type').value = logFilter.type; renderLog(); renderTimeline(); },
    axisOpt: selectAxisOption,
    customOpen: k => { customInputAxis = k; renderEditorAxes(); },
    customAdd: k => addCustomOption(k),
    editorSetTime: setEditorTimeToCurrent,
    editorDelete: (_, btn) => { if (!confirmTwice(btn)) return; const id = editingId; closeEditor(); deleteEntry(id); showToast('削除しました'); },
    closeEditor,
    saveEditor: () => saveEditor(false),
    saveEditorNext: () => saveEditor(true),
    copyLinks, exportCSV,
    resetSession: (_, btn) => resetSession(btn),
    openVideo, deleteVideo: (id, btn) => deleteVideo(id, btn),
    closePanel: async () => { await persist(); cmd({ cmd: 'closeEmbed' }); }
};

// =============================
// 🖼️ 描画・初期化
// =============================
function render() {
    renderQuickStrip(); renderLog(); renderTimeline(); renderSummary();
    updatePlayCounts(); updateLive(); sendKeyConfig();
    if (session) saveSoon();
}
function showToast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(showToast._t); showToast._t = setTimeout(() => t.classList.remove('show'), 2000); }

function bindUI() {
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b || b.disabled) return;
        const fn = ACTIONS[b.dataset.act];
        if (fn) fn(b.dataset.arg, b, e);
    });
    document.addEventListener('keydown', onPanelKeyDown);
    $('timeline').addEventListener('click', onTimelineClick);
    $('editor').addEventListener('click', e => { if (e.target.id === 'editor') closeEditor(); });
    $('editor-type').addEventListener('change', e => changeEditorType(e.target.value));

    $('filter-type').innerHTML = '<option value="all">種類: すべて</option>' + PLAY_TYPES.map(t => `<option value="${t.key}">${t.emoji} ${escapeHtml(t.label)}</option>`).join('');
    $('filter-type').addEventListener('change', e => { logFilter.type = e.target.value; renderLog(); renderTimeline(); });
    $('filter-untagged').addEventListener('change', e => { logFilter.untagged = e.target.checked; renderLog(); });
    $('filter-order').addEventListener('change', e => { logFilter.order = e.target.value; renderLog(); });

    document.querySelectorAll('[data-field]').forEach(el => el.addEventListener('input', () => {
        if (!session) return;
        session.gameInfo = Object.assign(session.gameInfo || {}, { [el.dataset.field]: el.value.trim() });
        saveSoon();
    }));
    $('my-name').addEventListener('input', e => { settings.myName = e.target.value.trim(); savePrefs(); });
    $('auto-pause').addEventListener('change', e => { settings.autoPause = e.target.checked; savePrefs(); });
    $('seek-offset').addEventListener('change', e => { settings.seekOffset = Math.min(30, Math.max(0, parseInt(e.target.value, 10) || 0)); savePrefs(); render(); });
    $('touch-gap').addEventListener('change', e => { settings.touchGap = Math.min(30, Math.max(1, parseInt(e.target.value, 10) || 8)); savePrefs(); render(); });
    $('hotkeys-enabled').addEventListener('change', e => { settings.hotkeysEnabled = e.target.checked; savePrefs(); sendKeyConfig(); });
    $('videos-details').addEventListener('toggle', e => { if (e.target.open) renderVideoList(); });

    window.addEventListener('pagehide', () => { persist(); });
    setInterval(updateLive, 250);
}

(async () => {
    await loadPrefs();
    renderPlayButtons();
    applySettingsToUI();
    bindUI();
    writeGameInfo();
    render();
    connect();
})();
