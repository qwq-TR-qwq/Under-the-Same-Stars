/* 星夜入眠 · 行动平台（v13.0 · 国赛增强）
 * 补上公益闭环最缺的「连接 + 行动」：让"想帮忙"的人点一下就能参与。
 *  1) 低门槛微行动打卡（本机累计，形成回访）
 *  2) 志愿服务匹配（按时间/特长/城市，AI 给方向 + 本地兜底 + 官方入口）
 *  3) 场景化包容清单（超市/餐厅/学校/邻里，照着做）
 * 依赖：window.__aiJSON / window.__aiReady（03-ai-core.js）
 * 数据仅存本机，不上传。
 */
(function () {
  'use strict';
  var root = document.querySelector('.site-view[data-view="action"]');
  if (!root) return;
  var body = root.querySelector('#actionBody');
  if (!body) return;
  var K_ACT = 'xyn_microacts_v1';

  var ACTS = [
    { id: 'learn', t: '认真读完一篇科普', d: '花 3 分钟了解一个关于自闭症的事实', pt: 1 },
    { id: 'gentle', t: '给一次温柔的等待', d: '遇到行动慢的人，多等几秒、不催促', pt: 2 },
    { id: 'nospace', t: '不围观，留出空间', d: '看见有人情绪失控，收起目光与议论', pt: 2 },
    { id: 'share', t: '分享一次正确的认知', d: '把一条辟谣内容转给身边的人', pt: 2 },
    { id: 'volunteer', t: '报名一次志愿服务', d: '联系当地特校或康复机构，问问需要什么', pt: 5 },
    { id: 'friendly', t: '做一次友好商家承诺', d: '在自己的店面为星宝家庭提供一点便利', pt: 5 }
  ];

  var SCENES = [
    { t: '在超市 / 商场', items: ['孩子因灯光或人声不适时，帮他找安静的角落，不围观', '收银排队时允许他插队或用安抚物，别急着纠正', '轻声、短句沟通，给他多一点反应时间'] },
    { t: '在餐厅', items: ['提前选安静、角落的位置，备好耳机或安抚玩具', '带上他熟悉的食物，减少等待时间', '若周围有人侧目，一句"他在适应，谢谢理解"就够了'] },
    { t: '在学校', items: ['用可视化日程提前预告变化，固定座位与流程', '多看见"做到了什么"，用具体表扬替代批评', '被同学误解时，帮他解释差异，而不是替他回避'] },
    { t: '在邻里 / 亲友间', items: ['打一声平常的招呼，不围观、不同情化', '孩子打扰时友善提醒而非指责', '懂一句"我理解"，往往比建议更有力量'] }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function read() { try { return JSON.parse(localStorage.getItem(K_ACT) || 'null') || {}; } catch (e) { return {}; } }
  function write(v) { try { localStorage.setItem(K_ACT, JSON.stringify(v)); } catch (e) {} }
  function points() { var s = read(), p = 0; ACTS.forEach(function (a) { if (s[a.id]) p += a.pt; }); return p; }

  function renderMicro() {
    var s = read();
    var done = ACTS.filter(function (a) { return s[a.id]; }).length;
    body.querySelector('#microOut').innerHTML =
      '<div class="act-score"><span class="comp-badge">我的善意值</span>' +
        '<div class="act-score-n"><b>' + points() + '</b><span>分</span></div>' +
        '<p>已完成 ' + done + '/' + ACTS.length + ' 项微行动 · 数据只保存在本机</p></div>' +
      '<div class="act-list">' + ACTS.map(function (a) {
        var on = !!s[a.id];
        return '<button class="act-item' + (on ? ' on' : '') + '" data-act="toggle" data-id="' + a.id + '" type="button" aria-pressed="' + on + '">' +
          '<i class="act-check">' + (on ? '✓' : '') + '</i>' +
          '<span class="act-tx"><b>' + esc(a.t) + '</b><em>' + esc(a.d) + '</em></span>' +
          '<span class="act-pt">+' + a.pt + '</span></button>';
      }).join('') + '</div>' +
      '<div class="site-note">善意值只是自我激励，不作任何排名或评价。真正的改变，从一件小事开始。</div>';
  }

  function renderScenes() {
    body.querySelector('#sceneOut').innerHTML = SCENES.map(function (sc, i) {
      return '<details class="act-scene"' + (i === 0 ? ' open' : '') + '><summary>' + esc(sc.t) + '</summary>' +
        '<ul>' + sc.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
    }).join('');
  }

  function localMatch(input) {
    var city = input.city || '你所在的城市';
    var time = input.time || '每周几小时';
    var skill = input.skill || '友善与耐心';
    var base = [
      '当地残疾人联合会 / 特殊教育学校：常年需要陪伴阅读、活动协助的志愿者，可拨打 12345 询问最近的注册渠道。',
      '社区服务中心与康复机构：适合' + time + '的陪伴、活动支持类志愿，优先从就近机构做起。',
      '公益倡导与内容传播：把正确的认知讲给身边的人，用' + skill + '减少一次误解。'
    ];
    if (/画|设计|美术/.test(input.skill)) base.push('用绘画或视觉设计特长为机构制作视觉提示卡、活动海报，是非常稀缺的支持。');
    if (/医|康复|心理|教育/.test(input.skill)) base.push('你的专业背景很珍贵：可联系康复机构做专业志愿服务，或协助家长梳理就医与干预问题。');
    if (/程序|技术|计算机/.test(input.skill)) base.push('可以帮公益机构维护网站或小程序，把技术能力用于公益传播。');
    return { city: city, list: base };
  }

  function doMatch() {
    var city = (body.querySelector('#mCity') || {}).value || '';
    var time = (body.querySelector('#mTime') || {}).value || '';
    var skill = (body.querySelector('#mSkill') || {}).value || '';
    var out = body.querySelector('#matchOut');
    out.hidden = false;
    out.innerHTML = '<p class="comp-dim">星语正在为你匹配参与方向……</p>';
    var input = { city: city.trim(), time: time.trim(), skill: skill.trim() };
    function show(d, offline) {
      out.innerHTML =
        '<div class="act-match-h"><span class="comp-badge">适合你的参与方向' + (offline ? ' · 本地建议' : '') + '</span>' +
          '<h4>' + esc(d.city) + ' · 从这几件事开始</h4></div>' +
        '<ol class="act-match-list">' + d.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
        '<div class="comp-actions">' +
          '<a class="comp-primary" href="https://www.cdpf.org.cn/" target="_blank" rel="noopener" type="button">中国残联官网 ↗</a>' +
          '<a class="comp-ghost" href="tel:12345" type="button">拨打 12345 咨询</a>' +
        '</div>' +
        '<div class="site-note">以上为方向性建议，具体招募以机构官方发布为准；请通过正规渠道报名，勿向个人转账。</div>';
      if (window.__trust && window.__trust.decorate) window.__trust.decorate(out, { text: (d.list || []).join(' '), offline: offline });
    }
    function fallback() { show(localMatch(input), true); }
    if (!(window.__aiReady && window.__aiReady()) || !window.__aiJSON) { fallback(); return; }
    var settled = false;
    var timer = setTimeout(function () { if (!settled) { settled = true; fallback(); } }, 18000);
    var msgs = [
      { role: 'system', content: '你是公益参与顾问。根据志愿者的城市、可投入时间与特长，给出 3-4 条具体、可落地的参与方向（如联系哪类机构、做什么、如何找到正规渠道）。语气温和务实，提醒通过官方渠道、勿向个人转账。只输出 JSON：{"list":["方向1","方向2","方向3"]}' },
      { role: 'user', content: '城市：' + input.city + '\n时间：' + input.time + '\n特长：' + input.skill }
    ];
    window.__aiJSON(msgs, function (j) {
      if (settled) return; settled = true; clearTimeout(timer);
      if (j && j.list && j.list.length) show({ city: input.city || '你所在的城市', list: j.list.slice(0, 5) }, false);
      else fallback();
    });
  }

  body.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'toggle') {
      var id = t.getAttribute('data-id'), s = read();
      s[id] = !s[id]; write(s); renderMicro();
      if (s[id] && window.__profile && window.__profile.record) {
        var a0 = null;
        for (var ai = 0; ai < ACTS.length; ai++) { if (ACTS[ai].id === id) { a0 = ACTS[ai]; break; } }
        try { window.__profile.record('micro', '完成微行动：' + (a0 ? a0.t : id)); } catch (e) {}
      }
      if (typeof siteToast === 'function') siteToast(s[id] ? '谢谢你的这一步 ✦' : '已取消打卡');
    } else if (act === 'match') doMatch();
  });

  renderMicro();
  renderScenes();
  window.__action = { render: renderMicro };
})();
