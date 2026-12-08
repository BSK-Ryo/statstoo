// パネルの表示状態（mpt_embed）は全タブ共通。content script が変更を監視して、YouTube の右列に出し入れする
const EMBED_KEY = 'mpt_embed';

// ツールバーのアイコン：YouTube のタブなら表示／非表示を切り替える
chrome.action.onClicked.addListener(async tab => {
    if (!tab.id || !/^https:\/\/www\.youtube\.com\//.test(tab.url || '')) return;
    // 拡張を入れる前から開いていたタブには content script が無いので、念のため注入する（二重実行はしない作り）
    try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }); } catch (e) { /* 読み込み中など */ }
    const got = await chrome.storage.local.get(EMBED_KEY);
    await chrome.storage.local.set({ [EMBED_KEY]: !got[EMBED_KEY] });
});

// パネル（YouTube ページ内の iframe）が、自分がどのタブに載っているかを知るための問い合わせ
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'whoami') sendResponse({ tabId: sender.tab ? sender.tab.id : null });
});
