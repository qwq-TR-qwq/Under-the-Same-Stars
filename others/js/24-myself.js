/* 24-myself.js：给我自己模式 —— 第一人称、可预期、去比喻、沟通卡、需求记录 */
(function(){
  'use strict';
  var KN = 'xyn_self_needs_v1';
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function read(k,d){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v==null?d:v; }catch(e){ return d; } }
  function write(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }

  var NEEDS = ['我需要安静一会儿','请给我多一点时间','请不要突然碰我','请直接说，不用绕弯子','这里太亮 / 太吵了','我想先一个人待着'];
  var RIGHTS = [
    '我可以不对视，这不影响我在听',
    '我可以戴耳机、帽子或墨镜来保护自己',
    '集体活动我可以先不参加，只要提前说一声',
    '听不懂的时候，我可以请对方写下来',
    '我可以请求别人说慢一点、直接一点',
    '感到过载时，我可以先离开，不必解释'
  ];
  var STEPS = [
    {t:'先知道会发生什么',d:'出门前看一遍：去哪里、待多久、会有多少人、什么时候回家。不确定就问清楚。'},
    {t:'给自己留一个退路',d:'找一个能安静待一会儿的地方，带上耳机或熟悉的小物件。难受时可以直接去。'},
    {t:'用一句话说出来',d:'不用解释很多。指一下沟通卡，或说「我需要安静一会儿」就够了。'}
  ];
  var CARDS = [
    {k:'安静',t:'我需要安静一会儿',s:'请给我一点时间，不用一直问我'},
    {k:'时间',t:'请给我多一点时间',s:'我正在想，请等一下'},
    {k:'距离',t:'请不要突然碰我',s:'我可以自己来，谢谢'},
    {k:'直接',t:'请直接说',s:'我听不懂反话和暗示，请说清楚'}
  ];

  function needs(){ var a = read(KN, []); return (a instanceof Array) ? a : []; }
  function addNeed(t){
    var a = needs();
    a.unshift({ text: String(t||''), at: Date.now() });
    if(a.length > 40) a.length = 40;
    write(KN, a);
    try{ if(window.__profile) window.__profile.record('empathy', '记下了一个当下需要'); }catch(e){}
  }
  function clearNeeds(){ write(KN, []); }
  function fmt(ts){ try{ var d=new Date(ts); return (d.getMonth()+1)+'月'+d.getDate()+'日'; }catch(e){ return ''; } }

  function render(){
    var host = document.getElementById('selfBody');
    if(!host) return;
    var h = [];
    h.push('<div class="self-lead"><h3>这一页是写给你的</h3>' +
      '<p>不用配合谁，也不用表现得像别人。这里没有打分，没有「应该怎样」。<br>下面都是可以直接用的话和做法，看不懂就跳过，需要的时候再回来。</p></div>');
    h.push('<div class="self-sec"><h4>接下来会发生什么 · 先知道就不慌</h4><ol class="self-steps">');
    for(var i=0;i<STEPS.length;i++){
      h.push('<li><span class="self-n">' + (i+1) + '</span><div><b>' + esc(STEPS[i].t) + '</b><p>' + esc(STEPS[i].d) + '</p></div></li>');
    }
    h.push('</ol></div>');
    h.push('<div class="self-sec"><h4>可以出示的沟通卡</h4>' +
      '<p class="self-sub">不方便说话的时候，把屏幕递过去，或者打印出来带在身上。</p><div class="self-cards">');
    for(var c=0;c<CARDS.length;c++){
      h.push('<div class="self-card"><span class="self-card-k">' + esc(CARDS[c].k) + '</span>' +
        '<b>' + esc(CARDS[c].t) + '</b><p>' + esc(CARDS[c].s) + '</p></div>');
    }
    h.push('</div><div class="self-acts"><button class="film-btn" type="button" data-self="print">打印沟通卡</button>' +
      '<button class="self-ghost" type="button" data-self="calm">切到低刺激</button></div></div>');
    h.push('<div class="self-sec"><h4>我可以</h4><ul class="self-rights">');
    for(var r=0;r<RIGHTS.length;r++) h.push('<li>' + esc(RIGHTS[r]) + '</li>');
    h.push('</ul></div>');
    h.push('<div class="self-sec"><h4>今天我需要</h4><p class="self-sub">点一下就记下来，只存在这台设备上。</p><div class="self-need-btns">');
    for(var n=0;n<NEEDS.length;n++) h.push('<button type="button" class="self-need" data-self="need" data-text="' + esc(NEEDS[n]) + '">' + esc(NEEDS[n]) + '</button>');
    h.push('</div>');
    var a = needs();
    if(a.length){
      h.push('<div class="self-need-log"><b>最近记下的</b>');
      for(var q=0;q<Math.min(a.length,6);q++) h.push('<span>' + esc(a[q].text) + ' <i>' + esc(fmt(a[q].at)) + '</i></span>');
      h.push('</div>');
    }
    h.push('<button class="self-ghost" type="button" data-self="clear-needs">清空记录</button></div>');
    h.push('<p class="self-foot">\u5982\u679c\u73b0\u5728\u5f88\u96be\u53d7\u3001\u6216\u6709\u4f24\u5bb3\u81ea\u5df1\u7684\u5ff5\u5934\uff0c\u8bf7\u7acb\u523b\u8054\u7cfb\u771f\u5b9e\u7684\u4eba\uff1a120 / 110\uff0c\u6216\u62e8\u6253\u5168\u56fd\u5fc3\u7406\u63f4\u52a9\u70ed\u7ebf 12356\uff0824 \u5c0f\u65f6\uff09\u3002</p>');
    host.innerHTML = h.join('');
    bind(host);
  }

  function printCards(){
    var w = window.open('', '_blank');
    if(!w) return;
    var s = '<!doctype html><html><head><meta charset="utf-8"><title>\u6c9f\u901a\u5361</title>';
    s += '<style>body{font-family:system-ui,sans-serif;margin:24px;color:#222}';
    s += '.c{border:2px solid #333;border-radius:12px;padding:18px;margin:0 0 16px;page-break-inside:avoid}';
    s += '.k{font-size:13px;color:#666;letter-spacing:2px}.t{font-size:26px;line-height:1.5;margin:8px 0}.p{font-size:16px;color:#555}</style></head><body>';
    for(var i=0;i<CARDS.length;i++) s += '<div class="c"><div class="k">' + esc(CARDS[i].k) + '</div><div class="t">' + esc(CARDS[i].t) + '</div><div class="p">' + esc(CARDS[i].s) + '</div></div>';
    s += '</body></html>';
    try{ w.document.write(s); w.document.close(); setTimeout(function(){ w.print(); }, 260); }catch(e){}
  }

  function calm(){
    try{
      // 减少网页动效（低刺激）+ 切到「给我自己」全局视角
      if(window.__motion && typeof window.__motion.set === 'function') window.__motion.set(false);
      if(window.__selfMode && typeof window.__selfMode.set === 'function') window.__selfMode.set(true);
    }catch(e){}
  }

  function bind(host){
    if(!host || host._selfBound) return;
    host._selfBound = true;
    host.addEventListener('click', function(e){
      var t = (e.target && e.target.closest) ? e.target.closest('[data-self]') : null;
      if(!t) return;
      var act = t.getAttribute('data-self');
      if(act === 'need'){ addNeed(t.getAttribute('data-text')); render(); }
      else if(act === 'print'){ printCards(); }
      else if(act === 'calm'){ calm(); }
      else if(act === 'clear-needs'){ clearNeeds(); render(); }
    });
  }

  window.__myself = {
    render: render, needs: needs, addNeed: addNeed, clearNeeds: clearNeeds,
    printCards: printCards, calm: calm,
    set: function (on) { if (window.__selfMode && window.__selfMode.set) window.__selfMode.set(!!on); },
    isOn: function () { return !!(window.__selfMode && window.__selfMode.isOn && window.__selfMode.isOn()); },
    CARDS: CARDS, RIGHTS: RIGHTS, STEPS: STEPS, NEEDS: NEEDS
  };

  render();
})();
