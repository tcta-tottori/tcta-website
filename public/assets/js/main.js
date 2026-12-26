/*!
 * 鳥取市テニス協会 公式サイト — 共通スクリプト
 * すべての機能は「その要素がページにあるときだけ」動きます。
 */
(function () {
  'use strict';

  // 軽量モード（html.is-lite。Base.astro の <head> が端末に覚えた設定から付ける）は、動きを減らす設定と同じに扱う
  var isLite = document.documentElement.classList.contains('is-lite');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || isLite;
  // トップのリンク集の VIEW ALL を押したあと、流れるバナーを止めておく（initLinksLeave）
  var marqueeFrozen = false;

  /* ---------- オープニング（全画面の映像） ----------
     出すかどうかは Base.astro の <head> 内スクリプトが決め済み（html.splash-on）。
     ここは「必ず幕を上げる」ことに責任を持つ。再生完了・読み込み失敗・
     自動再生の拒否（省電力モードなど）・時間切れのどれでも本文へ進める。 */
  function initSplash() {
    var root = document.documentElement;
    if (!root.classList.contains('splash-on')) return;

    var splash = document.querySelector('.splash');
    if (!splash) { root.classList.remove('splash-on'); return; }

    var video = splash.querySelector('video');
    var timer;
    var done = false;
    // 溶かし始めを終わりより少し手前に取り、映像＋切り替えでちょうど6秒に収める。
    // 映像の終盤はロゴが静止しているため、早めに始めても見た目は変わらない。
    var LEAD = .6;

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { sessionStorage.setItem('tcta-splash', 'done'); } catch (e) {}
      splash.classList.add('is-out');
      // ここで初めてヒーローの登場アニメーションが動き出す
      root.classList.remove('splash-on');
      // 溶け終わってから取り除く（CSS の .splash.is-out の 0.8 秒に合わせる）
      setTimeout(function () {
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, 900);
    }

    // 保険。映像が届かない・再生されない場合でも、ここで必ず本文へ進む。
    // このスクリプトは defer なので、外部CSSの読み込みが遅いと実行自体が遅れる。
    // そのときは映像が先に進んでいるので、残り時間を見て掛け直す。
    function armFallback() {
      clearTimeout(timer);
      var left = 3.4;
      if (video && isFinite(video.duration) && video.duration > 0) {
        left = Math.max(0, video.duration - video.currentTime - LEAD);
      }
      timer = setTimeout(finish, (left + 1) * 1000);
    }
    armFallback();

    if (video) {
      // 実行が遅れて、すでに再生し終えていた場合はすぐ幕を上げる
      if (video.ended) { finish(); return; }

      // 終わり際まで来たら、再生完了を待たずに溶かし始める
      video.addEventListener('timeupdate', function () {
        if (isFinite(video.duration) && video.duration > 0 &&
            video.currentTime >= video.duration - LEAD) finish();
      });
      video.addEventListener('ended', finish);
      video.addEventListener('error', finish);
      video.addEventListener('loadedmetadata', armFallback);
      video.addEventListener('playing', armFallback);

      var playing = video.play();
      if (playing && typeof playing.catch === 'function') playing.catch(finish);
    }

    splash.addEventListener('click', finish);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    });
  }

  /* ---------- 軽量モードの切り替え ----------
     スイッチ（data-lite-toggle。LiteToggle.astro）は、トップのヒーロー・メニュー・オープニングの3か所。
     設定は端末に覚え（localStorage の tcta-lite）、ページを開き直して反映する（動きの仕組みは読み込み時に決まるため）。 */
  function initLite() {
    var save = function (on) {
      try { if (on) localStorage.setItem('tcta-lite', '1'); else localStorage.removeItem('tcta-lite'); } catch (e) {}
    };
    document.querySelectorAll('[data-lite-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(isLite));
      var st = b.querySelector('[data-lite-state]');
      if (st) st.textContent = isLite ? 'ON' : 'OFF';
      b.addEventListener('click', function (e) {
        // オープニングの上のスイッチは、オープニングの「押したら閉じる」より先に処理し、開き直したあとはオープニングを出さない
        if (b.closest('.splash')) {
          e.stopPropagation();
          try { sessionStorage.setItem('tcta-splash', 'done'); } catch (x) {}
        }
        save(!isLite);
        location.reload();
      });
    });
  }

  /* ---------- スクロール連動フェード（.rv） ---------- */
  /* 縦に長いまとまりの中の1枚ずつ（結果表・写真・一覧の行など）。まとまり（.rv）が出たあとも、
     画面の外にあった分はスクロールして見えてきたときに1枚ずつ出す（.rv-in。同じときに入った分は --rvi で少しずつずらす） */
  var RV_ITEMS = 'main .sheet, main .gallery__item, main .rlist > li, main .rblock__cat, main .dl-item, main .qa__item, main .pdfbtn';
  var RV_SKIP = '.pdfv, .marquee, .carousel, .tl, .gallery-peek, .news-all';
  var revealIO = null;
  /** 隠れていた部分（年度のタブを切り替えたときなど）の .rv-in を、もう一度出し直す */
  function revealAgain(root) {
    if (!revealIO || !root) return;
    root.querySelectorAll('.rv-in').forEach(function (el) {
      el.classList.remove('on');
      revealIO.observe(el);
    });
  }

  function initReveal() {
    // .ghost（見出し右の大きな英字）も同じ仕組みで、右からスライドインさせる
    var targets = document.querySelectorAll('.rv, .ghost');
    var items = Array.prototype.filter.call(document.querySelectorAll(RV_ITEMS), function (el) {
      return !el.classList.contains('rv') && !el.closest(RV_SKIP);
    });
    if (!targets.length && !items.length) return;

    if (!('IntersectionObserver' in window) || reduceMotion) return; // そのまま表示
    // トップのリンク集から並べ替えて移ってきたとき（Base.astro の html.is-links-arrive）は、出現の動きを流さずそのまま見せる
    if (document.documentElement.classList.contains('is-links-arrive')) return;

    document.body.classList.add('jsrv');
    items.forEach(function (el) { el.classList.add('rv-in'); });
    var io = revealIO = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (e) {
        if (e.isIntersecting && e.target.classList.contains('rv-in')) {
          var it = e.target;
          it.style.setProperty('--rvi', String(Math.min(k++, 8)));
          it.classList.add('on');
          io.unobserve(it);
          return;
        }
        if (e.isIntersecting) {
          var el = e.target;
          el.classList.add('on');
          io.unobserve(el);
          // 出し遅れ（style の transition-delay。お知らせの行など）は、出終わったら外す（ホバーの色の変化まで遅れないように）
          var d = parseFloat(el.style.transitionDelay);
          if (d > 0) setTimeout(function () { el.style.transitionDelay = ''; }, (d + 0.8) * 1000);
        }
      });
      // 閾値は 0 にしておく。割合で判定すると、一覧表のように画面より背の高い要素が永久に表示されないことがある。
      // 出すタイミングは、要素の上端が画面の下から 1/7（≒14.3%）の線より上に来たとき（画面の 6/7 より上に入ったら出す）。
    }, { threshold: 0, rootMargin: '0px 0px -14.3% 0px' });

    requestAnimationFrame(function () {
      targets.forEach(function (el) { io.observe(el); });
      items.forEach(function (el) { io.observe(el); });
    });
  }

  /* ---------- リンク集の流れ ----------
     いつも一定の速さで流しておくが、指でなぞる・ホイールを回すなど
     触られたらそのぶん素直に動かし、手が離れて3秒ほど経ったらまた流し出す。
     カードは中身が2組並んでいるので、半分進んだところで戻せば継ぎ目なく回る。 */
  function initMarquee() {
    if (reduceMotion) return;
    Array.prototype.forEach.call(document.querySelectorAll('.marquee'), startMarquee);
  }

  /* 1段ぶんを流す。data-marquee-dir が 1 なら右から左、-1 なら左から右。 */
  function startMarquee(view) {
    var track = view.querySelector('.marquee__track');
    if (!track) return;

    var SPEED = 50;       // px/秒
    var RESUME = 3000;    // 触ったあと、また流れ出すまで
    var dir = Number(view.getAttribute('data-marquee-dir')) || 1;
    var half = 0;
    var holdUntil = 0;    // この時刻まではこちらから動かさない
    var hovering = false;
    var onScreen = true;
    var last = 0;

    var measure = function () {
      half = track.scrollWidth / 2;
      // 左へ流す段は、巻き戻せるよう後半の先頭から始める
      if (dir < 0 && view.scrollLeft < 1) view.scrollLeft = half;
    };
    measure();
    window.addEventListener('resize', measure);

    // 触られたら止める。ホイールも指も同じ扱い。
    var hold = function () { holdUntil = performance.now() + RESUME; };
    ['pointerdown', 'touchstart', 'wheel'].forEach(function (ev) {
      view.addEventListener(ev, hold, { passive: true });
    });
    /* マウスを乗せているあいだは止め、離れたらすぐ戻す。
       ただしバナーを別タブで開くと、そのまま離れて mouseleave が来ないことがある。
       止まったままになるので、画面を離れた・戻ってきた時点でも必ず解除する。 */
    var release = function () { hovering = false; };
    view.addEventListener('mouseenter', function () { hovering = true; });
    ['mouseleave', 'pointerleave', 'pointercancel'].forEach(function (ev) {
      view.addEventListener(ev, release, { passive: true });
    });
    window.addEventListener('blur', release);
    window.addEventListener('focus', release);
    window.addEventListener('pageshow', function () { release(); holdUntil = 0; });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { release(); holdUntil = 0; }
    });

    // 画面の外にあるあいだは動かさない（毎コマの処理そのものを止め、戻ってきたら再開する）
    var running = false;
    var run = function () {
      if (running) return;
      running = true;
      requestAnimationFrame(function (now) { last = now; requestAnimationFrame(tick); });
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        if (onScreen) run();
      }, { threshold: 0 }).observe(view);
    }

    var tick = function (now) {
      var dt = (now - last) / 1000;
      last = now;
      // タブを離れていた等で間が空いたフレームは、飛ばさず捨てる
      if (dt > 0 && dt < .1 && onScreen && !hovering && !marqueeFrozen && now >= holdUntil) {
        view.scrollLeft += SPEED * dt * dir;
      }
      // 端に来たら半分ぶん入れ替える（見た目は同じなので継ぎ目が出ない）
      if (half > 0) {
        if (view.scrollLeft >= half) view.scrollLeft -= half;
        else if (view.scrollLeft < 1) view.scrollLeft += half;
      }
      if (!onScreen) { running = false; return; }
      requestAnimationFrame(tick);
    };
    run();
  }

  /* ---------- トップのリンク集の VIEW ALL ----------
     押したら、流れているバナーをその場で止めて白い地を敷き、裏でリンク集のページを見えない iframe に読み込んで
     各バナーの実際の位置（画面の上端から）を測る。バナーの写しを、今の位置からその実際の位置へ1枚ずつ動かして並べ、
     並び終えたら iframe（リンク集のページそのもの）をふわっと重ねてから、リンク集のページへ移る。
     移った先は同じ見た目のまま出す（Base.astro が html.is-links-arrive を付け、出現の動きを止める。style.css）。
     iframe が読めないとき（1.5 秒待っても）は、ページと同じ列数で並べた位置へ動かしてから移る。
     戻るボタンで戻ってきたとき（ページが保存されていたとき）は元に戻して、また流す */
  function initLinksLeave() {
    var rows = document.querySelector('.marquee-rows');
    var link = rows && rows.parentElement.querySelector('.sec-more a.view-all[href="links.html"]');
    if (!rows || !link || reduceMotion) return;
    var order = [];
    try { order = JSON.parse(rows.getAttribute('data-link-order') || '[]'); } catch (x) {}
    order = order.reduce(function (a, g) { return a.concat(Array.isArray(g) ? g : [g]); }, []);
    var layer = null, frame = null, timer = 0, fallbackTimer = 0, busy = false;
    var frameReady = false, onFrameReady = null;
    // 測る用の iframe は、VIEW ALL が画面に近づいたら先に読み込んでおく（押したときに待たないように）
    var loadFrame = function () {
      if (frame) return;
      frameReady = false;
      frame = document.createElement('iframe');
      frame.className = 'lk-frame';
      frame.setAttribute('aria-hidden', 'true');
      frame.tabIndex = -1;
      frame.src = 'links.html#lk-arrive';
      frame.addEventListener('load', function () {
        frameReady = true;
        if (onFrameReady) onFrameReady();
      });
      document.body.appendChild(frame);
    };
    var measureFrame = function () {
      try {
        var doc = frame.contentDocument;
        var targets = {}, n = 0;
        doc.querySelectorAll('#link-list .litem__media img').forEach(function (img) {
          var src = img.getAttribute('src');
          if (targets[src]) return;
          var r = img.getBoundingClientRect();
          if (r.width > 0) { targets[src] = { x: r.left, y: r.top, w: r.width }; n++; }
        });
        return n ? targets : null;
      } catch (x) { return null; }
    };
    if ('IntersectionObserver' in window) {
      var pre = new IntersectionObserver(function (es) {
        if (!es.some(function (e) { return e.isIntersecting; })) return;
        pre.disconnect();
        loadFrame();
      }, { rootMargin: '0px 0px 600px 0px' });
      pre.observe(link);
    }

    var cleanup = function () {
      clearTimeout(timer); clearTimeout(fallbackTimer);
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
      if (frame) frame.classList.remove('is-on');
      layer = null;
      onFrameReady = null;
      busy = false;
      marqueeFrozen = false;
      document.documentElement.classList.remove('is-lk-leaving');
    };

    link.addEventListener('click', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return; // 新しいタブで開くときは任せる
      ev.preventDefault();
      if (busy) return;
      busy = true;
      marqueeFrozen = true;
      var vw = window.innerWidth, vh = window.innerHeight;

      // 白い地と、今の位置に置いたバナーの写し
      layer = document.createElement('div');
      layer.className = 'lk-layer';
      document.body.appendChild(layer);
      var cards = Array.prototype.slice.call(rows.querySelectorAll('.link-card__banner'));
      var pick = function (src) {
        var best = null, bestScore = -Infinity;
        cards.forEach(function (img) {
          if ((img.getAttribute('src') || '') !== src) return;
          var r = img.getBoundingClientRect();
          if (!(r.width > 0)) return;
          var visible = r.right > 0 && r.left < vw && r.bottom > 0 && r.top < vh;
          // 見えている写しを優先。見えていなければ、流れている列の中でいちばん画面に近い写し（画面の左右の外）から動かす
          var dx = r.right < 0 ? -r.right : r.left > vw ? r.left - vw : 0;
          var score = (visible ? 1e6 : 0) + (img.closest('[aria-hidden="true"]') ? 0 : 1) - dx;
          if (score > bestScore) { best = { r: r, visible: visible }; bestScore = score; }
        });
        return best;
      };
      var mid = rows.getBoundingClientRect();
      var clones = {};
      order.forEach(function (src) {
        if (!src || clones[src]) return;
        var p = pick(src);
        var r = p ? p.r : null; // 画面の外にあった写しも、その位置（列の続き）から滑り込ませる
        var w = r ? r.width : 160, h = r ? r.height : 160 * 168 / 1018;
        var img = document.createElement('img');
        img.className = 'lk-layer__img';
        img.src = src;
        img.alt = '';
        img.style.left = (r ? r.left : vw / 2 - w / 2) + 'px';
        img.style.top = (r ? r.top : mid.top + mid.height / 2 - h / 2) + 'px';
        img.style.width = w + 'px';
        img.style.height = h + 'px';
        if (!r) img.style.opacity = '0';
        layer.appendChild(img);
        clones[src] = { el: img, x: r ? r.left : vw / 2 - w / 2, y: r ? r.top : mid.top + mid.height / 2 - h / 2, w: w };
      });
      // 協会のロゴはそのまま見せておく（白い地の上の、ヘッダーと同じ位置に写しを置く。リンク集のページも同じ位置にロゴがある）
      var logo = document.querySelector('.site-header__logo img');
      if (logo) {
        var lr = logo.getBoundingClientRect();
        var hdr = document.querySelector('.site-header');
        if (lr.bottom <= 0 && hdr) lr = { left: lr.left, top: lr.top + hdr.offsetHeight, width: lr.width, height: lr.height }; // 引っ込んでいるヘッダー
        var lg = document.createElement('img');
        lg.className = 'lk-layer__logo';
        lg.src = logo.currentSrc || logo.src;
        lg.alt = '';
        lg.style.left = lr.left + 'px';
        lg.style.top = lr.top + 'px';
        lg.style.width = lr.width + 'px';
        lg.style.height = lr.height + 'px';
        layer.appendChild(lg);
      }
      requestAnimationFrame(function () { layer.classList.add('is-on'); });

      /* 1段目：今の位置から、画面いっぱいの升目（全部が1画面に収まるいちばん大きな列数）へ並べ替える */
      var srcs = order.filter(function (src) { return clones[src]; });
      var N = srcs.length;
      var gut = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter')) || 20;
      var headH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76;
      var gridGap = vw >= 1024 ? 18 : 12;
      var availW = Math.min(vw - gut * 2, 1200), availH = vh - headH - 48;
      var gcols = 1, gbw = 0;
      for (var c = 1; c <= 5; c++) {
        var bw1 = Math.min(380, (availW - gridGap * (c - 1)) / c);
        var rows1 = Math.ceil(N / c);
        var h1 = rows1 * bw1 * 168 / 1018 + (rows1 - 1) * gridGap;
        var bw2 = h1 > availH ? bw1 * (availH - (rows1 - 1) * gridGap) / (h1 - (rows1 - 1) * gridGap) : bw1;
        if (bw2 > gbw) { gbw = bw2; gcols = c; }
      }
      var gbh = gbw * 168 / 1018, grows = Math.ceil(N / gcols);
      var gx0 = (vw - (gcols * gbw + (gcols - 1) * gridGap)) / 2;
      var gy0 = headH + 24 + (availH - (grows * gbh + (grows - 1) * gridGap)) / 2;
      var STAGE1 = 560, LAG1 = 18;
      srcs.forEach(function (src, i) {
        var c = clones[src];
        c.g = { x: gx0 + (i % gcols) * (gbw + gridGap), y: gy0 + Math.floor(i / gcols) * (gbh + gridGap), w: gbw };
        c.el.animate([
          { transform: 'none', opacity: c.el.style.opacity === '0' ? 0 : 1 },
          { transform: 'translate(' + (c.g.x - c.x) + 'px,' + (c.g.y - c.y) + 'px) scale(' + (c.g.w / c.w) + ')', opacity: 1 }
        ], { duration: STAGE1, delay: i * LAG1, easing: 'cubic-bezier(.65, 0, .25, 1)', fill: 'both' });
      });
      // 並べ終えて、少し間を置いてから2段目へ
      var stage2At = Date.now() + STAGE1 + N * LAG1 + 260;

      /* 2段目：升目から、リンク集のページの実際の位置へ。下の1枚から順に少し遅らせながら（ラグ）、
         出だしはゆっくり・途中で速く・最後はすっと止まる緩急をつけて動かす。targets：src → 画面上の位置と幅 */
      var started = false;
      var arrange = function (targets, withFrame) {
        if (started || !layer) return;
        started = true;
        clearTimeout(fallbackTimer);
        var wait = Math.max(0, stage2At - Date.now());
        var i = 0;
        var LAG2 = 60, DUR2 = 820;
        var moving = srcs.filter(function (src) { return clones[src] && targets[src]; });
        srcs.forEach(function (src) {
          var c = clones[src], t = targets[src];
          if (!c || c.done) return;
          c.done = true;
          var el = c.el;
          var from = 'translate(' + (c.g.x - c.x) + 'px,' + (c.g.y - c.y) + 'px) scale(' + (c.g.w / c.w) + ')';
          // fill は forwards だけにする（both だと、待ち時間のあいだも升目の位置に貼り付いて、1段目の「今の位置から升目へ」の動きを上書きしてしまう）
          if (!t) { el.animate([{ transform: from, opacity: 1 }, { transform: from, opacity: 0 }], { duration: 300, delay: wait, fill: 'forwards' }); return; }
          el.animate([
            { transform: from, opacity: 1 },
            { transform: 'translate(' + (t.x - c.x) + 'px,' + (t.y - c.y) + 'px) scale(' + (t.w / c.w) + ')', opacity: 1 }
          ], { duration: DUR2, delay: wait + (moving.length - 1 - moving.indexOf(src)) * LAG2, easing: 'cubic-bezier(.75, 0, .2, 1)', fill: 'forwards' });
          i++;
        });
        var total = wait + Math.max(0, i - 1) * LAG2 + DUR2;
        timer = setTimeout(function () {
          var go = function () {
            try { sessionStorage.setItem('tcta-links-vt', '1'); } catch (x) {}
            document.documentElement.classList.add('is-lk-leaving'); // 移るときの切り替えを省かない（Base.astro の pageswap）
            location.href = link.href;
          };
          if (withFrame && frame) {
            // 並べた写しの上に、リンク集のページそのもの（iframe）をふわっと重ねてから移る
            frame.classList.add('is-on');
            timer = setTimeout(go, 380);
          } else {
            go();
          }
        }, total + 40);
      };

      // 実際の位置を測る（見えない iframe のリンク集のページ。読み込み済みならすぐ、まだならでき次第）
      var tryFrame = function () {
        var t = measureFrame();
        if (t) arrange(t, true);
      };
      loadFrame();
      if (frameReady) tryFrame(); else onFrameReady = tryFrame;

      // 読めないときは、ページと同じ列数で並べた位置へ
      fallbackTimer = setTimeout(function () {
        var gutter = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter')) || 20;
        var cw = document.documentElement.clientWidth;
        var cols = cw >= 1024 ? 3 : cw >= 640 ? 2 : 1;
        var gap = cw >= 1024 ? 36 : 32;
        var inner = Math.min(cw - gutter * 2, 1200 - gutter * 2);
        var colW = (inner - gap * (cols - 1)) / cols, bw = colW * .88, bh = bw * 168 / 1018;
        var top0 = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76) + 40;
        var targets = {}, n = 0;
        order.forEach(function (src) {
          if (targets[src]) return;
          targets[src] = { x: (cw - inner) / 2 + (n % cols) * (colW + gap) + (colW - bw) / 2, y: top0 + Math.floor(n / cols) * (bh + 24), w: bw };
          n++;
        });
        arrange(targets, false);
      }, 1500);
    });
    window.addEventListener('pageshow', function () { if (busy || layer) cleanup(); });
  }

  /* ---------- 押したときの波紋 ----------
     端末まかせの青い網掛けの代わりに、押した所へ赤い雫を落として広げる。
     押せるものだけに付け、要素からはみ出さないよう .ripple-host で刈り込む。 */
  // 押せるものだけ。遷移先のない <a>（結果待ちのカードなど）や、
  // マーキーの複製（aria-hidden の span）には出さない。
  var RIPPLE_SEL = 'a[href], button:not([disabled]), [role="button"]';

  /* 指を置いてから、これだけ動かなければ「押した」とみなす。
     スワイプの出だしでも pointerdown は必ず来るので、待たずに出すと
     一覧をなぞっただけで波紋が出てしまう。 */
  var TAP_SLOP = 10;    // px。これを超えて動いたらスワイプ扱い
  var TAP_WAIT = 90;    // ms。押しっぱなしならこの時間で出す

  function showRipple(host, cx, cy) {
    // 波紋は押した所を中心に、要素の隅まで届く大きさにする
    var box = host.getBoundingClientRect();
    var x = cx - box.left;
    var y = cy - box.top;
    var far = Math.max(x, box.width - x);
    var tall = Math.max(y, box.height - y);
    var size = Math.hypot(far, tall) * 2;

    host.classList.add('ripple-host');
    if (getComputedStyle(host).position === 'static') host.classList.add('ripple-host--rel');
    var drop = document.createElement('span');
    drop.className = 'ripple';
    drop.style.setProperty('--r', size + 'px');
    drop.style.setProperty('--x', x + 'px');
    drop.style.setProperty('--y', y + 'px');
    drop.addEventListener('animationend', function () {
      if (drop.parentNode) drop.parentNode.removeChild(drop);
    });
    host.appendChild(drop);
  }

  function initRipple() {
    if (reduceMotion) return;

    var wait = null;   // 出すかどうかを決めかねている状態
    var clear = function () {
      if (wait) clearTimeout(wait.timer);
      wait = null;
    };

    document.addEventListener('pointerdown', function (e) {
      var host = e.target.closest(RIPPLE_SEL);
      if (!host || host.closest('[aria-hidden="true"]')) return;
      if (host.classList.contains('mobile-nav__link')) return; // メニューの行は波紋ではなく、文字が赤くなる（.is-tapped）
      // カレンダーの一覧の行（リンクの ::after を行いっぱいに広げて押せるようにしている）は、波紋を行に出す
      // （リンクに出すとリンクに position が付き、押せる範囲が文字だけに縮んでしまう）
      if (host.classList.contains('cal__item-link--go')) host = host.closest('.cal__item') || host;
      clear();

      // マウスはなぞって画面を送らないので、そのまま出す
      if (e.pointerType === 'mouse') { showRipple(host, e.clientX, e.clientY); return; }

      wait = { host: host, x: e.clientX, y: e.clientY };
      wait.timer = setTimeout(function () {
        if (!wait) return;
        showRipple(wait.host, wait.x, wait.y);
        wait = null;
      }, TAP_WAIT);
    }, { passive: true });

    // 少しでも動いたらスワイプ。出さずに取りやめる。
    document.addEventListener('pointermove', function (e) {
      if (!wait) return;
      if (Math.hypot(e.clientX - wait.x, e.clientY - wait.y) > TAP_SLOP) clear();
    }, { passive: true });

    // 待っているあいだに指が離れたら、短いタップなのでその場で出す
    document.addEventListener('pointerup', function (e) {
      if (!wait) return;
      if (Math.hypot(e.clientX - wait.x, e.clientY - wait.y) <= TAP_SLOP) {
        showRipple(wait.host, wait.x, wait.y);
      }
      clear();
    }, { passive: true });

    // ブラウザが画面送りに切り替えたら取りやめる
    document.addEventListener('pointercancel', clear, { passive: true });
    window.addEventListener('scroll', clear, { passive: true });
  }

  /* ---------- リンクのバナー（押している間だけ赤枠） ----------
     タッチではホバーが押したあとも残るので、押し下げと離しで自前に付け外しする。 */
  function initPressed() {
    var pressed = null;
    var off = function () {
      if (pressed) pressed.classList.remove('is-pressed');
      pressed = null;
    };
    var from = null;
    document.addEventListener('pointerdown', function (e) {
      var card = e.target.closest('.link-card--compact');
      if (!card) return;
      off();
      from = { x: e.clientX, y: e.clientY };
      pressed = card;
      card.classList.add('is-pressed');
    }, { passive: true });
    // なぞって流しているだけのときは枠を消す（バナーは横に動かせるため）
    document.addEventListener('pointermove', function (e) {
      if (!pressed || !from) return;
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > TAP_SLOP) off();
    }, { passive: true });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      document.addEventListener(ev, off, { passive: true });
    });
    // ページを動かしたら外す。capture で拾うとマーキーの自動送りにも
    // 反応してしまい、押した瞬間に消えるので window で受けること。
    window.addEventListener('scroll', off, { passive: true });
  }

  /* ---------- 全画面表示（お知らせ・大会情報） ----------
     VIEW ALL で開き、右上の × か Esc で閉じる。開いている間は背面を止める。 */
  /* opts.title … { from: セレクタ, to: セレクタ }：開くとき、ページにある節の見出し（from の中の英語と日本語）と
     全画面の上部の見出し（to の中の同じもの）を同一ページのビュートランジションでつなぎ、見出しだけをその場所から
     画面の上部へ滑らかに移してから、行をメニューと同じく見出しの下から順に出す（対応ブラウザのみ）。
     見出しの入れ物（div）は display: contents で箱が無いので、中の .sec-head__eyebrow と .sec-head__title に名前を付ける。
     開いている間は、収まり切らない側（下、送ったあとは上も）の端を白く透かし、端まで送ると透かしを消す（.is-top / .is-bottom） */
  /* コート案内の行（トップと全画面の一覧）を押したとき。写真と施設名に名前を付けてからそのまま移動し、
     コート案内のページ（courts.html#<施設>）で同じ施設の写真・名前につなぐ（ページ間ビュートランジション。Base.astro の pagereveal）。
     sessionStorage の印に施設の id を入れて「コート案内の行から」と伝える */
  function initCourtLinks() {
    var canVT = !reduceMotion && ('onpageswap' in window) && window.CSS && CSS.supports && CSS.supports('view-transition-name', 'x');
    if (!canVT) return;
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a.court-item[href*="courts.html#"]');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var id = a.getAttribute('href').split('#')[1];
      if (!id) return;
      try { sessionStorage.setItem('tcta-court-vt', id); } catch (x) { return; }
      var img = a.querySelector('.court-item__photo img');
      var name = a.querySelector('.sch-item__title');
      if (img) img.style.viewTransitionName = 'court-photo';
      if (name) name.style.viewTransitionName = 'court-name';
    });
  }

  /* クラブ対抗戦の年度のアコーディオン（details.champ）。ひらくときは中身の .panel-item が CSS の動きで
     見出しの裏から順に滑り出す。閉じるときは逆の動き（.is-closing）を流してから閉じる */
  function initChampAccordion() {
    document.querySelectorAll('details.champ').forEach(function (d) {
      var sum = d.querySelector('summary');
      var body = d.querySelector('.champ__body');
      if (!sum || !body) return;
      var closing = null;
      sum.addEventListener('click', function (e) {
        if (!d.open || reduceMotion || !body.querySelector('.panel-item')) return; // ひらくときはそのまま
        e.preventDefault();
        if (closing) return;
        body.classList.add('is-closing');
        closing = setTimeout(function () {
          body.classList.remove('is-closing');
          d.open = false;
          closing = null;
        }, 450);
      });
    });
  }

  /* 横に 1 行で並べる列（.hscroll。大会結果の年度・地図の施設）。はみ出しの有無と位置を class で付け、
     CSS が端の透かしと「scroll →」の案内を出し分ける */
  function initHScroll() {
    // 横にスクロールする表（.table-scroll。協会についての各委員会など）も、同じ「SCROLL →」の案内を付ける。
    // 表の上の右端に出す（.hscroll--top）。表が収まっているあいだと、右端まで送ったあとは消える
    document.querySelectorAll('.table-scroll').forEach(function (ts) {
      if (ts.closest('[data-hscroll]')) return;
      var box = document.createElement('div');
      box.className = 'hscroll hscroll--top';
      box.setAttribute('data-hscroll', '');
      ts.parentNode.insertBefore(box, ts);
      box.appendChild(ts);
      ts.classList.add('hscroll__track');
      var hint = document.createElement('span');
      hint.className = 'hscroll__hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.innerHTML = '<span class="hscroll__arrow"></span>SCROLL';
      box.appendChild(hint);
    });
    document.querySelectorAll('[data-hscroll]').forEach(function (box) {
      var track = box.querySelector('.hscroll__track');
      if (!track) return;
      var update = function () {
        var over = track.scrollWidth > track.clientWidth + 1;
        box.classList.toggle('is-overflow', over);
        box.classList.toggle('is-start', track.scrollLeft <= 1);
        box.classList.toggle('is-end', track.scrollLeft >= track.scrollWidth - track.clientWidth - 1);
      };
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      if (window.ResizeObserver) new ResizeObserver(update).observe(track);
      update();
    });
  }

  function initFullPanel(id, openSel, closeSel, opts) {
    var panel = document.getElementById(id);
    if (!panel) return;

    var openers = document.querySelectorAll(openSel);
    var closer = panel.querySelector(closeSel);
    var last = null;

    // 上下の端の透かし（CSS の .news-all__fade）。はみ出しの有無と位置で付け外す
    var head = panel.querySelector('.news-all__head, .tall__head');
    var fades = function () {
      if (head) panel.style.setProperty('--panel-head', Math.round(head.getBoundingClientRect().height) + 'px');
      var over = panel.scrollHeight > panel.clientHeight + 1;
      panel.classList.toggle('is-top', !over || panel.scrollTop <= 1);
      panel.classList.toggle('is-bottom', !over || panel.scrollTop >= panel.scrollHeight - panel.clientHeight - 1);
    };
    panel.addEventListener('scroll', fades, { passive: true });
    window.addEventListener('resize', fades);

    var closing = null;
    var finishClose = function () {
      panel.classList.remove('is-vt');
      closing = null;
      panel.classList.remove('is-closing');
      panel.hidden = true;
      document.body.classList.remove('is-locked');
      if (last) last.focus();
    };
    var setOpen = function (open) {
      Array.prototype.forEach.call(openers, function (b) {
        b.setAttribute('aria-expanded', String(open));
      });
      if (open) {
        if (closing) { clearTimeout(closing); closing = null; }
        var doOpen = function () {
          panel.classList.remove('is-closing');
          panel.hidden = false;
          document.body.classList.add('is-locked');
          // パネルはヘッダーの下に出すので、引っ込んでいたヘッダーを出しておく
          var siteHeader = document.querySelector('.site-header');
          if (siteHeader) siteHeader.classList.remove('site-header--hidden');
          panel.scrollTop = 0;
          // 開くたびに項目の動き（見出しの下から順に滑り出す）を流し直す
          panel.querySelectorAll('[style*="--i"]').forEach(function (el) {
            el.style.animation = 'none';
            void el.offsetWidth;
            el.style.animation = '';
          });
          if (closer) closer.focus();
          fades();
        };
        var from = opts && opts.title && !reduceMotion ? document.querySelector(opts.title.from) : null;
        var to = from ? panel.querySelector(opts.title.to) : null;
        var moves = [];
        if (from && to) {
          [['.sec-head__eyebrow', 'panel-eyebrow'], ['.sec-head__title', 'panel-title']].forEach(function (m) {
            var a = from.querySelector(m[0]), c = to.querySelector(m[0]);
            if (a && c) moves.push([a, c, m[1]]);
          });
        }
        if (moves.length && document.startViewTransition) {
          // 見出しだけを移す。名前は「前」はページの見出しだけ、「後」は全画面の見出しだけに付ける（同時に付けると重複で止まる）。
          // .is-vt は閉じるまで残す（行の滑り出しを見出しが移り終わるまで遅らせる。外すと動きが最初から流れ直す）
          panel.classList.add('is-vt');
          moves.forEach(function (m) { m[0].style.viewTransitionName = m[2]; });
          var done = function () { moves.forEach(function (m) { m[1].style.viewTransitionName = ''; }); };
          var vt = document.startViewTransition(function () {
            moves.forEach(function (m) { m[0].style.viewTransitionName = ''; m[1].style.viewTransitionName = m[2]; });
            doOpen();
          });
          vt.finished.then(done, done);
        } else {
          doOpen();
        }
      } else if (!panel.hidden && !closing) {
        // 閉じるときは逆の動き（下から順に見出しの下へ戻る）を流してから隠す。動きを減らす設定ならすぐ隠す
        if (reduceMotion || !panel.querySelector('.panel-item')) { finishClose(); return; }
        panel.classList.add('is-closing');
        closing = setTimeout(finishClose, 520);
      }
    };

    Array.prototype.forEach.call(openers, function (b) {
      b.addEventListener('click', function () { last = b; setOpen(true); });
    });
    if (closer) closer.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden && !closing) setOpen(false);
    });
  }

  /* ---------- 画像の全画面表示（写真・要項・ドロー・結果・規約） ----------
     .gallery__item / .sheet の画像リンクを、別タブではなくその場で全画面に開く。
     同じ升目（.gallery / .sheets）の中は ← → やスワイプで前後に送れる（最初と最後で止まる。一周はしない）。
     下にページの点を並べ、押すとそのページへ飛ぶ。
     紙もの（ドロー表など）は画像をタップすると原寸に切り替わり、指で動かして読める。 */
  function initLightbox() {
    var links = Array.prototype.slice.call(
      document.querySelectorAll('a.gallery__item[href], a.sheet[href]')
    ).filter(function (a) { return /\.(webp|jpe?g|png|gif|avif)$/i.test(a.getAttribute('href')); });
    if (!links.length) return;

    var box = document.createElement('div');
    box.className = 'lightbox';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '画像の拡大表示');
    box.innerHTML =
      '<div class="lightbox__bar">' +
        '<span class="lightbox__count" data-lb-count></span>' +
        '<span class="lightbox__cap" data-lb-cap></span>' +
        '<button type="button" class="lightbox__btn lightbox__close" data-lb-close aria-label="閉じる"><span></span><span></span></button>' +
      '</div>' +
      '<button type="button" class="lightbox__btn lightbox__nav lightbox__nav--prev" data-lb-prev aria-label="前の画像">←</button>' +
      '<div class="lightbox__stage" data-lb-stage><img class="lightbox__img" alt="" data-lb-img></div>' +
      '<button type="button" class="lightbox__btn lightbox__nav lightbox__nav--next" data-lb-next aria-label="次の画像">→</button>' +
      '<div class="lightbox__foot">' +
        '<div class="lightbox__dots" data-lb-dots></div>' +
        '<p class="lightbox__hint" data-lb-hint>画像をタップすると原寸で表示します</p>' +
      '</div>';
    document.body.appendChild(box);

    var img = box.querySelector('[data-lb-img]');
    var stage = box.querySelector('[data-lb-stage]');
    var count = box.querySelector('[data-lb-count]');
    var cap = box.querySelector('[data-lb-cap]');
    var prevBtn = box.querySelector('[data-lb-prev]');
    var nextBtn = box.querySelector('[data-lb-next]');
    var dots = box.querySelector('[data-lb-dots]');
    var group = [];
    var index = 0;
    var opener = null;

    var captionOf = function (a) {
      var c = a.querySelector('.sheet__cap');
      if (c) return c.textContent.replace(/[↗⤢]/g, '').trim();
      var im = a.querySelector('img');
      return im ? im.getAttribute('alt') || '' : '';
    };

    var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
    // ページの点（12枚まで。多いときは出さない）。押すとそのページへ
    var buildDots = function () {
      dots.innerHTML = '';
      dots.hidden = group.length < 2 || group.length > 12;
      if (dots.hidden) return;
      group.forEach(function (a, n) {
        var d = document.createElement('button');
        d.type = 'button';
        d.className = 'lightbox__dot';
        d.setAttribute('aria-label', (n + 1) + '枚目へ');
        d.addEventListener('click', function () { show(n); });
        dots.appendChild(d);
      });
    };
    var show = function (i) {
      // 最初と最後で止める（一周はしない）
      if (i < 0 || i >= group.length) return;
      index = i;
      var a = group[index];
      box.classList.remove('is-zoomed');
      img.src = a.getAttribute('href');
      img.alt = captionOf(a);
      cap.textContent = captionOf(a);
      count.innerHTML = group.length > 1
        ? '<span class="lightbox__now">' + pad2(index + 1) + '</span><span class="lightbox__all">/ ' + pad2(group.length) + '</span>'
        : '';
      prevBtn.hidden = nextBtn.hidden = group.length < 2;
      prevBtn.disabled = index === 0;
      nextBtn.disabled = index === group.length - 1;
      Array.prototype.forEach.call(dots.children, function (d, n) {
        d.classList.toggle('is-on', n === index);
        if (n === index) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
      stage.scrollTop = 0;
      stage.scrollLeft = 0;
    };

    var open = function (a) {
      var root = a.closest('.gallery, .sheets');
      group = root ? links.filter(function (l) { return root.contains(l); }) : [a];
      opener = a;
      box.hidden = false;
      document.body.classList.add('is-locked');
      buildDots();
      show(group.indexOf(a));
      box.querySelector('[data-lb-close]').focus();
    };

    var close = function () {
      box.hidden = true;
      box.classList.remove('is-zoomed');
      document.body.classList.remove('is-locked');
      img.removeAttribute('src');
      if (opener) opener.focus();
    };

    links.forEach(function (a) {
      a.removeAttribute('target');
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return; // 新しいタブで開きたい人はそのまま
        e.preventDefault();
        open(a);
      });
    });

    box.querySelector('[data-lb-close]').addEventListener('click', close);
    prevBtn.addEventListener('click', function () { show(index - 1); });
    nextBtn.addEventListener('click', function () { show(index + 1); });

    // 画像をタップすると原寸に。余白をタップすると閉じる。
    img.addEventListener('click', function (e) {
      e.stopPropagation();
      var zoomIn = !box.classList.contains('is-zoomed');
      if (zoomIn && img.naturalWidth <= stage.clientWidth && img.naturalHeight <= stage.clientHeight) return;
      // タップした場所が拡大後も中央に来るようにする
      var rect = img.getBoundingClientRect();
      var rx = (e.clientX - rect.left) / rect.width;
      var ry = (e.clientY - rect.top) / rect.height;
      box.classList.toggle('is-zoomed', zoomIn);
      if (zoomIn) {
        stage.scrollLeft = img.offsetWidth * rx - stage.clientWidth / 2;
        stage.scrollTop = img.offsetHeight * ry - stage.clientHeight / 2;
      }
    });
    stage.addEventListener('click', function (e) { if (e.target === stage) close(); });

    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(index - 1);
      else if (e.key === 'ArrowRight') show(index + 1);
    });

    // スワイプで前後へ（原寸表示中はスクロールに譲る）
    var sx = null, sy = null;
    stage.addEventListener('touchstart', function (e) {
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (sx === null || box.classList.contains('is-zoomed')) return;
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      sx = sy = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(dx < 0 ? index + 1 : index - 1);
    }, { passive: true });
  }

  /* ---------- 大会カレンダーの月送り ----------
     月ぶんのマス目は全部書き出してあるので、出す1枚を切り替えるだけ。 */
  function initCalendar() {
    var root = document.querySelector('[data-calendar]');
    if (!root) return;

    // トップ（data-cal-from="prev"）は、さかのぼれるのは先月まで。見た時点（日本時間）の先月より前の月は外す
    if (root.getAttribute('data-cal-from') === 'prev') {
      try {
        var ymNow = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
        var yy = +ymNow.slice(0, 4), mm = +ymNow.slice(5, 7);
        var fromYm = mm === 1 ? (yy - 1) + '-12' : yy + '-' + String(mm - 1).padStart(2, '0');
        var olds = root.querySelectorAll('[data-cal-month]');
        for (var q = 0; q < olds.length; q++) {
          if ((olds[q].getAttribute('data-key') || '') < fromYm && olds.length - q > 1) olds[q].parentNode.removeChild(olds[q]);
        }
      } catch (e) {}
    }
    var months = root.querySelectorAll('[data-cal-month]');
    var prev = root.querySelector('[data-cal-prev]');
    var next = root.querySelector('[data-cal-next]');
    var label = root.querySelector('[data-cal-label]');
    var count = root.querySelector('[data-cal-count]');
    if (!months.length || !prev || !next) return;

    // 月を送ったときの動き（style.css の .cal__month.is-enter）。送った向き（--cal-dir：次へ 1／前へ -1）から、
    // 曜日とマスを1つずつ波のように出し（--k：送った向きの列順＋行）、開催日は赤い輪を広げ、下の大会は順に起き上がる
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var enter = function (m, dir) {
      root.style.setProperty('--cal-dir', String(dir));
      var cells = m.querySelectorAll('.cal__dow, .cal__cell');
      for (var n = 0; n < cells.length; n++) {
        var col = n % 7, row = Math.floor(n / 7);
        cells[n].style.setProperty('--k', String((dir > 0 ? col : 6 - col) + row));
      }
      var items = m.querySelectorAll('.cal__item');
      for (var q = 0; q < items.length; q++) items[q].style.setProperty('--i', String(q));
      for (var r = 0; r < months.length; r++) months[r].classList.remove('is-enter', 'is-bg');
      // 背景の大きな月（.cal__bg）は、マスの動きが終わりかけたところ（最後のマスが出はじめたころ）から中央の縦線から左右へ開く
      // （style.css の .cal__month.is-bg）。マスの動きは最後のマスで 0.26 秒後に始まり 0.5 秒かかる
      m.style.setProperty('--bg-delay', '.22s');
      void m.offsetWidth; // 付け直しで動きを最初からやり直す
      m.classList.add('is-enter', 'is-bg');
      if (label) label.classList.add('is-flip');
    };

    var at = 0;
    var show = function (i, animate) {
      var dir = i < at ? -1 : 1;
      at = Math.min(Math.max(i, 0), months.length - 1);
      for (var j = 0; j < months.length; j++) months[j].hidden = j !== at;
      var m = months[at];
      if (animate && !reduce) enter(m, dir);
      if (label) {
        label.innerHTML = '<span class="cal__num">' + m.getAttribute('data-month') + '</span>' +
          '<span class="cal__meta"><span class="cal__en">' + m.getAttribute('data-en') + '</span>' +
          '<span class="cal__year">' + m.getAttribute('data-year') + '</span></span>';
      }
      if (count) count.textContent = m.getAttribute('data-count');
      prev.disabled = at === 0;
      next.disabled = at === months.length - 1;
    };


    // 最初に見えたとき：カレンダーが画面に入って、出てくる動き（.rv）が終わりかけたところで背景の大きな月を開く
    if (reduce || !('IntersectionObserver' in window)) {
      for (var b = 0; b < months.length; b++) months[b].classList.add('is-bg');
    } else {
      var bgIo = new IntersectionObserver(function (ents) {
        if (!ents.some(function (en) { return en.isIntersecting; })) return;
        bgIo.disconnect();
        var cur = months[at];
        if (cur.classList.contains('is-bg')) return;
        cur.style.setProperty('--bg-delay', '.3s');
        cur.classList.add('is-bg');
      }, { threshold: 0.3 });
      bgIo.observe(root);
    }

    prev.addEventListener('click', function () { closePop(); show(at - 1, true); });
    next.addEventListener('click', function () { closePop(); show(at + 1, true); });

    /* 予定のあるマス（data-has）を押すと、その日の内容を小さな吹き出しでカレンダーの中に出す。
       中身はマスの下の一覧の同じ日の行（data-date）を写したもの（水曜テニスの日は水曜テニスの行も）。行はそのまま押してページへ飛べる。
       吹き出しの外を押す・×・Esc・月を送る・同じマスをもう一度押すと閉じる */
    var DOWJ = ['日', '月', '火', '水', '木', '金', '土'];
    var pop = null, popCell = null;
    var popMonth = null;
    function closePop() {
      if (popMonth) { popMonth.style.marginBottom = ''; popMonth = null; }
      if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
      if (popCell) { popCell.classList.remove('is-picked'); popCell.setAttribute('aria-expanded', 'false'); }
      pop = null; popCell = null;
    }
    function openPop(cell) {
      if (popCell === cell) { closePop(); return; }
      closePop();
      var month = cell.closest('.cal__month');
      var grid = cell.parentNode;
      var iso = cell.getAttribute('data-date');
      var rows = Array.prototype.slice.call(month.querySelectorAll('.cal__list > li[data-date="' + iso + '"]'));
      if (cell.hasAttribute('data-lesson')) {
        var ls = month.querySelector('.cal__list > li[data-lesson]');
        if (ls) rows.unshift(ls);
      }
      if (!rows.length) return;
      var d = new Date(iso + 'T00:00:00');
      pop = document.createElement('div');
      pop.className = 'cal__pop';
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', (d.getMonth() + 1) + '月' + d.getDate() + '日の予定');
      var head = document.createElement('div');
      head.className = 'cal__pop-head';
      head.innerHTML = '<span class="cal__pop-date">' + (d.getMonth() + 1) + '/' + d.getDate() + '<span class="cal__pop-dow">（' + DOWJ[d.getDay()] + '）</span></span>';
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'cal__pop-close'; x.setAttribute('aria-label', '閉じる'); x.textContent = '×';
      x.addEventListener('click', function (e) { e.stopPropagation(); var c = popCell; closePop(); if (c) c.focus(); });
      head.appendChild(x);
      pop.appendChild(head);
      var ul = document.createElement('ul');
      ul.className = 'cal__pop-list';
      rows.forEach(function (r) {
        var li = r.cloneNode(true);
        li.removeAttribute('style');
        // 吹き出しの中では日付の列は要らない（見出しに出す）
        var dayEl = li.querySelector('.cal__item-day'); if (dayEl) dayEl.parentNode.removeChild(dayEl);
        ul.appendChild(li);
      });
      pop.appendChild(ul);
      grid.appendChild(pop);
      // 押したマスのすぐ下に出し、三角の向きをマスの真ん中に合わせる。下にはみ出すときはマスの上に出す
      var top = cell.offsetTop + cell.offsetHeight + 8;
      pop.style.top = top + 'px';
      pop.style.setProperty('--ax', (cell.offsetLeft + cell.offsetWidth / 2) + 'px');
      if (top + pop.offsetHeight > grid.offsetHeight + 120 && cell.offsetTop - pop.offsetHeight - 8 > -40) {
        pop.style.top = (cell.offsetTop - pop.offsetHeight - 8) + 'px';
        pop.classList.add('is-above');
      }
      // 吹き出しが月の枠の下にはみ出すとき（種目の長い大会の日など）は、はみ出すぶんだけ枠の下に余白を足して、隠れないようにする
      var over = pop.getBoundingClientRect().bottom + 16 - month.getBoundingClientRect().bottom;
      if (over > 0) { month.style.marginBottom = Math.ceil(over) + 'px'; popMonth = month; }
      popCell = cell;
      cell.classList.add('is-picked');
      cell.setAttribute('aria-expanded', 'true');
    }
    root.querySelectorAll('.cal__cell[data-has]').forEach(function (c) {
      c.setAttribute('role', 'button');
      c.setAttribute('tabindex', '0');
      c.setAttribute('aria-expanded', 'false');
      c.addEventListener('click', function (e) { e.stopPropagation(); openPop(c); });
      c.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPop(c); }
      });
    });
    document.addEventListener('click', function (e) { if (pop && !pop.contains(e.target)) closePop(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pop) { var c = popCell; closePop(); if (c) c.focus(); } });

    // 今日（日本時間）のマスを点滅させ、今月（無ければその次の月）から出す。描いたページが残っていても合うように、見た時点で付け直す
    var today = null;
    try {
      today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {}
    var start = parseInt(root.getAttribute('data-cal-initial') || '0', 10) || 0;
    if (today) {
      root.querySelectorAll('.cal__cell.is-today').forEach(function (c) { c.classList.remove('is-today'); c.removeAttribute('aria-current'); });
      var cell = root.querySelector('.cal__cell[data-date="' + today + '"]');
      if (cell) { cell.classList.add('is-today'); cell.setAttribute('aria-current', 'date'); }
      var ym = today.slice(0, 7), found = -1;
      for (var k = 0; k < months.length; k++) { if ((months[k].getAttribute('data-key') || '') >= ym) { found = k; break; } }
      start = found < 0 ? months.length - 1 : found;
    }
    show(start);
  }

  /* ---------- コート案内の地図 ----------
     Leaflet で自前に描く。タイルは OpenStreetMap の標準版を CSS でグレーに落とし、
     テニスコートの面（court-shapes.json）を赤く塗って、その重心にピンとラベルを置く。
     施設のボタンを押すとそのコート全体が入る範囲に寄り、「すべて」で全施設を一望する。
     Leaflet（CDN）は defer で読むので、window の load を待ってから始める。 */
  function initCourtMap() {
    var root = document.querySelector('[data-cmap]');
    if (!root) return;
    var el = root.querySelector('[data-cmap-map]');
    var name = root.querySelector('[data-cmap-name]');
    var link = root.querySelector('[data-cmap-link]');
    var tabs = root.querySelectorAll('[data-cmap-tab]');
    var allTab = root.querySelector('[data-cmap-all]');
    var locateBtn = root.querySelector('[data-cmap-locate]');
    var msg = root.querySelector('[data-cmap-msg]');
    var photo = root.querySelector('[data-cmap-photo]');
    var photoImg = root.querySelector('[data-cmap-photo-img]');
    var badges = root.querySelector('[data-cmap-badges]');
    var frame = root.querySelector('.cmap__frame');
    if (!el || !tabs.length) return;

    var courts;
    try { courts = JSON.parse(el.getAttribute('data-courts') || '[]'); } catch (e) { courts = []; }
    if (!courts.length) return;

    // 主会場（courts.js の main: true）。「すべて」ではこの施設を赤く、最前面に出す
    var mainIndex = 0;
    for (var m = 0; m < courts.length; m++) if (courts[m].main) { mainIndex = m; break; }

    // 位置情報が使えない環境（対応していない、HTTP）では「現在地」を出さない
    var canLocate = !!(navigator.geolocation && (window.isSecureContext !== false));
    if (locateBtn && !canLocate) locateBtn.hidden = true;

    function start() {
      if (!window.L) return;
      var L = window.L;
      /* 誤操作防止：指で操作する端末では、1本指はページのスクロールに使い、地図は2本指で動かす・拡大縮小する
         （dragging を切ると Leaflet が touch-action: pan-x pan-y にするので、1本指のスクロールはページへ通る。
         2本指は touchZoom が拡大縮小と移動を受け持つ）。1本指でなぞったときは「2本の指で地図を動かせます」を一瞬出す。
         マウスの端末は、ドラッグで動かし、ホイールではページをスクロールする（scrollWheelZoom: false）。 */
      var touchFirst = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      var map = L.map(el, {
        zoomControl: false,
        scrollWheelZoom: false,      // ページのスクロールを奪わない
        dragging: !touchFirst,
        attributionControl: true,
      });
      if (touchFirst && frame) {
        var hint = document.createElement('div');
        hint.className = 'cmap__hint';
        hint.setAttribute('aria-hidden', 'true');
        hint.textContent = '2本の指で地図を動かせます';
        frame.appendChild(hint);
        var hx = 0, hy = 0, hintTimer = null;
        var showHint = function () {
          hint.classList.add('is-on');
          clearTimeout(hintTimer);
          hintTimer = setTimeout(function () { hint.classList.remove('is-on'); }, 1400);
        };
        el.addEventListener('touchstart', function (e) {
          if (e.touches.length === 1) { hx = e.touches[0].clientX; hy = e.touches[0].clientY; }
          else { clearTimeout(hintTimer); hint.classList.remove('is-on'); }  // 2本指になったら案内を消す
        }, { passive: true });
        el.addEventListener('touchmove', function (e) {
          if (e.touches.length !== 1) return;
          if (Math.abs(e.touches[0].clientX - hx) + Math.abs(e.touches[0].clientY - hy) > 12) showHint();
        }, { passive: true });
      }
      // 縮尺（右下。メートルだけ）。下から順に積むので、先に足した縮尺が拡大縮小のボタンの下にくる。
      // 幅の狭い地図では短くして、左下の「現在地・航空写真／地図」と重ならないようにする
      L.control.scale({ position: 'bottomright', metric: true, imperial: false, maxWidth: el.clientWidth < 340 ? 64 : 110 }).addTo(map);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      /* 下地は2種類。標準は航空写真（国土地理院の全国最新写真。鍵なしで使え、コートの区画まで見える）。
         「地図」に切り替えると OpenStreetMap の標準版（色は CSS でグレーに落とす）。
         国土地理院のタイルは 18 までなので、19 では 18 を拡大して出す。 */
      var layers = {
        photo: L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', {
          attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html">国土地理院</a>',
          maxZoom: 19, maxNativeZoom: 18, className: 'ctile-photo',
        }),
        map: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19, className: 'ctile-map',
        }),
      };
      var layerBtns = root.querySelectorAll('[data-cmap-layer]');
      var currentLayer = null;
      function setLayer(kind) {
        if (!layers[kind] || kind === currentLayer) return;
        if (currentLayer) map.removeLayer(layers[currentLayer]);
        layers[kind].addTo(map);
        currentLayer = kind;
        Array.prototype.forEach.call(layerBtns, function (b) {
          var on = b.getAttribute('data-cmap-layer') === kind;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
      }
      Array.prototype.forEach.call(layerBtns, function (b) {
        b.addEventListener('click', function () { setLayer(b.getAttribute('data-cmap-layer')); });
      });
      setLayer('photo');

      var allBounds = L.latLngBounds([]);
      var venues = courts.map(function (c, i) {
        var bounds = L.latLngBounds(c.bounds);
        allBounds.extend(bounds);
        // 敷地（薄い赤）→ コート1面ずつ（赤）の順に重ねる
        var area = c.area ? L.polygon(c.area, { className: 'carea', interactive: false }).addTo(map) : null;
        var pitches = L.layerGroup(c.courts.map(function (ring) {
          return L.polygon(ring, { className: 'ccourt', interactive: false });
        })).addTo(map);
        var icon = L.divIcon({
          className: 'cpin-wrap',
          html: '<span class="cpin"><span class="cpin__ring"></span><span class="cpin__dot"></span></span>',
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
        var marker = L.marker([c.lat, c.lng], { icon: icon, title: c.name }).addTo(map);
        marker.bindTooltip(c.name, {
          permanent: true, direction: 'top', offset: [0, -12],
          className: 'cpin-label' + (i === mainIndex ? ' is-main' : ''),
        });
        marker.on('click', function () { select(i); });
        return { bounds: bounds, area: area, pitches: pitches, marker: marker };
      });
      // 主会場のラベルは、他の施設のラベルより後ろに描く（＝前に出る）。CSS の z-index と二重の保険
      (function () {
        var tt = venues[mainIndex].marker.getTooltip();
        var ttEl = tt && tt.getElement();
        if (ttEl && ttEl.parentNode) ttEl.parentNode.appendChild(ttEl);
      })();

      var current = 0;        // 見ている施設の番号。「すべて」は -1
      var located = null;     // 現在地 { latlng, dot, acc }。出していないときは null

      function setActive(i) {
        Array.prototype.forEach.call(tabs, function (t, k) {
          var on = k === i;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-pressed', String(on));
        });
        if (allTab) {
          allTab.classList.toggle('is-active', i < 0);
          allTab.setAttribute('aria-pressed', String(i < 0));
        }
        // 選んだ施設のボタンが列の外に隠れていたら、見える位置まで列を送る（地図のピンから選んだときなど）
        var tab = i >= 0 && tabs[i];
        if (tab && tab.parentNode && tab.parentNode.scrollWidth > tab.parentNode.clientWidth) {
          var tr = tab.parentNode, r = tab.getBoundingClientRect(), tb = tr.getBoundingClientRect(), dx = 0;
          if (r.left < tb.left) dx = r.left - tb.left - 12; else if (r.right > tb.right) dx = r.right - tb.right + 12;
          if (dx) tr.scrollTo({ left: tr.scrollLeft + dx, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
        // 地図の上の見た目。「すべて」のときは主会場を赤くして最前面に（他のラベルに隠れないように）
        var lit = i < 0 ? mainIndex : i;
        venues.forEach(function (v, k) {
          var on = k === lit;
          var w = v.marker.getElement();
          if (w) w.classList.toggle('is-active', on);
          var tt = v.marker.getTooltip() && v.marker.getTooltip().getElement();
          if (tt) tt.classList.toggle('is-active', on);
          v.marker.setZIndexOffset(on ? 1000 : k === mainIndex ? 500 : 0);
        });
      }

      // 寄せる範囲。現在地を出していて、その範囲から 30km 以内なら現在地も入れる（遠いときは施設だけ）
      var NEAR_M = 30000;
      function withLocation(bounds) {
        if (!located) return bounds;
        // 複製してから広げる（L.latLngBounds(既存の範囲) は同じものを返すので、そのまま extend すると
        // 施設の範囲が書き換わり、現在地を消したあともその範囲のままになってしまう）
        var b = L.latLngBounds(bounds.getSouthWest(), bounds.getNorthEast());
        if (b.getCenter().distanceTo(located.latlng) > NEAR_M) return b;
        return b.extend(located.latlng);
      }
      function go(bounds, opts, animate) {
        if (animate === false) map.fitBounds(bounds, opts);
        else map.flyToBounds(bounds, Object.assign({ duration: 0.9 }, opts));
      }

      // 左上の施設の写真（右にサーフェス・面数）。写真の無い施設と「すべて」では隠す
      function showPhoto(c) {
        if (!photo) return;
        unzoomPhoto();
        if (c && c.image) {
          if (photoImg) photoImg.src = c.image;
          photo.hidden = false;
        } else photo.hidden = true;
      }
      /* 地図の下のコートの情報：「オムニコート | 16面 | 夜間照明あり」の1行（札にはしない。style.css の .cinfo） */
      function showBadges(c) {
        if (!badges) return;
        badges.textContent = '';
        if (!c) return;
        var add = function (text) {
          var s = document.createElement('span'); s.textContent = text; badges.appendChild(s);
        };
        if (c.surface) add(c.surface);
        if (c.faces) add(c.faces + '面');
        (c.features || []).forEach(add);
      }
      /* 写真のタップ：地図の枠の中いっぱい（余白 12px）まで滑らかに拡大し、しばらくして元に戻る。もう一度押せばすぐ戻る */
      var zoomTimer = null;
      function unzoomPhoto() {
        if (!photo) return;
        if (zoomTimer) { clearTimeout(zoomTimer); zoomTimer = null; }
        photo.classList.remove('is-zoomed');
        photo.style.transform = '';
      }
      function zoomPhoto() {
        if (!photo || !frame) return;
        if (photo.classList.contains('is-zoomed')) { unzoomPhoto(); return; }
        var fr = frame.getBoundingClientRect();
        var pr = photo.getBoundingClientRect();
        var M = 12;
        var s = Math.min((fr.width - M * 2) / pr.width, (fr.height - M * 2) / pr.height);
        if (s <= 1.05) return;
        // 拡大後に枠の真ん中へ来るよう、左上基点のずれを足す
        var tx = (fr.width - pr.width * s) / 2 - (pr.left - fr.left);
        var ty = (fr.height - pr.height * s) / 2 - (pr.top - fr.top);
        photo.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + s + ')';
        photo.classList.add('is-zoomed');
        zoomTimer = setTimeout(unzoomPhoto, 3000);
      }
      if (photo) photo.addEventListener('click', zoomPhoto);
      // 寄せるときの余白。コート全体が真ん中に、まわりに少し余裕がある程度。
      // 左上は写真の分だけ余計に空け、写真でコートが隠れないようにする
      var PAD = 40;
      function padding() {
        var ph = photo && !photo.hidden ? photo.getBoundingClientRect().height : 0;
        return { paddingTopLeft: [PAD, PAD + Math.round(ph * 0.6)], paddingBottomRight: [PAD, PAD] };
      }

      /* 施設を1つ選ぶ。最初の1回は、そのコート全体が真ん中に入る範囲に寄る（タイルの最大 19 まで寄ってよい）。
         2回目からは縮尺（ズーム）を変えずに、選んだ施設が真ん中（左上の写真を除いた所）にくるよう動かすだけにする。
         施設を見ているあいだに拡大・縮小したら、その縮尺を次の施設でも使う（courtZoom）。
         現在地を出していて近いときだけは、現在地も入るように寄り直す */
      var courtZoom = null;
      map.on('moveend', function () { if (current >= 0) courtZoom = map.getZoom(); });
      function centerAt(bounds, z) {
        var pd = padding(), tl = pd.paddingTopLeft, br = pd.paddingBottomRight;
        var pt = map.project(bounds.getCenter(), z).subtract([(tl[0] - br[0]) / 2, (tl[1] - br[1]) / 2]);
        return map.unproject(pt, z);
      }
      function select(i, animate) {
        current = i;
        setActive(i);
        var c = courts[i];
        if (name) name.textContent = c.name;
        if (link) link.href = tabs[i].getAttribute('data-link');
        showPhoto(c);
        showBadges(c);
        var b = venues[i].bounds;
        var near = located && b.getCenter().distanceTo(located.latlng) <= NEAR_M;
        if (courtZoom === null || near) {
          go(withLocation(b), Object.assign({ maxZoom: 19 }, padding()), animate);
          return;
        }
        var target = centerAt(b, courtZoom);
        if (animate === false) map.setView(target, courtZoom);
        else map.flyTo(target, courtZoom, { duration: 0.9 });
      }

      // すべて：全施設が入る範囲を出す
      function showAll(animate) {
        current = -1;
        setActive(-1);
        showPhoto(null);
        showBadges(null);
        if (name) name.textContent = '利用コート ' + courts.length + '施設';
        if (link) link.href = 'https://www.google.com/maps/search/?api=1&query=' + courts[mainIndex].lat + ',' + courts[mainIndex].lng;
        go(withLocation(allBounds), { padding: [48, 48] }, animate);
      }
      function refit() { if (current < 0) showAll(); else select(current); }

      /* 現在地。押すと位置情報の許可を求め、許可されれば青い点（精度の円つき）を出して、
         見ている施設と現在地が両方入る範囲に寄る。もう一度押すと消す。 */
      function say(text) { if (msg) msg.textContent = text || ''; }
      function clearLocation() {
        if (!located) return;
        map.removeLayer(located.dot);
        map.removeLayer(located.acc);
        located = null;
        locateBtn.classList.remove('is-active');
        locateBtn.setAttribute('aria-pressed', 'false');
        say('');
      }
      function showLocation(pos) {
        var latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
        var radius = Math.min(pos.coords.accuracy || 0, 2000);
        if (located) {
          located.latlng = latlng;
          located.dot.setLatLng(latlng);
          located.acc.setLatLng(latlng).setRadius(radius);
        } else {
          located = {
            latlng: latlng,
            acc: L.circle(latlng, { radius: radius, className: 'cloc-acc', interactive: false }).addTo(map),
            dot: L.circleMarker(latlng, { radius: 7, className: 'cloc', interactive: false }).addTo(map),
          };
          located.dot.bindTooltip('現在地', { direction: 'bottom', offset: [0, 8], className: 'cpin-label' });
        }
        locateBtn.classList.add('is-active');
        locateBtn.setAttribute('aria-pressed', 'true');
        // 見ている施設から遠い（30km より先）ときは、施設だけに寄せたままにして一言添える
        var base = L.latLngBounds(current < 0 ? allBounds : venues[current].bounds);
        if (base.getCenter().distanceTo(latlng) > NEAR_M) {
          say('現在地は地図の範囲の外です（' + Math.round(base.getCenter().distanceTo(latlng) / 1000) + 'km）。');
        } else {
          say('');
          refit();
        }
      }
      var GEO_MSG = {
        1: '位置情報の利用が許可されていません。ブラウザの設定で許可してください。',
        2: '現在地を取得できませんでした。',
        3: '現在地の取得に時間がかかりすぎました。もう一度お試しください。',
      };
      function locate() {
        if (located) { clearLocation(); refit(); return; }
        locateBtn.classList.add('is-busy');
        say('現在地を取得しています…');
        navigator.geolocation.getCurrentPosition(
          function (pos) { locateBtn.classList.remove('is-busy'); showLocation(pos); },
          function (err) {
            locateBtn.classList.remove('is-busy');
            say(GEO_MSG[err && err.code] || GEO_MSG[2]);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
      }

      Array.prototype.forEach.call(tabs, function (tab, i) {
        tab.addEventListener('click', function () { select(i); });
      });
      if (allTab) allTab.addEventListener('click', function () { showAll(); });
      if (locateBtn && canLocate) locateBtn.addEventListener('click', locate);

      select(0, false);
      el.classList.add('is-ready');
      // 隠れた状態で測られた幅がずれていたときのために、一度だけ測り直して寄せ直す
      setTimeout(function () { map.invalidateSize(); select(0, false); }, 300);
    }

    if (window.L) start();
    else window.addEventListener('load', start);
  }

  /* ---------- フッターの四角（スクロールで動かす） ----------
     漂う動きは CSS の transform、こちらは translate に書き込むので打ち消し合わない。
     フッターが画面を通り過ぎるあいだの進み具合を、そのまま上下の量にしている。 */
  function initFooterDeco() {
    var deco = document.querySelector('.site-footer .footer-deco'); // メニューの四角（.mobile-nav__deco）は動かさない
    if (!deco || reduceMotion) return;

    // 端から端までで動かす量（px）。四角ごとの --depth（0.2〜1.7）を掛けるので、
    // 手前の大きな四角はこの数値より大きく、奥の小さな四角は控えめに動く。
    var RANGE = 260;
    var ticking = false;
    // フッターが画面に入っているあいだだけ測る（画面の外では毎回の位置の読み取りと書き込みを省く）。値が変わらなければ書き込まない
    var near = true, lastSy = '';
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { near = es[0].isIntersecting; if (near) onScroll(); }, { rootMargin: '100px 0px' }).observe(deco);
    }

    var place = function () {
      ticking = false;
      var box = deco.getBoundingClientRect();
      var span = window.innerHeight + box.height;
      if (span <= 0) return;
      // 下から入ってくるとき 0、抜け切るとき 1
      var seen = (window.innerHeight - box.top) / span;
      seen = Math.min(Math.max(seen, 0), 1);
      var sy = ((seen - .5) * RANGE).toFixed(1) + 'px';
      if (sy === lastSy) return;
      lastSy = sy;
      deco.style.setProperty('--sy', sy);
    };
    var onScroll = function () {
      if (ticking || !near) return;
      ticking = true;
      requestAnimationFrame(place);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    place();
  }

  /* ---------- コート案内のページ：写真が止まっているあいだ .is-stuck ----------
     写真（.cfac__hero）は CSS の position: sticky でヘッダーの下に止まる。止まっているあいだだけ .is-stuck を付け、
     スマホでは写真より上（ロゴの裏）を白で覆う（style.css） */
  function initStickyHero() {
    var heroes = Array.prototype.slice.call(document.querySelectorAll('.cfac__hero'));
    if (!heroes.length) return;
    var ticking = false;
    var check = function () {
      ticking = false;
      heroes.forEach(function (h) {
        var box = h.parentElement.getBoundingClientRect();
        var r = h.getBoundingClientRect();
        var top = parseFloat(getComputedStyle(h).top) || 0;
        h.classList.toggle('is-stuck', r.top <= top + 1 && r.top > -r.height && box.bottom > r.bottom + 1 && box.top < r.top - 1);

      });
    };
    var request = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(check);
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    request();
  }

  /* ---------- ヘッダーのロゴを、フッターの上では消す ----------
     スマホのヘッダーのロゴは黒なので、黒いフッターにかかったら消して（.is-over-footer。style.css）、フッターの白いロゴだけを見せる。
     いちばん下までスクロールすると、フッターのロゴがちょうどヘッダーのロゴの位置に重なる。
     測るのはフッターが画面に入っているあいだだけ（位置を1つ読むだけの軽い処理） */
  function initLogoFooter() {
    var header = document.querySelector('.site-header');
    var logo = header && header.querySelector('.site-header__logo');
    var footer = document.querySelector('.site-footer');
    if (!logo || !footer || !window.matchMedia) return;
    var mobile = window.matchMedia('(max-width: 1023px)');
    var near = !('IntersectionObserver' in window), ticking = false;
    var check = function () {
      ticking = false;
      var over = false;
      if (near && mobile.matches) {
        var r = logo.getBoundingClientRect();
        over = footer.getBoundingClientRect().top < r.top + r.height / 2;
      }
      header.classList.toggle('is-over-footer', over);
    };
    var request = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(check);
    };
    if (!near) {
      new IntersectionObserver(function (es) { near = es[0].isIntersecting; request(); }).observe(footer);
    }
    window.addEventListener('scroll', function () { if (near) request(); }, { passive: true });
    window.addEventListener('resize', request);
  }

  /* ---------- 入会誘導の動画（.cta__video。全ページ共通の Cta.astro） ----------
     画面に近づいたら読み込んで、見えているあいだだけ再生する（くり返し）。読み込めたら写真の上に重ねて出す。
     軽量モード・動きを減らす設定では読み込まず、写真のまま */
  function initCtaVideo() {
    var v = document.querySelector('.cta__video');
    if (!v) return;
    if (reduceMotion || !('IntersectionObserver' in window)) { v.parentNode.removeChild(v); return; }
    var loaded = false;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          if (!loaded) {
            loaded = true;
            v.src = v.getAttribute('data-src');
            v.addEventListener('playing', function () { v.classList.add('is-ready'); }, { once: true });
          }
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else if (loaded) v.pause();
      });
    }, { rootMargin: '200px 0px' }).observe(v);
  }

  /* ---------- トップの動画（.hero__video） ----------
     動きを減らす設定では止めて最初のコマ（poster）のままにする。画面の外に出たら止め、戻ったら再生する */
  function initHeroVideo() {
    var v = document.querySelector('.hero__video');
    if (!v) return;
    if (reduceMotion) {
      v.removeAttribute('autoplay'); v.pause();
      // 軽量モードでは動画を読まずに最初のコマ（poster）だけを出す
      if (isLite) { v.querySelectorAll('source').forEach(function (s) { s.parentNode.removeChild(s); }); v.removeAttribute('src'); v.preload = 'none'; v.load(); }
      return;
    }
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }).observe(v);
  }

  /* ---------- TODAY の日付（見ている時点の日本時間） ----------
     ビルド時の日付を書き出してあるので、JS が動く環境だけ今日の日付に差し替える。 */
  function initToday() {
    var el = document.querySelector('.today-marker__date');
    if (!el) return;
    try {
      el.textContent = new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(new Date()).replace(/\//g, '.');
    } catch (e) { /* 対応していない環境では、書き出したままの日付を使う */ }
  }

  /* ---------- ヘッダー（スクロールで出し入れ・モバイルメニュー） ---------- */
  /* ---------- トップ：画面に収まらない区画の見出しを、ヘッダーの下に固定する ----------
     区画（お知らせ・直近大会情報など）の高さが画面より大きいときだけ、その区画の見出し（.sec-head）そのものを
     position:sticky でヘッダーのすぐ下に止める（区画に .is-long）。区画の終わりまで来ると、見出しは区画といっしょに上へ流れる。
     止まっているあいだは見出しの裏に区画と同じ色の帯を敷き、下に薄い線を引く（.is-stuck）。
     ヘッダー（協会ロゴ）はそのまま。PC でヘッダーが引っ込んでいるあいだは、見出しは画面の上端に付く（--sec-top。initHeader が入れる） */
  function initHomeSecStick() {
    if (!document.querySelector('.hero')) return;
    var items = [].slice.call(document.querySelectorAll('#main > section[id]')).map(function (sec) {
      var head = sec.querySelector(':scope > .container > .sec-head');
      return head && head.querySelector('.sec-head__title') ? { sec: sec, head: head } : null;
    }).filter(Boolean);
    if (!items.length) return;
    // 背景の大きな英字（.ghost）も見出しといっしょに止まるよう、見出しの中へ移す（位置は style.css の .sec-head > .ghost で見出しの中心に合わせる）
    items.forEach(function (it) {
      var g = it.sec.querySelector(':scope > .ghost');
      if (g) it.head.appendChild(g);
    });
    var ticking = false;
    var update = function () {
      ticking = false;
      var top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sec-top')) || 0;
      var room = window.innerHeight - top;
      items.forEach(function (it) {
        var long = it.sec.offsetHeight > room;
        it.sec.classList.toggle('is-long', long);
        var r = it.head.getBoundingClientRect();
        // 見出しがヘッダーの下に止まっている（区画の先頭はもう上へ抜けている）とき
        it.head.classList.toggle('is-stuck', long && Math.abs(r.top - top) < 2 && it.sec.getBoundingClientRect().top < top - 4);
      });
    };
    var req = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    update();
  }

  function initHeader() {
    var header = document.querySelector('.site-header');
    if (!header) return;

    var toggle = document.querySelector('.hamburger');
    var menu = document.getElementById('mobile-nav');

    /* 下へ読み進めているあいだは引っ込め、上へ戻したら出す。
       ・ページ上部（ヘッダー1枚ぶん）では常に出しておく
       ・行きつ戻りつでちらつかないよう、少し動くまでは向きを変えない
       ・モバイルメニューを開いているあいだは引っ込めない（閉じるボタンが消えるため） */
    var THRESHOLD = 8;
    var lastY = window.scrollY;
    var onScroll = function () {
      var y = window.scrollY;
      header.classList.toggle('hsh', y > 100);

      var menuOpen = toggle && toggle.getAttribute('aria-expanded') === 'true';
      if (menuOpen || y <= header.offsetHeight) {
        header.classList.remove('site-header--hidden');
      } else if (Math.abs(y - lastY) > THRESHOLD) {
        header.classList.toggle('site-header--hidden', y > lastY);
      }
      if (Math.abs(y - lastY) > THRESHOLD) lastY = y;
      // 区画の見出しの帯（initHomeSecStick）を付ける高さ：ヘッダーが出ていればその下、引っ込んでいれば画面の上端
      var hidden = header.classList.contains('site-header--hidden') && getComputedStyle(header).transform !== 'none';
      document.documentElement.style.setProperty('--sec-top', (hidden ? 0 : header.offsetHeight) + 'px');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (!toggle || !menu) return;

    /* ページを移るときの切り替え（ページ間ビュートランジション）が使えるか。
       使えるときは、メニューを開いているあいだだけメニューに写しの名前（view-transition-name）を付けておく（style.css 参照）。
       ヘッダーには付けない（ロゴは Base.astro が site-logo として別に写す） */
    var VT_KEY = 'tcta-mn-vt';
    var canVT = !reduceMotion && ('onpageswap' in window) && window.CSS && CSS.supports && CSS.supports('view-transition-name', 'x');
    var nameFor = function (open) {
      if (!canVT) return;
      menu.style.viewTransitionName = open ? 'mn-sheet' : '';
    };
    var setOpen = function (open) {
      if (open) {
        // 前回押した行の印（赤くした状態）を消し、黒に戻していた「今のページ」の行を赤に戻す
        menu.querySelectorAll('.mobile-nav__link.is-tapped').forEach(function (l) { l.classList.remove('is-tapped'); });
        menu.querySelectorAll('.mobile-nav__link[data-was-active]').forEach(function (l) { l.classList.add('is-active'); l.removeAttribute('data-was-active'); });
        // 開くときは必ずヘッダーを出しておく（閉じるボタンが画面から消えないように）
        header.classList.remove('site-header--hidden');
        // ヘッダー（通知バーの有無で高さが変わる）の下端から行を並べる
        menu.scrollTop = 0;
        menu.style.paddingTop = header.getBoundingClientRect().bottom + 'px';
      }
      nameFor(open);
      toggle.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
      header.classList.toggle('is-menu', open); // ロゴとボタンを白に（style.css の .site-header.is-menu）
      document.body.classList.toggle('is-locked', open);
      menu.setAttribute('aria-hidden', String(!open));
    };

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    /* メニューのリンクを押したとき。
       ・ページ間ビュートランジションが使えるブラウザ：閉じずにそのまま移動を始める。ブラウザは次のページが描ける状態に
         なるまでこのページ（メニューが開いたまま）を見せ続け、描けるようになったら次のページの上で閉じる動きを流す
         （Base.astro の pagereveal と style.css の ::view-transition-*）。sessionStorage の印で「メニューから」と伝える。
       ・使えないブラウザ：閉じる動きを流し切ってから移動する。押した時点で prefetch を始めておく。
       別タブ・修飾キー付き・ページ内リンクはそのまま。動きを減らす設定ならすぐ移動する。 */
    var closeMs = function () {
      var cs = getComputedStyle(menu);
      var sec = function (v) { var n = parseFloat(v); return isNaN(n) ? 0 : (/ms$/.test(v) ? n / 1000 : n); };
      // 閉じ終わるのは、文字が沈むのを待つ時間（--mn-down-delay）＋黒地が下がる時間（--mn-down）
      return Math.round((sec(cs.getPropertyValue('--mn-down-delay')) + sec(cs.getPropertyValue('--mn-down'))) * 1000) || 620;
    };
    menu.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      // 押した行の文字を赤にする（style.css の .mobile-nav__link.is-tapped）。
      // 同時に、赤くしてあった「今のページ」の行は白に戻す（色の transition で同じタイミングで変わる）
      if (a.classList.contains('mobile-nav__link')) {
        menu.querySelectorAll('.mobile-nav__link.is-tapped').forEach(function (l) { if (l !== a) l.classList.remove('is-tapped'); });
        menu.querySelectorAll('.mobile-nav__link.is-active').forEach(function (l) { if (l !== a) { l.classList.remove('is-active'); l.setAttribute('data-was-active', '1'); } });
        a.classList.remove('is-tapped'); void a.offsetWidth; a.classList.add('is-tapped');
      }
      var href = a.getAttribute('href') || '';
      var plain = href && href.charAt(0) !== '#' && a.target !== '_blank'
        && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;
      if (!plain || reduceMotion) { setOpen(false); return; }
      if (canVT) {
        try { sessionStorage.setItem(VT_KEY, '1'); } catch (x) {}
        return; // 閉じない。そのまま移動（次のページが準備できるまでこの画面にとどまる）
      }
      e.preventDefault();
      var pre = document.createElement('link');
      pre.rel = 'prefetch'; pre.href = a.href; pre.as = 'document';
      document.head.appendChild(pre);
      setOpen(false);
      setTimeout(function () { window.location.href = a.href; }, closeMs());
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && toggle.getAttribute('aria-expanded') === 'true') setOpen(false);
    });

    setOpen(false);
  }

  /* ---------- 大会カルーセル ---------- */
  function initCarousel() {
    var track = document.querySelector('[data-carousel]');
    if (!track) return;

    /* 止まる位置の左余白。scroll-padding は calc のまま返ってきて読めないので、
       実際に px で返る padding と、覗かせ幅の変数から組み立てる。 */
    var padStart = function () {
      var cs = getComputedStyle(track);
      return (parseFloat(cs.paddingInlineStart) || 0) +
             (parseFloat(cs.getPropertyValue('--carousel-peek')) || 0);
    };

    // 初期表示：TODAY の線を左に置く。
    // scroll-padding のぶんだけ手前を空けるので、左には終了した大会の端が覗き、
    // 線のすぐ右に直近の大会が1枚まるごと入り、その次の大会が右端で少し切れる。
    var marker = track.querySelector('[data-carousel-today]');
    /* 初めの位置：TODAY の赤い線が、見出しの下の赤い縦線（[data-today-anchor]）の真下（延長上）にくる位置。
       縦線が無いときは、左の余白のぶん手前を空けて TODAY を左に置く */
    var anchor = track.closest('section') && track.closest('section').querySelector('[data-today-anchor]');
    var todayX = function () {
      if (!marker) return 0;
      var line = marker.querySelector('.today-marker__line') || marker;
      if (anchor && anchor.offsetParent) {
        var tr = track.getBoundingClientRect();
        var lr = line.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
        var lineX = lr.left + lr.width / 2 - tr.left + track.scrollLeft;
        var barX = ar.left + ar.width / 2 - tr.left;
        return Math.max(0, Math.round(lineX - barX));
      }
      return Math.max(0, marker.offsetLeft - padStart());
    };
    var place = function () { track.scrollLeft = todayX(); };

    /* 横の位置を、出だしは速く・最後はゆっくりの曲線で動かす（ブラウザのなめらかなスクロールは遅く、端末でまちまちなので使わない）。
       途中で指・ホイールで触られたらそこでやめる */
    var raf = 0, gliding = false;
    var glideX = function (to, dur, ease) {
      cancelAnimationFrame(raf);
      var from = track.scrollLeft, d = to - from;
      if (Math.abs(d) < 1) { gliding = false; return; }
      var t0 = 0;
      gliding = true;
      var step = function (now) {
        if (!t0) t0 = now;
        var k = Math.min(1, (now - t0) / dur);
        track.scrollLeft = from + d * ease(k);
        if (k < 1 && gliding) raf = requestAnimationFrame(step);
        else gliding = false;
      };
      raf = requestAnimationFrame(step);
    };
    var stopGlide = function () { if (gliding) { cancelAnimationFrame(raf); gliding = false; } };
    ['touchstart', 'wheel', 'pointerdown'].forEach(function (ev) { track.addEventListener(ev, stopGlide, { passive: true }); });

    /* 初めて画面に入ったとき：いちばん右（いちばん先の今後の大会）のカードから、TODAY の線が「終了した大会｜今後の大会」の赤い縦線と重なる位置まで、
       最初は速く・TODAY に近づくほどゆっくりの緩急で流して止める（1回だけ）。
       動きを減らす設定・軽量モードでは流さず、はじめから TODAY の位置に置く */
    var cards = track.querySelectorAll('.tcard');
    if (marker && !reduceMotion && 'IntersectionObserver' in window && cards.length) {
      var intro = true;
      var toEnd = function () { track.scrollLeft = track.scrollWidth - track.clientWidth; };
      toEnd();
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          io.disconnect();
          started = true;
          toEnd(); // 画像の読み込みで幅が変わっていても、流す直前に右端へ合わせる
          var to = todayX();
          var dur = Math.min(2600, Math.max(1400, Math.abs(to - track.scrollLeft) * 0.9));
          // 出だしが速く、終わりに向かって長く減速する（ease-out の5乗）
          glideX(to, dur, function (k) { return 1 - Math.pow(1 - k, 5); });
          setTimeout(function () { intro = false; }, dur + 50);
        });
      }, { threshold: 0.35 });
      io.observe(track);
      // 画像などで幅が変わったら、まだ流していなければ右端のまま、流し終えていれば TODAY に合わせる
      var started = false;
      window.addEventListener('load', function () { if (gliding) return; if (!intro) place(); else if (!started) toEnd(); });
    } else if (marker) {
      place();
      window.addEventListener('load', place);
    }

    /* 指で横に送って止めたら、近くのカードが画面の中央に来るよう少しだけ寄せる（TODAY の位置も止まってよい位置に含める）。
       控えめにするため、慣性のスクロールが止まりきってから（scrollend）動かし、ずれがカード幅の3割以内のときだけ寄せる。
       （指を離した時点で寄せ始めると、慣性で流れている途中の動きと引っ張り合って左右にぶれていた）
       吸い付き（scroll-snap）は使わない（TODAY の位置をぴったり保てないため） */
    var settle = function () {
      if (gliding || touching) return;
      var x = track.scrollLeft, cw = track.clientWidth, max = track.scrollWidth - cw, best = null;
      var list = marker ? [todayX()] : [];
      var cardW = cards.length ? cards[0].offsetWidth : cw;
      Array.prototype.forEach.call(cards, function (c) {
        list.push(Math.min(max, Math.max(0, c.offsetLeft + c.offsetWidth / 2 - cw / 2)));
      });
      list.forEach(function (sx) { if (best === null || Math.abs(sx - x) < Math.abs(best - x)) best = sx; });
      if (best === null) return;
      var gap = Math.abs(best - x);
      if (gap < 2 || gap > cardW * 0.3) return;
      glideX(best, Math.min(300, Math.max(180, gap * 2)), function (k) { return 1 - Math.pow(1 - k, 2); });
    };
    var settleTimer = 0, touching = false;
    var settleSoon = function (wait) { clearTimeout(settleTimer); settleTimer = setTimeout(settle, wait); };
    track.addEventListener('touchstart', function () { touching = true; clearTimeout(settleTimer); }, { passive: true });
    track.addEventListener('touchend', function () { touching = false; }, { passive: true });
    track.addEventListener('touchcancel', function () { touching = false; }, { passive: true });
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', function () { if (!gliding) settleSoon(60); });
    } else {
      // scrollend が無い端末：スクロールが 250ms 止まったら止まりきったとみなす
      track.addEventListener('scroll', function () { if (!gliding) settleSoon(250); }, { passive: true });
    }
    // 一覧表示からカード表示に戻したとき（隠しているあいだに横の位置が消えるので）、TODAY の位置に置き直す（initHomeView）
    track.addEventListener('carousel:place', function () { stopGlide(); place(); });
    // 画面の幅が変わったときだけ TODAY に置き直す（スマホのアドレスバーの出入りで高さだけ変わるときは動かさない）
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      if (!gliding) place();
    });
  }


  /* ---------- 一覧のフィルタチップ（大会情報ページ） ----------
     URL に ?filter=upcoming などが付いていれば、そのチップを選んだ状態で開く
     （トップの大会カードの VIEW ALL からは「開催前」で開く） */
  function initFilters() {
    var groups = document.querySelectorAll('[data-filter-group]');
    if (!groups.length) return;

    var initial = null;
    try { initial = new URLSearchParams(location.search).get('filter'); } catch (e) {}

    groups.forEach(function (group) {
      var targetSel = group.getAttribute('data-filter-target');
      var rows = document.querySelectorAll(targetSel + ' [data-tags]');
      var empty = document.querySelector(targetSel + '-empty');

      var select = function (chip) {
        group.querySelectorAll('.chip').forEach(function (c) {
          var active = c === chip;
          c.classList.toggle('is-active', active);
          c.setAttribute('aria-pressed', String(active));
        });

        var key = chip.getAttribute('data-filter');
        var shown = 0;
        rows.forEach(function (row) {
          var match = key === 'all' || (' ' + row.getAttribute('data-tags') + ' ').indexOf(' ' + key + ' ') > -1;
          row.hidden = !match;
          if (match) shown++;
        });
        if (empty) empty.hidden = shown !== 0;
      };

      group.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip');
        if (chip) select(chip);
      });

      if (initial) {
        var start = Array.prototype.find.call(group.querySelectorAll('.chip[data-filter]'), function (c) {
          return c.getAttribute('data-filter') === initial;
        });
        if (start) select(start);
      }
    });
  }

  /* ---------- 大会一覧の表示の切り替え（大会情報ページ） ----------
     「縮小表示」（.tl--rows。初め）と「拡大表示」を切り替える。ページ内の大会一覧（.tl）すべてに効き、
     選んだ方はこの端末に覚えておいて次に開いたときも使う（覚えられない環境では毎回「縮小表示」）。
     URL の ?view=（rows／list／cards）が付いていれば、そちらを優先する（トップの VIEW ALL は ?view=list） */
  function initViewSwitch() {
    var sw = document.querySelector('[data-view-switch]');
    if (!sw) return;
    var KEY = 'tcta-tl-view';
    var lists = document.querySelectorAll('.tl');
    var btns = sw.querySelectorAll('[data-view]');
    var current = 'rows';
    /* ページを開いたときと切り替えるたびに、出ている方の一覧を順に出す（style.css の .sw-wait → .sw-in）。
       行もカードも、少し小さい状態から等倍へズームしながら出る。画面に見えている分だけをまず順に（--si で少しずつずらして）出し、
       画面の外の分は待たせておき、スクロールして見えてきたときにその場で出す（IntersectionObserver） */
    var switchIO = null;
    var appear = function () {
      if (reduceMotion || !('IntersectionObserver' in window)) return;
      if (switchIO) switchIO.disconnect();
      document.querySelectorAll('.sw-wait, .sw-in').forEach(function (el) { el.classList.remove('sw-wait', 'sw-in'); });
      switchIO = new IntersectionObserver(function (entries) {
        var k = 0;
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var el = e.target;
          switchIO.unobserve(el);
          el.style.setProperty('--si', String(k++));
          el.classList.remove('sw-wait');
          el.classList.add('sw-in');
          el.addEventListener('animationend', function done(ev) {
            if (ev.target !== el) return;
            el.classList.remove('sw-in');
            el.removeEventListener('animationend', done);
          });
        });
      }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
      lists.forEach(function (l) {
        var items = l.classList.contains('tl--rows')
          ? l.querySelectorAll('.tlx__body .tlx__row:not([hidden])')
          : l.classList.contains('tl--list')
            ? l.querySelectorAll('.tl__list li:not([hidden])')
            : l.querySelectorAll('.tl__card:not([hidden])');
        Array.prototype.forEach.call(items, function (el) {
          el.classList.add('sw-wait');
          switchIO.observe(el);
        });
        // 項目名の行（縮小表示）はすぐにふわっと出す
        l.classList.remove('is-switching');
        void l.offsetWidth;
        l.classList.add('is-switching');
      });
    };
    var set = function (view) {
      current = view;
      lists.forEach(function (l) {
        l.classList.toggle('tl--rows', view === 'rows');
        l.classList.toggle('tl--list', view === 'list');
      });
      // 一覧表示に切り替えたら、流れる文字（大会名・種目・会場）を測り直す（initEntryMarquee）
      document.dispatchEvent(new Event('entrylist:measure'));
      btns.forEach(function (b) {
        var on = b.getAttribute('data-view') === view;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    };
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    // URL に ?view=list などが付いていれば、覚えている表示より優先してその表示で開く（覚え直しはしない）。
    // トップの大会情報の VIEW ALL からは、いつも一覧表示（要項・ドロー・結果のボタン付き）で開く
    var asked = null;
    try { asked = new URLSearchParams(location.search).get('view'); } catch (e) {}
    if (asked === 'rows' || asked === 'cards' || asked === 'list') saved = asked;
    if (saved === 'rows' || saved === 'cards' || saved === 'list') set(saved);
    // ページを開いたときも、見えている行・カードから順にズームして出し、外の分はスクロールして見えてきたときに出す
    appear();
    sw.addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]');
      if (!b) return;
      var view = b.getAttribute('data-view');
      if (view === current) return;
      set(view);
      appear();
      try { localStorage.setItem(KEY, view); } catch (x) {}
      window.dispatchEvent(new Event('resize')); // 縮小表示に戻したとき、横に送れるかを測り直す（initTlx）
    });
  }

  /* ---------- トップの大会情報の表示の切り替え（カード表示＝横スクロールのカード／一覧表示＝開催前の大会の表） ----------
     初めはいつもカード表示（選んだ方は覚えない）。一覧に切り替えたら、表の横に送れるかを測り直す（initTlx は resize で測る） */
  function initHomeView() {
    var sw = document.querySelector('[data-home-view-switch]');
    if (!sw) return;
    var section = sw.closest('section');
    var carousel = section.querySelector('[data-carousel]');
    var list = section.querySelector('[data-home-list]');
    if (!carousel || !list) return;
    var btns = sw.querySelectorAll('[data-home-view]');
    var current = 'cards';
    var timer = 0;
    var OUT_MS = 180; // いま出ている側を消す時間（style.css の hv-out と同じ）

    /* 切り替えたときの出方（style.css の .hv-out／.hv-in）。大会情報ページの切り替え（initViewSwitch）と同じ動き。
       押したら、いま出ている側を短くふわっと消し（.hv-out）、次の側を出す。
       カード表示：画面に見えているカード（と TODAY の線）だけを、左から順に少し小さい状態から等倍へズームしながら出す。
       一覧表示：項目名の行をふわっと出し、大会の行を上から順にズームしながら出す。
       動きを減らす設定・軽量モードでは動かさず、すぐ切り替える */
    var animIn = function (view) {
      var items;
      if (view === 'rows') {
        var tl = list.querySelector('.tl');
        if (tl) { tl.classList.remove('is-switching'); void tl.offsetWidth; tl.classList.add('is-switching'); }
        items = Array.prototype.slice.call(list.querySelectorAll('.tlx__body .tlx__row'));
      } else {
        var cr = carousel.getBoundingClientRect();
        items = Array.prototype.filter.call(carousel.querySelectorAll('.tcard, .today-marker'), function (el) {
          var r = el.getBoundingClientRect();
          return r.right > cr.left && r.left < cr.right;
        });
      }
      items.forEach(function (el, k) {
        el.classList.remove('hv-in');
        void el.offsetWidth;
        el.style.setProperty('--si', String(k));
        el.classList.add('hv-in');
        el.addEventListener('animationend', function done(ev) {
          if (ev.target !== el || !/^tl-(row|card)-in$/.test(ev.animationName)) return;
          el.classList.remove('hv-in');
          el.removeEventListener('animationend', done);
        });
      });
    };
    var show = function (view) {
      carousel.classList.remove('hv-out');
      list.classList.remove('hv-out');
      carousel.hidden = view !== 'cards';
      list.hidden = view !== 'rows';
      if (view === 'cards') carousel.dispatchEvent(new Event('carousel:place'));
      window.dispatchEvent(new Event('resize'));
      if (!reduceMotion) animIn(view);
    };

    sw.addEventListener('click', function (e) {
      var b = e.target.closest('[data-home-view]');
      if (!b) return;
      var view = b.getAttribute('data-home-view');
      if (view === current) return;
      current = view;
      btns.forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-active', on);
        x.setAttribute('aria-pressed', String(on));
      });
      clearTimeout(timer);
      if (reduceMotion) { show(view); return; }
      // いま出ている側を消してから、次の側を出す（続けて押されたときは、最後に押した方を出す）
      (view === 'cards' ? list : carousel).classList.add('hv-out');
      timer = setTimeout(function () { show(current); }, OUT_MS);
    });
  }

  /* ---------- 大会結果ページの表示の切り替え（縮小表示＝一覧 .rlist／拡大表示＝カード .rcards） ----------
     年度の見出しごとに切り替えのボタンがあるが、どれを押してもすべての年度（.rl）がそろって切り替わる。
     選んだ方は端末に覚えておく（大会情報ページとは別に覚える）。切り替えたときと年度を選んだときは、1件ずつ順に出す（.is-switching） */
  function initResultView() {
    var sws = document.querySelectorAll('[data-rl-switch]');
    if (!sws.length) return;
    var KEY = 'tcta-rl-view';
    var lists = document.querySelectorAll('.rl');
    var current = 'rows';
    var replay = function (l) {
      l.classList.remove('is-switching');
      void l.offsetWidth;
      l.classList.add('is-switching');
    };
    var set = function (view) {
      current = view;
      lists.forEach(function (l) { l.classList.toggle('rl--cards', view === 'cards'); });
      sws.forEach(function (sw) {
        sw.querySelectorAll('[data-view]').forEach(function (b) {
          var on = b.getAttribute('data-view') === view;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
      });
    };
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    if (saved === 'rows' || saved === 'cards') set(saved);
    sws.forEach(function (sw) {
      sw.addEventListener('click', function (e) {
        var b = e.target.closest('[data-view]');
        if (!b) return;
        var view = b.getAttribute('data-view');
        if (view === current) return;
        set(view);
        if (!reduceMotion) lists.forEach(replay);
        try { localStorage.setItem(KEY, view); } catch (x) {}
      });
    });
    // 年度を選んだとき（タブ）も、出てきた年度の一覧を順に出す
    if (!reduceMotion) {
      document.querySelectorAll('.year-tab[role="tab"]').forEach(function (t) {
        t.addEventListener('click', function () {
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          var l = panel && panel.querySelector('.rl');
          if (l) requestAnimationFrame(function () { replay(l); });
          // 年度の見出し（塗り替え・西暦のスライドイン）も流し直す
          var yh = panel && panel.querySelector('.year-head.rv');
          if (yh) requestAnimationFrame(function () { yh.classList.remove('on'); void yh.offsetWidth; yh.classList.add('on'); });
        });
      });
    }
  }

  /* ---------- 大会一覧の縮小表示（.tlx） ----------
     本体（.tlx__body）の横スクロールに、項目名の行（.tlx__head。画面の上端に固定）をついていかせる。
       スクロール連動アニメーションが使えるブラウザ … .tlx--sda を付け、送れる最大の幅（--tlx-max）だけ測って入れる。
         動かすのはブラウザ（style.css の tlx-shift / tlx-keep）。スクロールと同じコマで動くので、遅れもカクつきも出ない
       使えないブラウザ … スクロールのたびに（requestAnimationFrame で1コマ1回）transform でずらす
     項目名の行はスクロールさせない（両方のスクロール位置を書き合うと、惰性のスクロールが止まってカクつくため）。
     横に送ったら .is-scrolled（左端の列に影）、右端まで送ったら .is-end、送れる幅が無ければ .is-fit（SCROLL の案内を消す）。
     項目名の行が画面の上端に止まっているあいだ .is-stuck（スマホではロゴの裏まで白で覆う。style.css） */
  function initTlx() {
    var sda = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: --a') && CSS.supports('timeline-scope: --a'));
    document.querySelectorAll('[data-tlx]').forEach(function (box) {
      var head = box.querySelector('.tlx__head');
      var headRow = head && head.querySelector('.tlx__row');
      var headFixed = head ? head.querySelectorAll('.tlx__cell--name') : [];
      var body = box.querySelector('.tlx__body');
      if (!head || !headRow || !body) return;
      box.classList.toggle('tlx--sda', sda);
      var x = -1, ticking = false;
      var measure = function () {
        var max = body.scrollWidth - body.clientWidth;
        box.style.setProperty('--tlx-max', Math.max(0, max) + 'px');
        return max;
      };
      var update = function () {
        ticking = false;
        var left = body.scrollLeft;
        if (!sda && left !== x) {
          x = left;
          headRow.style.transform = 'translate3d(' + (-left) + 'px,0,0)';
          for (var i = 0; i < headFixed.length; i++) headFixed[i].style.transform = 'translate3d(' + left + 'px,0,0)';
        }
        var max = body.scrollWidth - body.clientWidth;
        box.classList.toggle('is-scrolled', left > 2);
        box.classList.toggle('is-end', max > 2 && left >= max - 2);
        box.classList.toggle('is-fit', max <= 2);
      };
      body.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      }, { passive: true });
      window.addEventListener('resize', function () { measure(); update(); });
      measure();
      update();

      var sTick = false;
      var stuck = function () {
        sTick = false;
        var top = parseFloat(getComputedStyle(head).top) || 0; // PC はヘッダーの出入りで変わるので毎回読む
        var r = head.getBoundingClientRect();
        head.classList.toggle('is-stuck', r.top <= top + 1 && box.getBoundingClientRect().bottom > r.bottom + 1);
      };
      window.addEventListener('scroll', function () {
        if (sTick) return;
        sTick = true;
        requestAnimationFrame(stuck);
      }, { passive: true });
      window.addEventListener('resize', stuck);
      stuck();
    });
  }

  /* ---------- 年度タブ（大会結果ページ など） ---------- */
  function initTabs() {
    var lists = document.querySelectorAll('[role="tablist"]');
    if (!lists.length) return;

    lists.forEach(function (list) {
      var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));

      var select = function (tab) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          if (panel) {
            var was = panel.hidden;
            panel.hidden = !on;
            if (on && was) revealAgain(panel); // 新しく出したタブの中身を、1行ずつ出し直す
          }
        });
      };

      list.addEventListener('click', function (e) {
        var tab = e.target.closest('[role="tab"]');
        if (tab) select(tab);
      });

      list.addEventListener('keydown', function (e) {
        var i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        var next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
        if (next < 0) return;
        e.preventDefault();
        var target = tabs[(next + tabs.length) % tabs.length];
        target.focus();
        select(target);
      });
    });
  }

  /* ---------- お問い合わせフォーム ---------- */
  function initForm() {
    var form = document.querySelector('[data-validate]');
    if (!form) return;

    var done = document.querySelector('[data-form-done]');

    var showError = function (field, message) {
      var box = form.querySelector('[data-error-for="' + field.name + '"]');
      field.setAttribute('aria-invalid', 'true');
      if (box) {
        box.textContent = '⚠ ' + message;
        box.classList.add('is-shown');
      }
    };

    var clearError = function (field) {
      var box = form.querySelector('[data-error-for="' + field.name + '"]');
      field.removeAttribute('aria-invalid');
      if (box) box.classList.remove('is-shown');
    };

    var validate = function (field) {
      var value = (field.value || '').trim();

      if (field.type === 'checkbox') {
        if (field.required && !field.checked) {
          showError(field, '同意が必要です。');
          return false;
        }
      } else if (field.required && !value) {
        showError(field, field.getAttribute('data-label') + 'を入力してください。');
        return false;
      } else if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        showError(field, 'メールアドレスの形式が正しくありません（@を含む形式で入力してください）。');
        return false;
      }
      clearError(field);
      return true;
    };

    var fields = Array.prototype.slice.call(form.querySelectorAll('input, textarea, select'));
    fields.forEach(function (field) {
      field.addEventListener('blur', function () { validate(field); });
      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true') validate(field);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      fields.forEach(function (field) {
        if (!validate(field) && !firstBad) firstBad = field;
      });

      if (firstBad) {
        firstBad.focus();
        firstBad.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        return;
      }

      // 送信（POST /api/contact。src/pages/api/contact.ts が保存してメールで協会へ送る）。
      // 送っているあいだはボタンを押せなくし、受け付けられたら完了の画面、だめなら理由と LINE への案内を出す
      if (form.getAttribute('aria-busy') === 'true') return;
      var submit = form.querySelector('[data-form-submit]');
      var errBox = form.querySelector('[data-form-error]');
      var label = submit ? submit.innerHTML : '';
      var val = function (n) { var el = form.elements[n]; return el ? (el.type === 'checkbox' ? el.checked : String(el.value || '')) : ''; };
      var data = { name: val('name'), kana: val('kana'), email: val('email'), type: val('type'), event: val('event'), body: val('body'), agree: val('agree'), website: val('website') };
      form.setAttribute('aria-busy', 'true');
      if (submit) { submit.disabled = true; submit.textContent = '送信しています…'; }
      if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
      var fail = function (msg) {
        form.removeAttribute('aria-busy');
        if (submit) { submit.disabled = false; submit.innerHTML = label; }
        if (errBox) {
          errBox.textContent = '⚠ ' + msg;
          errBox.hidden = false;
          errBox.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      };
      fetch('api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { status: res.status, j: j }; }); })
        .then(function (r) {
          if (r.status === 200 && r.j && r.j.ok) {
            form.hidden = true;
            if (done) {
              done.classList.add('is-shown');
              done.setAttribute('tabindex', '-1');
              done.focus();
              done.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
            }
            return;
          }
          if (r.status === 429) fail('短い時間に続けて送信されたため、受け付けられませんでした。しばらくしてからもう一度お試しください。');
          else if (r.status === 400) fail('入力内容を確認して、もう一度送信してください。');
          else fail('送信できませんでした。時間をおいてもう一度お試しいただくか、LINE公式アカウントからご連絡ください。');
        })
        .catch(function () {
          fail('通信できませんでした。電波の良いところでもう一度お試しいただくか、LINE公式アカウントからご連絡ください。');
        });
    });
  }

  /* ---------- 改善前・改善後の見比べ（improvements.html の .compare） ----------
     改善後の画面の上に改善前の画面を重ね、--pos（0〜100%）の位置で切り抜く。つまみはその位置。
     画面の上を左右になぞる（マウス・指）と動く。縦のスクロールは止めない（touch-action: pan-y）。
     キーボードは中に置いた range（見えない）で ← → 。画面に入ったとき一度だけ、つまみを左右に振って見せる */
  function initCompare() {
    var boxes = document.querySelectorAll('[data-compare]');
    if (!boxes.length) return;
    boxes.forEach(function (box) {
      var frame = box.querySelector('.compare__frame');
      var range = box.querySelector('.compare__range');
      if (!frame || !range) return;
      var set = function (v) {
        v = Math.max(0, Math.min(100, v));
        frame.style.setProperty('--pos', v + '%');
        range.value = String(Math.round(v));
      };
      range.addEventListener('input', function () { set(Number(range.value)); });
      var dragging = false, sx = 0, sy = 0, decided = false, horizontal = false;
      var fromX = function (x) { var r = frame.getBoundingClientRect(); return ((x - r.left) / r.width) * 100; };
      frame.addEventListener('pointerdown', function (e) {
        dragging = true; decided = e.pointerType === 'mouse'; horizontal = decided;
        sx = e.clientX; sy = e.clientY;
        if (decided) { set(fromX(e.clientX)); frame.setPointerCapture(e.pointerId); }
      });
      frame.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        if (!decided) {
          var dx = Math.abs(e.clientX - sx), dy = Math.abs(e.clientY - sy);
          if (dx < 6 && dy < 6) return;
          decided = true; horizontal = dx > dy;
          if (horizontal) frame.setPointerCapture(e.pointerId);
        }
        if (horizontal) set(fromX(e.clientX));
      });
      var end = function () { dragging = false; };
      frame.addEventListener('pointerup', end);
      frame.addEventListener('pointercancel', end);
      // 指でタップしたところへ動かす（なぞらずに触れただけのとき）
      frame.addEventListener('click', function (e) { if (e.target !== range) set(fromX(e.clientX)); });
      set(50);
      if (reduceMotion || !('IntersectionObserver' in window)) return;
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        var t0 = null, keys = [[0, 50], [0.35, 82], [0.75, 18], [1.1, 50]];
        var step = function (t) {
          if (t0 === null) t0 = t;
          var s = (t - t0) / 1000;
          if (dragging) return;
          for (var k = 1; k < keys.length; k++) {
            if (s <= keys[k][0]) {
              var a = keys[k - 1], b = keys[k], u = (s - a[0]) / (b[0] - a[0]);
              u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
              set(a[1] + (b[1] - a[1]) * u);
              requestAnimationFrame(step);
              return;
            }
          }
          set(50);
        };
        setTimeout(function () { requestAnimationFrame(step); }, 400);
      }, { threshold: 0.5 });
      io.observe(frame);
    });
  }

  /* ---------- ホームページについてのアンケート（survey.html） ----------
     送信先は POST /api/survey（src/pages/api/survey.ts が D1 に保存）。必須は 使いやすさ（5段階）・ご意見の種類・ご意見の内容。
     受付期間（data-opens〜data-closes）の外なら、ページが少し前のまま残っていても見た時点で「受付終了」に切り替える。
     送れたら「ありがとうございました」を出し、「もう一度回答する」で空のフォームに戻す */
  function initSurvey() {
    var root = document.querySelector('[data-survey]');
    if (!root) return;
    var form = root.querySelector('[data-survey-form]');
    var closed = root.querySelector('[data-survey-closed]');
    var done = root.querySelector('[data-form-done]');
    if (!form) return;
    var now = Date.now();
    var opens = Date.parse(root.getAttribute('data-opens') || '');
    var closes = Date.parse(root.getAttribute('data-closes') || '');
    var isOpen = function () { var t = Date.now(); return !(t < opens || t > closes); };
    var showClosed = function () { form.hidden = true; if (done) done.classList.remove('is-shown'); if (closed) closed.hidden = false; };
    if (!(now < opens || now > closes)) { form.hidden = false; if (closed) closed.hidden = true; } else { showClosed(); return; }

    var errFor = function (name) { return form.querySelector('[data-error-for="' + name + '"]'); };
    var setErr = function (name, msg) {
      var box = errFor(name);
      if (box) { box.textContent = msg ? '⚠ ' + msg : ''; box.classList.toggle('is-shown', !!msg); }
      var group = form.querySelector('[data-required="' + name + '"]');
      if (group) group.classList.toggle('is-invalid', !!msg);
      var field = form.elements[name];
      if (field && field.tagName === 'TEXTAREA') { if (msg) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid'); }
    };
    var checked = function (name) {
      return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (el) { return el.value; });
    };
    var check = function (name) {
      if (name === 'rating') { var ok1 = checked('rating').length > 0; setErr('rating', ok1 ? '' : '使いやすさを1つ選んでください。'); return ok1; }
      if (name === 'kinds') { var ok2 = checked('kinds').length > 0; setErr('kinds', ok2 ? '' : 'ご意見の種類を1つ以上選んでください。'); return ok2; }
      if (name === 'body') { var ok3 = !!String(form.elements.body.value || '').trim(); setErr('body', ok3 ? '' : 'ご意見の内容を入力してください。'); return ok3; }
      return true;
    };
    form.addEventListener('change', function (e) { var n = e.target && e.target.name; if (n === 'rating' || n === 'kinds') check(n); });
    form.elements.body.addEventListener('blur', function () { check('body'); });
    form.elements.body.addEventListener('input', function () { if (form.elements.body.getAttribute('aria-invalid') === 'true') check('body'); });

    var submit = form.querySelector('[data-form-submit]');
    var errBox = form.querySelector('[data-form-error]');
    var label = submit ? submit.innerHTML : '';
    var fail = function (msg) {
      form.removeAttribute('aria-busy');
      if (submit) { submit.disabled = false; submit.innerHTML = label; }
      if (errBox) {
        errBox.textContent = '⚠ ' + msg;
        errBox.hidden = false;
        errBox.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!isOpen()) { showClosed(); return; }
      var bad = ['rating', 'kinds', 'body'].filter(function (n) { return !check(n); });
      if (bad.length) {
        var first = form.querySelector('[data-required="' + bad[0] + '"]') || form.elements[bad[0]];
        if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        if (bad[0] === 'body') form.elements.body.focus();
        return;
      }
      if (form.getAttribute('aria-busy') === 'true') return;
      var val = function (n) { var el = form.elements[n]; return el && el.value !== undefined ? String(el.value || '') : ''; };
      var data = {
        role: (checked('role')[0] || ''), device: (checked('device')[0] || ''), rating: checked('rating')[0] || '',
        pages: checked('pages'), kinds: checked('kinds'),
        body: val('body'), place: val('place'), name: val('name'), website: val('website')
      };
      form.setAttribute('aria-busy', 'true');
      if (submit) { submit.disabled = true; submit.textContent = '送信しています…'; }
      if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
      fetch('api/survey', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { status: res.status, j: j }; }); })
        .then(function (r) {
          if (r.status === 200 && r.j && r.j.ok) {
            form.hidden = true;
            form.removeAttribute('aria-busy');
            if (submit) { submit.disabled = false; submit.innerHTML = label; }
            if (done) {
              done.classList.add('is-shown');
              done.setAttribute('tabindex', '-1');
              done.focus();
              done.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
            }
            return;
          }
          if (r.j && r.j.error === 'closed') { showClosed(); return; }
          if (r.status === 429) fail('短い時間に続けて送信されたため、受け付けられませんでした。しばらくしてからもう一度お試しください。');
          else if (r.status === 400) fail('入力内容を確認して、もう一度送信してください。');
          else fail('送信できませんでした。時間をおいてもう一度お試しください。');
        })
        .catch(function () { fail('通信できませんでした。電波の良いところでもう一度お試しください。'); });
    });

    // 「もう一度回答する」：空のフォームに戻して、いちばん上へ
    var again = root.querySelector('[data-survey-again]');
    if (again) again.addEventListener('click', function () {
      form.reset();
      ['rating', 'kinds', 'body'].forEach(function (n) { setErr(n, ''); });
      if (done) done.classList.remove('is-shown');
      form.hidden = false;
      root.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- 種目のピクトグラムの動き ----------
     カード1枚ずつ（.evicon ごと）に画面に入った瞬間を見て、そのとき一度だけ動かす（CSS の .evicon.is-on）。
     カルーセルを横に送って初めて見えたカードも、全件表示を開いて見えたカードも、そのときに動く。
     IntersectionObserver は横スクロールの中の見え方（枠で切れている分）も含めて判定する。 */
  function initEventIcons() {
    var icons = document.querySelectorAll('.evicon');
    if (!icons.length || reduceMotion) return;
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(icons, function (el) { el.classList.add('is-on'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-on');
        io.unobserve(e.target);
      });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(icons, function (el) { io.observe(el); });
  }

  /* ---------- 申込用紙のビューア（要項のページ・大会ページの「申込用紙」のボタン） ----------
     ボタン（[data-pdf-viewer]。EntryForms.astro）を押すと、別タブではなくこのページの中で全画面に開く。
     PDF は PDF.js（jsDelivr の pdfjs-dist。初めて開いたときに読む）でページごとに描いて縦に並べる（スマホでも同じに見える）。
     上の帯に「ダウンロード」「印刷」「閉じる」。印刷は描いた紙面だけを1枚1ページで刷る（style.css の @media print）。
     閉じるのは ×・Esc・端末の「戻る」（開くときに履歴を1つ積む）。
     PDF.js が読めない・描けないときは、ブラウザの PDF 表示（iframe）に任せる。 */
  function initPdfViewer() {
    var links = document.querySelectorAll('[data-pdf-viewer]');
    if (!links.length) return;
    var PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/';
    var ICON = {
      dl: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
      print: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/></svg>'
    };

    var box = document.createElement('div');
    box.className = 'pdfv';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.hidden = true;
    box.innerHTML =
      '<div class="pdfv__bar">' +
        '<p class="pdfv__title"><span class="pdfv__name"></span><span class="pdfv__sub"></span></p>' +
        '<div class="pdfv__actions">' +
          '<a class="pdfv__btn pdfv__btn--dl" href="#" download>' + ICON.dl + '<span>ダウンロード</span></a>' +
          '<button class="pdfv__btn pdfv__btn--print" type="button">' + ICON.print + '<span>印刷</span></button>' +
        '</div>' +
      '</div>' +
      // 読み込み中の表示（.pdfv.is-loading のあいだ。すぐ描けたときは出さない）と、2ページ目以降を描いているあいだの小さな表示
      '<div class="pdfv__body">' + '<div class="pdfv__loading" role="status" aria-live="polite">' +
          '<span class="pdfv__spin" aria-hidden="true"></span>' +
          '<span class="pdfv__ltext">LOADING<span class="pdfv__dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>' +
        '</div>' + '<div class="pdfv__pages"></div>' +
        '<div class="pdfv__more" aria-hidden="true"><span class="pdfv__dots"><i>.</i><i>.</i><i>.</i></span></div>' +
      '</div>';
    document.body.appendChild(box);
    // 閉じるボタンは黒地（clip-path で下がっていく）の外に置き、メニューのボタン（.hamburger）とまったく同じ位置に重ねる。
    // 開くとメニューのボタンを隠してこちらを出し、3本線 → ✕。閉じると ✕ → 3本線に戻り、黒地が下がりきってから
    // メニューのボタンに戻す（同じ場所・同じ形なので、そのままメニューのボタンに戻ったように見える）
    var closeBtn = document.createElement('button');
    closeBtn.className = 'pdfv-close';
    closeBtn.type = 'button';
    closeBtn.hidden = true;
    closeBtn.setAttribute('aria-label', '閉じる');
    closeBtn.innerHTML = '<span></span><span></span><span></span>';
    document.body.appendChild(closeBtn);
    var placeClose = function () {
      var hb = document.querySelector('.site-header .hamburger');
      var r = hb && hb.offsetParent !== null ? hb.getBoundingClientRect() : null;
      if (r && r.width > 0) {
        closeBtn.style.left = r.left + 'px';
        closeBtn.style.top = r.top + 'px';
        closeBtn.style.right = '';
      } else {
        // PC（メニューのボタンが無い）は帯の右端
        closeBtn.style.left = '';
        closeBtn.style.top = '';
        closeBtn.style.right = '';
      }
    };
    var nameEl = box.querySelector('.pdfv__name');
    var subEl = box.querySelector('.pdfv__sub');
    var dl = box.querySelector('.pdfv__btn--dl');
    var printBtn = box.querySelector('.pdfv__btn--print');
    var pages = box.querySelector('.pdfv__pages');
    var body = box.querySelector('.pdfv__body');

    var lib = null;
    var loadLib = function () {
      if (lib) return lib;
      lib = new Promise(function (resolve, reject) {
        if (window.pdfjsLib) { resolve(window.pdfjsLib); return; }
        var sc = document.createElement('script');
        sc.src = PDFJS + 'build/pdf.min.js';
        sc.crossOrigin = 'anonymous';
        sc.referrerPolicy = 'no-referrer';
        sc.onload = function () {
          if (!window.pdfjsLib) { reject(new Error('pdfjs')); return; }
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'build/pdf.worker.min.js';
          resolve(window.pdfjsLib);
        };
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
      lib.catch(function () { lib = null; });
      return lib;
    };

    var opened = false, pushed = false, last = null, job = 0, urls = [], hideTimer = 0;
    var clear = function () {
      pages.innerHTML = '';
      urls.forEach(function (u) { URL.revokeObjectURL(u); });
      urls = [];
    };
    var addPage = function (src, i, n) {
      var fig = document.createElement('figure');
      fig.className = 'pdfv__page';
      var img = new Image();
      img.alt = nameEl.textContent + '（' + i + '／' + n + 'ページ）';
      img.src = src;
      fig.appendChild(img);
      pages.appendChild(fig);
    };
    var fallback = function (src) {
      clear();
      box.classList.remove('is-loading', 'is-more');
      var fr = document.createElement('iframe');
      fr.className = 'pdfv__frame';
      fr.src = src;
      fr.title = nameEl.textContent;
      pages.appendChild(fr);
      box.classList.add('is-frame');
    };
    var render = function (src, type) {
      var my = ++job;
      clear();
      box.classList.remove('is-frame', 'is-ready', 'is-more');
      if (type === 'image') { addPage(src, 1, 1); box.classList.add('is-ready'); return; }
      box.classList.add('is-loading');
      loadLib().then(function (pdfjs) {
        // 日本語の PDF の文字の対応表（CMap）も同じ所から読む
        return pdfjs.getDocument({ url: src, cMapUrl: PDFJS + 'cmaps/', cMapPacked: true }).promise;
      }).then(function (doc) {
        if (my !== job) return;
        // 画面の幅に合わせ、印刷でもにじまない細かさで描く（端末の密度は 2 倍まで、幅は 2000px まで）
        var width = Math.min(2000, Math.max(1200, body.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
        var chain = Promise.resolve();
        for (var i = 1; i <= doc.numPages; i++) {
          (function (n) {
            chain = chain.then(function () {
              if (my !== job) return;
              return doc.getPage(n).then(function (page) {
                var v1 = page.getViewport({ scale: 1 });
                var vp = page.getViewport({ scale: width / v1.width });
                var cv = document.createElement('canvas');
                cv.width = Math.round(vp.width);
                cv.height = Math.round(vp.height);
                var ctx = cv.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, cv.width, cv.height);
                return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
                  return new Promise(function (res) { cv.toBlob(res, 'image/jpeg', .92); });
                }).then(function (blob) {
                  if (my !== job) return;
                  var u = URL.createObjectURL(blob);
                  urls.push(u);
                  addPage(u, n, doc.numPages);
                  if (n === 1) { box.classList.remove('is-loading'); box.classList.add('is-ready'); }
                  box.classList.toggle('is-more', n < doc.numPages);
                });
              });
            });
          })(i);
        }
        return chain;
      }).catch(function () {
        if (my === job) fallback(src);
      });
    };

    var open = function (a) {
      last = a;
      var src = a.getAttribute('href');
      nameEl.textContent = a.getAttribute('data-title') || '';
      subEl.textContent = a.getAttribute('data-sub') || '';
      box.setAttribute('aria-label', nameEl.textContent);
      dl.href = src;
      dl.setAttribute('download', a.getAttribute('data-filename') || '');
      box.hidden = false;
      placeClose();
      closeBtn.hidden = false;
      clearTimeout(hideTimer);
      document.documentElement.classList.add('is-pdfv', 'is-pdfv-menu');
      body.scrollTop = 0;
      opened = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('is-open'); closeBtn.classList.add('is-open'); }); });
      try { history.pushState({ pdfv: 1 }, ''); pushed = true; } catch (x) { pushed = false; }
      render(src, a.getAttribute('data-type') || 'pdf');
      closeBtn.focus();
    };
    var shut = function () {
      if (!opened) return;
      opened = false;
      job++;
      box.classList.remove('is-open');
      closeBtn.classList.remove('is-open');
      document.documentElement.classList.remove('is-pdfv');
      // 地が下がり終わってから（style.css の --pv-down-delay ＋ --pv-down）、閉じるボタンをメニューのボタンに戻す
      hideTimer = setTimeout(function () {
        if (opened) return;
        box.hidden = true;
        closeBtn.hidden = true;
        document.documentElement.classList.remove('is-pdfv-menu');
        clear();
      }, 700);
      if (last) last.focus();
    };
    // 閉じる・Esc は履歴を1つ戻し（積んだ分を消す）、戻ったときに閉じる
    var close = function () {
      if (pushed) { pushed = false; history.back(); } else shut();
    };
    window.addEventListener('popstate', function () { pushed = false; shut(); });

    Array.prototype.forEach.call(links, function (a) {
      a.addEventListener('click', function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return; // 新しいタブで開くときは任せる
        ev.preventDefault();
        open(a);
      });
    });
    closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', function (ev) { if (opened && ev.key === 'Escape') close(); });
    printBtn.addEventListener('click', function () {
      // ブラウザの PDF 表示に任せているときは、その中身を刷る（できなければ全体の印刷）
      var fr = pages.querySelector('iframe');
      if (fr) { try { fr.contentWindow.focus(); fr.contentWindow.print(); return; } catch (x) {} }
      window.print();
    });
  }

  /* ---------- 大会カードの優勝者の写真（結果の出た大会） ----------
     カードの写真の場所に重ねた優勝者の写真（.tcard__slide）を、3秒ずつ順に入れ替える（重ねて透かすディゾルブ。style.css）。
     カードが画面に見えているあいだだけ動かし、写真が1枚なら動かさない。動きを減らす設定の端末でも動かさない */
  function initCardSlides() {
    var boxes = document.querySelectorAll('[data-card-slides]');
    if (!boxes.length || reduceMotion) return;
    var INTERVAL = 3000;
    boxes.forEach(function (box) {
      var slides = box.querySelectorAll('.tcard__slide');
      if (slides.length < 2) return;
      var at = 0, timer = 0;
      var next = function () {
        slides[at].classList.remove('is-on');
        at = (at + 1) % slides.length;
        // 次の写真をまだ読んでいなければ、ここで読む（loading="lazy" のまま隠れているため）
        if (slides[at].loading === 'lazy') slides[at].loading = 'eager';
        slides[at].classList.add('is-on');
      };
      var run = function (on) {
        clearInterval(timer);
        if (on) timer = setInterval(next, INTERVAL);
      };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { run(es[0].isIntersecting); }, { threshold: .2 }).observe(box);
      } else {
        run(true);
      }
      // 2枚目は先に読んでおく
      if (slides[1].loading === 'lazy') slides[1].loading = 'eager';
    });
  }

  /* ---------- 繰り返す動き（点滅・ネオン・流れる文字など）を、画面の外では止める ----------
     CSS の infinite の動きは、見えていなくても毎コマ計算が走り、スマホ（特に iPhone）ではスクロールが重くなる原因になる。
     画面の外（上下 200px の余裕を残して）に出た要素には .anim-off を付けて動きを一時停止し（style.css）、戻ってきたら続きから動かす。
     横に送る一覧（カルーセル）の中で枠の外にあるカードも止まる。動きを減らす設定・軽量モードでは、もともと動かない */
  var IDLE_ANIM = '.tcard--open, .entry-row__due-line, .entry-left, .entry-list .mq, .news-new, .blink, .cal__cell.is-today, ' +
    '.hero__scroll, .tlx__hint, .hscroll__arrow, .cmap__frame, .site-footer .footer-deco';
  function initIdleAnims() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('anim-off', !e.isIntersecting); });
    }, { rootMargin: '200px 0px' });
    document.querySelectorAll(IDLE_ANIM).forEach(function (el) { io.observe(el); });
  }

  /* フッターの高さの補い（dvh が使えないブラウザ）。今の画面の高さを --vp-h に入れる（style.css の .site-footer） */
  function initViewportHeight() {
    if (window.CSS && CSS.supports && CSS.supports('height', '100dvh')) return;
    var set = function () { document.documentElement.style.setProperty('--vp-h', window.innerHeight + 'px'); };
    set();
    window.addEventListener('resize', set);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', set);
  }

  /* ---------- トップの「エントリー受付中の大会」の「残り○日」 ----------
     公開ページはキャッシュされる（最長1日）ので、サーバーで書いた日数は見た日とずれることがある。
     見た日（日本時間）から締切（data-due-left の 'YYYY-MM-DD'）までの日数を数え直す。
     当日は「本日締切」、締切を過ぎていれば隠す。3日以内には .is-urgent の印を付ける（見た目はいつも赤の塗りつぶし）。決まりは EntryOpen.astro と同じ */
  /* ---------- 締切の日の 20:00（日本時間）を過ぎた大会を、受付中の一覧から外す ----------
     公開ページはキャッシュされる（最長1日）ので、締切を過ぎても古いページには「受付中」が残る。
     見た時刻（日本時間）が 締切日（data-due-end の 'YYYY-MM-DD'）の 20:00 以降なら、その行を隠し、
     行が1つも残らなければ区画（#entry）ごと隠す。同じ大会は、大会情報（直近大会）の一覧に隠して置いてあり（data-show-after-due）、同じ時刻に出す。サーバー側の決まり（schedule.js の autoStatus）と同じ */
  function initEntryClose() {
    var rows = document.querySelectorAll('[data-due-end], [data-show-after-due]');
    if (!rows.length) return;
    var now = Date.now();
    rows.forEach(function (li) {
      var closing = li.hasAttribute('data-due-end');
      var p = (li.getAttribute(closing ? 'data-due-end' : 'data-show-after-due') || '').split('-').map(Number);
      var end = Date.UTC(p[0], p[1] - 1, p[2], 20, 0, 0) - 9 * 60 * 60 * 1000;
      if (isNaN(end) || now < end) return;
      // 締切を過ぎた：受付中の区画では隠し、大会情報（直近大会）の一覧では出す
      li.hidden = closing;
    });
    var sec = document.getElementById('entry');
    if (sec && !sec.querySelector('.entry-list > li:not([hidden])')) sec.hidden = true;
  }

  /* 大会情報の一覧の「開催まで あと N 日」。ページは CDN に残るので、見た日（日本時間）で数え直す */
  function initOpenLeft() {
    var tags = document.querySelectorAll('[data-open-on]');
    if (!tags.length) return;
    var jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    var today = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate());
    tags.forEach(function (el) {
      var p = el.getAttribute('data-open-on').split('-').map(Number);
      var n = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - today) / 86400000);
      if (isNaN(n)) return;
      el.textContent = n < 0 ? '開催済み' : n === 0 ? '本日開催' : n === 1 ? '明日開催' : '開催まで あと' + n + '日';
    });
  }

  function initEntryLeft() {
    var tags = document.querySelectorAll('[data-due-left]');
    if (!tags.length) return;
    var jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    var today = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate());
    tags.forEach(function (el) {
      var p = el.getAttribute('data-due-left').split('-').map(Number);
      var n = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - today) / 86400000);
      if (isNaN(n) || n < 0) { el.hidden = true; return; }
      el.hidden = false;
      el.classList.toggle('is-urgent', n <= 3);
      // PC の枠（.entry-left--box）は 見出し・数字・単位 に分けて入れる（当日は「締切｜本日」）
      if (el.classList.contains('entry-left--box')) {
        var set = function (sel, text) { var x = el.querySelector(sel); if (x) x.textContent = text; };
        set('.entry-left__label', n === 0 ? '締切' : '残り');
        set('.entry-left__num', n === 0 ? '本日' : String(n));
        set('.entry-left__unit', n === 0 ? '' : '日');
        el.classList.toggle('is-today', n === 0);
        return;
      }
      el.textContent = n === 0 ? '本日締切' : '残り' + n + '日';
    });
  }

  /* ---------- トップの「エントリー受付中の大会」の流れる表示（スマホ） ----------
     大会名・種目・会場（.mq）が1行に収まらないときだけ、横に流す。スマホの幅（〜767px）のときだけ一覧に .mq-on を付けて1行にし、
     収まらないものには文字の写し（.mq__clone。読み上げない）を後ろに足して、1周の長さと時間を入れる（style.css の .mq）。
     動きを減らす設定・軽量モードでは何もしない（1行にせず、折り返して全部出す）。
     幅が変わったとき・文字の書体やロゴの画像を読み終えたときに測り直す */
  function initEntryMarquee() {
    // エントリー受付中の大会と、大会情報の一覧（どちらも .entry-list）
    var lists = document.querySelectorAll('.entry-list');
    if (!lists.length || reduceMotion) return;
    var mq = window.matchMedia('(max-width: 767px)');
    var GAP = 40, SPEED = 36; // 文字と写しの間（px。style.css の .mq__track の gap と同じ）、流れる速さ（px／秒）
    var setup = function () {
      lists.forEach(function (list) { list.classList.toggle('mq-on', mq.matches); });
      document.querySelectorAll('.entry-list .mq').forEach(function (el) {
        var track = el.querySelector('.mq__track');
        var inner = el.querySelector('.mq__inner');
        if (!track || !inner) return;
        track.querySelectorAll('.mq__clone').forEach(function (c) { c.parentNode.removeChild(c); });
        el.classList.remove('is-scroll');
        if (!mq.matches) return;
        var w = inner.getBoundingClientRect().width;
        if (w <= el.clientWidth + 1) return;
        var clone = inner.cloneNode(true);
        clone.classList.add('mq__clone');
        clone.setAttribute('aria-hidden', 'true');
        // 写しの中のリンク（大会名）は、キーボードで2回止まらないようにする
        clone.querySelectorAll('a').forEach(function (a) { a.setAttribute('tabindex', '-1'); });
        track.appendChild(clone);
        var shift = w + GAP;
        el.style.setProperty('--mq-shift', shift + 'px');
        // 止まっている時間（18%）も含めた1周の時間
        el.style.setProperty('--mq-dur', (shift / SPEED / 0.82).toFixed(2) + 's');
        el.classList.add('is-scroll');
      });
    };
    setup();
    var lastW = window.innerWidth, t = 0;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(t); t = setTimeout(setup, 150);
    });
    window.addEventListener('load', setup);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(setup);
    // 隠れていた一覧が出てきたとき（大会情報ページの表示の切り替え）にも測り直す
    document.addEventListener('entrylist:measure', setup);
  }

  /* ---------- お知らせの全件表示の絞り込み（index.html.astro の data-news-filter） ----------
     種類のボタン（data-kind）を押すと、その種類のお知らせ（li の data-kind）だけを出す。「すべて」で全部に戻す。
     押したら一覧のいちばん上へ戻す（見出しとボタンは上に残っている） */
  function initNewsFilter() {
    var group = document.querySelector('[data-news-filter]');
    if (!group) return;
    var panel = group.closest('.news-all');
    var items = panel ? panel.querySelectorAll('.news-all__body .news-list > li[data-kind]') : [];
    group.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-kind]');
      if (!btn) return;
      var kind = btn.getAttribute('data-kind');
      group.querySelectorAll('[data-kind]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      items.forEach(function (li) { li.hidden = kind !== 'all' && li.getAttribute('data-kind') !== kind; });
      if (panel) panel.scrollTop = 0;
      // 横に送るボタンの列は、押したボタンが見えるように
      if (btn.scrollIntoView) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }

  function init() {
    initLite();
    initSplash();
    initReveal();
    initEventIcons();
    initMarquee();
    initLinksLeave();
    initHeader();
    initHomeSecStick();
    initRipple();
    initPressed();
    initHScroll();
    initChampAccordion();
    initFullPanel('news-all', '[data-news-open]', '[data-news-close]', { title: { from: '#news .sec-head__row > div', to: '.news-all__head > div' } });
    initCourtLinks();
    initCourtMap();
    initCalendar();
    initPdfViewer();
    initViewportHeight();
    initIdleAnims();
    initCardSlides();
    // initFooterDeco(); フッターの四角は動かさない（重さの原因になっていたため。2026.11.22）
    initLogoFooter();
    initHeroVideo();
    initCtaVideo();
    initStickyHero();
    initToday();
    initCarousel();
    initFilters();
    initViewSwitch();
    initHomeView();
    initEntryClose();
    initOpenLeft();
    initEntryLeft();
    initEntryMarquee();
    initNewsFilter();
    initResultView();
    initSurvey();
    initCompare();
    initTlx();
    initTabs();
    initForm();
    initLightbox();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
