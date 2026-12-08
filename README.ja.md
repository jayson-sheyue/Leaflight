[English](README.md) · [日本語](README.ja.md) · [中文](README.zh-CN.md)

# Leaflight

英語・日本語の小説を読む、作る、書いて練習する。端末内の保存を基本とした書斎です。

[Desktop 0.14.0](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.14.0) · [Android preview.13](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13) · [Web](https://jayson-sheyue.github.io/Leaflight/)

## 0.14.0の新機能 · 読書ノートとPDF

本文を選んで**ハイライト・コメント・単語／文の保存**を行い、本全体や章のメモも残せます。「この本のノート」で絞り込み・検索・原文への移動を使い、**読書用PDF**（本文全体と章末コメント）または**ノートPDF**（現在の絞り込みを使う復習資料）を書き出せます。デスクトップとAndroidに対応し、モデルAPIキーは不要です。

<img src="docs/assets/current/ja/notebook-tour.gif" alt="ハイライトと本文の選択ツール · 単語・文の保存と本のノート" width="100%" />

以下はデスクトップ0.14.0の日本語UIとAndroid preview.13の実画面です。主にローズテーマ、合成の本・ノートを使用し、モデルAPIは呼び出していません。PDF画像はアプリの実際の書き出しです。

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/notebook-highlight.webp" alt="ハイライトと本文の選択ツール" /><p>ハイライトと本文の選択ツール</p></td>
    <td width="50%"><img src="docs/assets/current/ja/notebook-collections.webp" alt="単語・文の保存と本のノート" /><p>単語・文の保存と本のノート</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/notebook-android.webp" alt="Androidの本のノート" /><p>Androidの本のノート</p></td>
    <td width="50%"><img src="docs/assets/current/ja/notebook-pdf.webp" alt="読書用PDF（左）とノートPDF（右）" /><p>読書用PDF（左）とノートPDF（右）</p></td>
  </tr>
</table>

## 現在の画面

<img src="docs/assets/current/ja/desktop-tour.gif" alt="デスクトップの画面移動とページ送り・日本語UI" width="100%" />

既存の概要画像はデスクトップ0.13.1（macOS）とAndroid preview.12を日本語の表示設定で撮影しました。今回のノート機能の実画面は上に掲載しています。作品の英語・日本語本文はそのままです。作品・評価・タスク履歴は合成の見本で、撮影時にモデルAPIは呼び出していません。

デスクトップ 0.14.0・Android preview.13・Web の初期テーマは **ローズ** です。保存済みのテーマは維持されます。主な画像・GIF はローズ、暗色の比較画像は夜読を使っています。

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/desktop-library.webp" alt="本棚・ローズテーマ" /><p>本棚・ローズテーマ</p></td>
    <td width="50%"><img src="docs/assets/current/ja/desktop-night.webp" alt="本棚・夜のテーマ" /><p>本棚・夜のテーマ</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/desktop-reader.webp" alt="英語の読書と紙面の質感" /><p>英語の読書と紙面の質感</p></td>
    <td width="50%"><img src="docs/assets/current/ja/desktop-japanese.webp" alt="ふりがな付きの日本語読書" /><p>ふりがな付きの日本語読書</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/desktop-ai-settings.webp" alt="4つの公式AIサービスとモデル設定" /><p>4つの公式AIサービスとモデル設定</p></td>
    <td width="50%"><img src="docs/assets/current/ja/desktop-inbox.webp" alt="メッセージ・進捗とエラー、手動で再開" /><p>メッセージ・進捗とエラー、手動で再開</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/desktop-writing.webp" alt="執筆画面と日本語のフィードバック" /><p>執筆画面と日本語のフィードバック</p></td>
    <td width="50%"><img src="docs/assets/current/ja/desktop-science.webp" alt="参照資料から作る科学ノート" /><p>参照資料から作る科学ノート</p></td>
  </tr>
</table>

<details>
<summary>物語作成とテーマ設定</summary>

<img src="docs/assets/current/ja/desktop-create.webp" alt="試読から始める物語設定" width="100%" />

<img src="docs/assets/current/ja/desktop-theme-settings.webp" alt="構造色と操作色を分けた10テーマ" width="100%" />

</details>

### Androidの読書とAI設定

<img src="docs/assets/current/ja/android-tour.gif" alt="Androidの画面移動と実際のページ送り・日本語UI" width="380" />

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/android-library.webp" alt="Androidの本棚" /><p>Androidの本棚</p></td>
    <td width="50%"><img src="docs/assets/current/ja/android-ai-settings.webp" alt="AndroidのAI設定" /><p>AndroidのAI設定</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/ja/android-japanese.webp" alt="ふりがなと紙面の質感" /><p>ふりがなと紙面の質感</p></td>
    <td width="50%"><img src="docs/assets/current/ja/android-night.webp" alt="夜の読書" /><p>夜の読書</p></td>
  </tr>
</table>


## できること

- **端末で読む。** TXT/EPUBを読み込み、字体・行間・幅を調整。ページ／スクロール表示、しおり、読書位置の保存に対応します。8種類のページ効果とオフ設定。押下ドラッグや長押しでは、ページを送らず文字を選択できます。
- **レベルを目安に物語を作る。** 英語CEFR A2–C1、日本語JLPT N5–N1、題材、ジャンル、章の長さを選択。試読と構成を確認し、1章ずつ、または複数章を順番に保存します。公式の能力認定や厳密なレベル判定ではありません。
- **公式AIサービスを選ぶ。** Google AI Studio、Vertex AI Express、DeepSeek、OpenAIに対応。サービスごとに暗号化キーとモデルIDを保存します。未保存の入力で接続テストが可能。送信済みタスクは開始時の設定を保持し、手動再試行は現在の保存設定を使います。
- **ふりがなを補う。** 全レベルで試読・章タイトル・本文の全漢字に読みを要求します。不足時は最大1回追加でリクエストし、料金が増える場合があります。補完できなくても本文を保持して通知します。既存作品も本文を書き換えず補完できます。網羅されていても読みの正確さは保証しません。
- **デスクトップで書く。** 英日作文の自動保存、課題と資料、文法・語彙・論理・流暢さの定性的な評価。表現改善案と全文の修正例を表示し、別の下書きに保存して原文を残せます。
- **科学と物語をつなぐ。** デスクトップでは24の科学単元、英日物語プリセット、参照ノート、科学作文課題を提供します。参照資料と生成された物語は別であり、物語の事実確認を保証するものではありません。
- **借りる・共有する。** 共有書庫の読書にモデルキーは不要。借りた作品はオフラインでも読めます。共有はZIPを用意してGitHubへ明示的に投稿します。キーは共有包やバックアップに含めません。

### デスクトップ・Android の読書ノート

保存済みの章で本文を選択すると、ハイライト、コメント、単語・文の保存ができます。「この本のノート」では本全体／章のノートを作成し、検索・種類・タグ・章・現在の開始ページで絞り込み、本文へ戻れます。画面のページ番号は組版により変わりますが、本文の範囲で位置を保持します。

全文・ハイライト・番号付き章末ノートを含む「読書用 PDF」と、復習用の「ノート PDF」を書き出せます。ノート画面からの出力には現在の絞り込みとグループ分けが反映され、ふりがなの有無も選択できます。PDF は白い用紙に独自の改ページで組版され、ノートは表示用の本文として出力されます（PDF の編集可能な注釈オブジェクトではありません）。

ノートはローカルに保存され、デスクトップの JSON バックアップ・ごみ箱に含まれます。公開共有パッケージには含まれません。デスクトップ 0.14.0 と Android preview.13 で利用できます。Android はシステムの「PDF 形式で保存」を使い、デスクトップのバックアップからノートを読み込めます。既存の Android ノートを優先し、自動的なマージ・同期は行いません。デスクトップで同じ書籍 ID を復元する際の規則は変わりません。[検証手順](docs/reading-notebook.md)と [Android 検証版の説明](docs/android-notebook-local.md)を参照してください。

## プラットフォームの範囲

| 機能 | macOS / Windows 0.14.0 | Android preview.13 | Web / iPhone / iPad |
| --- | --- | --- | --- |
| 読書・テーマ・ルビ・しおり | 対応 | 対応 | ブラウザー内保存 |
| 公式4サービスで物語生成 | 対応 | 対応 | キー収集・API生成なし |
| 自動／手動ふりがな補完 | 対応 | 対応 | 既存の読みを表示 |
| 紙目・グラデーション・テーマ配色 | 対応 | モバイル配置で対応 | 共通の読書デザイン |
| 執筆・AI評価・科学ノート | 対応 | 未移植 | ネイティブのデスクトップ版を推奨 |
| ハイライト・単語／文の保存・読書ノート | 対応 | 対応 | ブラウザーに保存 |
| 読書用／ノート PDF | 対応 | システムで PDF 保存 | 非対応 |
| 端末間の自動同期・OTA | なし | なし | なし |

上のデスクトップ画像はmacOSで撮影しました。Windows x64版は同じソースですが、この環境ではWindowsで起動確認していません。Android画像は専用Android 16 ARM64エミュレーターからの撮影で、実機タブレットではありません。

## インストールと最初の一歩

- **macOS:** [0.14.0 Release](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.14.0)のApple Silicon DMG。宣言上の最低OSはmacOS 12。ad-hoc署名でDeveloper ID・Apple公証はありません。[macOSの手順](docs/macos-installation.md)。
- **Windows:** 同じReleaseに未署名x64 NSISインストーラーがあります。[Windowsの手順](docs/windows-installation.md)を参照し、システム保護は無効にしないでください。
- **Android:** [preview.13 APK](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13)、versionCode 19、Android 10+（API 29）、target 36。デバッグ署名のプレビューで、新しいSystem WebViewが必要です。読書バックアップを作成し、preview.10やローカル検証版へ上書きします。**先にアンインストールしないでください。** [Androidの説明](android-reader/README.md)。
- **iPhone / iPad:** [Webプレビュー](https://jayson-sheyue.github.io/Leaflight/)を使用します。iOSインストーラーはありません。ブラウザーの保存容量は小さいため、長編にはネイティブ版を推奨します。

読み込んだ作品、オフライン見本、保存済みの共有作品はキー不要です。「TXT / EPUBを読み込む」（Androidはバックアップも選択可能）か見本の読書から始めてください。

全画面では操作ボタンを常時置きません。本文をタップするとメッセージと終了が短時間表示され、EscまたはAndroidの戻る操作で復帰します。ページ表示ではスワイプ・ボタン・方向キーでページ送り、長押しドラッグで文字選択。視差効果を減らす設定ではアニメーションを省きます。

## AI設定とふりがな

デスクトップは「システム設定 → AIサービス」、Androidは「物語を生成 → AI設定」。キーの発行元サービスを選び、キーと対応モデルIDを入力し、必要ならテストして保存します。テストには少額の料金が発生する場合があり、設定は保存しません。候補以外のモデルIDも入力できますが、利用可否はアカウントによります。独自の互換URLは未対応です。

生成時は関連本文を選択した公式サービスへ送ります。キーはOSの安全な保存機能／Android Keystoreで保護し、バックアップから除外します。サービスの自動切り替えや自動の有料再試行はしません。設定変更やキー削除は、送信済みタスクのスナップショットを変えません。

日本語生成では試読／章ごとに最大1回、読みの補完を追加する場合があります。既存作品はデスクトップの読書画面の「この章・試読の読みを補完」、Androidの「目次としおり → この章のふりがなを補完」を使用します。**不足がある場合のみ補完ボタンを表示します。** 手動補完も料金が発生する場合があり、失敗しても有効な本文を保持します。

[詳しい操作ガイド](docs/user-guide.ja.md) · [API契約と公式資料](docs/api-references.md) · [共有書庫](docs/community-pool.md)

## 制限・データ・バックアップ

| 対象 | 上限 |
| --- | --- |
| ローカル作品 | 5000章・分割、本文3200万文字 |
| TXT / EPUB | 50 MiB |
| EPUB展開後 | 全体128 MiB、文字64 MiB、20000項目 |
| JSONバックアップ | 128 MiB |
| AI連載 | 計画100章 |
| 共有作品 | 100章、ZIP 25 MiB、展開JSON 30 MiB |

読書・生成・公開共有の上限は別です。本文と既存ルビは保持しますが、元の組版・画像・フォント・複雑な動作は保持しません。暗号化EPUBは未対応。[長編読み込み](docs/long-book-import.md)。

デスクトップの全体バックアップには小説、作文・評価、しおり、進捗が含まれます。Androidは小説を読み込み、Android復元用の読書バックアップを書き出します。デスクトップの全体バックアップとは別です。キーは含まれず、バックアップファイル自体は標準では暗号化しません。進捗の自動同期もありません。更新前に保存・タスク完了・バックアップを確認し、終了して同じ場所へ置き換えます。手動更新でOTAはありません。

## ビルド・検証・リリース記録

```sh
npm ci
npm test
node --test android-reader/tests/*.test.cjs
npm run build
npm start
```

Node.js 22+を使用します。独立したデスクトップ検証は `npm run start:preview`。通常の `npm start` は通常データを使います。Macは `npm run package:dmg`、Windowsは `npm run package:win`。AndroidはJDK 21、SDK platform 36、build-tools 36.1.0を用意して `JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs`。

[デスクトップ0.14.0](docs/releases/v0.14.0.md) · [Android preview.13](docs/releases/android-v0.3.0-preview.13.md) · [画像の出典と再撮影](docs/visual-assets.md)

自動のモデル検証には模擬応答を使います。実際のソース、ハッシュ、更新検証は各Release記録を参照してください。実機タブレット・最低OS・クリーン環境の確認を意味しません。文書だけの更新ではインストーラーを再発行しません。

ライセンス：[MIT](LICENSE)。
