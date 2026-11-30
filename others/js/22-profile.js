/* ===== 22-profile.js：统一状态层 —— 孩子画像 + 长期记忆 =====
 * 把五个各自存 localStorage 的模块收敛成一份被全站 AI 共享的画像。
 * 03-ai-core.js 的 buildMessages() 与 __aiJSON() 各挂一行 __profile.inject()，
 * 聊天/社交故事/陪伴方案/志愿匹配/共情回应/视觉卡便自动读到同一个孩子。
 * 记忆时间线记录打卡与生成事件，snapshot() 归一读取各模块 key。
 * 数据仅存本机 localStorage，不上传。对外：window.__profile
 */
(function(){
  'use strict';
  var KEY = 'xyn_child_profile_v1';
  var TKEY = 'xyn_memory_timeline_v1';
  var HKEY = 'xyn_profile_history_v1';   // 画像历史快照（查看某一次 / 成长轨迹）
  function read(k, def){ try{ var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v == null) ? def : v; }catch(e){ return def; } }
  function write(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function emit(){ try{ document.dispatchEvent(new CustomEvent('profile:change')); }catch(e){} }
  function fmtDay(ts){ try{ var d=new Date(ts); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)+' '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); }catch(e){ return ''; } }
  /* 只取 FIELDS 里的字段做快照，去掉 updatedAt 等元数据 */
  function snapData(p){
    var d = {};
    for(var i=0;i<FIELDS.length;i++) d[FIELDS[i].id] = String((p||{})[FIELDS[i].id] || '').trim();
    return d;
  }

  var FIELDS = [
    { id:'name',    label:'孩子的称呼',           ph:'如：小宇、朵朵（可用化名）' },
    { id:'age',     label:'年龄 / 学段',          ph:'如：5 岁 / 幼儿园大班' },
    { id:'lang',    label:'语言与沟通水平',       ph:'如：能说短句、主要用图卡指认' },
    { id:'sensory', label:'感官敏感点',           ph:'如：怕吹风机、怕商场广播；喜欢深压拥抱' },
    { id:'trigger', label:'容易紧张的情境',       ph:'如：临时改路线、排队、突然的声响' },
    { id:'likes',   label:'喜欢的事 / 安抚方式',  ph:'如：旋转的物体、小毯子、固定一首歌' },
    { id:'goal',    label:'当前想一起练的一件事', ph:'如：出门前穿鞋、轮流等待 30 秒' },
    { id:'extra',   label:'想让 AI 知道的其他事', ph:'选填，如：对陌生问候会躲开' }
  ];

  function get(){ var p = read(KEY, {}); return (p && typeof p === 'object') ? p : {}; }
  function hasData(p){ p = p || get(); for(var i=0;i<FIELDS.length;i++){ if(String(p[FIELDS[i].id]||'').trim()) return true; } return false; }
  function set(patch){
    var p = get();
    if(patch && typeof patch === 'object'){
      for(var k in patch){ if(Object.prototype.hasOwnProperty.call(patch,k)) p[k] = patch[k]; }
    }
    p.updatedAt = Date.now(); write(KEY, p); emit(); return p;
  }
  function clear(){ try{ localStorage.removeItem(KEY); }catch(e){} emit(); }

  /* ===== 画像历史快照：每次保存留一份，供「查看某一次」与「成长轨迹」读取 ===== */
  function history(){ var h = read(HKEY, []); return (h instanceof Array) ? h : []; }
  /* note: '首次填写' / '更新' / '清空'；data 为该次完整画像字段 */
  function recordSnapshot(data, note){
    var h = history();
    h.push({ at: Date.now(), note: note || '更新', data: snapData(data) });
    if(h.length > 60) h = h.slice(-60);
    write(HKEY, h);
    return h;
  }
  function clearHistory(){ try{ localStorage.removeItem(HKEY); }catch(e){} emit(); }

  /* 生成注入 system 的画像段；无数据返回空串，不改变任何现有行为 */
  function systemPrompt(){
    var p = get();
    if(!hasData(p)) return '';
    var L = ['\n\n【关于这个孩子的长期背景 · 请在本轮与后续对话中始终记住并自然照顾，不要机械复述】'];
    for(var i=0;i<FIELDS.length;i++){
      var v = String(p[FIELDS[i].id] || '').trim();
      if(v) L.push('· ' + FIELDS[i].label + '：' + v);
    }
    L.push('请把以上当作已知背景：给建议时贴合这个孩子的具体情况，主动避开其感官敏感点，用与其沟通水平相称的表达；不要据此做诊断、不推荐具体机构或疗法、不承诺疗效。');
    try{
      if(document.documentElement.classList.contains('myself-mode')){
        L.push('【当前可能是谱系人士本人在阅读】请用第一人称、直接、可预期的表达：句子短、信息具体、先说结论；不要用「星星的孩子」「来自星星」一类比喻，不替对方下判断，一次只给一件能立刻做的小事。');
      }
    }catch(e){}
    return L.join('\n');
  }

  /* 核心：把画像注入任意 messages 数组，返回新数组（不改原数组） */
  function inject(messages){
    var seg = systemPrompt();
    if(!seg) return messages;
    try{
      var arr = (messages || []).slice();
      if(arr.length && arr[0] && arr[0].role === 'system'){
        arr[0] = { role:'system', content: String(arr[0].content || '') + seg };
      }else{
        arr.unshift({ role:'system', content: seg.replace(/^\n+/, '') });
      }
      return arr;
    }catch(e){ return messages; }
  }

  /* ===== 记忆时间线 ===== */
  function timeline(){ var t = read(TKEY, []); return (t instanceof Array) ? t : []; }
  function record(type, text){
    var t = timeline();
    t.unshift({ type: type || 'event', text: String(text || ''), at: Date.now() });
    if(t.length > 120) t.length = 120;
    write(TKEY, t); emit(); return t;
  }
  function clearTimeline(){ write(TKEY, []); emit(); }
  function fmt(ts){
    try{ var d = new Date(ts); return (d.getMonth()+1) + '月' + d.getDate() + '日 ' + ('0'+d.getHours()).slice(-2) + ':' + ('0'+d.getMinutes()).slice(-2); }catch(e){ return ''; }
  }
  var ICON = { check:'打卡', plan:'计划', story:'故事', tool:'工具', match:'匹配', micro:'行动', empathy:'共情', profile:'画像', clinic:'就医', summary:'小结' };

  /* 只读聚合：把各模块的分散 key 归一成一份快照 */
  function snapshot(){
    var plan = read('xyn_plan_v1', null);
    var hist = read('xyn_plan_hist_v1', []); if(!(hist instanceof Array)) hist = [];
    var micro = read('xyn_microacts_v1', {});
    var story = read('xyn_story_v1', null);
    var visual = read('xyn_visual_v1', null);
    var abc = read('xyn_abc_v1', []); if(!(abc instanceof Array)) abc = [];
    var miss = read('xyn_miss_log_v1', null);
    if(miss == null) miss = read('xyn_misslog_v1', null);
    var checks = 0;
    if(plan && plan.checks){ for(var k in plan.checks){ if(plan.checks[k]) checks++; } }
    for(var h=0;h<hist.length;h++){
      var c = hist[h] && hist[h].checks;
      if(c){ for(var j in c){ if(c[j]) checks++; } }
    }
    var microDone = 0; for(var m in micro){ if(micro[m]) microDone++; }
    return {
      profile: get(), hasProfile: hasData(),
      plan: plan, planHistory: hist, checks: checks,
      micro: micro, microDone: microDone,
      story: story, visual: visual, abc: abc,
      miss: (miss instanceof Array) ? miss.length : (parseInt(miss, 10) || 0),
      timeline: timeline()
    };
  }

  /* ===== UI：渲染画像卡 + 记忆时间线到 #profileHost ===== */
  function hint(msg){
    var el = document.getElementById('pfHint');
    if(el) el.textContent = msg;
  }

  function render(){
    var host = document.getElementById('profileHost');
    if(!host) return;
    var p = get(), has = hasData(p), tl = timeline();
    var filled = 0;
    for(var i=0;i<FIELDS.length;i++){ if(String(p[FIELDS[i].id]||'').trim()) filled++; }
    var h = [];
    h.push('<div class="pf-card">');
    h.push('<div class="pf-head"><div><h4>孩子画像 · 一次填写，全站 AI 都记得</h4>');
    h.push('<p>这份背景会自动带入聊天、社交故事、陪伴方案、志愿匹配与共情回应。数据只存在本机浏览器，不会上传。</p></div>');
    h.push('<span class="pf-state ' + (has ? 'on' : '') + '">' + (has ? '已生效 · ' + filled + ' 项' : '未填写') + '</span></div>');
    h.push('<div class="pf-grid">');
    for(var i2=0;i2<FIELDS.length;i2++){
      var f = FIELDS[i2];
      h.push('<label class="pf-f"><span>' + esc(f.label) + '</span>');
      h.push('<input type="text" data-pf="' + f.id + '" value="' + esc(p[f.id] || '') + '" placeholder="' + esc(f.ph) + '" autocomplete="off" /></label>');
    }
    h.push('</div>');
    h.push('<div class="pf-actions"><button class="film-btn" type="button" data-pf-act="save">保存画像</button>');
    h.push('<button class="pf-ghost" type="button" data-pf-act="view">查看画像</button>');
    h.push('<button class="pf-ghost" type="button" data-pf-act="track">成长轨迹</button>');
    h.push('<button class="pf-ghost" type="button" data-pf-act="clear">清空画像</button>');
    h.push('<span class="pf-hint" id="pfHint"></span></div></div>');

    h.push('<div class="pf-tl"><div class="pf-tl-head"><h4>记忆时间线 · 陪伴怎样一点点积累</h4>');
    h.push('<button class="pf-ghost" type="button" data-pf-act="clear-tl">清空记录</button></div>');
    if(!tl.length){
      h.push('<p class="pf-empty">还没有记录。完成一次每日打卡、生成一则社交故事或更新画像后，这里会留下痕迹。</p>');
    }else{
      h.push('<ol class="pf-tl-list">');
      for(var n=0;n<Math.min(tl.length,12);n++){
        var e = tl[n];
        h.push('<li><span class="pf-tl-tag">' + esc(ICON[e.type] || '记录') + '</span>');
        h.push('<span class="pf-tl-text">' + esc(e.text) + '</span>');
        h.push('<time>' + esc(fmt(e.at)) + '</time></li>');
      }
      h.push('</ol>');
      if(tl.length > 12) h.push('<p class="pf-empty">仅显示最近 12 条，共 ' + tl.length + ' 条。</p>');
    }
    h.push('</div>');
    host.innerHTML = h.join('');
    bind(host);
  }

  /* 逐字段比对当前输入与已存画像，判断内容是否真正发生变化 */
  function isSameAsSaved(patch){
    var cur = get();
    for(var i=0;i<FIELDS.length;i++){
      var id = FIELDS[i].id;
      if(String(patch[id] || '') !== String(cur[id] || '')) return false;
    }
    return true;
  }

  /* ===== 查看画像 / 成长轨迹 / 保存 / 打印 ===== */
  var pfvLayer = null;
  var pfvSel = -1;  // 查看模式：-1=当前画像，>=0=历史快照下标
  function pfvEnsure(){
    if(pfvLayer && document.body.contains(pfvLayer)) return pfvLayer;
    pfvLayer = document.createElement('div');
    pfvLayer.id = 'pfvLayer';
    pfvLayer.className = 'pfv-layer';
    pfvLayer.hidden = true;
    document.body.appendChild(pfvLayer);
    pfvLayer.addEventListener('click', function(e){
      if(e.target === pfvLayer){ closeView(); return; }
      var t = e.target.closest ? e.target.closest('[data-pfv]') : null;
      if(!t) return;
      var a = t.getAttribute('data-pfv');
      if(a === 'close') closeView();
      else if(a === 'sel'){ pfvSel = parseInt(t.getAttribute('data-i'), 10); paintView(); }
      else if(a === 'save') saveView();
      else if(a === 'print') printView();
    });
    return pfvLayer;
  }
  function closeView(){
    if(pfvLayer){ pfvLayer.hidden = true; pfvLayer.innerHTML = ''; }
  }
  function fieldsHTML(data, cmp){
    var out = [], any = false;
    for(var i=0;i<FIELDS.length;i++){
      var v = String((data||{})[FIELDS[i].id] || '').trim();
      if(!v) continue;
      any = true;
      var mark = '';
      if(cmp){
        var prev = String((cmp||{})[FIELDS[i].id] || '').trim();
        if(!prev) mark = '<span class="pfv-new">新增</span>';
        else if(prev !== v) mark = '<span class="pfv-chg">有更新</span>';
      }
      out.push('<div class="pfv-row"><span class="pfv-k">' + esc(FIELDS[i].label) + '</span><span class="pfv-v">' + esc(v) + '</span>' + mark + '</div>');
    }
    if(!any) out.push('<p class="pfv-none">这次没有填写内容。</p>');
    return out.join('');
  }
  function paperHTML(mode){
    var h = history(), cur = get();
    if(mode === 'track'){
      var b = '<h1>成长轨迹 · 每一次记录的画像</h1>';
      b += '<p class="pfv-lead">下面按时间列出每次保存的画像；「新增 / 有更新」标出与上一版相比的变化。共 ' + h.length + ' 条记录。</p>';
      if(!h.length){
        b += '<p class="pfv-none">还没有画像记录。保存一次画像后，这里会留下第一份档案。</p>';
      }else{
        for(var i=0;i<h.length;i++){
          var it = h[i], prev = i>0 ? h[i-1].data : null;
          b += '<section class="pfv-ver"><h2>第 ' + (i+1) + ' 次 · ' + esc(it.note) + ' · ' + esc(fmtDay(it.at)) + '</h2>';
          b += fieldsHTML(it.data, prev) + '</section>';
        }
      }
      return b;
    }
    // 查看模式：默认当前画像，也可选中某次历史；选中历史时与上一版对比，标注变化（与成长轨迹一致）
    var data = cur, sub = '当前生效的画像', cmp = null;
    if(pfvSel >= 0 && pfvSel < h.length){
      data = h[pfvSel].data;
      sub = '第 ' + (pfvSel+1) + ' 次 · ' + h[pfvSel].note + ' · ' + fmtDay(h[pfvSel].at);
      if(pfvSel > 0) cmp = h[pfvSel-1].data;
    }
    var b2 = '<h1>孩子画像</h1><p class="pfv-lead">' + esc(sub) + '</p>';
    if(cmp){
      var nNew = 0, nChg = 0;
      for(var k=0;k<FIELDS.length;k++){
        var vv = String(data[FIELDS[k].id] || '').trim();
        var pp = String((cmp || {})[FIELDS[k].id] || '').trim();
        if(vv && !pp) nNew++; else if(vv && pp && vv !== pp) nChg++;
      }
      b2 += '<p class="pfv-lead">与上一版（第 ' + pfvSel + ' 次 · ' + esc(fmtDay(h[pfvSel-1].at)) + '）相比：新增 ' + nNew + ' 项 · 有更新 ' + nChg + ' 项，已在下方逐条标注。</p>';
    }
    b2 += '<div class="pfv-paper-card">' + fieldsHTML(data, cmp) + '</div>';
    return b2;
  }
  function paintView(){
    if(!pfvLayer || pfvLayer.hidden) return;
    var mode = pfvLayer.getAttribute('data-mode') || 'view';
    var h = history();
    var side = '';
    if(mode === 'view'){
      side = '<div class="pfv-side"><h3>历史记录</h3>';
      side += '<button class="pfv-item' + (pfvSel===-1?' on':'') + '" data-pfv="sel" data-i="-1">当前画像</button>';
      for(var i=h.length-1;i>=0;i--){
        side += '<button class="pfv-item' + (pfvSel===i?' on':'') + '" data-pfv="sel" data-i="' + i + '">第 ' + (i+1) + ' 次 · ' + esc(h[i].note) + ' · ' + esc(fmtDay(h[i].at)) + '</button>';
      }
      side += '</div>';
    }
    pfvLayer.innerHTML =
      '<div class="pfv-dialog" role="dialog" aria-modal="true">' +
      '<div class="pfv-bar"><b>' + (mode==='track'?'成长轨迹':'查看画像') + '</b>' +
      '<button class="pfv-x" data-pfv="close" type="button" aria-label="关闭">✕</button></div>' +
      '<div class="pfv-body">' + side + '<div class="pfv-paper">' + paperHTML(mode) + '</div></div>' +
      '<div class="pfv-foot">' +
      '<button class="film-btn" data-pfv="save" type="button">保存为文件</button>' +
      '<button class="pfv-ghost" data-pfv="print" type="button">打印 / 存 PDF</button>' +
      '<button class="pfv-ghost" data-pfv="close" type="button">关闭</button>' +
      '<span class="pfv-tip">数据仅存本机，保存的文件可离线打开与打印。</span></div></div>';
  }
  function openView(mode){
    var host = pfvEnsure();
    pfvSel = -1;
    host.setAttribute('data-mode', mode === 'track' ? 'track' : 'view');
    host.hidden = false;
    paintView();
  }
  function docHTML(title, body){
    return '<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
      '<style>body{font-family:system-ui,"Microsoft YaHei",sans-serif;max-width:760px;margin:0 auto;padding:28px;color:#1f2440;line-height:1.85;background:#fff}' +
      'h1{font-size:24px;border-bottom:2px solid #c99b1f;padding-bottom:10px}h2{font-size:17px;margin:26px 0 10px;color:#2b3766}' +
      '.pfv-lead{color:#666;font-size:13px}.pfv-paper-card,.pfv-ver{border:1px solid #dfe3ef;border-radius:10px;padding:14px 18px;margin:12px 0}' +
      '.pfv-row{padding:7px 0;border-bottom:1px dashed #e6e9f2;font-size:14px}.pfv-row:last-child{border-bottom:none}' +
      '.pfv-k{display:inline-block;min-width:150px;color:#7a83a0}.pfv-v{color:#222}.pfv-new,.pfv-chg{font-size:11px;margin-left:8px;padding:1px 7px;border-radius:5px;background:#eef6ff;color:#2b6cb0}' +
      '.pfv-chg{background:#fff5e0;color:#9a6a00}.pfv-none{color:#888}@media print{body{padding:0}}</style></head><body>' +
      body + '<p style="margin-top:36px;border-top:1px solid #ddd;padding-top:12px;color:#999;font-size:12px">「星夜入眠」· 数据仅存本机，未上传。本文档仅供参考，不构成医疗诊断。</p></body></html>';
  }
  function saveView(){
    var mode = pfvLayer.getAttribute('data-mode') || 'view';
    var title = mode === 'track' ? '成长轨迹' : '孩子画像';
    var html = docHTML(title, paperHTML(mode));
    var ok = false;
    try{
      var blob = new Blob([html], {type:'text/html;charset=utf-8'});
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = title + '-' + fmtDay(Date.now()).replace(/[ :\-]/g,'') + '.html';
      document.body.appendChild(a); a.click();
      setTimeout(function(){ if(a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 800);
      ok = true;
    }catch(e){}
    var tip = pfvLayer.querySelector('.pfv-tip');
    if(tip) tip.textContent = ok ? '已保存文件，请查看浏览器下载' : '保存失败，请换用 Chrome / Edge 再试';
  }
  function printView(){
    var mode = pfvLayer.getAttribute('data-mode') || 'view';
    var title = mode === 'track' ? '成长轨迹' : '孩子画像';
    var html = docHTML(title, paperHTML(mode));
    try{
      var w = window.open('', '_blank');
      if(!w){ var tip = pfvLayer.querySelector('.pfv-tip'); if(tip) tip.textContent = '打印窗口被拦截，请允许弹出窗口后重试'; return; }
      w.document.write(html); w.document.close();
      setTimeout(function(){ try{ w.print(); }catch(e){} }, 300);
    }catch(e){}
  }

  function bind(host){
    if(!host || host._pfBound) return;
    host._pfBound = true;
    host.addEventListener('click', function(e){
      var t = (e.target && e.target.closest) ? e.target.closest('[data-pf-act]') : null;
      if(!t) return;
      var act = t.getAttribute('data-pf-act');
      if(act === 'save'){
        var patch = {}, ins = host.querySelectorAll('[data-pf]');
        for(var i=0;i<ins.length;i++) patch[ins[i].getAttribute('data-pf')] = ins[i].value.trim();
        if(!hasData(patch)){
          hint('画像内容为空，请填写后再保存');
          return;
        }
        if(isSameAsSaved(patch)){
          hint('画像内容未修改，无需重复保存');
          return;
        }
        var isNew = !hasData();
        set(patch);
        recordSnapshot(patch, isNew ? '首次填写' : '更新');
        record('profile', isNew ? '首次填写孩子画像' : '更新了孩子画像');
        render();
        hint('已保存 · 全站 AI 即刻生效');
      } else if(act === 'view'){
        openView('view');
      } else if(act === 'track'){
        openView('track');
      } else if(act === 'clear'){
        if(!window.confirm('确定要清空孩子画像吗？\n\n清空后，本机保存的全部画像内容将与全站 AI 背景一起移除。此操作不可恢复。')) return;
        clear();
        clearHistory();
        record('profile', '清空了孩子画像');
        render();
        hint('画像已清空');
      } else if(act === 'clear-tl'){
        clearTimeline();
        render();
      }
    });
  }

  window.__profile = {
    get: get, set: set, clear: clear, hasData: hasData,
    systemPrompt: systemPrompt, inject: inject,
    timeline: timeline, record: record, clearTimeline: clearTimeline,
    history: history, recordSnapshot: recordSnapshot, clearHistory: clearHistory,
    openView: openView, closeView: closeView, printView: printView, saveView: saveView,
    snapshot: snapshot, FIELDS: FIELDS,
    render: render
  };

  render();
  document.addEventListener('profile:change', function(){
    /* 画像或时间线变化时，若陪伴档案正打开则重绘时间线（避免重复绑定） */
    try{ if(window.__companion && typeof window.__companion.render === 'function'){ /* 由各模块自行决定是否重绘 */ } }catch(e){}
  });
})();
