// サイドパネルとボックススコア画面で共通に使う、スタッツ計算と CSV 出力。
// 集計式と CSV の形式はトップページの GAME STATS TRACKER（index.html の calcDerivedStats / exportCSV）に合わせている。

const STAT_KEYS = ['p2m', 'p2a', 'p3m', 'p3a', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'to', 'pf'];
const STAT_LABELS = {
    p2m: '2P成功', p2a: '2Pミス', p3m: '3P成功', p3a: '3Pミス', ftm: 'FT成功', fta: 'FTミス',
    orb: 'OR', drb: 'DR', ast: 'AST', stl: 'STL', blk: 'BLK', to: 'TO', pf: 'PF'
};
const MADE_TO_ATT = { p2m: 'p2a', p3m: 'p3a', ftm: 'fta' };   // 成功は試投数にも数える
const TEAM_COLORS = { A: '#4f46e5', B: '#e11d48' };
const SESSION_PREFIX = 'gst_s_';

function emptyStats() { const s = {}; STAT_KEYS.forEach(k => { s[k] = 0; }); return s; }
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function formatTime(s) { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`; }
function formatMs(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
function playerLabel(p) {
    const n = (p.name || '').trim(), num = String(p.number || '').trim();
    return num ? `${n} #${num}` : n;
}
function allPlayers(session) { return [...session.teams.A.players, ...session.teams.B.players]; }

// view: 'total'（すべて）/ 'simple'（クォーター指定なしで記録した分）/ 'Q1' 'Q2' ... 'OT1'
function entryInView(h, view) {
    if (view === 'total') return true;
    if (view === 'simple') return !h.quarter;
    return h.quarter === view;
}
// 選手ID → スタッツ の Map を記録ログから作る（スタッツはログからいつでも再計算できる）
function statsByPlayer(session, view) {
    const map = new Map();
    allPlayers(session).forEach(p => map.set(p.id, emptyStats()));
    session.history.forEach(h => {
        if (!entryInView(h, view)) return;
        const s = map.get(h.playerId);
        if (!s) return;
        s[h.statKey] += 1;
        if (MADE_TO_ATT[h.statKey]) s[MADE_TO_ATT[h.statKey]] += 1;
    });
    return map;
}
function sumStats(list) { const t = emptyStats(); list.forEach(s => STAT_KEYS.forEach(k => { t[k] += s[k] || 0; })); return t; }
function calcPTS(s) { return s.p2m * 2 + s.p3m * 3 + s.ftm; }
function teamScore(session, team, view, map) {
    map = map || statsByPlayer(session, view);
    return session.teams[team].players.reduce((sum, p) => sum + calcPTS(map.get(p.id)), 0);
}
function hasQuarterData(session) { return session.history.some(h => !!h.quarter); }

function calcDerivedStats(s) {
    const n = k => s[k] || 0;
    const pts = n('p2m') * 2 + n('p3m') * 3 + n('ftm');
    const fgm = n('p2m') + n('p3m');
    const fga = n('p2a') + n('p3a');
    const reb = n('orb') + n('drb');
    const tsAtt = fga + 0.44 * n('fta');
    const fgMiss = Math.max(0, n('p2a') - n('p2m')) + Math.max(0, n('p3a') - n('p3m'));
    const ftMiss = Math.max(0, n('fta') - n('ftm'));
    return {
        pts, fgm, fga, reb,
        fgPct: fga > 0 ? fgm / fga * 100 : null,
        efgPct: fga > 0 ? (fgm + 0.5 * n('p3m')) / fga * 100 : null,
        tsPct: tsAtt > 0 ? pts / (2 * tsAtt) * 100 : null,
        eff: pts + reb + n('ast') + n('stl') + n('blk') - fgMiss - ftMiss - n('to')
    };
}
function pctText(m, a) { return a ? (m / a * 100).toFixed(1) + '%' : '-'; }
function fmtPct(v) { return v !== null && v !== undefined ? v.toFixed(1) + '%' : '-'; }

// 出場時間：計測中に再生した動画の区間（[開始秒, 終了秒] の和集合）の合計
function mergeIntervals(iv) {
    const sorted = iv.filter(x => x[1] > x[0]).sort((a, b) => a[0] - b[0]);
    const out = [];
    sorted.forEach(([a, b]) => {
        const last = out[out.length - 1];
        if (last && a <= last[1] + 0.05) last[1] = Math.max(last[1], b);
        else out.push([a, b]);
    });
    return out;
}
function playerMinMs(p) { return (p.minIv || []).reduce((sum, [a, b]) => sum + (b - a), 0) * 1000; }

// =============================
// 📥 CSV（GAME STATS TRACKER と同じ形式）
// =============================
function buildCSV(session) {
    const gi = session.gameInfo || {};
    const players = allPlayers(session);
    const escapeCsv = val => { const str = String(val); return /[,\n"]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str; };

    const createStatRows = (view, { includeMin = false } = {}) => {
        const map = statsByPlayer(session, view);
        const st = p => map.get(p.id);
        const d = p => calcDerivedStats(st(p));
        return [
            ...(includeMin ? [{ label: 'MIN', getter: p => formatMs(playerMinMs(p)) }] : []),
            { label: '合計得点', getter: p => d(p).pts },
            { label: '2P 成功数', getter: p => st(p).p2m },
            { label: '2P 試投数', getter: p => st(p).p2a },
            { label: '2P %', getter: p => pctText(st(p).p2m, st(p).p2a) },
            { label: '3P 成功数', getter: p => st(p).p3m },
            { label: '3P 試投数', getter: p => st(p).p3a },
            { label: '3P %', getter: p => pctText(st(p).p3m, st(p).p3a) },
            { label: 'FG 成功数', getter: p => d(p).fgm },
            { label: 'FG 試投数', getter: p => d(p).fga },
            { label: 'FG %', getter: p => fmtPct(d(p).fgPct) },
            { label: 'FT 成功数', getter: p => st(p).ftm },
            { label: 'FT 試投数', getter: p => st(p).fta },
            { label: 'FT %', getter: p => pctText(st(p).ftm, st(p).fta) },
            { label: 'eFG %', getter: p => fmtPct(d(p).efgPct) },
            { label: 'TS %', getter: p => fmtPct(d(p).tsPct) },
            { label: 'OR', getter: p => st(p).orb },
            { label: 'DR', getter: p => st(p).drb },
            { label: 'Total Rebound', getter: p => d(p).reb },
            { label: 'AST', getter: p => st(p).ast },
            { label: 'Steal', getter: p => st(p).stl },
            { label: 'Block', getter: p => st(p).blk },
            { label: 'Turnover', getter: p => st(p).to },
            { label: 'PF', getter: p => st(p).pf },
            { label: 'EFF', getter: p => d(p).eff }
        ];
    };
    const addStatsSection = (title, rows) => {
        let section = `=== ${title} ===\n`;
        section += ['Stat Category', ...players.map(p => escapeCsv(playerLabel(p)))].join(',') + '\n';
        rows.forEach(r => { section += [escapeCsv(r.label), ...players.map(p => escapeCsv(r.getter(p)))].join(',') + '\n'; });
        return section + '\n';
    };

    const A = session.teams.A, B = session.teams.B;
    let csv = '=== 試合情報 ===\n';
    if (gi.event) csv += `会場・大会名,${escapeCsv(gi.event)}\n`;
    if (gi.date) {
        const [y, m, dd] = gi.date.split('-');
        csv += `日付,${y}/${parseInt(m, 10)}/${parseInt(dd, 10)}\n`;   // toLocaleDateString('ja-JP') と同じ表記
    }
    if (gi.time) csv += `時間,${gi.time}\n`;
    csv += `${escapeCsv(A.name)},${teamScore(session, 'A', 'total')}\n`;
    csv += `${escapeCsv(B.name)},${teamScore(session, 'B', 'total')}\n`;
    csv += '\n';

    const quarterData = hasQuarterData(session);
    if (quarterData) {
        csv += '=== クォーター別スコア ===\n';
        session.quarters.forEach(q => {
            const map = statsByPlayer(session, q);
            const a = teamScore(session, 'A', q, map), b = teamScore(session, 'B', q, map);
            if (a > 0 || b > 0) csv += `${q},${escapeCsv(`${A.name}: ${a}`)},${escapeCsv(`${B.name}: ${b}`)}\n`;
        });
        csv += '\n';
    }

    csv += addStatsSection('総合スタッツ', createStatRows('total', { includeMin: true }));
    const simpleData = session.history.some(h => !h.quarter);
    if (simpleData && quarterData) csv += addStatsSection('シンプル記録分', createStatRows('simple'));
    if (quarterData) {
        session.quarters.forEach(q => {
            if (session.history.some(h => h.quarter === q)) csv += addStatsSection(`${q} スタッツ`, createStatRows(q));
        });
    }
    return csv;
}
function downloadCSV(session) {
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), buildCSV(session)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `game_stats_${(session.gameInfo && session.gameInfo.date) || today()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
}

// =============================
// 📊 ボックススコア表（サイドパネルの簡易版と、別タブの詳細版で共用）
// =============================
const BOX_COLUMNS = {
    compact: ['pts', 'fg', 'p3', 'ft', 'reb', 'ast', 'stl', 'blk', 'to', 'pf', 'eff'],
    full: ['min', 'pts', 'fg', 'fgPct', 'p2', 'p2Pct', 'p3', 'p3Pct', 'ft', 'ftPct', 'efgPct', 'tsPct', 'orb', 'drb', 'reb', 'ast', 'stl', 'blk', 'to', 'pf', 'eff']
};
const BOX_DEFS = {
    min: { h: 'MIN', f: (s, d, p) => (p ? formatMs(playerMinMs(p)) : '') },
    pts: { h: 'PTS', f: (s, d) => d.pts, bold: true },
    fg: { h: 'FG', f: (s, d) => `${d.fgm}/${d.fga}` },
    fgPct: { h: 'FG%', f: (s, d) => fmtPct(d.fgPct) },
    p2: { h: '2P', f: s => `${s.p2m}/${s.p2a}` },
    p2Pct: { h: '2P%', f: s => pctText(s.p2m, s.p2a) },
    p3: { h: '3P', f: s => `${s.p3m}/${s.p3a}` },
    p3Pct: { h: '3P%', f: s => pctText(s.p3m, s.p3a) },
    ft: { h: 'FT', f: s => `${s.ftm}/${s.fta}` },
    ftPct: { h: 'FT%', f: s => pctText(s.ftm, s.fta) },
    efgPct: { h: 'eFG%', f: (s, d) => fmtPct(d.efgPct) },
    tsPct: { h: 'TS%', f: (s, d) => fmtPct(d.tsPct) },
    orb: { h: 'OR', f: s => s.orb },
    drb: { h: 'DR', f: s => s.drb },
    reb: { h: 'REB', f: (s, d) => d.reb },
    ast: { h: 'AST', f: s => s.ast },
    stl: { h: 'STL', f: s => s.stl },
    blk: { h: 'BLK', f: s => s.blk },
    to: { h: 'TO', f: s => s.to },
    pf: { h: 'PF', f: s => s.pf },
    eff: { h: 'EFF', f: (s, d) => (d.eff > 0 ? '+' : '') + d.eff, cls: (s, d) => (d.eff > 0 ? 'pos' : d.eff < 0 ? 'neg' : '') }
};
function boxScoreTable(session, team, view, columns) {
    const map = statsByPlayer(session, view);
    const cols = BOX_COLUMNS[columns].map(k => BOX_DEFS[k]);
    const players = session.teams[team].players;
    const cell = (c, s, p) => { const d = calcDerivedStats(s); return `<td class="${c.bold ? 'b' : ''} ${c.cls ? c.cls(s, d) : ''}">${escapeHtml(c.f(s, d, p))}</td>`; };
    const rows = players.map(p => `<tr class="${p.isOnCourt ? '' : 'bench'}"><th>${escapeHtml(playerLabel(p))}</th>${cols.map(c => cell(c, map.get(p.id), p)).join('')}</tr>`).join('');
    const total = sumStats(players.map(p => map.get(p.id)));
    return `<table class="box"><thead><tr><th>選手</th>${cols.map(c => `<td>${c.h}</td>`).join('')}</tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th>チーム計</th>${cols.map(c => cell(c, total, null)).join('')}</tr></tfoot></table>`;
}
