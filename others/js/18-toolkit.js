/* 星夜入眠 · AI 工具箱（v13.0 · 国赛增强）
 * 把科普内容升级为「家长与特教老师能真正拿来用」的工具：
 *  1) 社交故事生成器（AI 生成，第一人称、描述句:指导句约 3:1，可打印）
 *  2) 视觉提示卡（把日常活动拆成步骤，可打印）
 *  3) 行为记录表（ABC 前因-行为-后果，本机存储 + 汇总）
 *  4) 就医准备单（复用 13-clinic.js，已有 25 项观察 + A4 打印）
 * 依赖：window.__aiJSON / window.__aiReady（03-ai-core.js）
 * 数据仅存本机，不上传。
 */
(function () {
  'use strict';
  var root = document.querySelector('.site-view[data-view="toolkit"]');
  if (!root) return;
  var body = root.querySelector('#toolBody');
  if (!body) return;
  var K_STORY = 'xyn_story_v1', K_VISUAL = 'xyn_visual_v1', K_ABC = 'xyn_abc_v1';
  var tab = 'story';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fmt(ts) { var d = new Date(ts); return isNaN(d.getTime()) ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }

  /* ---------- 本地兜底模板 ---------- */
  function localStory(scene) {
    scene = scene || '去一个陌生的地方';
    return {
      title: '关于「' + scene + '」的小故事',
      steps: [
        '有时候，我要去「' + scene + '」。',
        '那里可能有很多人，声音也可能有点大。',
        '我可以先停下来，深呼吸，看看周围。',
        '我可以牵着大人的手，或者戴上耳机。',
        '如果我觉得不舒服，我可以告诉大人「我想安静一下」。',
        '大人会帮助我。我可以一点一点地适应。',
        '做完这件事，我可以休息，做我最喜欢的事。'
      ],
      tip: '读故事时保持平和语气，可在真实场景前反复阅读；仅需理解，不要求孩子复述。',
      offline: true
    };
  }
  function localVisual(act) {
    act = act || '刷牙';
    return {
      title: act + ' · 步骤图卡',
      steps: ['准备好需要的东西', '走到固定的位置', '完成第一步', '完成第二步', '检查是否完成', '收好东西并结束'],
      tip: '每个步骤配一张简单图片，按顺序贴在孩子能看见的地方；完成一步就打一个勾。',
      offline: true
    };
  }

  /* ---------- AI 生成 ---------- */
  function aiJSON(msgs, cb) {
    if (!(window.__aiReady && window.__aiReady()) || !window.__aiJSON) { cb(null); return; }
    var settled = false;
    var timer = setTimeout(function () { if (!settled) { settled = true; cb(null); } }, 20000);
    window.__aiJSON(msgs, function (j) { if (settled) return; settled = true; clearTimeout(timer); cb(j); });
  }

  function genStory() {
    var scene = (body.querySelector('#storyScene') || {}).value || '';
    scene = scene.trim();
    if (!scene) { if (typeof siteToast === 'function') siteToast('请先写下场景，例如「去理发店」'); return; }
    var out = body.querySelector('#storyOut');
    out.hidden = false;
    out.innerHTML = '<p class="comp-dim">星语正在写这个小故事……</p>';
    var msgs = [
      { role: 'system', content: '你是特教领域的社交故事（Social Story）撰写助手。为家长写一个给孩子读的社交故事，要求：第一人称、现在时、语言简单具体；描述句与指导句比例约 3:1；只描述会发生什么与可以怎么做，不命令、不说教、不评价；步骤 6-8 条。只输出 JSON：{"title":"标题","steps":["句1","句2",...],"tip":"阅读建议一句话"}' },
      { role: 'user', content: '场景：' + scene }
    ];
    aiJSON(msgs, function (j) {
      var data = (j && j.steps && j.steps.length) ? j : localStory(scene);
      if (!data.steps || !data.steps.length) data = localStory(scene);
      if (!data.tip) data.tip = localStory(scene).tip;
      write(K_STORY, { scene: scene, data: data, at: Date.now() });
      if (window.__profile && window.__profile.record) { try { window.__profile.record('story', '生成了社交故事：' + (data.title || scene)); } catch (e) {} }
      renderStory(data, scene);
    });
  }

  function renderStory(d, scene) {
    var out = body.querySelector('#storyOut');
    if (!out) return;
    out.innerHTML =
      '<div class="tk-paper" id="storyPaper">' +
        '<div class="tk-paper-h"><span class="comp-badge">社交故事' + (d.offline ? ' · 本地模板' : '') + '</span>' +
          '<h4>' + esc(d.title || (scene ? '关于「' + scene + '」的小故事' : '我的小故事')) + '</h4></div>' +
        '<ol class="tk-story">' + (d.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
        '<p class="tk-tip"><b>阅读建议：</b>' + esc(d.tip || '') + '</p>' +
        '<p class="tk-disclaim">仅供参考，请结合孩子实际情况调整，必要时请特教老师审阅。</p>' +
      '</div>' +
      '<div class="comp-actions">' +
        '<button class="comp-primary" data-act="print-story" type="button">打印 / 存为 PDF</button>' +
        '<button class="comp-ghost" data-act="story-again" type="button">再写一个</button>' +
      '</div>';
    if (window.__trust && window.__trust.decorate) window.__trust.decorate(out, { text: (d.title || '') + ' ' + (d.steps || []).join(' '), offline: !!d.offline });
  }

  function genVisual() {
    var act = (body.querySelector('#visualAct') || {}).value || '';
    act = act.trim();
    if (!act) { if (typeof siteToast === 'function') siteToast('请先写下活动，例如「洗手」'); return; }
    var out = body.querySelector('#visualOut');
    out.hidden = false;
    out.innerHTML = '<p class="comp-dim">星语正在拆分步骤……</p>';
    var msgs = [
      { role: 'system', content: '你是特教助手。把日常活动拆成孩子能一步步跟着做的视觉提示卡步骤，4-6 步，每步一句话、动宾结构、简单具体。只输出 JSON：{"title":"标题","steps":["步骤1","步骤2",...],"tip":"使用建议一句话"}' },
      { role: 'user', content: '活动：' + act }
    ];
    aiJSON(msgs, function (j) {
      var data = (j && j.steps && j.steps.length) ? j : localVisual(act);
      if (!data.tip) data.tip = localVisual(act).tip;
      write(K_VISUAL, { act: act, data: data, at: Date.now() });
      renderVisual(data, act);
    });
  }

  function renderVisual(d, act) {
    var out = body.querySelector('#visualOut');
    if (!out) return;
    out.innerHTML =
      '<div class="tk-paper" id="visualPaper">' +
        '<div class="tk-paper-h"><span class="comp-badge">视觉提示卡' + (d.offline ? ' · 本地模板' : '') + '</span>' +
          '<h4>' + esc(d.title || (act ? act + ' · 步骤图卡' : '步骤图卡')) + '</h4></div>' +
        '<div class="tk-steps">' + (d.steps || []).map(function (s, i) {
          return '<div class="tk-step"><i>' + (i + 1) + '</i><span>' + esc(s) + '</span><em>□ 完成</em></div>';
        }).join('') + '</div>' +
        '<p class="tk-tip"><b>使用建议：</b>' + esc(d.tip || '') + '</p>' +
      '</div>' +
      '<div class="comp-actions">' +
        '<button class="comp-primary" data-act="print-visual" type="button">打印 / 存为 PDF</button>' +
        '<button class="comp-ghost" data-act="visual-again" type="button">再做一张</button>' +
      '</div>';
    if (window.__trust && window.__trust.decorate) window.__trust.decorate(out, { text: (d.title || '') + ' ' + (d.steps || []).join(' '), offline: !!d.offline });
  }

  /* ---------- 行为记录（ABC） ---------- */
  function renderABC() {
    var list = read(K_ABC) || [];
    var rows = list.length ? list.slice().reverse().map(function (r, i) {
      return '<div class="tk-abc-row"><div class="tk-abc-meta"><span>' + esc(fmt(r.at)) + '</span>' +
        '<button class="tk-del" data-act="abc-del" data-i="' + (list.length - 1 - i) + '" type="button" title="删除这条">删除</button></div>' +
        '<p><b>前因 A：</b>' + esc(r.a) + '</p><p><b>行为 B：</b>' + esc(r.b) + '</p><p><b>后果 C：</b>' + esc(r.c) + '</p></div>';
    }).join('') : '<p class="comp-dim">还没有记录。观察并记录几次，就能看出行为发生的规律。</p>';
    body.querySelector('#abcOut').innerHTML =
      '<div class="tk-form">' +
        '<label>前因 A · 发生前的情况<textarea id="abcA" rows="2" placeholder="例如：准备离开游乐场，刚说完「再玩五分钟」"></textarea></label>' +
        '<label>行为 B · 孩子做了什么<textarea id="abcB" rows="2" placeholder="例如：躺在地上哭，持续约 3 分钟"></textarea></label>' +
        '<label>后果 C · 之后发生了什么/大人怎么回应<textarea id="abcC" rows="2" placeholder="例如：抱到安静角落，等他平静后再离开"></textarea></label>' +
        '<div class="comp-actions"><button class="comp-primary" data-act="abc-add" type="button">保存这条记录</button></div>' +
      '</div>' +
      '<h4 class="comp-h">记录汇总 · 共 ' + list.length + ' 条</h4>' +
      '<div class="tk-abc-list">' + rows + '</div>' +
      '<div class="site-note">ABC 记录是行为支持的基础方法：先记事实、不急于下结论。数据仅保存在本机，梳理后可与特教老师或医生讨论。</div>';
  }

  function addABC() {
    var a = (body.querySelector('#abcA') || {}).value || '';
    var b = (body.querySelector('#abcB') || {}).value || '';
    var c = (body.querySelector('#abcC') || {}).value || '';
    a = a.trim(); b = b.trim(); c = c.trim();
    if (!a && !b && !c) { if (typeof siteToast === 'function') siteToast('请至少填写一项'); return; }
    var list = read(K_ABC) || [];
    list.push({ a: a, b: b, c: c, at: Date.now() });
    write(K_ABC, list);
    renderABC();
    if (typeof siteToast === 'function') siteToast('已保存一条记录 ✦');
  }

  /* ---------- 打印层 ---------- */
  function printPaper(id) {
    var src = document.getElementById(id);
    if (!src) return;
    var layer = document.getElementById('toolkitPrint');
    if (!layer) return;
    layer.innerHTML = src.outerHTML;
    layer.classList.add('show');
    document.body.classList.add('print-toolkit');
    document.body.style.overflow = 'hidden';
    var ops = document.createElement('div');
    ops.className = 'tk-print-ops';
    ops.innerHTML = '<button class="comp-primary" id="tkGo" type="button">打印 / 另存 PDF</button>' +
      '<button class="comp-ghost" id="tkClose" type="button">关闭</button>';
    layer.insertBefore(ops, layer.firstChild);
    document.getElementById('tkGo').addEventListener('click', function () { window.print(); });
    document.getElementById('tkClose').addEventListener('click', hidePrint);
  }
  function hidePrint() {
    var layer = document.getElementById('toolkitPrint');
    if (layer) { layer.classList.remove('show'); layer.innerHTML = ''; }
    document.body.classList.remove('print-toolkit');
    document.body.style.overflow = '';
  }

  /* ---------- Tab 渲染 ---------- */
  function paintTabs() {
    body.querySelectorAll('.tk-tab').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
    var views = { story: '#tkStory', visual: '#tkVisual', abc: '#tkAbc', clinic: '#tkClinic' };
    Object.keys(views).forEach(function (k) {
      var el = body.querySelector(views[k]);
      if (el) el.hidden = (k !== tab);
    });
    if (tab === 'abc') renderABC();
    if (tab === 'story') {
      var saved = read(K_STORY);
      if (saved && saved.data && saved.data.steps) renderStory(saved.data, saved.scene);
    }
    if (tab === 'visual') {
      var sv = read(K_VISUAL);
      if (sv && sv.data && sv.data.steps) renderVisual(sv.data, sv.act);
    }
  }

  root.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-tab]') : null;
    if (!t) return;
    if (t.hasAttribute('data-tab')) { tab = t.getAttribute('data-tab'); paintTabs(); return; }
    var act = t.getAttribute('data-act');
    if (act === 'gen-story') genStory();
    else if (act === 'gen-visual') genVisual();
    else if (act === 'print-story') printPaper('storyPaper');
    else if (act === 'print-visual') printPaper('visualPaper');
    else if (act === 'story-again' || act === 'visual-again') {
      var out = body.querySelector(act === 'story-again' ? '#storyOut' : '#visualOut');
      if (out) { out.hidden = false; }
      var again = body.querySelector(act === 'story-again' ? '#storyAgainHost' : '#visualAgainHost');
      if (again) again.innerHTML = '';
      paintTabs();
      if (act === 'story-again') { var so = body.querySelector('#storyOut'); if (so) so.innerHTML = ''; }
      else { var vo = body.querySelector('#visualOut'); if (vo) vo.innerHTML = ''; }
    }
    else if (act === 'abc-add') addABC();
    else if (act === 'abc-del') {
      var i = parseInt(t.getAttribute('data-i'), 10);
      var list = read(K_ABC) || [];
      if (i >= 0 && i < list.length) { list.splice(i, 1); write(K_ABC, list); renderABC(); }
    }
    else if (act === 'open-clinic') {
      // 直接调用公开方法；浮层会被提升到 body 显示，避免被隐藏的聊天面板容器压成 0 尺寸
      if (window.__clinic && window.__clinic.open) window.__clinic.open();
      else { var btn = document.getElementById('clinicOpen'); if (btn) btn.click(); }
    }
  });

  paintTabs();
  window.__toolkit = { render: paintTabs };
})();
