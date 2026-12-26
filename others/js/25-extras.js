/* 25-extras.js：可带走的成长档案 + 演示模式 + 跨周洞察
 * 依赖：22-profile.js 的 window.__profile.snapshot()；03-ai-core.js 的 __aiJSON；
 *       09-voice.js 的 window.__starVoice（可选）。对外：window.__extras
 */
(function(){
  'use strict';
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function stamp(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function snap(){ return (window.__profile && window.__profile.snapshot) ? window.__profile.snapshot() : null; }
  function dl(filename, html){
    try{
      var blob = new Blob([html], {type:'text/html;charset=utf-8'});
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href=url; a.download=filename; document.body.appendChild(a); a.click();
      setTimeout(function(){ if(a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); },800);
      return true;
    }catch(e){ return false; }
  }
  function shell(title, body){
    return '<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>'+esc(title)+'</title><style>' +
      'body{font-family:system-ui,"Microsoft YaHei",sans-serif;max-width:820px;margin:0 auto;padding:32px 24px;color:#2b3050;line-height:1.9;background:#fff}' +
      'h1{font-size:24px;border-bottom:2px solid #FFD964;padding-bottom:12px}h2{font-size:19px;margin-top:28px;color:#3a4a7a}' +
      '.card{border:1px solid #dde3f0;border-radius:12px;padding:16px 20px;margin:14px 0;background:#fafbff}' +
      '.muted{color:#7a83a0;font-size:13px}li{margin:6px 0}' +
      '.foot{margin-top:40px;border-top:1px solid #e3e7f0;padding-top:14px;color:#8a90a8;font-size:12px}' +
      '@media print{body{padding:0}}' +
      '</style></head><body>'+body+'<div class="foot">\u300c\u661f\u591c\u5165\u7720\u300d\u00b7 \u751f\u6210\u4e8e '+stamp()+' \u00b7 \u6570\u636e\u4ec5\u5b58\u672c\u673a\uff0c\u672a\u4e0a\u4f20\u3002\u672c\u6863\u4ec5\u4f9b\u53c2\u8003\uff0c\u4e0d\u6784\u6210\u533b\u7597\u8bca\u65ad\u3002</div></body></html>';
  }

  /* 1) 导出陪伴档案：画像 + 本周计划 + 打卡 + 记忆时间线 */
  function buildCompanionHTML(s){
    var b = '<h1>\u966a\u4f34\u6210\u957f\u6863\u6848</h1><p class="muted">\u53ef\u5e26\u7ed9\u7279\u6559\u8001\u5e08\u3001\u533b\u751f\u6216\u5bb6\u4eba\u3002</p>';
    var p = s && s.profile || {};
    var F = (window.__profile && window.__profile.FIELDS) ? window.__profile.FIELDS : [];
    b += '<h2>\u5b69\u5b50\u753b\u50cf</h2><div class="card">';
    var any=false;
    for(var i=0;i<F.length;i++){ var v=String(p[F[i].id]||'').trim(); if(v){ any=true; b += '<p><b>'+esc(F[i].label)+'\uff1a</b>'+esc(v)+'</p>'; } }
    if(!any) b += '<p class="muted">\u5c1a\u672a\u586b\u5199\u753b\u50cf\u3002</p>';
    b += '</div>';
    var pl = s && s.plan;
    if(pl && pl.plan){
      b += '<h2>\u672c\u5468\u966a\u4f34\u8ba1\u5212</h2><div class="card">';
      if(pl.issue) b += '<p><b>\u5f53\u524d\u56f0\u5883\uff1a</b>'+esc(pl.issue)+'</p>';
      if(pl.plan.today) b += '<p><b>\u4eca\u5929\u80fd\u505a\u7684\u4e00\u4ef6\u4e8b\uff1a</b>'+esc(pl.plan.today)+'</p>';
      var wk = pl.plan.weekly;
      if(wk) b += '<p><b>\u672c\u5468\u76ee\u6807\uff1a</b>'+esc(Array.isArray(wk)?wk.join('\uff1b'):wk)+'</p>';
      if(pl.plan.avoid && pl.plan.avoid.length) b += '<p><b>\u907f\u5751\u63d0\u9192\uff1a</b>'+esc(pl.plan.avoid.join('\uff1b'))+'</p>';
      if(pl.plan.seek && pl.plan.seek.length) b += '<p><b>\u4f55\u65f6\u5c31\u533b\uff1a</b>'+esc(pl.plan.seek.join('\uff1b'))+'</p>';
      b += '</div>';
      var ck = pl.checks || {}, done=0;
      for(var k in ck){ if(ck[k]) done++; }
      b += '<p class="muted">\u672c\u5468\u5df2\u6253\u5361 '+done+' / 7 \u5929\u3002</p>';
    }
    return b;
  }

  /* 2) 导出社交故事 */
  function buildStoryHTML(s){
    var b = '<h1>\u793e\u4ea4\u6545\u4e8b</h1>';
    var st = s && s.story;
    if(!st || !st.data){ return b + '<p class="muted">\u5c1a\u672a\u751f\u6210\u793e\u4ea4\u6545\u4e8b\u3002</p>'; }
    if(st.scene) b += '<p class="muted">\u573a\u666f\uff1a'+esc(st.scene)+'</p>';
    b += '<div class="card"><h2>'+esc(st.data.title||'\u793e\u4ea4\u6545\u4e8b')+'</h2><ol>';
    var steps = st.data.steps || [];
    for(var i=0;i<steps.length;i++) b += '<li>'+esc(steps[i])+'</li>';
    b += '</ol>';
    if(st.data.tip) b += '<p class="muted">\u63d0\u793a\uff1a'+esc(st.data.tip)+'</p>';
    b += '</div>';
    return b;
  }

  /* 3) 一键打包：档案 + 故事 + 时间线 */
  function buildBundleHTML(s){
    var b = '<h1>\u6210\u957f\u6863\u6848\u5305</h1><p class="muted">\u4e00\u4e2a\u6587\u4ef6\uff0c\u5305\u542b\u753b\u50cf\u3001\u8ba1\u5212\u3001\u6545\u4e8b\u4e0e\u8bb0\u5f55\u3002</p>';
    b += buildCompanionHTML(s).replace(/<h1>.*?<\/h1>/,'');
    b += buildStoryHTML(s).replace(/<h1>.*?<\/h1>/,'');
    var tl = (s && s.timeline) || [];
    if(tl.length){
      b += '<h2>\u8bb0\u5fc6\u65f6\u95f4\u7ebf</h2><div class="card"><ul>';
      for(var i=0;i<Math.min(tl.length,30);i++) b += '<li>'+esc(tl[i].text)+'</li>';
      b += '</ul></div>';
    }
    return b;
  }

  var T_s='社交故事', T_c='陪伴档案', T_b='成长档案包', T_r='导出了';
  var T = { story:T_s, companion:T_c, bundle:T_b, recordExport:T_r };
  /* 导出入口：写记忆时间线 */
  function exportOne(kind){
    var s = snap();
    var html, name;
    if(kind === 'story'){ html = shell(T.story, buildStoryHTML(s)); name = T.story+'-'+stamp()+'.html'; }
    else if(kind === 'companion'){ html = shell(T.companion, buildCompanionHTML(s)); name = T.companion+'-'+stamp()+'.html'; }
    else { html = shell(T.bundle, buildBundleHTML(s)); name = T.bundle+'-'+stamp()+'.html'; }
    var ok = dl(name, html);
    try{ if(window.__profile) window.__profile.record('tool', T.recordExport + (kind||'bundle')); }catch(e){}
    return ok;
  }

  /* 跨周洞察：读历史快照与时间线，算趋势并可选 AI 小结 */
  function insightHTML(s){
    var h = [], hist = (s && s.planHistory) || [], tl = (s && s.timeline) || [];
    var checks = s ? s.checks : 0, micro = s ? s.microDone : 0;
    h.push('<div class="ex-insight">');
    h.push('<h4>跨周趋势 · 不是一次生成，是持续回看</h4>');
    h.push('<div class="ex-metrics">');
    h.push('<div><b>'+checks+'</b><span>累计每日打卡</span></div>');
    h.push('<div><b>'+hist.length+'</b><span>计划迭代版本</span></div>');
    h.push('<div><b>'+micro+'</b><span>完成的微行动</span></div>');
    h.push('<div><b>'+tl.length+'</b><span>记忆事件</span></div>');
    h.push('</div>');
    if(hist.length >= 2){
      var bars = [];
      for(var i=0;i<hist.length;i++){ var c=hist[i]&&hist[i].checks||{},n=0; for(var k in c){if(c[k])n++;} bars.push(n); }
      h.push('<div class="ex-bars">');
      for(var j=0;j<bars.length;j++) h.push('<i style="height:'+(8+bars[j]*10)+'px" title="'+bars[j]+'"></i>');
      h.push('</div><p class="muted">每根柱是一版计划的打卡数，能看出坚持的变化。</p>');
    } else { h.push('<p class="muted">再积累一版陪伴计划，这里会出现趋势图。</p>'); }
    h.push('<div id="exAiNote"></div>');
    h.push('<button class="ex-ghost" type="button" data-ex="ai-insight">让 AI 写一句回顾</button>');
    h.push('</div>');
    return h.join('');
  }

  /* 本地兜底回顾：只依据客观统计，不编造、不夸大、不承诺疗效 */
  function localInsight(s){
    var checks = s ? (s.checks || 0) : 0;
    var versions = (s && s.planHistory) ? s.planHistory.length : 0;
    var micro = s ? (s.microDone || 0) : 0;
    var events = (s && s.timeline) ? s.timeline.length : 0;
    var parts = [];
    if(checks > 0) parts.push('累计打卡 ' + checks + ' 次');
    if(versions > 0) parts.push('陪伴计划迭代了 ' + versions + ' 版');
    if(micro > 0) parts.push('完成 ' + micro + ' 件微行动');
    if(events > 0) parts.push('留下 ' + events + ' 条成长记录');
    var lead = parts.length ? parts.join('、') + '，' : '记录刚刚开始，';
    var advice;
    if(checks === 0) advice = '下周不妨先选一天完成一次简短打卡，从最容易的一件小事开始。';
    else if(versions < 2) advice = '下周继续保持每天的小打卡，再积累一版计划，就能看到坚持的变化。';
    else advice = '下周沿用最顺手的那件小事，保持稳定节奏就好，不必追求更多。';
    return lead + advice;
  }

  function showInsight(note, fromAI, reason){
    var box = document.getElementById('exAiNote'); if(!box) return;
    var tip = fromAI ? '' : '<p class="muted">本地统计回顾' +
      (reason ? '（AI 暂不可用：' + esc(String(reason).slice(0, 28)) + '）' : '（当前未接入 AI）') +
      '，客观统计仍准。</p>';
    box.innerHTML = '<p>' + esc(note) + '</p>' + tip;
  }

  function aiInsight(){
    var box = document.getElementById('exAiNote'); if(!box) return;
    var s = snap(), fallback = localInsight(s);
    if(!(window.__aiReady && window.__aiReady()) || !window.__aiJSON){
      showInsight(fallback, false, '');
      return;
    }
    box.innerHTML = '<p class="muted">正在整理这段时间的记录…</p>';
    var tl = (s && s.timeline) ? s.timeline : [];
    var brief = {
      checks: s ? (s.checks || 0) : 0,
      versions: (s && s.planHistory) ? s.planHistory.length : 0,
      micro: s ? (s.microDone || 0) : 0,
      events: tl.slice(0, 8).map(function(e){ return e.text; })
    };
    var settled = false;
    function finish(note, fromAI, reason){
      if(settled) return; settled = true;
      clearTimeout(timer);
      showInsight(note, fromAI, reason);
    }
    var timer = setTimeout(function(){ finish(fallback, false, '请求超时'); }, 25000);
    window.__aiJSON([{role:'system',content:'你是公益陪伴助手。根据家庭这段时间的打卡与记录，用 80 字以内写一句温和的回顾与一个下周可坚持的小建议。不夸大、不承诺疗效、不用 markdown，只输出 {"note":"..."}。'},{role:'user',content:JSON.stringify(brief)}], function(j, reason){
      if(j && j.note) finish(j.note, true);
      else finish(fallback, false, reason || '返回为空');
    });
  }

  /* 演示模式：把结构化产物翻页朗读（复用朗读能力） */
  function demoSteps(){
    var s = snap(), st = s && s.story, steps = (st && st.data && st.data.steps) || [];
    if(!steps.length) return [];
    return steps;
  }
  function speak(t){ try{ if(window.__starVoice && window.__starVoice.speak) window.__starVoice.speak(t); }catch(e){} }

  function renderArchive(){
    var host = document.getElementById('archiveBody'); if(!host) return;
    var s = snap(), h = [];
    h.push('<div class="ex-sec"><h4>可带走的成长档案包</h4><p class="ex-sub">导出为单个 HTML 文件，能离线打开、能打印，交给特教老师、医生或家人。数据不出本机。</p>');
    h.push('<div class="ex-acts">');
    h.push('<button class="film-btn" type="button" data-ex="export-bundle">一键打包下载</button>');
    h.push('<button class="ex-ghost" type="button" data-ex="export-companion">只导档案</button>');
    h.push('<button class="ex-ghost" type="button" data-ex="export-story">只导故事</button>');
    h.push('</div><p class="ex-hint" id="exHint"></p></div>');
    h.push('<div class="ex-sec">'+insightHTML(s)+'</div>');
    var steps = demoSteps();
    h.push('<div class="ex-sec"><h4>演示模式 · 把故事一页页读出来</h4>');
    if(steps.length){
      h.push('<div class="ex-demo" id="exDemo"><div class="ex-demo-page" id="exDemoPage">'+esc(steps[0])+'</div>');
      h.push('<div class="ex-demo-bar"><button type="button" class="ex-ghost" data-ex="demo-prev">上一页</button>');
      h.push('<span id="exDemoIdx">1 / '+steps.length+'</span>');
      h.push('<button type="button" class="ex-ghost" data-ex="demo-next">下一页</button>');
      h.push('<button type="button" class="ex-ghost" data-ex="demo-read">朗读本页</button></div></div>');
      host._demoSteps = steps; host._demoIdx = 0;
    } else { h.push('<p class="ex-sub">先在 AI 工具箱生成一则社交故事，这里就能逐页演示与朗读。</p>'); }
    h.push('</div>');
    host.innerHTML = h.join('');
    bind(host);
  }

  function demoMove(host, d){
    var steps = host._demoSteps || [], i = (host._demoIdx||0)+d;
    if(i<0||i>=steps.length) return;
    host._demoIdx = i;
    var pg = document.getElementById('exDemoPage'), ix = document.getElementById('exDemoIdx');
    if(pg) pg.textContent = steps[i];
    if(ix) ix.textContent = (i+1)+' / '+steps.length;
  }

  function bind(host){
    if(!host || host._exBound) return; host._exBound = true;
    host.addEventListener('click', function(e){
      var t = (e.target && e.target.closest) ? e.target.closest('[data-ex]') : null;
      if(!t) return; var a = t.getAttribute('data-ex');
      var hint = document.getElementById('exHint');
      if(a === 'export-bundle' || a === 'export-companion' || a === 'export-story'){
        var k = a === 'export-story' ? 'story' : (a === 'export-companion' ? 'companion' : 'bundle');
        var ok = exportOne(k);
        if(hint) hint.textContent = ok ? '已生成文件，请查看浏览器下载' : '导出失败，请换个浏览器再试';
      } else if(a === 'ai-insight'){ aiInsight(); }
      else if(a === 'demo-prev'){ demoMove(host,-1); }
      else if(a === 'demo-next'){ demoMove(host,1); }
      else if(a === 'demo-read'){ speak((host._demoSteps||[])[host._demoIdx||0]||''); }
    });
  }

  window.__extras = {
    dl: dl, shell: shell, esc: esc, stamp: stamp, snap: snap,
    exportOne: exportOne, insightHTML: insightHTML, aiInsight: aiInsight, localInsight: localInsight,
    demoSteps: demoSteps, renderArchive: renderArchive, T: T
  };
  renderArchive();
})();
