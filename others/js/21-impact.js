/* 星夜入眠 · 成效透明（v13.0 · 国赛增强）
 * 让公益"看得见、可追溯"：
 *  1) 求助资源地图：按省份找到省残联 / 政府门户 / 12345 官方入口
 *  2) 我的公益足迹：本机数据看板（陪伴打卡、微行动、工具使用、未命中反馈）
 *  3) 真实案例：改变正在发生（科普示意）
 * 依赖：window.XYN_STATS（stats.js，进度看板数据源）
 * 所有数据仅存本机，不上传。
 */
(function () {
  'use strict';
  var root = document.querySelector('.site-view[data-view="impact"]');
  if (!root) return;
  var body = root.querySelector('#impactBody');
  if (!body) return;

  var PROV = [
    ['北京', 'https://www.bdpf.org.cn/'], ['天津', 'https://www.tjdpf.org.cn/'], ['河北', 'https://www.hebeidpf.org.cn/'],
    ['山西', 'https://www.sxdpf.org.cn/'], ['内蒙古', 'https://www.nmgdpf.org.cn/'], ['辽宁', 'https://www.lndpf.org.cn/'],
    ['吉林', 'https://www.jldpf.org.cn/'], ['黑龙江', 'https://www.hljdpf.org.cn/'], ['上海', 'https://shdpf.org.cn/'],
    ['江苏', 'https://www.jsscl.org.cn/'], ['浙江', 'https://www.zjdpf.org.cn/'], ['安徽', 'https://www.ahdpf.org.cn/'],
    ['福建', 'https://www.fjdpf.org.cn/'], ['江西', 'https://www.jxdpf.org.cn/'], ['山东', 'https://www.sddpf.org.cn/'],
    ['河南', 'https://www.hndpf.org.cn/'], ['湖北', 'https://www.hbdpf.org.cn/'], ['湖南', 'https://www.hndpf.org.cn/'],
    ['广东', 'https://www.gddpf.org.cn/'], ['广西', 'https://www.gxdpf.org.cn/'], ['海南', 'https://www.hndpf.org.cn/'],
    ['重庆', 'https://www.cqdpf.org.cn/'], ['四川', 'https://www.scdpf.org.cn/'], ['贵州', 'https://www.gzdpf.org.cn/'],
    ['云南', 'https://www.yncl.org.cn/'], ['西藏', 'https://www.xzdpf.org.cn/'], ['陕西', 'https://www.sxdpf.org.cn/'],
    ['甘肃', 'https://www.gsdpf.org.cn/'], ['青海', 'https://www.qhdpf.org.cn/'], ['宁夏', 'https://www.nxdpf.org.cn/'],
    ['新疆', 'https://www.xjdpf.org.cn/']
  ];

  var CASES = [
    { t: '从"不说话"到"指给我看"', d: '一位家长在计划里把目标缩到最小——"每天指着图片说出想要的东西"。两周后，孩子第一次主动拉着她的手，指向水杯。改变往往不是学会很多，而是打开一扇门。', tag: '沟通' },
    { t: '一张图卡，让出门不再崩溃', d: '把"洗澡"拆成六张步骤图卡贴在墙上，孩子从上哭到能够按顺序完成。可视化的结构，给了他可预测的安全感。', tag: '日常' },
    { t: '一次"不围观"，就是一次支持', d: '商场里孩子情绪失控，一位陌生人没有驻足指点，而是默默帮家长挡开了人群。家长后来写道："那一刻，我终于敢松一口气。"', tag: '包容' }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function checked(p) { var n = 0; if (p && p.checks) { for (var i = 0; i < 7; i++) if (p.checks['d' + i]) n++; } return n; }

  function renderMap() {
    var sel = body.querySelector('#provSel');
    if (!sel) return;
    if (!sel.options.length) {
      sel.innerHTML = '<option value="">请选择省份</option>' + PROV.map(function (p, i) {
        return '<option value="' + i + '">' + p[0] + '</option>';
      }).join('');
    }
    showProv();
  }
  function showProv() {
    var sel = body.querySelector('#provSel'), out = body.querySelector('#provOut');
    if (!sel || !out) return;
    var i = sel.selectedIndex - 1;
    if (isNaN(i) || i < 0 || i >= PROV.length) {
      out.innerHTML = '<p class="comp-dim">选择一个省份，查看当地残联与官方求助入口。也可以直接拨打 12345 政务服务热线咨询。</p>';
      return;
    }
    var p = PROV[i];
    out.innerHTML =
      '<div class="imp-prov-card">' +
        '<span class="comp-badge">' + esc(p[0]) + ' · 官方入口</span>' +
        '<div class="imp-links">' +
          '<a class="imp-link" href="' + esc(p[1]) + '" target="_blank" rel="noopener">' + esc(p[0]) + '省（市）残联官网 ↗</a>' +
          '<a class="imp-link" href="https://www.gov.cn/" target="_blank" rel="noopener">中国政府网 · 政策与救助 ↗</a>' +
          '<a class="imp-link" href="tel:12345">12345 政务服务热线（当地求助） ↗</a>' +
          '<a class="imp-link" href="tel:12356">12356 全国心理援助热线 ↗</a>' +
        '</div>' +
      '</div>' +
      '<div class="site-note">以上为官方入口，链接指向机构官网首页；具体救助政策与办理流程以当地残联、街道与医院公布为准。本站不收集任何个人信息。</div>';
  }

  function renderFootprint() {
    var plan = read('xyn_plan_v1');
    var hist = read('xyn_plan_hist_v1') || [];
    var acts = read('xyn_microacts_v1') || {};
    var actN = Object.keys(acts).filter(function (k) { return acts[k]; }).length;
    var story = read('xyn_story_v1'), visual = read('xyn_visual_v1'), abc = read('xyn_abc_v1') || [];
    var toolN = (story ? 1 : 0) + (visual ? 1 : 0) + abc.length;
    var miss = 0;
    try { miss = parseInt(localStorage.getItem('xyn_misslog_v1') || '0', 10) || 0; } catch (e) {}
    var rows = [
      { n: checked(plan), u: '天', t: '本周陪伴打卡', d: plan ? '当前计划 v' + (plan.version || 1) : '尚未开始' },
      { n: hist.length, u: '次', t: '计划迭代', d: '按执行情况调整的次数' },
      { n: actN, u: '项', t: '微行动打卡', d: '已完成的善意行动' },
      { n: toolN, u: '份', t: '工具使用', d: '故事 / 图卡 / 行为记录' },
      { n: miss, u: '条', t: '知识反馈', d: '帮助改进本地应答' }
    ];
    var stats = window.XYN_STATS;
    var srcN = stats && stats.sources ? stats.sources.length : 0;
    var pointN = 0;
    if (stats && stats.trend && stats.trend.count) pointN += stats.trend.count.length;
    if (stats && stats.countries && stats.countries.items) pointN += stats.countries.items.length;
    if (stats && stats.ages && stats.ages.items) pointN += stats.ages.items.length;

    body.querySelector('#footOut').innerHTML =
      '<div class="imp-fp-grid">' + rows.map(function (r) {
        return '<div class="imp-fp"><b>' + r.n + '<i>' + r.u + '</i></b><span>' + esc(r.t) + '</span><em>' + esc(r.d) + '</em></div>';
      }).join('') + '</div>' +
      '<div class="imp-stats-ref">' +
        '<span class="comp-badge">科普数据来源</span>' +
        '<p>数据看板共引用 <b>' + srcN + '</b> 个公开来源、<b>' + pointN + '</b> 个数据点，逐条标注发布值与估算值，口径为科普示意而非医疗统计。所有内容可在技术文档与项目仓库中查证。</p>' +
      '</div>' +
      '<div class="site-note">「我的公益足迹」统计的是你自己这台设备上的使用记录，不上传、不联网、不构成任何排名。清空浏览器数据后会自动归零。</div>';
  }

  function renderCases() {
    body.querySelector('#caseOut').innerHTML = CASES.map(function (c) {
      return '<article class="imp-case"><span class="imp-case-tag">' + esc(c.tag) + '</span>' +
        '<h4>' + esc(c.t) + '</h4><p>' + esc(c.d) + '</p></article>';
    }).join('');
  }

  body.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'provSel') showProv();
  });

  renderMap();
  renderFootprint();
  renderCases();
  window.__impact = { render: function () { renderFootprint(); renderMap(); } };
})();
