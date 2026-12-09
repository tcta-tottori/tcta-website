# AGENTS.md — AI エージェント共通の手引き

このリポジトリは鳥取市テニス協会（TCTA）の公式サイトと運営システムです。
Claude Code・Gemini（Antigravity の Remote Agents／Gemini CLI）など、どの AI エージェントから作業しても同じ結果になるよう、
決まりと手順をここにまとめます。Claude Code 向けの `CLAUDE.md` はこのファイルを読み込みます（`GEMINI.md` も同じ）。

返事・コミット・PR は日本語で書きます。

## 何がどこにあるか

| 場所 | 中身 | 公開先 |
|---|---|---|
| ルート（`src/` `public/`） | 公式サイト（Astro ＋ EmDash） | https://tottori-city-tennis.com/ |
| `tournament/` | 大会運営システム（別の Worker・別の package.json） | https://tcta-tournament.tcta-admin-worker.workers.dev/ |
| `members/` | 会員登録システムのサンプル（別の Worker） | — |
| `tools/` | 補助の道具（`tools/insta/` はインスタ画像） | — |
| `docs/` | 設計資料。全体像は `README.md` | — |

サイトの内容のうち、コードで持っているもの（よく触る順）：

- `src/data/official-extra.js` … 大会の素材の追加・差し替え（`EXTRA_MATERIALS`／`EXTRA_HIDE_MATERIALS`）、ドローの注意書き（`EXTRA_DRAW_NOTICES`）、
  お知らせ（`EXTRA_NEWS`。`important: true` と `short` でトップの赤い帯に出る）、速報を出さない大会（`NO_LIVE`）、状態の上書き（`STATE_FORCE`）
- `src/data/event-layout.json` … 大会ページの「種目 → 結果表 → 入賞者の写真」の対応
- `public/assets/img/events/<slug>/` … 大会の画像（要項 `outline-NN`・ドロー `draw-NN`・結果 `result-NN`・写真 `photo-NN`。webp）
- `public/assets/css/style.css`・`public/assets/js/main.js` … 見た目と動き（それぞれ1ファイル）

## 更新の流れ（必ずこの形）

1. `main` から作業ブランチを切る（`main` に直接 push しない）。
2. 変更して、手元で確かめる（下の「確かめ方」）。
3. ブランチを push して Pull Request を作り、`main` へ **squash マージ**する。
4. `main` に入ると GitHub Actions が自動で配備する（`.github/workflows/deploy.yml` ほか。数分）。
5. 本番（https://tottori-city-tennis.com/ ）で反映を確かめてから「終わった」と伝える。

配備は GitHub Actions だけが行います。エージェントから `wrangler deploy` を直接実行しません。

## 確かめ方

```bash
npm ci                 # 初回
npm run build          # サイト全体のビルド（数十秒）。通ることを確かめる
npx astro preview      # dist を手元で配信して、変えたページを実際に開いて見る
```

見た目を変えたら、PC 幅（1280px）とスマホ幅（390px）の両方で画面を撮って確かめます（Playwright）。
`tournament/` は `cd tournament && npm ci && npm run build`。`astro check` は時間がかかりすぎるので使いません。

## 作業の決まり

- **ドローをサイトに載せたら、大会運営システムでも運営できる状態まで進める。**
  協会サイトの大会にドロー（画像・PDF・Excel）を載せたとき、または載せるよう頼まれたときは、
  頼まれなくても続けて `tournament-data` スキル（`.claude/skills/tournament-data/SKILL.md` の「サイトにドローを載せたら…」）の
  1〜5 を一通り進める（運営システムのデータベースに入れる → 照らし合わせる → ふりがなを足す → 残ったものを伝える）。
- **インスタの投稿画像は投稿の種類ごとの型で作る。**
  受付開始・締切だけが日付の赤帯。ドロー・改訂・結果・中止や延期・お知らせ・動画は色と形を変えた別の型にする。
  `insta-post` スキル（`.claude/skills/insta-post/SKILL.md`）と `tools/insta/README.md` に従い、`tools/insta/render.cjs` で作る。
  大会当日の天気は `tools/insta/weather.cjs`。
- **個人の情報をリポジトリに入れない。** 申込名簿・連絡先・メールの本文・元の Excel などは作業用の一時フォルダで扱い、コミットしない。
  公開してよいのは、協会が公表するドロー・結果・写真だけ。
- **鍵や秘密をコミットしない・チャットに書かない。** 環境変数で受け取る（下の表）。
- **外に出る操作は頼まれたときだけ。** インスタへの投稿、メールの返信、運営システムのデータの削除は、依頼があってから行う。
  インスタの投稿は API で消せないので、内容を確かめてから送る。
- コミットや PR に、AI のモデル名は書かない。

## スキル（手順書）

手順書の本体は `.claude/skills/<名前>/SKILL.md` にあります。`.agents/skills/` には同じ名前の入口を置いてあり、どのエージェントからも同じ本体を読みます。
手順を直すときは `.claude/skills/` の本体だけを直します。

| 名前 | 使う場面 |
|---|---|
| `tournament-data` | 運営システムのデータベースに大会（ドロー）・結果・ふりがなを入れる／直す |
| `insta-post` | インスタ（フィード・ストーリーズ）の画像を作って投稿する |
| `officer-login` | 運営システムの役員ログイン（Cloudflare Access）と役員の追加・削除 |

## エージェントの環境に入れておくもの

| 環境変数 | 使うところ | 無いとき |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | `tournament-data`・`officer-login`・インスタの投稿（`tournament/scripts/lib/push.mjs` が送信用の鍵を作る） | サイトのコードの更新はできる。運営システムへのデータ投入とインスタ投稿ができない |
| `CLOUDFLARE_ACCOUNT_ID` | 同上（アカウントが1つなら省略できる） | — |
| `DATA_PUSH_TOKEN` | あれば送信用の鍵として使う（毎回作り直さずに済む） | `CLOUDFLARE_API_TOKEN` から作る |

GitHub は、このリポジトリ（`tcta-tottori/tcta-website`）へのブランチの push と Pull Request の作成・マージができる権限が要ります。
Node.js 22、Python 3（Pillow）、Playwright（Chromium）を使います。

鍵が無くてできない作業は、できない理由と、代わりに人がやる手順（例：出来上がった画像を渡して手で投稿してもらう）を伝えます。
