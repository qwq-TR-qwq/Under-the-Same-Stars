/* 星夜入眠 · 陪伴档案（v13.0 · 国赛增强）
 * 把 16-plan.js 生成的「一周陪伴计划」沉淀为可回看的成长档案：
 *  - 读取 xyn_plan_v1 / xyn_plan_hist_v1（与一周向导共用同一份数据）
 *  - 在本板块直接打卡、查看历史版本时间线
 *  - AI 生成「本周陪伴小结」，离线用本地模板兜底
 * 依赖：03-ai-core.js 的 window.__aiJSON / window.__aiReady
 *      06-site-shell.js 的 switchView；16-plan.js 的 window.__plan.open
 * 数据仅存本机 localStorage，不上传。
 */
(function () {
  'use strict';
  var root = document.querySelector('.site-view[data-view="growth"]');
  if (!root) return;
  var body = root.querySelector('#compBody');
  if (!body) return;
  var KEY = 'xyn_plan_v1', HIST = 'xyn_plan_hist_v1';
  var DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function checked(p) { var n = 0; if (p && p.checks) { for (var i = 0; i < 7; i++) if (p.checks['d' + i]) n++; } return n; }
  function fmt(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function listItems(arr) {
    if (!arr || !arr.length) return '<span class="comp-dim">（未填写）</span>';
    return arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  }

  function emptyView() {
    body.innerHTML =
      '<div class="comp-empty">' +
        '<div class="comp-empty-ic" aria-hidden="true">🗓</div>' +
        '<h3>还没有本周的陪伴计划</h3>' +
        '<p>用一句话说说孩子当下的困境，星语会先追问 2–3 个问题，再帮你排成一张可打卡的一周小计划。计划只保存在本机。</p>' +
        '<button class="comp-primary" data-act="wizard" type="button">开始第一周计划</button>' +
      '</div>';
  }

  function planView(p, hist) {
    var pl = p.plan || {};
    var done = checked(p);
    var version = p.version || 1;
    var dayHtml = DAYS.map(function (d, i) {
      var on = !!(p.checks && p.checks['d' + i]);
      return '<button class="comp-day' + (on ? ' on' : '') + '" data-act="check" data-d="' + i + '" type="button" ' +
        'aria-pressed="' + on + '" title="点击打卡 / 取消"><i>' + (i + 1) + '</i><span>' + d + '</span><b>' + (on ? '✓' : '·') + '</b></button>';
    }).join('');
    var histHtml = (hist && hist.length)
      ? '<ol class="comp-timeline">' + hist.slice().reverse().map(function (h) {
          return '<li><span>v' + (h.version || '?') + '</span><div><b>' + esc(fmt(h.createdAt)) + ' 的版本</b>' +
            '<p>完成 ' + checked(h) + '/7 天 · 建档 ' + esc((h.issue || '').slice(0, 28)) + '</p></div></li>';
        }).join('') + '</ol>'
      : '<p class="comp-dim">还没有历史版本。连续使用并按周调整后，这里会记下每一次迭代。</p>';

    body.innerHTML =
      '<div class="comp-top">' +
        '<div class="comp-top-txt"><span class="comp-badge">当前计划 · v' + version + '</span>' +
          '<h3>' + esc(p.issue || '一周陪伴计划') + '</h3>' +
          '<p>建于 ' + esc(fmt(p.createdAt)) + (p.adjusted ? ' · 已按执行情况调整' : '') + '</p></div>' +
        '<div class="comp-ring" role="img" aria-label="本周完成 ' + done + ' 天，共 7 天">' +
          '<b>' + done + '</b><span>/7 天</span></div>' +
      '</div>' +
      '<div class="comp-grid">' +
        '<div class="comp-col">' +
          '<h4 class="comp-h">今天就能做的一件事</h4>' +
          '<p class="comp-today">' + esc(pl.today || '（未填写）') + '</p>' +
          '<h4 class="comp-h">本周目标</h4>' +
          '<ul class="comp-list">' + listItems(Array.isArray(pl.weekly) ? pl.weekly : (pl.weekly ? [pl.weekly] : [])) + '</ul>' +
        '</div>' +
        '<div class="comp-col">' +
          '<h4 class="comp-h">三个避坑提醒</h4>' +
          '<ul class="comp-list">' + listItems(pl.avoid) + '</ul>' +
          '<h4 class="comp-h warn">什么情况该就医</h4>' +
          '<ul class="comp-list">' + listItems(pl.seek) + '</ul>' +
        '</div>' +
      '</div>' +
      (pl.basis ? '<p class="comp-basis">依据：' + esc(pl.basis) + '</p>' : '') +
      '<div class="comp-checks">' +
        '<h4 class="comp-h">本周打卡 · 点一下记录做到的一天</h4>' +
        '<div class="comp-days">' + dayHtml + '</div>' +
        '<div class="comp-bar"><i style="width:' + Math.round(done / 7 * 100) + '%"></i></div>' +
      '</div>' +
      '<div class="comp-actions">' +
        '<button class="comp-primary" data-act="wizard" type="button">' + (done >= 2 ? '按执行情况重排下一周' : '打开计划向导') + '</button>' +
        '<button class="comp-ghost" data-act="summary" type="button">生成陪伴小结</button>' +
      '</div>' +
      '<div class="comp-summary" id="compSummary" hidden></div>' +
      '<div class="comp-history">' +
        '<h4 class="comp-h">成长时间线</h4>' + histHtml +
      '</div>' +
      '<div class="site-note">本档案仅为家庭陪伴记录，不构成医疗建议；孩子的评估与干预请以正规医疗机构意见为准。所有数据只保存在本机。</div>';
  }

  function render() {
    var p = read(KEY);
    if (!p || !p.plan) { emptyView(); return; }
    planView(p, read(HIST) || []);
  }

  function localSummary(p) {
    var done = checked(p);
    if (done === 0) return '这一周才刚开始。选一件最小的事先做——哪怕只是提前告诉孩子"接下来要去哪里"，也是很好的一步。做到一天，就回来打个卡。';
    if (done <= 2) return '你已经迈出了 ' + done + ' 天，这很不容易。照顾孩子的人常常忘了肯定自己：能坚持记录，本身就说明你在认真陪伴。下周把目标再缩小一点，先从最容易做到的那件开始。';
    if (done <= 4) return '这周你做到了 ' + done + ' 天，节奏正在形成。留意那些"做到了"的日子——当时环境有什么不同？把有效的做法留下来，下周继续。做不到也没关系，调整目标比自责更有用。';
    return '这周你做到了 ' + done + ' 天，非常棒。稳定的节奏给了孩子安全感。下周可以在保持现有节奏的基础上，挑一个孩子状态好的时段，试着加一点点新内容。记住：你不需要完美，只需要一直在。';
  }

  function doCheck(d) {
    var p = read(KEY);
    if (!p || !p.plan) return;
    p.checks = p.checks || {};
    p.checks['d' + d] = !p.checks['d' + d];
    write(KEY, p);
    if (p.checks['d' + d] && window.__profile && window.__profile.record) {
      try { window.__profile.record('check', '第 ' + d + ' 天完成陪伴打卡'); } catch (e) {}
    }
    render();
    if (typeof siteToast === 'function') siteToast(p.checks['d' + d] ? '已打卡，继续加油 ✦' : '已取消这一天的打卡');
  }

  function doSummary() {
    var p = read(KEY);
    if (!p || !p.plan) return;
    var boxS = body.querySelector('#compSummary');
    if (!boxS) return;
    boxS.hidden = false;
    boxS.innerHTML = '<p class="comp-dim">星语正在回顾这一周……</p>';
    var done = checked(p);
    var msgs = [
      { role: 'system', content: '你是自闭症家庭的陪伴助手。根据家长一周的陪伴计划与打卡情况，写一段 80-120 字的「本周陪伴小结」：先肯定已经做到的，再给一条下周可操作的小建议。语气温柔、具体，不承诺疗效，不使用 markdown。只输出 JSON：{"summary":"..."}' },
      { role: 'user', content: '困境：' + (p.issue || '') + '\n本周目标：' + JSON.stringify(p.plan.weekly || []) +
        '\n完成打卡：' + done + '/7 天\n已做到：' + JSON.stringify(p.plan.today || '') }
    ];
    var settled = false;
    var timer = setTimeout(function () { if (!settled) { settled = true; done2(null); } }, 16000);
    function done2(j) {
      if (settled) return;
      settled = true; clearTimeout(timer);
      var text = (j && j.summary) ? String(j.summary) : localSummary(p);
      var offline = !(j && j.summary);
      boxS.innerHTML = '<h4 class="comp-h">本周陪伴小结' + (offline ? ' · 本地生成' : '') + '</h4><p>' + esc(text) + '</p>' +
        '<button class="comp-ghost" data-act="copy" type="button">复制小结</button>';
      boxS._text = text;
      if (window.__trust && window.__trust.decorate) window.__trust.decorate(boxS, { text: text, offline: offline });
    }
    if (window.__aiReady && window.__aiReady() && window.__aiJSON) {
      window.__aiJSON(msgs, function (j) { done2(j); });
    } else { done2(null); }
  }

  function openWizard() {
    try {
      if (typeof switchView === 'function') switchView('chat');
      if (window.__plan && typeof window.__plan.open === 'function') {
        setTimeout(function () { window.__plan.open(); }, 40);
      }
    } catch (e) {}
  }

  body.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'check') doCheck(parseInt(t.getAttribute('data-d'), 10));
    else if (act === 'wizard') openWizard();
    else if (act === 'summary') doSummary();
    else if (act === 'copy') {
      var txt = body.querySelector('#compSummary') && body.querySelector('#compSummary')._text;
      if (!txt) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { if (typeof siteToast === 'function') siteToast('小结已复制'); });
      else if (typeof siteToast === 'function') siteToast('请长按选择文字复制');
    }
  });

  render();
  window.__companion = { render: render };
})();
