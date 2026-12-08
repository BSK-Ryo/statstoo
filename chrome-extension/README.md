# StatsToo マイプレー計測（Chrome 拡張機能）

YouTube の試合動画を見ながら、関連動画一覧の位置に出したパネルで自分のプレーを記録・集計する拡張機能。
Web 版 `tools/my-play-tracker/` と同じプレー定義・集計ロジックを使っている。

## 試し方（開発者モードで読み込む）

1. Chrome で `chrome://extensions` を開く
2. 右上の「デベロッパーモード」をオン
3. 「パッケージ化されていない拡張機能を読み込む」→ この `chrome-extension/` フォルダを選ぶ
4. YouTube の動画ページを開き、ツールバーの拡張機能アイコンをクリック → 右列（関連動画の上）にパネルが出る

- もう一度アイコンを押すか、パネル右上の ✕ で閉じる。開いた状態は次の動画・他のタブでも保たれる
- ウィンドウが狭く YouTube が1列表示になったときは、動画の下に出る。シアターモードでも右列が動画の下に回るので、通常表示で使うのがおすすめ

コードを直したら `chrome://extensions` の更新ボタン（↻）を押し、YouTube のページを再読み込みする。

## 構成

| ファイル | 役割 |
|---|---|
| `manifest.json` | Manifest V3 の設定 |
| `background.js` | アイコンクリックでパネルの表示／非表示を切り替える（`mpt_embed`）。パネルに自分のタブIDを教える |
| `content.js` | YouTube ページ側。パネルを iframe として右列（`#secondary`、1列表示時は `#below`）に差し込み、`<video>` の再生位置を取得・シークし、ホットキーをパネルへ転送する |
| `panel.html/.css/.js` | 記録 UI・ログ・集計・CSV（YouTube ページ内の iframe で動く拡張ページ）。データは `chrome.storage.local` に動画 ID ごとに保存 |

- パネルと YouTube タブは `chrome.tabs.connect` のポートでつながる。パネルを開いている間だけ、YouTube 側で記録用のキー（S/P/D/K/T/R/O/X、結末選択中の 1〜9・Enter・Esc、Ctrl+Z）を横取りする。YouTube 標準のキー（K＝再生/停止、T＝シアターモード、数字＝ジャンプ）は、パネルを閉じれば元どおり使える。
- パネルは拡張機能のページを iframe で埋め込んでいるので、`chrome.storage` などの拡張 API がそのまま使える（`panel.html` は `web_accessible_resources` に登録）
- 拡張機能のページではインラインの `onclick` が CSP で禁止されているため、ボタンは `data-act` 属性とイベント委譲で処理している。
- プレーの種類・選択肢を変えるときは `panel.js` 冒頭の `PLAY_TYPES` を編集する（Web 版と揃えること）。
- ゲームスタッツ拡張（`chrome-extension-game-stats/`）と同じ差し込み方式。両方を同時に開くと右列に2つ並び、記録キーも両方が横取りしようとするので、どちらか一方だけ開いて使う。
