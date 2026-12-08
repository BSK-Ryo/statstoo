// 別タブのボックススコア。サイドパネルが保存したセッションを読み、変更があれば描き直す
const videoId = new URLSearchParams(location.search).get('v') || '';
const storageKey = SESSION_PREFIX + videoId;
let session = null, view = 'total';
const $ = id => document.getElementById(id);

function viewOptions() {
    const opts = [{ v: 'total', l: '試合合計' }];
    if (!session) return opts;
    if (hasQuarterData(session)) {
        if (session.history.some(h => !h.quarter)) opts.push({ v: 'simple', l: 'シンプル記録分' });
        session.quarters.forEach(q => { if (session.history.some(h => h.quarter === q)) opts.push({ v: q, l: q }); });
    }
    return opts;
}
function render() {
    document.querySelectorAll('.bs-team, .bs-tools').forEach(el => el.classList.toggle('hidden', !session));
    if (!session) {
        $('head').innerHTML = '<div class="bs-title">この動画の記録が見つかりません</div>';
        return;
    }
    const opts = viewOptions();
    if (!opts.some(o => o.v === view)) view = 'total';
    $('view').innerHTML = opts.map(o => `<option value="${o.v}" ${o.v === view ? 'selected' : ''}>${escapeHtml(o.l)}</option>`).join('');

    const gi = session.gameInfo || {};
    const A = session.teams.A, B = session.teams.B;
    const map = statsByPlayer(session, view);
    const quarterLine = hasQuarterData(session)
        ? session.quarters.map(q => { const m = statsByPlayer(session, q); const a = teamScore(session, 'A', q, m), b = teamScore(session, 'B', q, m); return a || b ? `${q} ${a}-${b}` : ''; }).filter(Boolean).join(' ／ ')
        : '';
    document.title = `${A.name} vs ${B.name} ボックススコア`;
    $('head').innerHTML = `
        <div class="bs-title"><a href="https://www.youtube.com/watch?v=${encodeURIComponent(session.videoId)}" target="_blank" rel="noopener">${escapeHtml(session.title || session.videoId)}</a></div>
        <div class="bs-meta">${escapeHtml([gi.date, gi.time, gi.event].filter(Boolean).join(' ・ '))}</div>
        <div class="bs-score">
            <span class="name A">${escapeHtml(A.name)}</span>
            <span class="num">${teamScore(session, 'A', view, map)}</span>
            <span class="muted">-</span>
            <span class="num">${teamScore(session, 'B', view, map)}</span>
            <span class="name B">${escapeHtml(B.name)}</span>
        </div>
        ${quarterLine ? `<div class="bs-quarters">${escapeHtml(quarterLine)}</div>` : ''}`;
    ['A', 'B'].forEach(t => {
        $(`name-${t}`).textContent = session.teams[t].name;
        $(`table-${t}`).innerHTML = boxScoreTable(session, t, view, 'full');
    });
}
function showToast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(showToast._t); showToast._t = setTimeout(() => t.classList.remove('show'), 2000); }

$('view').addEventListener('change', e => { view = e.target.value; render(); });
$('csv-btn').addEventListener('click', () => {
    if (!session || session.history.length === 0) { showToast('記録がありません'); return; }
    downloadCSV(session);
    showToast('CSVをダウンロードしました');
});
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[storageKey]) { session = changes[storageKey].newValue || null; render(); }
});
chrome.storage.local.get(storageKey).then(got => { session = got[storageKey] || null; render(); });
