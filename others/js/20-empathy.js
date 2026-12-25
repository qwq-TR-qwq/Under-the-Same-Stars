/* 星夜入眠 · 共情体验（v13.0 · 国赛增强）
 * 把「星星的视角」从一次性体验，升级为「体验 → 反思 → 行动承诺」的共情入口。
 *  1) 一键进入已有的感官体验遮罩（#senseOverlay）
 *  2) 体验后写一句感受，AI 温柔回应 + 本地兜底
 *  3) 生成一张可保存的「共情承诺卡」（canvas，复用寄语卡思路）
 * 依赖：window.__aiJSON / window.__aiReady（03-ai-core.js）；#senseOverlay
 * 数据仅存本机，不上传。
 */
(function () {
  'use strict';
  var root = document.querySelector('.site-view[data-view="empathy"]');
  if (!root) return;
  var body = root.querySelector('#empathyBody');
  if (!body) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function localReply(text) {
    return '谢谢你愿意停下来,试着从他们的角度看世界。你写下的"' + (text || '这份感受') +
      '",正是包容的开始。理解不需要做到完美——多一分耐心,就少一分误解。';
  }

  function openSense() {
    var overlay = document.getElementById('senseOverlay');
    if (overlay) {
      overlay.classList.add('on');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      var sim = document.getElementById('senseSim');
      var more = document.getElementById('senseMore');
      if (sim) sim.hidden = true;
      if (more) more.textContent = '体验闪烁与噪声模拟';
      // 与科普第二个视频同源：75 秒「自闭症儿童眼中的世界」短片
      var v = document.getElementById('senseVideo');
      if (v) {
        try { v.currentTime = 0; var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      }
    }
  }

  function doReflect() {
    var ta = body.querySelector('#empText');
    var text = (ta && ta.value || '').trim();
    if (!text) { if (typeof siteToast === 'function') siteToast('先写一句你的感受吧'); return; }
    var out = body.querySelector('#empReply');
    out.hidden = false;
    out.innerHTML = '<p class="comp-dim">星语正在回应……</p>';
    function show(reply, offline) {
      out.innerHTML = '<div class="emp-reply">' +
        '<span class="comp-badge">星语的回应' + (offline ? ' · 本地生成' : '') + '</span>' +
        '<p>' + esc(reply) + '</p>' +
        '<div class="comp-actions"><button class="comp-primary" data-act="make-card" type="button">生成共情承诺卡</button></div>' +
        '</div>';
      out._reply = reply; out._text = text;
    }
    function fallback() { show(localReply(text), true); }
    if (!(window.__aiReady && window.__aiReady()) || !window.__aiJSON) { fallback(); return; }
    var settled = false;
    var timer = setTimeout(function () { if (!settled) { settled = true; fallback(); } }, 16000);
    window.__aiJSON([
      { role: 'system', content: '你是一位温柔的公益引导者。用户刚体验了自闭症儿童的感官过载模拟，写下了一句感受。请用 60-100 字回应：肯定这份共情，落到一件普通人能做的具体小事，语气温和、不说教、不煽情。只输出 JSON：{"reply":"..."}' },
      { role: 'user', content: '我的感受：' + text }
    ], function (j) {
      if (settled) return; settled = true; clearTimeout(timer);
      if (j && j.reply) show(String(j.reply), false); else fallback();
    });
  }

  function makeCard() {
    var out = body.querySelector('#empReply');
    var text = out && out._text || '多一分理解，少一分误解';
    var cv = document.getElementById('empCanvas');
    if (!cv) return;
    var W = 720, H = 960;
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    var bg = (window.__theme && window.__theme.isLight && window.__theme.isLight()) ? '#f7f3ea' : '#0a1030';
    var fg = (window.__theme && window.__theme.isLight && window.__theme.isLight()) ? '#2b3050' : '#f4f6ff';
    var acc = '#FFD964';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 90; i++) {
      var x = (i * 137.5) % W, y = (i * 79.3 + 40) % H, r = (i % 3) * 0.8 + 1;
      g.globalAlpha = 0.25 + (i % 4) * 0.12; g.fillStyle = acc;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1; g.fillStyle = acc; g.textAlign = 'center';
    g.font = '600 34px sans-serif'; g.fillText('✦ 星夜入眠 ✦', W / 2, 130);
    g.fillStyle = fg; g.font = '500 44px sans-serif'; g.fillText('我的共情承诺', W / 2, 230);
    g.font = '400 30px sans-serif';
    var lines = wrap(g, '“' + text + '”', W - 120);
    lines.slice(0, 6).forEach(function (ln, i) { g.fillText(ln, W / 2, 340 + i * 62); });
    g.fillStyle = acc; g.font = '400 26px sans-serif';
    g.fillText('愿意多一分理解，就少一分误解', W / 2, 790);
    g.fillStyle = fg; g.globalAlpha = 0.7; g.font = '400 22px sans-serif';
    g.fillText('关爱自闭症儿童 · 公益科普互动网站', W / 2, 880);
    g.globalAlpha = 1;
    var wrap3 = body.querySelector('#empCardWrap');
    if (wrap3) wrap3.hidden = false;
    if (typeof siteToast === 'function') siteToast('承诺卡已生成，长按图片可保存 ✦');
  }

  function wrap(g, text, maxW) {
    var out = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var test = line + text[i];
      if (g.measureText(test).width > maxW && line) { out.push(line); line = text[i]; }
      else line = test;
    }
    if (line) out.push(line);
    return out;
  }

  body.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'open-sense') openSense();
    else if (act === 'reflect') doReflect();
    else if (act === 'make-card') makeCard();
  });

  window.__empathy = { openSense: openSense };
})();
