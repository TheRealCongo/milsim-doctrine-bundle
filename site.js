(function () {
  'use strict';
  var L = window.LIBRARY;
  var KIND = { TG: 'TRAINING GUIDE', IH: 'INSTRUCTOR HANDBOOK', QG: 'QUALIFICATION GUIDE', IHQG: 'INSTRUCTOR HANDBOOK' };
  var TAG = { TG: 'TG', IH: 'IH', QG: 'QG', IHQG: 'IH' };
  var COL = { V: '#8E3A1C', TG: '#2C3E57', IH: '#6A5B2E', QG: '#1E1C17', IHQG: '#6A5B2E' };
  var CLOTH = ['#2C3E57', '#6E2B22', '#4F5A3A', '#3D3A4E', '#7A4A24', '#2F4A4A'];
  var PLAY = '<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="#F4EDDC"></path></svg>';

  var topics = L.topics.map(function (t) {
    t.vids = L.videos.filter(function (v) { return v.lessons.indexOf(t.id) >= 0; });
    return t;
  });
  var byId = {};
  topics.forEach(function (t) { byId[t.id] = t; });
  var state = { topic: 'IN-TG-03', item: '', show: 'all', playing: false };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }
  function $(id) { return document.getElementById(id); }
  function firstItem(t) { return t.vids.length ? 'v' + t.vids[0].n : t.docs[0]; }
  function pp(n) { return n + (n === 1 ? ' PAGE' : ' PP'); }

  function renderCounts() {
    var k = { TG: 0, IH: 0, QG: 0, IHQG: 0 };
    Object.keys(L.docs).forEach(function (id) { k[L.docs[id].kind]++; });
    $('counts').textContent = [L.courses.length + ' COURSES', k.TG + ' TRAINING GUIDES', k.QG + ' QUALIFICATION GUIDES',
      (k.IH + k.IHQG) + ' INSTRUCTOR HANDBOOKS', L.videos.length + ' VIDEOS'].join(' · ');
  }

  function renderPlayer() {
    var T = byId[state.topic];
    var course = L.courses[T.course];
    var vid = null, doc = null;
    T.vids.forEach(function (v) { if ('v' + v.n === state.item) vid = v; });
    if (!vid) doc = L.docs[T.docs.indexOf(state.item) >= 0 ? state.item : T.docs[0]];

    $('eyebrow').textContent = course.name.toUpperCase();
    $('big').textContent = T.n;
    $('topic-code').textContent = course.code + ' ' + T.kind + ' ' + T.n;
    $('topic-title').textContent = T.title;

    var opts = T.vids.map(function (v) {
      return opt('v' + v.n, 'VIDEO', COL.V, v.code + ' · ' + v.title, v.len);
    }).concat(T.docs.map(function (id) {
      var d = L.docs[id];
      return opt(id, TAG[d.kind], COL[d.kind], KIND[d.kind], pp(d.pages));
    }));
    $('opts').innerHTML = opts.join('');

    var screen = '', actions = '';
    if (vid) {
      if (vid.youtube && state.playing) {
        screen = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid.youtube) +
          '?autoplay=1&rel=0" title="' + esc(vid.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
      } else if (vid.youtube) {
        screen = '<img src="' + esc(vid.img) + '" alt=""><button type="button" class="play" id="play" aria-label="Play ' +
          esc(vid.title) + '"><span class="play-dot">' + PLAY + '</span></button>';
      } else {
        screen = '<img src="' + esc(vid.img) + '" alt="Frame from ' + esc(vid.title) + '"><span class="badge mono small">VIDEO COMING SOON</span>';
      }
      actions = vid.youtube
        ? '<a class="btn solid" href="https://www.youtube.com/watch?v=' + encodeURIComponent(vid.youtube) + '" target="_blank" rel="noopener">WATCH ON YOUTUBE</a>'
        : '<span class="btn off">NOT ON YOUTUBE YET</span>';
      actions += '<button type="button" class="btn" data-item="' + esc(T.docs[0]) + '">READ THE ' + KIND[L.docs[T.docs[0]].kind] + '</button>';
    } else {
      screen = '<div class="doc"><a class="cover" href="' + esc(doc.file) + '" target="_blank" rel="noopener" style="border-left-color:' + COL[doc.kind] + '">' +
        '<span class="mono small dim2">' + KIND[doc.kind] + '</span>' +
        '<span class="cover-code" style="color:' + COL[doc.kind] + '">' + esc(doc.code) + '</span>' +
        '<span class="cover-title">' + esc(doc.title) + '</span>' +
        '<span class="cover-foot mono">' + esc(course.name.toUpperCase()) + '</span></a>' +
        '<span class="doc-note mono small">' + pp(doc.pages) + ' · PDF</span></div>';
      actions = '<a class="btn solid" href="' + esc(doc.file) + '" target="_blank" rel="noopener">OPEN PDF</a>' +
        '<a class="btn" href="' + esc(doc.file) + '" download="' + esc(doc.name) + '">DOWNLOAD · ' + doc.mb.toFixed(1) + ' MB</a>';
    }
    $('screen').innerHTML = screen;
    $('actions').innerHTML = actions;
  }

  function opt(id, tag, col, label, meta) {
    return '<button type="button" class="opt" data-item="' + esc(id) + '" aria-pressed="' + (id === state.item) + '">' +
      '<span class="opt-tag" style="background:' + col + '">' + tag + '</span>' +
      '<span class="opt-label">' + esc(label) + '</span><span class="opt-meta">' + esc(meta) + '</span></button>';
  }

  function renderShelves() {
    var html = L.shelves.map(function (sh) {
      var lessons = 0;
      var bays = sh.codes.map(function (code) {
        var ci = -1;
        L.courses.forEach(function (c, i) { if (c.code === code) ci = i; });
        var items = topics.filter(function (t) {
          return t.course === ci && (state.show === 'all' || (state.show === 'video' ? t.vids.length : t.kind === 'QG'));
        });
        if (!items.length) return '';
        lessons += items.length;
        var w = 24;
        var books = items.map(function (t) {
          var main = L.docs[t.docs[0]];
          var bw = t.kind === 'QG' ? 34 : Math.max(34, Math.min(56, Math.round(16 + main.pages * 1.8)));
          w += bw + 4;
          var bot = t.kind === 'QG' ? '<span class="spine-bot qg">QG</span>'
            : t.vids.length ? '<span class="spine-bot vid">▶ ' + t.vids.length + '</span>'
            : '<span class="spine-bot">' + (t.docs.length > 1 ? 'TG·IH' : 'TG') + '</span>';
          var tip = L.courses[ci].code + ' ' + t.kind + ' ' + t.n + ': ' + t.title;
          return '<button type="button" class="spine' + (t.id === state.topic ? ' on' : '') + '" data-topic="' + esc(t.id) +
            '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '" style="width:' + bw + 'px;background:' +
            (t.kind === 'QG' ? '#1E1C17' : CLOTH[ci % CLOTH.length]) + '">' +
            '<span class="spine-top">' + esc(t.n) + '</span><span class="spine-mid">' + esc(t.title) + '</span>' + bot + '</button>';
        }).join('');
        return '<div class="bay"><div class="books">' + books + '</div><div class="plank"></div>' +
          '<div class="bay-label" style="max-width:' + Math.max(170, w) + 'px"><span class="bay-code">' + esc(code) +
          '</span><span class="bay-name">' + esc(L.courses[ci].name) + '</span></div></div>';
      }).filter(Boolean);
      if (!bays.length) return '';
      return '<section class="shelf" aria-label="' + esc(sh.name) + '"><div class="shelf-head"><span class="shelf-name">' +
        esc(sh.name) + '</span><span class="rule"></span><span class="mono small dim2">' + bays.length +
        (bays.length === 1 ? ' COURSE · ' : ' COURSES · ') + lessons + (lessons === 1 ? ' LESSON' : ' LESSONS') +
        '</span></div><div class="bays">' + bays.join('') + '</div></section>';
    }).join('');
    $('shelves').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('.filter'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-show') === state.show));
    });
  }

  function renderReference() {
    $('ref-list').innerHTML = L.reference.map(function (r) {
      return '<a class="ref" href="' + esc(r.file) + '" target="_blank" rel="noopener"><span class="ref-title">' + esc(r.title) +
        '</span><span class="mono small">' + pp(r.pages) + ' · ' + r.mb.toFixed(1) + ' MB</span></a>';
    }).join('');
  }

  function render() { renderPlayer(); renderShelves(); }

  function setHash() {
    var h = '#' + state.topic + (state.item && state.item !== firstItem(byId[state.topic]) ? '/' + state.item : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  function readHash() {
    var parts = decodeURIComponent(location.hash.slice(1)).split('/');
    if (!byId[parts[0]]) return false;
    state.topic = parts[0];
    state.item = parts[1] || firstItem(byId[parts[0]]);
    state.playing = false;
    return true;
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-topic],[data-item],[data-show],#play');
    if (!el) return;
    if (el.id === 'play') { state.playing = true; renderPlayer(); return; }
    if (el.hasAttribute('data-show')) { state.show = el.getAttribute('data-show'); renderShelves(); return; }
    if (el.hasAttribute('data-topic')) {
      state.topic = el.getAttribute('data-topic');
      state.item = firstItem(byId[state.topic]);
      var top = $('player').getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.5) $('player').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      state.item = el.getAttribute('data-item');
    }
    state.playing = false;
    setHash();
    render();
  });
  window.addEventListener('hashchange', function () { if (readHash()) render(); });

  if (!readHash()) state.item = firstItem(byId[state.topic]);
  renderCounts();
  renderReference();
  render();
})();
