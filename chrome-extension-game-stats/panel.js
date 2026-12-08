// =============================
// ⌨️ ホットキー（動画スタッツトラッカーと同じ配置。選手を選んでいる間だけ有効）
// =============================
const HOTKEYS = { Digit2: 'p2m', Digit3: 'p3m', Digit1: 'ftm', KeyO: 'orb', KeyD: 'drb', KeyA: 'ast', KeyF: 'pf', KeyS: 'stl', KeyB: 'blk', KeyT: 'to' };
const SHIFT_HOTKEYS = { Digit2: 'p2a', Digit3: 'p3a', Digit1: 'fta' };

// =============================
// 🗂️ 状態
// 記録は動画IDごとの「セッション」として chrome.storage.local に自動保存する（キー: gst_s_<videoId>）
// スタッツは history（記録ログ）から毎回計算する。選手の stats を直接は持たない
// =============================
const SETTINGS_KEY = 'gst_settings';
const TEAM_A_KEY = 'gst_team_a';     // 次の動画に引き継ぐ味方チームの名簿
const settings = { seekOffset: 3, hotkeysEnabled: true };
let savedTeamA = null;
let session = null;
let switching = false;
let selected = null;                 // { team, playerId }
let boxTeam = 'A', rosterTeam = 'A', editingId = null, editingTime = null;

// YouTube タブとの接続
let port = null, tabId = null, lastSnap = null, reconnectTimer = null;

const $ = id => document.getElementById(id);
let idSeq = 0;
function newId(prefix) { return `${prefix}-${Date.now().toString(36)}-${(idSeq++).toString(36)}`; }
function makePlayer(team, name, number, onCourt) { return { id: newId(team), name: name || '', number: number || '', isOnCourt: !!onCourt, minIv: [] }; }
function defaultPlayers(team) {
    const names = team === 'A' ? ['PG #1', 'SG #2', 'SF #3', 'PF #4', 'C #5'] : ['相手 #1', '相手 #2', '相手 #3', '相手 #4', '相手 #5'];
    return names.map(n => makePlayer(team, n, '', true));
}
function newSession(videoId, title) {
    const teamA = savedTeamA && savedTeamA.players && savedTeamA.players.length
        ? { name: savedTeamA.name || '味方チーム', players: savedTeamA.players.map((m, i) => makePlayer('A', m.name, m.number, i < 5)) }
        : { name: '味方チーム', players: defaultPlayers('A') };
    return {
        videoId, title: title || '', duration: 0, updatedAt: Date.now(), touched: false,
        gameInfo: { event: '', date: today(), time: '' },
        teams: { A: teamA, B: { name: '相手チーム', players: defaultPlayers('B') } },
        history: [], counter: 0,
        recordMode: 'simple', currentQuarter: 'Q1', quarters: ['Q1', 'Q2', 'Q3', 'Q4'],
        clockRunning: false
    };
}
function findPlayer(team, id) { return session ? session.teams[team].players.find(p => p.id === id) : null; }
function selectedPlayer() {
    if (!selected || !session) return null;
    const p = findPlayer(selected.team, selected.playerId);
    return p && p.isOnCourt ? { team: selected.team, player: p } : null;
}

async function loadPrefs() {
    const got = await chrome.storage.local.get([SETTINGS_KEY, TEAM_A_KEY]);
    Object.assign(settings, got[SETTINGS_KEY] || {});
    savedTeamA = got[TEAM_A_KEY] || null;
}
function savePrefs() { chrome.storage.local.set({ [SETTINGS_KEY]: settings }); }
function rememberTeamA() {
    const t = session.teams.A;
    savedTeamA = { name: t.name, players: t.players.filter(p => (p.name || '').trim()).map(p => ({ name: p.name, number: p.number })) };
    chrome.storage.local.set({ [TEAM_A_KEY]: savedTeamA });
}

// 再生中は出場時間の更新で頻繁に呼ばれるので、間引いて保存する
let saveTimer = null;
function saveSoon() { if (!saveTimer) saveTimer = setTimeout(persist, 500); }
async function persist() {
    clearTimeout(saveTimer); saveTimer = null;
    if (!session) return;
    const key = SESSION_PREFIX + session.videoId;
    if (!session.touched && session.history.length === 0) await chrome.storage.local.remove(key);
    else { session.updatedAt = Date.now(); await chrome.storage.local.set({ [key]: session }); }
}
async function switchSession(videoId, title) {
    switching = true;
    selected = null;
    closeEditor();
    await persist();
    if (!videoId) session = null;
    else {
        const key = SESSION_PREFIX + videoId;
        const got = await chrome.storage.local.get(key);
        session = got[key] || newSession(videoId, title);
        if (got[key] && session.history.length) showToast(`この動画の記録 ${session.history.length}件 を読み込みました`);
    }
    switching = false;
    writeGameInfo();
    if ($('roster-details').open) renderRoster();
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
    try { p = chrome.tabs.connect(tabId, { name: 'gst' }); } catch (e) { scheduleReconnect(); return; }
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
    const sel = !!selectedPlayer();
    const keys = {
        enabled: !!settings.hotkeysEnabled,
        plain: sel ? [...Object.keys(HOTKEYS), 'Escape'] : [],
        shift: sel ? Object.keys(SHIFT_HOTKEYS) : [],
        ctrl: ['KeyZ']
    };
    const s = JSON.stringify(keys);
    if (s === lastKeyConfig) return;
    lastKeyConfig = s;
    cmd({ cmd: 'config', keys });
}

function onContentMessage(m) {
    if (m.evt === 'tick') onSnap(m.snap);
    else if (m.evt === 'key') { onSnap(m.snap); handleKey(m.code, { ctrl: m.ctrl, shift: m.shift }, m.snap); }
}
function onSnap(s) {
    const prev = lastSnap;
    lastSnap = s;
    const vid = s && s.videoId ? s.videoId : null;
    if (!switching && vid !== (session ? session.videoId : null)) { switchSession(vid, s && s.title); return; }
    if (session && s && !s.ad) {
        let changed = false;
        if (s.title && session.title !== s.title) { session.title = s.title; changed = true; }
        if (s.duration && Math.abs((session.duration || 0) - s.duration) > 1) { session.duration = s.duration; changed = true; }
        if (changed && (session.touched || session.history.length)) saveSoon();
    }
    accrueMinutes(prev, s);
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

// 出場時間：計測中に「普通に再生された」区間だけをコート上の選手に足す。
// シーク（大きな飛び）や一時停止中は数えず、見直しで同じ区間を再生しても二重には数えない
function accrueMinutes(prev, s) {
    if (!session || !session.clockRunning || !prev || !s) return;
    if (prev.videoId !== session.videoId || s.videoId !== session.videoId) return;
    if (prev.ad || s.ad || prev.paused || s.paused) return;
    const a = prev.time, b = s.time;
    if (!(b > a) || b - a > 2 * Math.max(1, s.rate || 1)) return;
    ['A', 'B'].forEach(team => session.teams[team].players.forEach(p => {
        if (!p.isOnCourt) return;
        const iv = p.minIv || (p.minIv = []);
        const last = iv[iv.length - 1];
        if (last && a >= last[0] && a <= last[1] + 0.05) last[1] = Math.max(last[1], b);
        else p.minIv = mergeIntervals([...iv, [a, b]]);
    }));
    saveSoon();
}

function setStatus(text, cls) { const el = $('status'); el.textContent = text; el.className = 'status ' + (cls || ''); }
function updateLive() {
    const s = liveSnap();
    // 未接続時の文言は connect / onDisconnect 側で出す
    if (port) {
        if (!s || !s.videoId) setStatus('動画を再生するページ（/watch）を開いてください', 'warn');
        else if (s.ad) setStatus('広告の再生中（記録できません）', 'warn');
        else setStatus('接続中：選手を選んでスタッツを記録できます', 'ok');
    }
    $('video-title').textContent = session ? (session.title || session.videoId) : '';
    $('current-time').textContent = s && s.ready && !s.ad ? formatTime(s.time) : '--:--';
    $('play-pause').textContent = s && s.ready && !s.paused ? '⏸ 停止' : '▶ 再生';
    const live = isLive();
    document.querySelectorAll('.ctl[data-act="seekBy"], #play-pause').forEach(b => { b.disabled = !live; });
    const clock = $('clock-btn');
    clock.disabled = !session;
    clock.classList.toggle('on', !!(session && session.clockRunning));
    clock.textContent = session && session.clockRunning
        ? `⏱ 出場時間を計測中${s && !s.paused ? '' : '（動画停止中）'}：押すと止める`
        : '⏱ 出場時間の計測：停止中（押すと開始）';
}

// =============================
// ✍️ 記録
// =============================
function selectPlayer(arg) {
    const [team, id] = arg.split('|');
    const p = findPlayer(team, id);
    if (!p) return;
    if (!p.isOnCourt) { showToast('ベンチの選手です（⇅ で出場にできます）'); return; }
    selected = selected && selected.playerId === id ? null : { team, playerId: id };
    render();
}
function deselect() { selected = null; render(); }
function toggleCourt(arg) {
    const [team, id] = arg.split('|');
    const p = findPlayer(team, id);
    if (!p) return;
    p.isOnCourt = !p.isOnCourt;
    if (!p.isOnCourt && selected && selected.playerId === id) selected = null;
    session.touched = true;
    if ($('roster-details').open && rosterTeam === team) renderRoster();
    render();
    showToast(`${playerLabel(p)} を${p.isOnCourt ? '出場' : 'ベンチ'}にしました`);
}
function addStat(statKey, snapAtKey) {
    const sel = selectedPlayer();
    if (!sel) { showToast('先に選手を選んでください'); return; }
    const s = snapAtKey || liveSnap();
    if (!s || !s.ready || switching || !session) { showToast('YouTube の動画ページを開いてください'); return; }
    if (s.ad) { showToast('広告の再生中は記録できません'); return; }
    session.history.push({
        id: ++session.counter, team: sel.team, playerId: sel.player.id, statKey,
        quarter: session.recordMode === 'quarter' ? session.currentQuarter : null,
        videoTime: s.time, createdAt: Date.now()
    });
    const btn = document.querySelector(`.stat[data-arg="${statKey}"]`);
    if (btn) { btn.classList.remove('flash'); void btn.offsetWidth; btn.classList.add('flash'); }
    render();
    showToast(`${playerLabel(sel.player)}：${STAT_LABELS[statKey]}（${formatTime(s.time)}）`);
}
function undoLast() {
    if (!session || session.history.length === 0) return;
    const h = session.history.pop();
    const p = findPlayer(h.team, h.playerId);
    render();
    showToast(`取り消し: ${p ? playerLabel(p) : ''} ${STAT_LABELS[h.statKey]}`);
}
function seekToTime(t) {
    if (!isLive()) { showToast('YouTube の動画ページを開いてください'); return; }
    cmd({ cmd: 'seek', t: Math.max(0, t - settings.seekOffset), play: true });
}

// =============================
// 🏀 クォーター
// =============================
function setQuarterMode(on) {
    if (!session) return;
    session.recordMode = on ? 'quarter' : 'simple';
    session.touched = true;
    render();
}
function setQuarter(q) { session.currentQuarter = q; render(); }
function addOvertime() {
    const n = session.quarters.filter(q => q.startsWith('OT')).length + 1;
    session.quarters.push(`OT${n}`);
    session.currentQuarter = `OT${n}`;
    render();
}

// =============================
// 🖼️ 描画
// =============================
function renderHeader() {
    const has = !!session;
    const map = has ? statsByPlayer(session, 'total') : null;
    ['A', 'B'].forEach(t => {
        $(`score-name-${t}`).textContent = has ? session.teams[t].name : '';
        $(`score-${t}`).textContent = has ? teamScore(session, t, 'total', map) : '';
    });
    const ql = $('quarter-line');
    if (has && session.recordMode === 'quarter') {
        const q = session.currentQuarter, qm = statsByPlayer(session, q);
        ql.innerHTML = `${escapeHtml(q)}：<b>${teamScore(session, 'A', q, qm)} - ${teamScore(session, 'B', q, qm)}</b>`;
        ql.classList.remove('hidden');
    } else ql.classList.add('hidden');
}
function renderPlayers() {
    const map = session ? statsByPlayer(session, 'total') : null;
    ['A', 'B'].forEach(team => {
        const head = $(`team-head-${team}`), list = $(`players-${team}`);
        if (!session) { head.innerHTML = ''; list.innerHTML = ''; return; }
        const t = session.teams[team];
        head.innerHTML = `<span>${escapeHtml(t.name)}</span><span class="muted">${t.players.filter(p => p.isOnCourt).length}人</span>`;
        list.innerHTML = t.players.map(p => {
            const isSel = selected && selected.team === team && selected.playerId === p.id;
            return `<div class="player ${team} ${p.isOnCourt ? '' : 'bench'} ${isSel ? 'selected' : ''}">
                <button class="player-main" data-act="select" data-arg="${team}|${p.id}">
                    <span class="player-num">${escapeHtml(p.number || '')}</span>
                    <span class="player-name">${escapeHtml(p.name || '（名前なし）')}</span>
                    <span class="player-pts">${calcPTS(map.get(p.id))}</span>
                </button>
                <button class="player-sub" data-act="sub" data-arg="${team}|${p.id}" title="${p.isOnCourt ? 'ベンチへ' : '出場させる'}">⇅</button>
            </div>`;
        }).join('');
    });
    if (!session) $('players-A').innerHTML = '<p class="empty">YouTube の動画を開くと表示されます</p>';
}
function renderPad() {
    const sel = selectedPlayer();
    const label = $('selected-label');
    if (sel) {
        label.innerHTML = `<span class="team-${sel.team}">●</span> ${escapeHtml(playerLabel(sel.player))} <span class="muted">（${escapeHtml(session.teams[sel.team].name)}）</span>`;
    } else label.textContent = '選手を選んでください';
    document.querySelectorAll('.stat').forEach(b => { b.disabled = !sel; });
    $('deselect-btn').disabled = !sel;
    $('undo-btn').disabled = !session || session.history.length === 0;
}
function renderQuarter() {
    const on = !!(session && session.recordMode === 'quarter');
    $('quarter-mode').checked = on;
    $('quarter-mode').disabled = !session;
    const tabs = $('quarter-tabs');
    tabs.classList.toggle('hidden', !on);
    if (!on) return;
    tabs.innerHTML = session.quarters.map(q => `<button data-act="quarter" data-arg="${q}" class="q-tab ${q === session.currentQuarter ? 'active' : ''}">${q}</button>`).join('')
        + '<button data-act="addOT" class="q-add">＋OT</button>';
}
function renderLog() {
    const el = $('log');
    if (!session || session.history.length === 0) { $('log-count').textContent = ''; el.innerHTML = '<p class="empty">まだ記録がありません</p>'; return; }
    const team = $('log-team').value;
    const rows = session.history.filter(h => team === 'all' || h.team === team)
        .sort((a, b) => (b.videoTime - a.videoTime) || (b.id - a.id));
    $('log-count').textContent = `(${rows.length}件)`;
    if (rows.length === 0) { el.innerHTML = '<p class="empty">条件に合う記録がありません</p>'; return; }
    el.innerHTML = rows.slice(0, 300).map(h => {
        const p = findPlayer(h.team, h.playerId);
        const kind = MADE_TO_ATT[h.statKey] ? 'made' : ['p2a', 'p3a', 'fta', 'to'].includes(h.statKey) ? 'miss' : '';
        return `<div class="log-row">
            <button data-act="jump" data-arg="${h.videoTime}" class="jump">▶ ${formatTime(h.videoTime)}</button>
            ${h.quarter ? `<span class="log-q">${escapeHtml(h.quarter)}</span>` : ''}
            <span class="log-player"><span class="team-${h.team}">●</span> ${escapeHtml(p ? playerLabel(p) : '（削除された選手）')}</span>
            <span class="log-stat ${kind}">${STAT_LABELS[h.statKey]}</span>
            <button data-act="edit" data-arg="${h.id}" class="edit">✎</button>
        </div>`;
    }).join('');
}
function renderBox() {
    ['A', 'B'].forEach(t => {
        $(`box-tab-${t}`).classList.toggle('active', boxTeam === t);
        $(`box-tab-${t}`).textContent = session ? session.teams[t].name : (t === 'A' ? '味方' : '相手');
    });
    $('box').innerHTML = session ? boxScoreTable(session, boxTeam, 'total', 'compact') : '<p class="empty">—</p>';
}
function render() {
    renderHeader(); renderPlayers(); renderPad(); renderQuarter(); renderLog(); renderBox();
    updateLive(); sendKeyConfig();
    if (session) saveSoon();
}

// =============================
// 👥 チーム・選手の編集（入力中にフォーカスが飛ばないよう、ここは必要なときだけ描き直す）
// =============================
function renderRoster() {
    ['A', 'B'].forEach(t => $(`roster-tab-${t}`).classList.toggle('active', rosterTeam === t));
    const list = $('roster-list');
    if (!session) { $('team-name').value = ''; list.innerHTML = '<p class="empty">YouTube の動画を開くと編集できます</p>'; return; }
    const team = session.teams[rosterTeam];
    $('team-name').value = team.name;
    list.innerHTML = team.players.map(p => `<div class="roster-row">
        <input type="text" data-rfield="number" data-pid="${p.id}" value="${escapeHtml(p.number || '')}" placeholder="#">
        <input type="text" data-rfield="name" data-pid="${p.id}" value="${escapeHtml(p.name || '')}" placeholder="選手名">
        <input type="checkbox" data-rfield="isOnCourt" data-pid="${p.id}" ${p.isOnCourt ? 'checked' : ''} title="出場中">
        <button data-act="delPlayer" data-arg="${p.id}" class="del" title="削除">✕</button>
    </div>`).join('') || '<p class="empty">選手がいません</p>';
}
function onRosterInput(e) {
    const el = e.target, field = el.dataset.rfield;
    if (!field || !session) return;
    const p = findPlayer(rosterTeam, el.dataset.pid);
    if (!p) return;
    if (field === 'isOnCourt') {
        p.isOnCourt = el.checked;
        if (!p.isOnCourt && selected && selected.playerId === p.id) selected = null;
    } else p[field] = el.value.trim();
    afterRosterChange();
}
function afterRosterChange() {
    session.touched = true;
    if (rosterTeam === 'A') rememberTeamA();
    render();
}
function addPlayer() {
    if (!session) return;
    const team = session.teams[rosterTeam];
    team.players.push(makePlayer(rosterTeam, '', '', team.players.filter(p => p.isOnCourt).length < 5));
    renderRoster();
    afterRosterChange();
    const inputs = $('roster-list').querySelectorAll('input[data-rfield="name"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
}
function deletePlayer(id, btn) {
    const recorded = session.history.filter(h => h.playerId === id).length;
    if (recorded && !confirmTwice(btn, `${recorded}件の記録があります。もう一度 ✕ で記録ごと削除`)) return;
    session.history = session.history.filter(h => h.playerId !== id);
    session.teams[rosterTeam].players = session.teams[rosterTeam].players.filter(p => p.id !== id);
    if (selected && selected.playerId === id) selected = null;
    renderRoster();
    afterRosterChange();
}
// statstoo.com の名簿JSON（{teamName, members:[{name, number}]} または {teams:[...]}）を読み込む。
// 記録が付いている選手は残し、それ以外を名簿の内容で置き換える
function applyRoster(parsed) {
    let teamName = '', members = null;
    if (parsed && Array.isArray(parsed.teams)) {
        const valid = parsed.teams.filter(t => t && Array.isArray(t.members));
        const t = valid.find(x => x.id === parsed.activeTeamId) || valid[0];
        if (t) { teamName = t.teamName || ''; members = t.members; }
    } else if (parsed && Array.isArray(parsed.members)) { teamName = parsed.teamName || ''; members = parsed.members; }
    if (!members) throw new Error('format');
    const team = session.teams[rosterTeam];
    const recorded = new Set(session.history.map(h => h.playerId));
    const kept = team.players.filter(p => recorded.has(p.id));
    const keyOf = p => `${(p.name || '').trim()}#${String(p.number || '').trim()}`;
    const exists = new Set(kept.map(keyOf));
    let onCourt = kept.filter(p => p.isOnCourt).length;
    const added = [];
    members.filter(m => m && String(m.name || '').trim()).forEach(m => {
        const name = String(m.name).trim(), number = String(m.number || '').trim();
        if (exists.has(`${name}#${number}`)) return;
        added.push(makePlayer(rosterTeam, name, number, onCourt++ < 5));
    });
    team.players = [...kept, ...added];
    if (teamName) team.name = teamName;
    return added.length;
}
function importRosterFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !session) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const n = applyRoster(JSON.parse(reader.result));
            renderRoster();
            afterRosterChange();
            showToast(`名簿から ${n}人を読み込みました`);
        } catch (err) { showToast('読み込めませんでした。名簿JSONの形式を確認してください'); }
        e.target.value = '';
    };
    reader.readAsText(file);
}
function exportRoster() {
    if (!session) return;
    const team = session.teams[rosterTeam];
    const data = { teamName: team.name || '', members: team.players.map(p => ({ name: p.name || '', number: p.number || '' })) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `statstoo_roster_${(team.name || 'roster').replace(/[^\w\-一-龥ぁ-んァ-ヶー]/g, '_')}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast('名簿を書き出しました');
}

// =============================
// ✎ 記録の修正
// =============================
function openEditor(id) {
    const h = session && session.history.find(x => x.id === id);
    if (!h) return;
    editingId = id; editingTime = h.videoTime;
    const group = t => `<optgroup label="${escapeHtml(session.teams[t].name)}">${session.teams[t].players.map(p =>
        `<option value="${t}|${p.id}" ${p.id === h.playerId ? 'selected' : ''}>${escapeHtml(playerLabel(p) || '（名前なし）')}</option>`).join('')}</optgroup>`;
    $('editor-player').innerHTML = group('A') + group('B');
    $('editor-stat').innerHTML = STAT_KEYS.map(k => `<option value="${k}" ${k === h.statKey ? 'selected' : ''}>${STAT_LABELS[k]}</option>`).join('');
    $('editor-time').textContent = formatTime(editingTime);
    $('editor').classList.remove('hidden');
}
function isEditorOpen() { return !$('editor').classList.contains('hidden'); }
function closeEditor() { $('editor').classList.add('hidden'); editingId = null; editingTime = null; }
function saveEditor() {
    const h = session && session.history.find(x => x.id === editingId);
    if (h) {
        const [team, pid] = $('editor-player').value.split('|');
        h.team = team; h.playerId = pid; h.statKey = $('editor-stat').value; h.videoTime = editingTime;
    }
    closeEditor();
    render();
    showToast('修正しました');
}
function setEditorTimeToCurrent() {
    const s = liveSnap();
    if (!s || !s.ready || s.ad) { showToast('動画の時間を取得できません'); return; }
    editingTime = s.time;
    $('editor-time').textContent = formatTime(editingTime);
}
function deleteFromEditor(btn) {
    if (!confirmTwice(btn)) return;
    session.history = session.history.filter(h => h.id !== editingId);
    closeEditor();
    render();
    showToast('削除しました');
}

// =============================
// 🧾 試合情報・記録した動画
// =============================
function writeGameInfo() {
    const gi = (session && session.gameInfo) || {};
    document.querySelectorAll('[data-field]').forEach(el => { el.value = gi[el.dataset.field] || ''; el.disabled = !session; });
}
function applySettingsToUI() {
    $('seek-offset').value = settings.seekOffset;
    $('hotkeys-enabled').checked = !!settings.hotkeysEnabled;
}
async function renderVideoList() {
    const all = await chrome.storage.local.get(null);
    const list = Object.keys(all).filter(k => k.startsWith(SESSION_PREFIX)).map(k => all[k])
        .filter(v => !session || v.videoId !== session.videoId)
        .concat(session && (session.touched || session.history.length) ? [session] : [])
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const el = $('video-list');
    if (list.length === 0) { el.innerHTML = '<p class="empty">まだ記録した動画はありません</p>'; return; }
    el.innerHTML = list.map(v => {
        const gi = v.gameInfo || {};
        const score = `${v.teams.A.name} ${teamScore(v, 'A', 'total')} - ${teamScore(v, 'B', 'total')} ${v.teams.B.name}`;
        const cur = session && session.videoId === v.videoId;
        return `<div class="video-row ${cur ? 'current' : ''}">
            <div class="info">
                <div class="t" title="${escapeHtml(v.title || v.videoId)}">${escapeHtml(v.title || v.videoId)}</div>
                <div class="s">${escapeHtml([gi.date, score].filter(Boolean).join(' ・ '))} ・ ${v.history.length}件</div>
            </div>
            <button data-act="openBoxScore" data-arg="${escapeHtml(v.videoId)}" class="btn-sub" title="ボックススコア">📊</button>
            ${cur ? '' : `<button data-act="openVideo" data-arg="${escapeHtml(v.videoId)}" class="btn-sub">開く</button>`}
            <button data-act="deleteVideo" data-arg="${escapeHtml(v.videoId)}" class="btn-danger">削除</button>
        </div>`;
    }).join('');
}
function openVideo(videoId) {
    if (tabId == null) return;
    chrome.tabs.update(tabId, { url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}` });
}
async function openBoxScore(videoId) {
    const id = videoId || (session && session.videoId);
    if (!id) { showToast('YouTube の動画を開いてください'); return; }
    await persist();
    chrome.tabs.create({ url: chrome.runtime.getURL(`boxscore.html?v=${encodeURIComponent(id)}`) });
}
async function deleteVideo(videoId, btn) {
    if (!confirmTwice(btn)) return;
    await chrome.storage.local.remove(SESSION_PREFIX + videoId);
    if (session && session.videoId === videoId) {
        session = newSession(videoId, session.title);
        selected = null;
        writeGameInfo();
        if ($('roster-details').open) renderRoster();
        render();
    }
    renderVideoList();
    showToast('削除しました');
}
function resetSession(btn) {
    if (!session || session.history.length === 0) { showToast('記録がありません'); return; }
    if (!confirmTwice(btn)) return;
    session.history = [];
    session.counter = 0;
    ['A', 'B'].forEach(t => session.teams[t].players.forEach(p => { p.minIv = []; }));
    render();
    showToast('この動画の記録をリセットしました（選手はそのまま）');
}
function exportCSV() {
    if (!session || session.history.length === 0) { showToast('記録がありません'); return; }
    downloadCSV(session);
    showToast('CSVをダウンロードしました');
}
// confirm() に頼らず「もう一度押すと実行」にする（YouTube ページ内の iframe でダイアログを出すと操作を妨げるため）
function confirmTwice(btn, message) {
    if (btn.classList.contains('armed')) { btn.classList.remove('armed'); if (!message) btn.textContent = btn.dataset.label; return true; }
    btn.classList.add('armed');
    if (message) showToast(message);
    else { btn.dataset.label = btn.textContent; btn.textContent = 'もう一度押すと実行'; }
    setTimeout(() => { if (btn.classList.contains('armed')) { btn.classList.remove('armed'); if (!message) btn.textContent = btn.dataset.label; } }, 3000);
    return false;
}

// =============================
// ⌨️ キー操作（YouTube 側から転送されたキーと、パネル上で押したキーの両方をここで処理）
// =============================
function handleKey(code, mods, snapAtKey) {
    if (code === 'Escape') { if (isEditorOpen()) closeEditor(); else if (selected) deselect(); return true; }
    if (isEditorOpen()) return false;
    if (mods.ctrl) { if (code === 'KeyZ') { undoLast(); return true; } return false; }
    if (!selectedPlayer()) return false;
    const statKey = mods.shift ? SHIFT_HOTKEYS[code] : HOTKEYS[code];
    if (!statKey) return false;
    addStat(statKey, snapAtKey);
    return true;
}
function onPanelKeyDown(e) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.metaKey || e.altKey) return;
    if (!isEditorOpen() && !e.ctrlKey && !e.shiftKey) {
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
    select: selectPlayer,
    sub: toggleCourt,
    deselect,
    stat: k => addStat(k),
    undo: undoLast,
    toggle: () => cmd({ cmd: 'toggle' }),
    seekBy: d => cmd({ cmd: 'seekBy', d: parseFloat(d) }),
    toggleClock: () => { if (!session) return; session.clockRunning = !session.clockRunning; session.touched = true; render(); },
    quarter: setQuarter,
    addOT: addOvertime,
    jump: t => seekToTime(parseFloat(t)),
    edit: id => openEditor(parseInt(id, 10)),
    editorSetTime: setEditorTimeToCurrent,
    editorDelete: (_, btn) => deleteFromEditor(btn),
    closeEditor,
    saveEditor,
    boxTeam: t => { boxTeam = t; renderBox(); },
    openBoxScore: id => openBoxScore(id),
    exportCSV,
    rosterTeam: t => { rosterTeam = t; renderRoster(); },
    addPlayer,
    delPlayer: (id, btn) => deletePlayer(id, btn),
    importRoster: () => { if (session) $('roster-file').click(); },
    exportRoster,
    resetSession: (_, btn) => resetSession(btn),
    openVideo,
    deleteVideo: (id, btn) => deleteVideo(id, btn),
    closePanel: async () => { await persist(); cmd({ cmd: 'closeEmbed' }); }
};

function showToast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(showToast._t); showToast._t = setTimeout(() => t.classList.remove('show'), 2200); }

function bindUI() {
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b || b.disabled) return;
        const fn = ACTIONS[b.dataset.act];
        if (fn) fn(b.dataset.arg, b, e);
    });
    document.addEventListener('keydown', onPanelKeyDown);
    $('editor').addEventListener('click', e => { if (e.target.id === 'editor') closeEditor(); });
    $('quarter-mode').addEventListener('change', e => setQuarterMode(e.target.checked));
    $('log-team').addEventListener('change', renderLog);
    $('roster-list').addEventListener('input', onRosterInput);
    $('roster-list').addEventListener('change', e => { if (e.target.type === 'checkbox') onRosterInput(e); });
    $('team-name').addEventListener('input', e => {
        if (!session) return;
        session.teams[rosterTeam].name = e.target.value.trim() || (rosterTeam === 'A' ? '味方チーム' : '相手チーム');
        afterRosterChange();
    });
    $('roster-file').addEventListener('change', importRosterFile);
    $('roster-details').addEventListener('toggle', e => { if (e.target.open) renderRoster(); });
    $('videos-details').addEventListener('toggle', e => { if (e.target.open) renderVideoList(); });
    document.querySelectorAll('[data-field]').forEach(el => el.addEventListener('input', () => {
        if (!session) return;
        session.gameInfo[el.dataset.field] = el.value.trim();
        session.touched = true;
        saveSoon();
    }));
    $('seek-offset').addEventListener('change', e => { settings.seekOffset = Math.min(30, Math.max(0, parseInt(e.target.value, 10) || 0)); e.target.value = settings.seekOffset; savePrefs(); });
    $('hotkeys-enabled').addEventListener('change', e => { settings.hotkeysEnabled = e.target.checked; savePrefs(); sendKeyConfig(); });

    window.addEventListener('pagehide', () => { persist(); });
    setInterval(updateLive, 250);
}

(async () => {
    await loadPrefs();
    applySettingsToUI();
    bindUI();
    writeGameInfo();
    render();
    connect();
})();
