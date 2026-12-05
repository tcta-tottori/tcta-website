# tools/insta — 協会インスタの投稿画像

フィード一覧で見たときに「何の投稿か」が色と形でひと目で分かるよう、投稿の種類ごとに型を決めている。

```bash
node tools/insta/render.cjs <spec.json> <出力フォルダ>
# → feed-01.jpg …（1080×1350）と story-01.jpg …（1080×1920）
```

画像やドローの切り抜きなど、名簿・個人を含む素材と spec.json はリポジトリに入れず作業用フォルダに置く。

## 種類（`type`）と見た目

| type | 使う場面 | 地の色 | 形・目印 | 英字 |
|---|---|---|---|---|
| `entry` | 受付開始・締切間近 | 白 | **赤い斜めの日付帯**（開催日／締切日を大きく） | ENTRY |
| `draw` | ドロー発表 | 紺 | トーナメント線、白抜きの大きな「DRAW」、水色の見出し | DRAW |
| `update` | ドロー改訂・訂正・会場や日程の変更 | 黄 | 上下の黒い警告ストライプ、黒い見出し箱、「変更点」 | UPDATE |
| `result` | 大会結果 | 黒 | 上半分に優勝写真、金の枠と「RESULT」、優勝者の一覧 | RESULT |
| `alert` | 中止・延期・開始時刻の変更など急ぎの知らせ | オレンジ | 「!」の白い円、特大の見出し | NOTICE |
| `info` | 落とし物・一般のお知らせ | 淡い緑 | 角丸のカードとタグ（他の型は角ばっている） | INFO |
| `video` | YouTube などの動画公開 | 濃いグレー | 16:9 のサムネイルと赤い再生ボタン | VIDEO |

**日付の赤帯は `entry` だけ。** ほかの型は日付を小さな枠（`12.6 SUN｜会場`）にして、告知の中身（ドロー発表・改訂・結果・何が変わったか）を大きく見せる。
2枚目以降（ドロー・結果表など）は白地に、上の帯の色だけ種類に合わせる。

## spec.json の項目

共通: `type`、`year`（例 "令和8年度"）、`title`（大会名。`\n` で改行）、`headline`（見出し）、`date` `{y,m,d,w}`、`venue`、
`cta`（左下の一言）、`slides` `[{title, sub, image}]`（2枚目以降）、`footer`（2枚目以降の下）、
`storyTitle`・`storyNote`（ストーリーズの上下の文。`storyNote` は配列）、`story: false` でストーリーズを作らない。

型ごと:
- `entry`: `dateLabel`（"開催日"／"締切日"）、`dateLabelEn`、`rows` `[[見出し, 内容]]`
- `draw`: `body`（種目と人数など）
- `update`: `changes`（変更点の配列）
- `result`: `photo`（優勝写真）、`champions` `[[種目, 名前]]`
- `alert`: `rows`、`body`、`headlineSize`、`cardTop`、`keyWidth`（表の見出しの幅。既定 160）
- `info`: `tag`（例 "落とし物"）、`rows`、`body`、`photo`、`cardTop`
- `video`: `photo`（サムネイル）、`body`

例:

```json
{ "type": "draw", "year": "令和8年度", "title": "鳥大オープン\nテニス大会", "headline": "ドロー発表",
  "date": { "m": 12, "d": 6, "w": "日" }, "venue": "鳥取大学テニスコート",
  "body": "男子シングルス 46名\n女子シングルス 5名",
  "slides": [{ "title": "男子シングルス（1）", "sub": "1セットマッチ・ドローの上半分", "image": "c1.png" }],
  "footer": "鳥大オープンテニス大会｜12月6日（日）鳥取大学テニスコート",
  "storyNote": ["12月6日（日）鳥取大学テニスコート", "ドロー（PDF）は協会サイトで（プロフィールのリンク）"] }
```

`image`・`photo` のパスは spec.json からの相対、リポジトリからの相対、絶対パスのどれでもよい。

## 大会当日の天気予報（ストーリーズ）

天気の投稿は上の型とは別の `tools/insta/weather.cjs` で作る。写真を全面に敷き、時間ごとの天気をグラフで見せる（気温＝折れ線、1時間の雨量＝棒、風＝吹いていく向きの矢印と速さ、`start` の時刻に「試合開始」の点線）。

```bash
node tools/insta/weather.cjs <spec.json> <出力フォルダ>   # → story-weather.jpg
```

- 時間ごとの予報は spec の `lat` `lon` から yr.no（ノルウェー気象局）を取りに行く（`hours` を書けば取りに行かない）。
- 天気の一言（`summary`）と午前・午後の降水確率（`pops`）は気象庁の府県予報（`https://www.jma.go.jp/bosai/forecast/data/forecast/310000.json` の東部）から書く。
- `notes`（受付・試合開始の時刻など）、`source`（出典。気象庁の発表時刻も書く）。

```json
{ "title": "鳥大オープン", "date": { "y": 2026, "m": 12, "d": 6, "w": "日" }, "venue": "鳥取大学テニスコート",
  "photo": "photo.jpg", "lat": 35.514, "lon": 134.172, "from": 8, "to": 17,
  "summary": "雨 時々 くもり<br>所により雷・風やや強く", "pops": [["午前", "60%"], ["午後", "80%"]],
  "notes": ["受付 9:00〜／試合開始 10:00", "雨具・着替え・タオルをお持ちください"],
  "source": "天気・降水確率：気象庁 12/6 5時発表（鳥取県東部）<br>時間ごとの予報：yr.no（ノルウェー気象局）" }
```
