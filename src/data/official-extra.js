// 公式サイト（https://www.tottori-tenis.net/）に先に載った内容を、管理画面（EmDash）に入るまでのあいだ補うもの。
// 管理画面に同じ素材・状態・お知らせが入ったら、ここから消すこと（素材は二重に並ぶため）。
//
//   EXTRA_MATERIALS … 大会ごとに足す素材（種類 → { images, pdfs }）。移行前の素材のあと、管理画面の素材の前に並ぶ（events.js）
//   STATE_OVERRIDE  … 管理画面の受付状態がまだ「まもなく受付／未受付」のときだけ、こちらの状態にする（schedule.js）
//   STATE_FORCE     … 管理画面の受付状態にかかわらず、こちらの状態にする（開催日の「開催中・速報」を早めに終えるときなど。schedule.js）
//   EXTRA_CARDS     … 管理画面で「トップページの大会カードに出す」にチェックが無くても、トップの大会カードに出す大会（tournaments.js）
//   EXTRA_TOURNAMENTS … 管理画面にまだ無い大会の行（管理画面の「大会」と同じ項目。cms.js が読み込んだ行に足す。同じ slug が管理画面にあればそちらを使う）
//   EXTRA_WINNERS   … 大会ごとの成績（管理画面の「成績」と同じ形 { category, award, name }。管理画面に成績があればそちらを使う。events.js）
//   EXTRA_REVISIONS … 大会ごとの訂正の記録（管理画面の「訂正の記録」と同じ形。events.js が管理画面の行に足す）
//   EXTRA_NEWS      … お知らせに足す行（news.js。同じ日付・同じ題名の行が管理画面にあれば足さない）。
//                     同じ日付の中で先頭に出したいときは createdAt（'2026-11-02T19:15:00+09:00' の形）に掲載した時刻を書く

const img = (slug, file, label) => ({ src: `assets/img/events/${slug}/${file}`, label, w: 1241, h: 1754 });

// 管理画面（移行前の素材を含む）に残っているが、サイトに出さない画像・PDF（大会の slug → src の一覧）。events.js が素材を集めたあとに外す
export const EXTRA_HIDE_MATERIALS = {
  // r8-club-taiko-2：結果画像を今の結果画像の形で描き直した（-v2）。古い結果画像を外す
  'r8-club-taiko-2': ['assets/img/events/r8-club-taiko-2/result-01.webp', 'assets/img/events/r8-club-taiko-2/result-02.webp', 'assets/img/events/r8-club-taiko-2/result-03.webp', 'assets/img/events/r8-club-taiko-2/result-04.webp', 'assets/img/events/r8-club-taiko-2/result-05.webp', 'assets/img/events/r8-club-taiko-2/result-06.webp', 'assets/img/events/r8-club-taiko-2/result-07.webp', 'assets/img/events/r8-club-taiko-2/result-08.webp', 'assets/img/events/r8-club-taiko-2/result-09.webp', 'assets/img/events/r8-club-taiko-2/result-10.webp', 'assets/img/events/r8-club-taiko-2/result-11.webp'],
  // r8-club-taiko-1：結果画像を今の結果画像の形で描き直した（-v2）。古い結果画像を外す
  'r8-club-taiko-1': ['assets/img/events/r8-club-taiko-1/result-01.webp', 'assets/img/events/r8-club-taiko-1/result-02.webp', 'assets/img/events/r8-club-taiko-1/result-03.webp', 'assets/img/events/r8-club-taiko-1/result-04.webp', 'assets/img/events/r8-club-taiko-1/result-05.webp', 'assets/img/events/r8-club-taiko-1/result-06.webp', 'assets/img/events/r8-club-taiko-1/result-07.webp', 'assets/img/events/r8-club-taiko-1/result-08.webp'],
  // r8-enetopia：結果画像を今の結果画像の形で描き直した（-v2）。古い結果画像を外す
  'r8-enetopia': ['assets/img/events/r8-enetopia/result-01.webp', 'assets/img/events/r8-enetopia/result-02.webp', 'assets/img/events/r8-enetopia/result-03.webp', 'assets/img/events/r8-enetopia/result-04.webp', 'assets/img/events/r8-enetopia/result-05.webp', 'assets/img/events/r8-enetopia/result-06.webp', 'assets/img/events/r8-enetopia/result-07.webp', 'assets/img/events/r8-enetopia/result-08.webp', 'assets/img/events/r8-enetopia/result-09.webp', 'assets/img/events/r8-enetopia/result-10.webp', 'assets/img/events/r8-enetopia/result-11.webp', 'assets/img/events/r8-enetopia/result-12.webp', 'assets/img/events/r8-enetopia/result-13.webp', 'assets/img/events/r8-enetopia/result-14.webp'],
  // r8-dunlop：結果画像を今の結果画像の形で描き直した（-v2）。古い結果画像を外す
  'r8-dunlop': ['assets/img/events/r8-dunlop/result-01.webp', 'assets/img/events/r8-dunlop/result-02.webp', 'assets/img/events/r8-dunlop/result-03.webp', 'assets/img/events/r8-dunlop/result-04.webp', 'assets/img/events/r8-dunlop/result-05.webp', 'assets/img/events/r8-dunlop/result-06.webp', 'assets/img/events/r8-dunlop/result-07.webp', 'assets/img/events/r8-dunlop/result-08.webp', 'assets/img/events/r8-dunlop/result-09.webp', 'assets/img/events/r8-dunlop/result-10.webp', 'assets/img/events/r8-dunlop/result-11.webp'],
  // 第53回尾坂杯（令和7年度）：当日の写真のうち 1 枚（男子B級シングルス優勝の写真）を外す（2026.11.22 依頼）
  //   あわせて男子A級ダブルス準優勝の写真（photo-12）も外す（2026.11.22 依頼）
  'r7-osaka': ['assets/img/events/r7-osaka/photo-06.webp', 'assets/img/events/r7-osaka/photo-12.webp'],
};

export const EXTRA_MATERIALS = {
  // 結果を今の結果画像の形（DrawResultExporter）で描き直したもの（2026.12.5。古い結果画像は EXTRA_HIDE_MATERIALS で外す）
  'r8-club-taiko-2': {
    result: {
      images: [
        { src: 'assets/img/events/r8-club-taiko-2/result-01-v2.webp', label: '女子1部リーグ', w: 2907, h: 1488 },
        { src: 'assets/img/events/r8-club-taiko-2/result-02-v2.webp', label: '女子2部リーグ', w: 2907, h: 1488 },
        { src: 'assets/img/events/r8-club-taiko-2/result-03-v2.webp', label: '女子3部リーグ', w: 2907, h: 1488 },
        { src: 'assets/img/events/r8-club-taiko-2/result-04-v2.webp', label: '女子4部リーグ', w: 2907, h: 1488 },
        { src: 'assets/img/events/r8-club-taiko-2/result-05-v2.webp', label: '女子予選会 Bリーグ', w: 2412, h: 1238 },
        { src: 'assets/img/events/r8-club-taiko-2/result-06-v2.webp', label: '女子予選会 1位・2位決定戦', w: 2100, h: 995 },
        { src: 'assets/img/events/r8-club-taiko-2/result-07-v2.webp', label: '女子予選会 3位・4位決定戦', w: 2100, h: 995 },
        { src: 'assets/img/events/r8-club-taiko-2/result-08-v2.webp', label: '女子予選会 5位・6位決定戦', w: 2100, h: 995 },
        { src: 'assets/img/events/r8-club-taiko-2/result-09-v2.webp', label: '男子予選会リーグ', w: 4977, h: 4191 },
        { src: 'assets/img/events/r8-club-taiko-2/result-10-v2.webp', label: '男子予選会 順位表', w: 1800, h: 1616 },
      ],
      pdfs: [],
    },
  },
  // 結果を今の結果画像の形（DrawResultExporter）で描き直したもの（2026.12.5。古い結果画像は EXTRA_HIDE_MATERIALS で外す）
  'r8-club-taiko-1': {
    result: {
      images: [
        { src: 'assets/img/events/r8-club-taiko-1/result-01-v2.webp', label: '男子1部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-02-v2.webp', label: '男子2部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-03-v2.webp', label: '男子3部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-04-v2.webp', label: '男子4部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-05-v2.webp', label: '男子5部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-06-v2.webp', label: '男子6部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-07-v2.webp', label: '男子7部', w: 2907, h: 1968 },
        { src: 'assets/img/events/r8-club-taiko-1/result-08-v2.webp', label: '男子8部', w: 2412, h: 1598 },
      ],
      pdfs: [],
    },
  },
  // 結果を今の結果画像の形（DrawResultExporter）で描き直したもの（2026.12.5。古い結果画像は EXTRA_HIDE_MATERIALS で外す）
  'r8-enetopia': {
    result: {
      images: [
        { src: 'assets/img/events/r8-enetopia/result-01-v2.webp', label: 'Aリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-enetopia/result-02-v2.webp', label: 'Bリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-enetopia/result-03-v2.webp', label: 'Cリーグ', w: 1783, h: 884 },
        { src: 'assets/img/events/r8-enetopia/result-04-v2.webp', label: 'Dリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-enetopia/result-05-v2.webp', label: 'Eリーグ', w: 1771, h: 882 },
        { src: 'assets/img/events/r8-enetopia/result-06-v2.webp', label: 'Fリーグ', w: 1861, h: 894 },
        { src: 'assets/img/events/r8-enetopia/result-07-v2.webp', label: 'Gリーグ', w: 1861, h: 894 },
        { src: 'assets/img/events/r8-enetopia/result-08-v2.webp', label: 'Hリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-enetopia/result-09-v2.webp', label: 'Iリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-enetopia/result-10-v2.webp', label: 'Jリーグ', w: 1801, h: 886 },
        { src: 'assets/img/events/r8-enetopia/result-11-v2.webp', label: 'Kリーグ', w: 1843, h: 892 },
        { src: 'assets/img/events/r8-enetopia/result-12-v2.webp', label: '1位トーナメント', w: 2742, h: 1972 },
        { src: 'assets/img/events/r8-enetopia/result-13-v2.webp', label: '2位トーナメント', w: 2568, h: 1942 },
        { src: 'assets/img/events/r8-enetopia/result-14-v2.webp', label: '3位トーナメント', w: 2592, h: 1948 },
      ],
      pdfs: [],
    },
  },
  // 結果を今の結果画像の形（DrawResultExporter）で描き直したもの（2026.12.5。古い結果画像は EXTRA_HIDE_MATERIALS で外す）
  'r8-dunlop': {
    result: {
      images: [
        { src: 'assets/img/events/r8-dunlop/result-01-v2.webp', label: '男子ダブルスA級', w: 2412, h: 1508 },
        { src: 'assets/img/events/r8-dunlop/result-02-v2.webp', label: '男子ダブルスB級', w: 2760, h: 1808 },
        { src: 'assets/img/events/r8-dunlop/result-03-v2.webp', label: '男子ダブルスC級', w: 2020, h: 876 },
        { src: 'assets/img/events/r8-dunlop/result-04-v2.webp', label: '男子ダブルス45歳以上', w: 2078, h: 1202 },
        { src: 'assets/img/events/r8-dunlop/result-05-v2.webp', label: '男子ダブルス55歳以上', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-dunlop/result-06-v2.webp', label: '男子ダブルス65歳以上', w: 2084, h: 1314 },
        { src: 'assets/img/events/r8-dunlop/result-07-v2.webp', label: '女子ダブルスA級', w: 2170, h: 1218 },
        { src: 'assets/img/events/r8-dunlop/result-08-v2.webp', label: '女子ダブルスB級', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-dunlop/result-09-v2.webp', label: '女子ダブルス45歳以上', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-dunlop/result-10-v2.webp', label: '女子ダブルス55歳以上', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-dunlop/result-11-v2.webp', label: '女子ダブルス65歳以上', w: 1796, h: 780 },
      ],
      pdfs: [],
    },
  },
  // 第54回尾坂杯鳥取室内テニス大会（令和8年度。前期 12/27・1/3・1/9 ダブルス、後期 2/20・2/23 シングルス）：要項と申込用紙（2026.11.27 掲載）。
  //   締切 前期 12/11（ドロー会議 12/12）、後期 2/5（ドロー会議 2/6）
  'r8-no19': {
    outline: {
      images: [
        img('r8-no19', 'outline-01.webp', '要項'),
        // 申込用紙（2・3ページ目）は画像では出さず、申込用紙のPDFボタンだけにする
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-no19/令和8年度尾坂杯要項.pdf', label: '令和8年度 尾坂杯 要項・申込用紙', kb: 388 }],
    },
    entry: {
      images: [],
      pdfs: [
        { src: 'assets/pdf/events/r8-no19/尾坂杯ダブルス申込用紙.pdf', label: 'ダブルス申込用紙（前期・12/11締切）', kb: 108 },
        { src: 'assets/pdf/events/r8-no19/尾坂杯シングルス申込用紙.pdf', label: 'シングルス申込用紙（後期・2/5締切）', kb: 88 },
      ],
    },
    // 前期（ダブルス）のドロー（2026.12.17。12/27・1/3・1/9 の3日分。後期のドローは 2/6 のドロー会議のあとに追加する）
    draw: {
      images: [
        { src: 'assets/img/events/r8-no19/draw-01.webp', label: '男子45歳以上・65歳以上ダブルス', w: 1542, h: 1581, day: { id: 'd20261227', head: '12月27日（日）', place: '鳥取市民体育館' } },
        { src: 'assets/img/events/r8-no19/draw-02.webp', label: '男子A級ダブルス', w: 1585, h: 667, day: { id: 'd20270103', head: '1月3日（日）', place: '鳥取市民体育館' } },
        { src: 'assets/img/events/r8-no19/draw-03.webp', label: '男子B級・女子45歳以上ダブルス', w: 1479, h: 1645, day: { id: 'd20270109', head: '1月9日（土）', place: '鳥取産業体育館' } },
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-no19/尾坂杯前期ドロー.pdf', label: '尾坂杯 前期ダブルス ドロー（要項つき）', kb: 223 }],
    },
  },
  // 第53回尾坂杯（令和7年度）：男子B級シングルス優勝 細川 善貴さんの写真を、ご本人の依頼で差し替えた写真（旧サイトの差し替え後の写真。2026.11.23）
  'r7-osaka': {
    photo: { images: [{ src: 'assets/img/events/r7-osaka/photo-06-v2-w.webp', label: '男子B級シングルス 優勝 細川 善貴', w: 1108, h: 739 }], pdfs: [] },
  },
  // 2026 プリンスオープン チーム対抗戦（11/22）：ドローの訂正版（2026.11.18）。注意事項⑨⑩の訂正と、選手名簿への追加・変更
  //   （B はっぴ～♪ばうわ 橋本 恵子・C カペリス 前田 良枝・E 湖山池TC 中浜 拓真・F プラセール レト 奥山 恵介）。
  //   管理画面の 1・2 ページ目（プログラム・予選リーグ）と PDF が古いので、replace で管理画面のドローを出さず、ここの 4 枚と PDF だけを出す
  //   （3・4 ページ目のオーダー・オブ・プレーと順位別決勝トーナメントは変わっていないので、管理画面の画像を写して置いた）。
  //   管理画面のドローを訂正版に差し替えたら、この行は消す
  'r8-prince-open': {
    // 結果（2026.11.23）。予選リーグは選手名の無い成績表（スコアのみ）、順位別トーナメントは結果の 3〜6 ページ目。
    //   PDF も同じ構成（予選リーグ成績表 6 ページ＋順位別トーナメント 4 ページ）。選手名入りのリーグ成績表は載せない
    result: {
      images: [
        ...['A', 'B', 'C', 'D', 'E', 'F'].map((l, i) => ({ src: `assets/img/events/r8-prince-open/result-0${i + 1}.webp`, label: `予選 ${l}リーグ 成績表`, w: 1754, h: 1241 })),
        { src: 'assets/img/events/r8-prince-open/result-07.webp', label: '1位トーナメント', w: 1754, h: 893 },
        { src: 'assets/img/events/r8-prince-open/result-08.webp', label: '2位トーナメント', w: 1754, h: 893 },
        { src: 'assets/img/events/r8-prince-open/result-09.webp', label: '3位トーナメント', w: 1754, h: 893 },
        { src: 'assets/img/events/r8-prince-open/result-10.webp', label: '4位トーナメント', w: 1754, h: 893 },
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-prince-open/R8プリンスオープン結果.pdf', label: 'R8プリンスオープン チーム対抗戦 結果', kb: 1459 }],
    },
    // 入賞チームの写真（表彰式）
    photo: {
      images: [
        { src: 'assets/img/events/r8-prince-open/photo-01.webp', label: '1位トーナメント 優勝 楠瀬翔子絶対王政', w: 1400, h: 933, after: 'result-07' },
        { src: 'assets/img/events/r8-prince-open/photo-02.webp', label: '1位トーナメント 準優勝 ENJOY！', w: 1400, h: 933, after: 'result-07' },
        { src: 'assets/img/events/r8-prince-open/photo-03.webp', label: '2位トーナメント 優勝 エール！', w: 1400, h: 933, after: 'result-08' },
        { src: 'assets/img/events/r8-prince-open/photo-04.webp', label: '2位トーナメント 準優勝 すぷらとぅーん', w: 1400, h: 933, after: 'result-08' },
        { src: 'assets/img/events/r8-prince-open/photo-05.webp', label: '3位トーナメント 優勝 SUPER☆細ぴー', w: 1400, h: 933, after: 'result-09' },
        { src: 'assets/img/events/r8-prince-open/photo-06.webp', label: '3位トーナメント 準優勝 湖山池TC', w: 1400, h: 933, after: 'result-09' },
        { src: 'assets/img/events/r8-prince-open/photo-07.webp', label: '4位トーナメント 優勝 TUES Tennis Team', w: 1400, h: 933, after: 'result-10' },
        { src: 'assets/img/events/r8-prince-open/photo-08.webp', label: '4位トーナメント 準優勝 ウルトラマリン', w: 1400, h: 933, after: 'result-10' },
      ],
      pdfs: [],
    },
    draw: {
      replace: true,
      images: [
        { src: 'assets/img/events/r8-prince-open/draw-01-v2.webp', label: 'プログラム・注意事項（訂正版）', w: 1272, h: 1800 },
        { src: 'assets/img/events/r8-prince-open/draw-02-v2.webp', label: '予選リーグ（訂正版）', w: 1272, h: 1800 },
        { src: 'assets/img/events/r8-prince-open/draw-03.webp', label: 'オーダー・オブ・プレー', w: 1272, h: 1800 },
        { src: 'assets/img/events/r8-prince-open/draw-04.webp', label: '順位別決勝トーナメント', w: 1272, h: 1800 },
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-prince-open/R8プリンスオープンチーム対抗戦ドロー（訂正版）.pdf', label: 'R8プリンスオープンチーム対抗戦ドロー（訂正版）', kb: 945 }],
    },
  },
  // 第41回鳥取市市長杯テニス大会（シングルス。11/23）：ドロー（プログラム。2026.11.13 掲載。
  //   男子A級Cリーグ⑬の選手の所属を、届いた版の「doMe」から「フリー」に直して載せた。2ページ目の画像と PDF。
  //   11.21 男子A級Bリーグ⑥ 伊藤 啓介さんが欠場、Cリーグ⑬の細川 善貴さんが⑥へ移動（2ページ目の画像と PDF を訂正）
  'r8-shicho': {
    // 結果（2026.11.25。当日の対戦成績表・ドローの手書きの記録から、大会運営システムの結果画像と同じ描き方で作ったもの（-v4：和文を Noto Sans JP に。スマホで読めるよう名前・スコアを大きく、負けのスコアも濃く）。
    //   欠場の選手（男子A級 A①・C②、男子B級 B①・G④）は表に入れていない）
    result: {
      images: [
        { src: 'assets/img/events/r8-shicho/result-01-v5.webp', label: '男子A級シングルス 予選 Aリーグ', w: 1760, h: 820 },
        { src: 'assets/img/events/r8-shicho/result-02-v5.webp', label: '男子A級シングルス 予選 Bリーグ', w: 1913, h: 972 },
        { src: 'assets/img/events/r8-shicho/result-03-v5.webp', label: '男子A級シングルス 予選 Cリーグ', w: 1760, h: 820 },
        { src: 'assets/img/events/r8-shicho/result-04-v5.webp', label: '男子A級シングルス 決勝リーグ', w: 1760, h: 820 },
        { src: 'assets/img/events/r8-shicho/result-05-v5.webp', label: '男子B級シングルス 予選 Aリーグ', w: 1924, h: 974 },
        { src: 'assets/img/events/r8-shicho/result-06-v5.webp', label: '男子B級シングルス 予選 Bリーグ', w: 1760, h: 820 },
        { src: 'assets/img/events/r8-shicho/result-07-v5.webp', label: '男子B級シングルス 予選 Cリーグ', w: 1943, h: 976 },
        { src: 'assets/img/events/r8-shicho/result-08-v5.webp', label: '男子B級シングルス 予選 Dリーグ', w: 2021, h: 988 },
        { src: 'assets/img/events/r8-shicho/result-09-v5.webp', label: '男子B級シングルス 予選 Eリーグ', w: 2063, h: 992 },
        { src: 'assets/img/events/r8-shicho/result-10-v6.webp', label: '男子B級シングルス 予選 Fリーグ', w: 2033, h: 988 },
        { src: 'assets/img/events/r8-shicho/result-11-v5.webp', label: '男子B級シングルス 予選 Gリーグ', w: 1771, h: 822 },
        { src: 'assets/img/events/r8-shicho/result-12-v5.webp', label: '男子B級シングルス 決勝トーナメント', w: 1888, h: 906 },
        { src: 'assets/img/events/r8-shicho/result-13-v5.webp', label: '男子C級シングルス 予選 Aリーグ', w: 1961, h: 980 },
        { src: 'assets/img/events/r8-shicho/result-14-v5.webp', label: '男子C級シングルス 予選 Bリーグ', w: 2003, h: 984 },
        { src: 'assets/img/events/r8-shicho/result-15-v5.webp', label: '男子C級シングルス 予選 Cリーグ', w: 1924, h: 974 },
        { src: 'assets/img/events/r8-shicho/result-16-v5.webp', label: '男子C級シングルス 予選 Dリーグ', w: 2145, h: 1136 },
        { src: 'assets/img/events/r8-shicho/result-17-v5.webp', label: '男子C級シングルス 決勝トーナメント', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-shicho/result-18-v5.webp', label: '女子B級シングルス 予選 Aリーグ', w: 1760, h: 820 },
        { src: 'assets/img/events/r8-shicho/result-19-v5.webp', label: '女子B級シングルス 予選 Bリーグ', w: 1760, h: 820 },
        { src: 'assets/img/events/r8-shicho/result-20-v5.webp', label: '女子B級シングルス 1・2位決定戦', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-shicho/result-21-v5.webp', label: '女子B級シングルス 3・4位決定戦', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-shicho/result-22-v5.webp', label: '女子B級シングルス 5・6位決定戦', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-shicho/result-23-v5.webp', label: '女子C級シングルス 決勝', w: 1760, h: 776 },
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-shicho/R8市長杯結果.pdf', label: 'R8市長杯 結果', kb: 2689 }],
    },
    // 優勝者の写真（表彰状を持って）
    photo: {
      images: [
        { src: 'assets/img/events/r8-shicho/photo-01-w.webp', label: '男子A級シングルス 優勝 小川 拓', w: 1108, h: 739, after: 'result-04-v5' },
        { src: 'assets/img/events/r8-shicho/photo-02-w.webp', label: '男子B級シングルス 優勝 戸杉 和博', w: 1108, h: 739, after: 'result-12-v5' },
        { src: 'assets/img/events/r8-shicho/photo-03-w.webp', label: '男子C級シングルス 優勝 入江 愛斗', w: 1108, h: 739, after: 'result-17-v5' },
        { src: 'assets/img/events/r8-shicho/photo-04-w.webp', label: '女子B級シングルス 優勝 谷口 恵子', w: 1108, h: 739, after: 'result-20-v5' },
        { src: 'assets/img/events/r8-shicho/photo-05-w.webp', label: '女子C級シングルス 優勝 岩本 郁江', w: 1108, h: 739, after: 'result-23-v5' },
      ],
      pdfs: [],
    },
    draw: {
      images: [
        img('r8-shicho', 'draw-01.webp', 'プログラム（日程・注意事項）'),
        img('r8-shicho', 'draw-02-v2.webp', '男子A級・男子B級シングルス（訂正）'),
        img('r8-shicho', 'draw-03.webp', '男子C級・女子B級・女子C級シングルス'),
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-shicho/R8市長杯ドロー（訂正版）.pdf', label: 'R8市長杯 ドロー（プログラム・訂正版）', kb: 332 }],
    },
  },
  // 第62回鳥取市テニス協会会長杯（秋季・ダブルス。11/15）：ドロー（プログラム。2026.11.2 掲載、11.3 訂正版に差し替え：
  //   男子C級の決勝リーグの組み合わせ、試合方式を「6ゲームマッチ・ノーアド（6-6タイブレーク）」に。2ページ目の画像と PDF。
  //   11.5 お問い合わせを受けて、男子B級Cリーグの選手名の誤りを訂正）
  'r8-kaicho-autumn': {
    // 男子C級ダブルスは、難波・米村 対 山本・入江 のスコアが逆に入っていた（正しくは 6-3 で難波・米村の勝ち）。
    // 2026.11.15 に直した結果で作り直し（result-10-v2）
    // 結果（2026.11.15。大会運営システムの結果画像。16:49 の全試合終了後の結果で作り直した）
    result: {
      images: [
        { src: 'assets/img/events/r8-kaicho-autumn/result-01-v4.webp', label: '男子B級ダブルス Aリーグ', w: 1943, h: 1056 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-02-v4.webp', label: '男子B級ダブルス Bリーグ', w: 1894, h: 1050 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-03-v4.webp', label: '男子B級ダブルス Cリーグ', w: 1955, h: 1058 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-04-v4.webp', label: '男子B級ダブルス Dリーグ', w: 1943, h: 1056 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-05-v4.webp', label: '男子B級ダブルス Eリーグ', w: 1894, h: 1050 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-06-v4.webp', label: '男子B級ダブルス Fリーグ', w: 1913, h: 1052 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-07-v4.webp', label: '男子B級ダブルス Gリーグ', w: 2093, h: 1076 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-08-v4.webp', label: '男子B級ダブルス 1位・2位トーナメント', w: 2472, h: 1480 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-09-v4.webp', label: '男子B級ダブルス 3位・4位トーナメント', w: 2715, h: 1512 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-10-v4.webp', label: '男子C級ダブルス 決勝リーグ', w: 2003, h: 1064 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-11-v4.webp', label: '女子B級ダブルス Aリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-12-v4.webp', label: '女子B級ダブルス Bリーグ', w: 1760, h: 880 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-13-v4.webp', label: '女子B級ダブルス 1位トーナメント', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-14-v4.webp', label: '女子B級ダブルス 2位トーナメント', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-kaicho-autumn/result-15-v4.webp', label: '女子B級ダブルス 3位トーナメント', w: 1760, h: 776 },
      ],
      pdfs: [],
    },
    // 入賞者の写真（表彰式。明るさとシネマ風の色に整えたもの）。ラベルの先頭の種目名で結果の欄の種目に入り、
    // after（結果表のファイル名）の表のすぐ下に置く（EventResult.astro）
    photo: {
      images: [
        { src: 'assets/img/events/r8-kaicho-autumn/photo-01.webp', label: '男子B級ダブルス 1位・2位トーナメント 優勝 岸本・安田 ペア', w: 1400, h: 933, after: 'result-08-v4' },
        { src: 'assets/img/events/r8-kaicho-autumn/photo-02.webp', label: '男子B級ダブルス 1位・2位トーナメント 準優勝 北村・山本 ペア', w: 1400, h: 933, after: 'result-08-v4' },
        { src: 'assets/img/events/r8-kaicho-autumn/photo-03.webp', label: '女子B級ダブルス 1位トーナメント 優勝 高木・遠藤 ペア', w: 1400, h: 933, after: 'result-13-v4' },
        { src: 'assets/img/events/r8-kaicho-autumn/photo-04.webp', label: '女子B級ダブルス 1位トーナメント 準優勝 小見山・谷口 ペア', w: 1400, h: 933, after: 'result-13-v4' },
        { src: 'assets/img/events/r8-kaicho-autumn/photo-05.webp', label: '女子B級ダブルス 2位トーナメント 優勝 山本・大田 ペア', w: 1400, h: 933, after: 'result-14-v4' },
        { src: 'assets/img/events/r8-kaicho-autumn/photo-06.webp', label: '男子C級ダブルス 優勝 難波・米村 ペア', w: 1400, h: 933, after: 'result-10-v4' },
        { src: 'assets/img/events/r8-kaicho-autumn/photo-07.webp', label: '男子C級ダブルス 準優勝 中井・吉田 ペア', w: 1400, h: 933, after: 'result-10-v4' },
      ],
      pdfs: [],
    },
    draw: {
      images: [
        img('r8-kaicho-autumn', 'draw-01.webp', 'プログラム（日程・注意事項）'),
        img('r8-kaicho-autumn', 'draw-02.webp', '男子B級・男子C級・女子B級ダブルス'),
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-kaicho-autumn/R8会長杯秋の部ダブルスプログラム（訂正版）.pdf', label: 'R8会長杯 秋の部 ダブルス プログラム（訂正版）', kb: 867 }],
    },
  },
  // 第22回京丹後市オープンミックスダブルステニス大会：要項（京丹後市テニス協会から届いた Word を PDF にしたもの。2026.11.2）
  'r8-kyotango-mixed': {
    outline: {
      images: [img('r8-kyotango-mixed', 'outline-01.webp', '要項')],
      pdfs: [{ src: 'assets/pdf/events/r8-kyotango-mixed/第22回京丹後市オープンミックスダブルス大会_要項.pdf', label: '要項', kb: 59 }],
    },
  },
  // 鳥大オープンテニス大会（12月・シングルス）：要項と申込用紙（1枚の紙に両方。2026.11.2 の訂正版：種目をダブルス→シングルスに訂正）
  'r8-tottori-univ-winter': {
    outline: { images: [img('r8-tottori-univ-winter', 'outline-01.webp', '要項・申込用紙')], pdfs: [] },
    entry: { images: [], pdfs: [{ src: 'assets/pdf/events/r8-tottori-univ-winter/R8鳥大オープンテニス大会_要項.pdf', label: '要項・申込用紙', kb: 222 }] },
    // ドロー（2026.12.2。鳥取大学硬式庭球部から届いたもの。男子シングルス・女子シングルス 5名）。
    //   12.3 男子シングルスをリドロー（改訂版。46名・シード7。主催者の不手際によるもの）
    draw: {
      images: [
        { src: 'assets/img/events/r8-tottori-univ-winter/draw-01-v2.webp', label: '男子シングルス（改訂版）', w: 1279, h: 2067 },
        { src: 'assets/img/events/r8-tottori-univ-winter/draw-02.webp', label: '女子シングルス', w: 1317, h: 485 },
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-tottori-univ-winter/R8鳥大オープンシングルスドロー（改訂版）.pdf', label: 'R8鳥大オープン シングルス ドロー（男子改訂版）', kb: 308 }],
    },
    // 結果（2026.12.11。鳥取大学硬式庭球部から届いたもの）と、男子の入賞者の写真（女子は掲載を希望されなかったので載せない）
    result: {
      images: [
        { src: 'assets/img/events/r8-tottori-univ-winter/result-01.webp', label: '男子シングルス', w: 1359, h: 2223 },
        { src: 'assets/img/events/r8-tottori-univ-winter/result-02.webp', label: '女子シングルス', w: 1382, h: 438 },
      ],
      pdfs: [
        { src: 'assets/pdf/events/r8-tottori-univ-winter/R8鳥大オープン男子シングルス結果.pdf', label: 'R8鳥大オープン 男子シングルス 結果', kb: 281 },
        { src: 'assets/pdf/events/r8-tottori-univ-winter/R8鳥大オープン女子シングルス結果.pdf', label: 'R8鳥大オープン 女子シングルス 結果', kb: 119 },
      ],
    },
    photo: {
      images: [
        { src: 'assets/img/events/r8-tottori-univ-winter/photo-01.webp', label: '男子シングルス 優勝 船川 凌我', w: 1400, h: 1050 },
        { src: 'assets/img/events/r8-tottori-univ-winter/photo-02.webp', label: '男子シングルス 準優勝 檜垣 直斗', w: 1400, h: 1050 },
      ],
      pdfs: [],
    },
  },
  // 鳥取県テニス選手権 シングルス：ドロー（2026.10.30。選手の所属を訂正した版）
  'r8-kensen-singles': {
    // 結果：運営システムのドローに結果を入れて、今の結果画像の形（DrawResultExporter）で描き直したもの（2026.12.5）。管理画面の結果画像の代わりに出す
    result: {
      replace: true,
      images: [
        { src: 'assets/img/events/r8-kensen-singles/result-01.webp', label: '一般男子シングルス', w: 2756, h: 2366 },
        { src: 'assets/img/events/r8-kensen-singles/result-02.webp', label: '男子45歳以上シングルス', w: 2252, h: 1134 },
        { src: 'assets/img/events/r8-kensen-singles/result-03.webp', label: '男子65歳以上シングルス', w: 2292, h: 1268 },
        { src: 'assets/img/events/r8-kensen-singles/result-04.webp', label: '一般女子シングルス', w: 1760, h: 776 },
        { src: 'assets/img/events/r8-kensen-singles/result-05.webp', label: '女子45歳以上シングルス', w: 1760, h: 776 },
      ],
      pdfs: [],
    },
    draw: {
      images: [
        img('r8-kensen-singles', 'draw-01.webp', 'プログラム'),
        img('r8-kensen-singles', 'draw-02.webp', '一般男子シングルス'),
        img('r8-kensen-singles', 'draw-03.webp', '男子45歳以上・65歳以上／一般女子・女子45歳以上シングルス（訂正）'),
      ],
      pdfs: [],
    },
  },
  // 鳥取県テニス選手権 ダブルス：要項と申込用紙（2026.10.26。11/13 締切）
  'r8-no18': {
    outline: { images: [img('r8-no18', 'outline-01.webp', '要綱')], pdfs: [] },
    // ドロー（2026.11.18 掲載。12面。表紙・注意事項／一般男子・男子45歳以上／男子65歳以上・一般女子・女子45歳以上）。
    //   11.19 お問い合わせを受けて、男子65歳以上ダブルス④ 梶 松寿さんの所属を「フリー」→「アスペック」に訂正（3ページ目の画像と PDF）。
    //   11.23 試合時間の変更（一般男子 2回戦 ⑬⑭の勝者－⑯ 9:40、男子45歳以上 1回戦 ③－④ 9:40→9:00・2回戦 ⑤の試合 10:20→9:40。2ページ目）
    draw: {
      images: [
        img('r8-no18', 'draw-01.webp', '表紙・注意事項'),
        img('r8-no18', 'draw-02-v2.webp', '一般男子・男子45歳以上ダブルス（訂正・試合時間の変更）'),
        img('r8-no18', 'draw-03-v2.webp', '男子65歳以上・一般女子・女子45歳以上ダブルス（訂正）'),
      ],
      pdfs: [{ src: 'assets/pdf/events/r8-no18/R8県選ダブルスドロー（訂正版2）.pdf', label: 'R8県選ダブルス ドロー（訂正版）', kb: 348 }],
    },
    entry: { images: [], pdfs: [{ src: 'assets/pdf/events/r8-no18/令和8年県選ダブルス申込用紙.pdf', label: '申込用紙', kb: 104 }] },
    // 結果（2026.11.29。大会運営システムの結果画像。決勝まで終わった種目から順に足す）
    result: {
      images: [
        { src: 'assets/img/events/r8-no18/result-01.webp', label: '一般男子ダブルス', w: 2232, h: 1498 },
        { src: 'assets/img/events/r8-no18/result-02.webp', label: '男子45歳以上ダブルス', w: 2032, h: 892 },
        { src: 'assets/img/events/r8-no18/result-03.webp', label: '男子65歳以上ダブルス', w: 2422, h: 1382 }, // 決勝は運営システムで「試合中」のままだったため、届いた結果（3-6 勝井・岡田）を入れて描いた
        { src: 'assets/img/events/r8-no18/result-04.webp', label: '一般女子ダブルス', w: 2170, h: 1058 },
        { src: 'assets/img/events/r8-no18/result-05.webp', label: '女子45歳以上ダブルス', w: 1760, h: 776 }, // 3ペアのリーグで1ペア欠場、2ペアの決勝1試合になったのでトーナメント（決勝）として描いた
      ],
      pdfs: [],
    },
    // 優勝ペアの写真（表彰状を持って。明るさとシネマ風の色に整えたもの）
    photo: {
      images: [
        { src: 'assets/img/events/r8-no18/photo-03.webp', label: '一般男子ダブルス 優勝 岸本・安田 ペア', w: 1400, h: 933, after: 'result-01' },
        { src: 'assets/img/events/r8-no18/photo-01-v3.webp', label: '男子45歳以上ダブルス 優勝 井崎・渡辺 ペア', w: 1400, h: 934, after: 'result-02' },
        { src: 'assets/img/events/r8-no18/photo-05.webp', label: '男子65歳以上ダブルス 優勝 勝井・岡田 ペア', w: 1400, h: 933, after: 'result-03' },
        { src: 'assets/img/events/r8-no18/photo-02-v3.webp', label: '一般女子ダブルス 優勝 楠瀬・赤井 ペア', w: 1400, h: 934, after: 'result-04' },
        { src: 'assets/img/events/r8-no18/photo-04.webp', label: '女子45歳以上ダブルス 優勝 谷口・小見山 ペア', w: 1400, h: 933, after: 'result-05' },
      ],
      pdfs: [],
    },
  },
};

// 結果の欄の上に出すお知らせ（notice）と、結果の欄の下に観戦ページへの案内を出すか（live）。EventResult.astro
// hidden: true … 結果（結果表・入賞者の写真・成績）を一旦すべて出さず、お知らせと観戦ページの案内だけにする（events.js）。
//               結果の画像・データは消さずに残しているので、hidden を外せば元の結果に戻る
export const EXTRA_RESULT_NOTES = {
  // 'r8-kaicho-autumn'：2026.11.15 夕方に結果全体を一旦非公開（hidden）にし、男子C級のスコアの誤りと順位（取得ゲーム率）を
  //   直して再び公開。お知らせ・観戦ページの案内はどちらも外した
};

// 結果の欄のいちばん上に置く YouTube の動画（大会の slug → { id, title }。EventResult.astro。大会ページと結果だけのページの両方に出る）
export const EXTRA_RESULT_VIDEOS = {
  // 2026 プリンスオープン（11/22）：当日の様子の動画（協会の YouTube チャンネル。2026.11.25 7:00 公開）
  'r8-prince-open': { id: 'ziZ1lDW5_iI', title: '2026 プリンスオープン チーム対抗戦 大会の様子' },
  // 鳥取県テニス選手権 ダブルス（11/29）：当日の様子の動画（協会の YouTube チャンネル）
  'r8-no18': { id: '1Y5cTt0i57A', title: '鳥取県テニス選手権 ダブルス 大会の様子' },
};

// ドローのページの上に出すお知らせ（draw-<slug>.html。id はページ内の位置 #id に使う。お知らせのリンク先に #id を付ける）
export const EXTRA_DRAW_NOTICES = {
  // 鳥大オープンテニス大会（12/6）：天候のため開始を1時間遅らせる（主催の鳥取大学硬式庭球部から 2026.12.5 に依頼）
  'r8-tottori-univ-winter': [
    {
      id: 'time-change',
      head: '【12/6】開始時刻を1時間遅らせます',
      lines: [
        '天候が不安定なため、12月6日（日）の鳥大オープンテニス大会は開始時刻を1時間遅らせます。',
        '受付は 9:00 から（もとは 8:30 から）、試合開始は 10:00（もとは 9:00）です。',
      ],
    },
  ],
  // 2026 プリンスオープン（11/22）：当日の動画撮影（SNS・ホームページ用）。大会運営委員の了承を得て 2026.11.19 に告知
  'r8-prince-open': [
    {
      id: 'filming',
      head: '当日の動画撮影について',
      lines: [
        '当日は、SNS（Instagram など）やホームページで大会の様子をお伝えするため、会場で動画を撮影します。撮影することは、当日も会場の放送でお知らせします。',
        '映りたくない方は、事前にお問い合わせフォームからご連絡いただくか、当日、大会本部または撮影担当にお声がけください。',
      ],
      link: { href: 'contact.html', label: 'お問い合わせフォーム' },
    },
  ],
};

// 独立したお知らせのページ（notice-<id>.html。落とし物など。写真つき可）。お知らせ（EXTRA_NEWS）の href から飛ぶ
export const EXTRA_NOTICE_PAGES = {
  // 鳥取県テニス選手権 ダブルス（11/29）：大会本部に置いてあった落とし物（黒い中綿のフード付きジャケット）
  'lost-20261129': {
    date: '2026-11-29',
    title: '落とし物のお知らせ',
    sub: '鳥取県テニス選手権 ダブルス（11月29日・ヤマタスポーツパーク）',
    lines: [
      '11月29日（日）の鳥取県テニス選手権 ダブルスで、大会本部に黒いジャケット（サイズL・フード付き・中綿。背中に白い「CAPTURE」の文字）が置いてありました。',
      '鳥取県民体育館の受付でお預かりしています。お心当たりの方は、県民体育館の受付でお受け取りください。',
    ],
    info: [['落とし物', '黒いジャケット（フード付き・中綿。背中に白い「CAPTURE」の文字）'], ['サイズ', 'L'], ['置いてあった場所', '大会本部'], ['お預かり', '鳥取県民体育館 受付'], ['住所', '鳥取県鳥取市布勢146-1（ヤマタスポーツパーク内）'], ['電話', '0857-31-6911（鳥取県民体育館事務所）']],
    image: { src: 'assets/img/events/r8-no18/lost-01.webp', w: 1200, h: 901, alt: '落とし物の黒いジャケット（背中に白い CAPTURE の文字）' },
  },
};

export const EXTRA_WINNERS = {
  // 鳥取県テニス選手権 ダブルス（11/29）：決勝まで終わった種目（大会運営システムの結果のとおり）
  'r8-no18': [
    { category: '一般男子ダブルス', award: '優勝', name: '岸本・安田 ペア' },
    { category: '一般男子ダブルス', award: '準優勝', name: '平木・山本 ペア' },
    { category: '男子45歳以上ダブルス', award: '優勝', name: '井崎・渡辺 ペア' },
    { category: '男子45歳以上ダブルス', award: '準優勝', name: '金澤・川瀬 ペア' },
    { category: '男子65歳以上ダブルス', award: '優勝', name: '勝井・岡田 ペア' },
    { category: '男子65歳以上ダブルス', award: '準優勝', name: '大村・岸野 ペア' },
    { category: '一般女子ダブルス', award: '優勝', name: '楠瀬・赤井 ペア' },
    { category: '一般女子ダブルス', award: '準優勝', name: '遠藤・岩本 ペア' },
    { category: '女子45歳以上ダブルス', award: '優勝', name: '谷口・小見山 ペア' },
    { category: '女子45歳以上ダブルス', award: '準優勝', name: '山根・山方 ペア' },
  ],
  // 第41回市長杯（11/23）：対戦成績表・ドローの記録のとおり（男子A級・女子B級は3位まで）
  'r8-shicho': [
    { category: '男子A級シングルス', award: '優勝', name: '小川 拓' },
    { category: '男子A級シングルス', award: '準優勝', name: '中瀬 麻琴' },
    { category: '男子A級シングルス', award: '3位', name: '岡墻 篤典' },
    { category: '男子B級シングルス', award: '優勝', name: '戸杉 和博' },
    { category: '男子B級シングルス', award: '準優勝', name: '田中 佑樹' },
    { category: '男子C級シングルス', award: '優勝', name: '入江 愛斗' },
    { category: '男子C級シングルス', award: '準優勝', name: '松尾 慶輔' },
    { category: '女子B級シングルス', award: '優勝', name: '谷口 恵子' },
    { category: '女子B級シングルス', award: '準優勝', name: '岡田 友子' },
    { category: '女子B級シングルス', award: '3位', name: '山下 萌花' },
    { category: '女子C級シングルス', award: '優勝', name: '岩本 郁江' },
    { category: '女子C級シングルス', award: '準優勝', name: '金藤 裕子' },
  ],
  // 2026 プリンスオープン チーム対抗戦（11/22）：順位別トーナメントごとの優勝・準優勝（結果のトーナメント表のとおり）
  'r8-prince-open': [
    { category: '1位トーナメント', award: '優勝', name: '楠瀬翔子絶対王政' },
    { category: '1位トーナメント', award: '準優勝', name: 'ENJOY！' },
    { category: '2位トーナメント', award: '優勝', name: 'エール！' },
    { category: '2位トーナメント', award: '準優勝', name: 'すぷらとぅーん' },
    { category: '3位トーナメント', award: '優勝', name: 'SUPER☆細ぴー' },
    { category: '3位トーナメント', award: '準優勝', name: '湖山池TC' },
    { category: '4位トーナメント', award: '優勝', name: 'TUES Tennis Team' },
    { category: '4位トーナメント', award: '準優勝', name: 'ウルトラマリン' },
  ],
  // 第62回会長杯（秋季）：表彰状のとおり（男子B級は 1位・2位トーナメントの結果）。女子B級は 1位・2位・3位トーナメントごと
  'r8-kaicho-autumn': [
    // 男子B級も 1位・2位／3位・4位トーナメントごとに出す
    { category: '男子B級ダブルス 1位・2位トーナメント', award: '優勝', name: '岸本・安田 ペア' },
    { category: '男子B級ダブルス 1位・2位トーナメント', award: '準優勝', name: '北村・山本 ペア' },
    { category: '男子B級ダブルス 3位・4位トーナメント', award: '優勝', name: '遠藤・吉識 ペア' },
    { category: '男子B級ダブルス 3位・4位トーナメント', award: '準優勝', name: '谷口・近藤 ペア' },
    { category: '男子C級ダブルス', award: '優勝', name: '難波・米村 ペア' },
    { category: '男子C級ダブルス', award: '準優勝', name: '中井・吉田 ペア' },
    // 女子B級は 1位・2位・3位トーナメント（A1 対 B1 など）ごとに出す
    { category: '女子B級ダブルス 1位トーナメント', award: '優勝', name: '高木・遠藤 ペア' },
    { category: '女子B級ダブルス 1位トーナメント', award: '準優勝', name: '小見山・谷口 ペア' },
    { category: '女子B級ダブルス 2位トーナメント', award: '優勝', name: '山本・大田 ペア' },
    { category: '女子B級ダブルス 2位トーナメント', award: '準優勝', name: '田苗・鳥飼 ペア' },
    { category: '女子B級ダブルス 3位トーナメント', award: '優勝', name: '米谷・藤田 ペア' },
    { category: '女子B級ダブルス 3位トーナメント', award: '準優勝', name: '山根・田中 ペア' },
  ],
};

export const EXTRA_TOURNAMENTS = [
  // 第22回京丹後市オープンミックスダブルステニス大会（12/6。京丹後市テニス協会の主催。申込は同協会のエントリーフォーム）
  //   11/27 締切で受付終了。トップの直近大会からは外した（card: false。大会一覧・大会ページには残る）
  {
    slug: 'r8-kyotango-mixed',
    name: '第22回京丹後市オープンミックスダブルステニス大会', nendo: '2026', no: '', kind: '預かり',
    event: 'ミックスダブルス（一般クラス／100歳クラス）', date: '2026-12-06', label: '12月6日（日）',
    place: '峰山総合公園テニスコート（京都府京丹後市）',
    spare_date: '', spare_venue: '', spare_note: '予備日なし',
    due: '11/27（金）20:00', state: '受付終了', reg: '登録不要',
    host: '京丹後市テニス協会',
    note: '京丹後市テニス協会が主催するオープン大会です（ミックスダブルス。一般クラスと、ペアの年齢の合計が100歳以上の100歳クラス。各クラス4組以上で成立）。参加料は1ペア3,300円（保険料込み・当日会場で支払い。高校生以下は半額）。申込は京丹後市テニス協会のホームページにあるエントリーフォームから行ってください（100歳クラスは生年月日を必ず記入。本人以外の申込はできません）。ドローも同ホームページに掲載されます。',
    link_label: '京丹後市テニス協会のホームページで申し込む', link_url: 'https://kyotangotennis.sakura.ne.jp/',
    card: false, materials: [], winners: [], legacy_materials: {},
  },
  // 鳥大オープンテニス大会（12月・シングルス）。要項・申込用紙は 2026.11.2 の訂正版（申込期限 11/27）
  {
    slug: 'r8-tottori-univ-winter',
    name: '鳥大オープンテニス大会', nendo: '2026', no: '', kind: '預かり',
    event: '男女シングルス', date: '2026-12-06', label: '12月6日（日）',
    place: '鳥取大学テニスコート',
    spare_date: '', spare_venue: '', spare_note: '',
    due: '11/27', state: '受付終了', reg: '登録不要',
    host: '鳥取大学硬式庭球部',
    note: '鳥取大学硬式庭球部が主催する大会です（男子シングルス・女子シングルス。1セットマッチ・セルフジャッジ、決勝のみ8ゲームズプロセット）。参加費は1人1,500円で、当日の受付で集めます。申込用紙は鳥取大学硬式庭球部の部室か、テニスショップ フラシーノへ届けてください（11/27 まで）。雨で中止のときは30分前までに連絡があります。協会は要項・ドロー・結果の掲載に協力しています。',
    link_label: '', link_url: '',
    card: true, materials: [], winners: [], legacy_materials: {},
  },
];

export const EXTRA_REVISIONS = {
  'r8-shicho': [
    { date: '2026-11-27', section: '結果', text: '男子B級シングルス Fリーグの田中 憲一さんの試合のスコアを訂正しました（成川 速大さんとは5-6、田中 達也さんとは3-6）。順位に変わりはありません。' },
    { date: '2026-11-21', section: 'ドロー', text: '男子A級シングルス Bリーグ⑥の伊藤 啓介さんが欠場のため、Cリーグ⑬の細川 善貴さんがBリーグ⑥に入ります。ドローは訂正版に差し替えています（当日のプログラムは印刷済みのため訂正前のままです）。' },
  ],
  'r8-no18': [
    { date: '2026-11-23', section: 'ドロー', text: '試合時間を変更しました。一般男子ダブルス 2回戦（⑬・⑭の勝者 対 ⑯）は9:40、男子45歳以上ダブルス 1回戦（③ 対 ④）は9:40→9:00、2回戦（③・④の勝者 対 ⑤）は10:20→9:40です。ドローは訂正版に差し替えています。' },
    { date: '2026-11-19', section: 'ドロー', text: '男子65歳以上ダブルス④ 梶 松寿さんの所属を「フリー」から「アスペック」に訂正しました。ドローは訂正版に差し替えています。' },
  ],
  'r8-prince-open': [
    { date: '2026-11-18', section: 'ドロー', text: '注意事項⑨を「各順位別トーナメント優勝・準優勝チームに賞品を進呈」、⑩を「各順位別トーナメント1・2回戦敗退チームに抽選でプレゼントを進呈」に訂正しました。あわせて選手名簿に追加・変更がありました（Bリーグ はっぴ～♪ばうわ、Cリーグ カペリス、Eリーグ 湖山池TC、Fリーグ プラセール レト）。ドローは訂正版に差し替えています。' },
  ],
  'r8-kaicho-autumn': [
    { date: '2026-11-05', section: 'ドロー', text: '男子B級ダブルス Cリーグの選手名の誤りを訂正しました。' },
    { date: '2026-11-03', section: 'ドロー', text: '男子C級ダブルスの決勝リーグの組み合わせを差し替え、試合方式を「6ゲームマッチ・ノーアド（6-6タイブレーク）」に訂正しました（注意事項の記載のとおりです）。' },
  ],
  'r8-tottori-univ-winter': [
    { date: '2026-12-03', section: 'ドロー', text: '男子シングルスのドローを改訂版に差し替えました（主催の鳥取大学硬式庭球部によるリドロー）。' },
    { date: '2026-11-02', section: '要項', text: '種目を「男子ダブルス・女子ダブルス」から「男子シングルス・女子シングルス」に訂正しました。要項・申込用紙は訂正版に差し替えています。' },
  ],
  'r8-kensen-singles': [
    { date: '2026-10-30', section: 'ドロー', text: '男子45歳以上・65歳以上／一般女子・女子45歳以上シングルスのドローで、選手の所属を訂正しました。' },
  ],
};

// 開催日でも「速報」（観戦ページへのボタン・大会ページの結果速報の欄）を出さない大会（event-buttons.js・LiveResultBox.astro）
export const NO_LIVE = [
  'r8-shicho', // 第41回市長杯（11/23）：観戦ページに会長杯の速報が出てしまったため、速報自体を取りやめ
  'r8-tottori-univ-winter', // 鳥大オープン（12/6）：運営システムでの速報はしていない
];

export const STATE_FORCE = {
  'r8-no18': '終了', // 鳥取県テニス選手権ダブルス：11/29 の速報を終えて結果を掲載
  'r8-kaicho-autumn': '終了', // 第62回会長杯（秋季）：11/15 の速報を終えて結果を掲載
};

// 何日かにわたる大会の、カレンダー（ScheduleCalendar.astro）に1日ずつ出す日程と、2つ目以降の締切・ドロー会議（日付は 'YYYY-MM-DD'）。
//   days があれば、その大会はカレンダーで開催日の1行の代わりに、この日ごとの行になる
export const CALENDAR_DAYS = {
  // 第54回尾坂杯（要項：前期ダブルス 12/27・1/3・1/9、後期シングルス 2/20・2/23。締切 前期 12/11・後期 2/5、ドロー会議 12/12・2/6）
  'r8-no19': {
    days: [
      { date: '2026-12-27', label: '前期', event: '男子45歳以上・55歳以上・65歳以上ダブルス', place: '鳥取市民体育館' },
      { date: '2027-01-03', label: '前期', event: '男子A級ダブルス／女子A級・B級ダブルス', place: '鳥取市民体育館' },
      { date: '2027-01-09', label: '前期', event: '男子B級ダブルス／女子45歳以上ダブルス', place: '鳥取産業体育館' },
      { date: '2027-02-20', label: '後期', event: '男子B級シングルス', place: '鳥取産業体育館' },
      { date: '2027-02-23', label: '後期', event: '男子A級・女子A級・B級・45歳以上シングルス（産業体育館）／男子C級・45歳以上・55歳以上・65歳以上シングルス（市民体育館）', place: '鳥取産業体育館・鳥取市民体育館' },
    ],
    more: [{ due: '2027-02-05', draw: '2027-02-06', label: '後期' }],
    // トップの直近大会で「ドロー」のボタンを押せるようにする期（days の label）。ドローを載せた期だけ。後期のドローを載せたら '後期' を足す
    drawLabels: ['前期'],
  },
};

// 前期・後期のように、締切が分かれている大会（CALENDAR_DAYS で日ごとの行に分けている大会）の、いま受け付けている期。
//   管理画面の申込締切（DUE_OVERRIDE）は前期のままなので、前期の締切を過ぎると大会全体が受付終了になる。
//   そのあいだも、ここに書いた期（label。CALENDAR_DAYS の days の label）の締切（due。'月/日'）までは、
//   トップの「エントリー受付中の大会」に、その期の開催日・種目・会場で1行出す（index.html.astro）。due の 20:00 を過ぎれば自動で外れる。
//   全部の期の受付が終わったら、この行は消してよい（残っていても、締切後は何も出ない）。
export const ENTRY_PHASE = {
  'r8-no19': { label: '後期', due: '2/5' }, // 第54回尾坂杯：後期（シングルス）は 2027.2.5 20:00 まで受付
};

// 管理画面の申込締切の代わりに出す締切（管理画面が「—」のままのときなど。schedule.js）。m/d の形なら、その日の 20:00 に自動で受付終了になる
export const DUE_OVERRIDE = {
  'r8-no19': '12/11', // 第54回尾坂杯：前期（ダブルス）の締切。後期（シングルス）は 2/5 締切。前期が締め切られたら 2/5 に書き換える
};

export const STATE_OVERRIDE = {
  'r8-no19': '受付中', // 第54回尾坂杯（前期 12/11・後期 2/5 締切）
  'r8-no18': '受付中',
};

export const EXTRA_CARDS = [
  'r8-no19', // 第54回尾坂杯（受付中。前期 12/11・後期 2/5 締切）
  'r8-no18', // 鳥取県テニス選手権 ダブルス（受付中。11/13 締切）
  'r8-tottori-univ-winter', // 鳥大オープンテニス大会（12/6。11/27 締切。12/2 ドロー掲載）
];

// short … 全ページ上部の赤い帯（important のとき）に出す短い文。要点だけにする（無ければ title を出す）
export const EXTRA_NEWS = [
  { slug: 'official-20261217-osaka-draw', date: '2026-12-17', createdAt: '2026-12-17T18:00:00+09:00', category: '大会', title: '第54回尾坂杯鳥取室内テニス大会 前期（ダブルス）のドローを掲載しました', href: 'draw-r8-no19.html' },
  { slug: 'official-20261211-tottori-univ-result', date: '2026-12-11', createdAt: '2026-12-11T14:00:00+09:00', category: '大会', title: '鳥大オープンテニス大会（12/6）の結果を掲載しました', href: 'result-r8-tottori-univ-winter.html' },
  { slug: 'official-20261205-tottori-univ-delay', date: '2026-12-05', createdAt: '2026-12-05T12:00:00+09:00', category: '大会', title: '【12/6 鳥大オープン】天候のため開始を1時間遅らせます（受付 9:00〜・試合開始 10:00）', href: 'draw-r8-tottori-univ-winter.html#time-change' },
  { slug: 'official-20261203-tottori-univ-redraw', date: '2026-12-03', createdAt: '2026-12-03T09:00:00+09:00', category: '大会', title: '鳥大オープンテニス大会（12/6）の男子シングルスのドローを改訂版に差し替えました（リドロー）', href: 'draw-r8-tottori-univ-winter.html' },
  { slug: 'official-20261202-kensen-d-youtube', date: '2026-12-02', createdAt: '2026-12-02T19:22:00+09:00', category: '大会', title: '鳥取県テニス選手権 ダブルス（11/29）の動画を YouTube で公開しました', href: 'event-r8-no18.html#result' },
  { slug: 'official-20261202-tottori-univ-draw', date: '2026-12-02', createdAt: '2026-12-02T10:00:00+09:00', category: '大会', title: '鳥大オープンテニス大会（12/6）のドローを掲載しました', href: 'draw-r8-tottori-univ-winter.html' },
  { slug: 'official-20261129-kensen-d-lost', date: '2026-11-29', createdAt: '2026-11-29T15:40:00+09:00', category: '大会', title: '落とし物のお知らせ（11/29 鳥取県テニス選手権ダブルス・黒いジャケット）', href: 'notice-lost-20261129.html' },
  { slug: 'official-20261127-osaka-outline', date: '2026-11-27', createdAt: '2026-11-27T12:00:00+09:00', category: '大会', title: '第54回尾坂杯鳥取室内テニス大会の要項を掲載しました（前期ダブルス 12/11・後期シングルス 2/5 締切）', href: 'event-r8-no19.html' },
  { slug: 'official-20261125-shicho-result', date: '2026-11-25', createdAt: '2026-11-25T09:15:00+09:00', category: '大会', title: '第41回鳥取市長杯テニス大会（11/23）の結果を掲載しました', href: 'event-r8-shicho.html#result' },
  { slug: 'official-20261125-prince-youtube', date: '2026-11-25', createdAt: '2026-11-25T07:00:00+09:00', category: '大会', title: '2026 プリンスオープン チーム対抗戦（11/22）の動画を YouTube で公開しました', href: 'event-r8-prince-open.html#result' },
  { slug: 'official-20261123-prince-result', date: '2026-11-23', createdAt: '2026-11-23T20:30:00+09:00', category: '大会', title: '2026 プリンスオープン チーム対抗戦（11/22）の結果を掲載しました', href: 'event-r8-prince-open.html#result' },
  { slug: 'official-20261123-kensen-d-draw-time', date: '2026-11-23', createdAt: '2026-11-23T09:00:00+09:00', category: '大会', title: '鳥取県テニス選手権ダブルス（11/29）のドローを訂正しました（一般男子・男子45歳以上の試合時間の変更）', href: 'draw-r8-no18.html' },
  { slug: 'official-20261121-shicho-draw-fix', date: '2026-11-21', createdAt: '2026-11-21T10:00:00+09:00', category: '大会', title: '第41回鳥取市市長杯テニス大会（11/23）のドローを訂正しました（男子A級シングルスの選手の変更）', href: 'draw-r8-shicho.html' },
  { slug: 'official-20261119-kensen-d-draw-fix', date: '2026-11-19', createdAt: '2026-11-19T08:00:00+09:00', category: '大会', title: '鳥取県テニス選手権ダブルス（11/29）のドローを訂正しました（男子65歳以上ダブルスの選手の所属）', href: 'draw-r8-no18.html' },
  { slug: 'official-20261119-prince-filming', date: '2026-11-19', createdAt: '2026-11-19T07:00:00+09:00', category: '大会', title: '2026 プリンスオープン チーム対抗戦（11/22）当日の動画撮影についてのお知らせ', href: 'draw-r8-prince-open.html#filming' },
  { slug: 'official-20261118-kensen-d-draw', date: '2026-11-18', createdAt: '2026-11-18T14:40:00+09:00', category: '大会', title: '鳥取県テニス選手権ダブルス（11/29）のドローを掲載しました', href: 'draw-r8-no18.html' },
  { slug: 'official-20261118-prince-draw-fix', date: '2026-11-18', createdAt: '2026-11-18T14:30:00+09:00', category: '大会', title: '2026 プリンスオープン チーム対抗戦（11/22）のドローを訂正しました（注意事項⑨⑩・選手名簿の追加）', href: 'draw-r8-prince-open.html' },
  { slug: 'official-20261115-kaicho-autumn-result', date: '2026-11-15', createdAt: '2026-11-15T16:45:00+09:00', category: '結果', title: '第62回鳥取市テニス協会会長杯（秋季）の結果を掲載しました', href: 'result-r8-kaicho-autumn.html' },
  { slug: 'official-20261113-shicho-draw', date: '2026-11-13', createdAt: '2026-11-13T07:55:00+09:00', category: '大会', title: '第41回鳥取市市長杯テニス大会（11/23）のドローを掲載しました', href: 'draw-r8-shicho.html' },
  { slug: 'official-20261105-kaicho-autumn-draw-name-fix', date: '2026-11-05', createdAt: '2026-11-05T14:45:00+09:00', category: '大会', title: '第62回鳥取市テニス協会会長杯（秋季・11/15）のドローを訂正しました（男子B級Cリーグの選手名）', href: 'draw-r8-kaicho-autumn.html' },
  { slug: 'official-20261103-kaicho-autumn-draw-fix', date: '2026-11-03', createdAt: '2026-11-03T11:30:00+09:00', category: '大会', title: '第62回鳥取市テニス協会会長杯（秋季・11/15）のドローを訂正しました（男子C級の組み合わせ・試合方式は6ゲームマッチ）', href: 'draw-r8-kaicho-autumn.html' },
  { slug: 'official-20261102-kaicho-autumn-draw', date: '2026-11-02', createdAt: '2026-11-02T19:15:00+09:00', category: '大会', title: '第62回鳥取市テニス協会会長杯（秋季・11/15）のドローを掲載しました', href: 'draw-r8-kaicho-autumn.html' },
  { slug: 'official-20261102-kyotango-mixed-outline', date: '2026-11-02', category: '大会', title: '京丹後市オープンミックスダブルス大会（12/6）の要項を掲載しました（11/27締切）', href: 'outline-r8-kyotango-mixed.html' },
  { slug: 'official-20261102-tottori-univ-outline-fix', date: '2026-11-02', category: '大会', title: '鳥大オープンテニス大会（12/6）の要項を訂正しました（種目はダブルスではなくシングルスです）', href: 'outline-r8-tottori-univ-winter.html' },
  { slug: 'official-20261101-tottori-univ-outline', date: '2026-11-01', category: '大会', title: '鳥大オープンテニス大会（12/6）の要項・申込用紙を掲載しました（11/27締切）', href: 'outline-r8-tottori-univ-winter.html' },
  { slug: 'official-20261030-kensen-s-draw', date: '2026-10-30', category: '大会', title: '鳥取県テニス選手権シングルスのドローを掲載しました（選手の所属を訂正）', href: 'draw-r8-kensen-singles.html' },
  { slug: 'official-20261026-kensen-d-outline', date: '2026-10-26', category: '大会', title: '鳥取県テニス選手権ダブルスの要項・申込用紙を掲載しました（11/13締切）', href: 'outline-r8-no18.html' },
];
