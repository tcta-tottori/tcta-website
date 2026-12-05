---
name: insta-post
description: 鳥取市テニス協会のインスタ（フィード・ストーリーズ）に大会の告知・受付・ドロー・ドロー改訂・結果・中止や延期・落とし物・動画公開を投稿する画像を作るときに使う。「インスタに投稿して」「ストーリーズにも」「フィードに載せて」と頼まれたら、画像は必ずこの型（tools/insta/render.cjs）で作る。
---

# インスタ投稿の画像

画像は `tools/insta/render.cjs` で作る。型の一覧・spec.json の書き方は `tools/insta/README.md`。

1. 投稿の中身から `type` を選ぶ。
   - 受付開始・締切間近 → `entry`（**日付の赤帯はこの型だけ**）
   - ドロー発表 → `draw`／ドローの改訂・訂正・日程や会場の変更 → `update`
   - 大会結果 → `result`（優勝写真があれば `photo`）
   - 中止・延期・開始時刻の変更 → `alert`／落とし物・一般のお知らせ → `info`
   - 動画公開 → `video`
   - 大会当日の天気予報 → 型ではなく `tools/insta/weather.cjs`（写真を全面に敷き、時間ごとの気温・雨・風を並べるストーリーズ。README の「大会当日の天気予報」）
2. 作業用フォルダ（scratchpad）に spec.json と素材（ドローの切り抜き・結果表など）を置き、
   `node tools/insta/render.cjs <spec.json> <出力フォルダ>` を実行する。名簿や写真はリポジトリに入れない。
3. 出来上がった feed-01.jpg（表紙）を見て、文字のはみ出し・重なりがないか確かめる。
4. フィードは `POST /api/insta/carousel`（feed-*.jpg を順に）、ストーリーズは `POST /api/insta/post`（story-*.jpg を1枚ずつ）で投稿する
   （送り方は tournament/scripts/lib/push.mjs の `app()`）。key はお知らせの slug に `#feed`／`#story-N` を付ける。
5. 投稿は API では消せない。差し替えたときは、古い投稿をアプリで消すようユーザーに伝える。
