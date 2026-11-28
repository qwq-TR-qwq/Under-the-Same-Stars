// ================= 网站壳：视图切换与板块交互 =================
var siteViews = Array.prototype.slice.call(document.querySelectorAll('.site-view'));
var siteLinks = Array.prototype.slice.call(document.querySelectorAll('.site-links a'));
var bookBox = document.querySelector('.viewport');

function switchView(name){
  // 离开页面时暂停所有视频，避免后台继续播放
  try{ document.querySelectorAll('video').forEach(function(v){ try{ v.pause(); }catch(e){} }); }catch(e){}
  var toBook = (name === 'science' || name === 'chat');
  document.body.classList.toggle('book-on', toBook);
  document.body.classList.toggle('site-view-on', !toBook);
  siteViews.forEach(function(v){ v.classList.toggle('on', v.getAttribute('data-view') === name); });
  siteLinks.forEach(function(l){ l.classList.toggle('on', l.getAttribute('data-view') === name); });
  if(toBook){
    if(bookBox) bookBox.style.display = '';
    if(name === 'science') show(0);
    else show(total - 1);
    fit();
  } else {
    if(bookBox) bookBox.style.display = 'none';
    if(name === 'home') resetHero();
  }
  if(window.scrollTo) window.scrollTo(0, 0);
}

function siteGo(goto){
  // 形如 science@5 / chat@ / family#policy / growth#companion / action#charity
  var sp = goto.split('@');
  var view = sp[0], idx = sp[1];
  var tab = '';
  var hp = view.split('#');
  view = hp[0]; tab = hp[1] || '';
  switchView(view);
  if(tab) switchSecTab(view, tab);
  if(idx) show(parseInt(idx, 10));
}

// ============ 合并板块内的子页签（成长中心 / 家庭支持与求助 / 参与与行动 / 社群与动态） ============
function switchSecTab(view, pane){
  var sec = null;
  for(var i=0;i<siteViews.length;i++){
    if(siteViews[i].getAttribute('data-view') === view){ sec = siteViews[i]; break; }
  }
  if(!sec || !pane) return;
  // 兼容短名（policy）与完整页签 id（pane-policy）两种写法
  if(pane.indexOf('pane-') !== 0) pane = 'pane-' + pane;
  var tabs = sec.querySelectorAll('.sec-tab');
  var panes = sec.querySelectorAll('.sec-pane');
  var hit = false;
  tabs.forEach(function(t){ var on = t.getAttribute('data-pane') === pane; t.classList.toggle('on', on); if(on) hit = true; });
  panes.forEach(function(p){ var on = p.id === pane; p.classList.toggle('on', on); if(on){ p.hidden = false; } else { p.hidden = true; } });
  if(!hit && panes.length){ // 兜底：未知页签回到第一个
    tabs.forEach(function(t,i){ t.classList.toggle('on', i===0); });
    panes.forEach(function(p,i){ p.classList.toggle('on', i===0); p.hidden = i!==0; });
  }
}
window.__gotoTab = switchSecTab; // 供 AI 对话按钮等模块使用

// 子页签点击（事件委托，覆盖所有合并板块）
document.addEventListener('click', function(e){
  var t = (e.target && e.target.closest) ? e.target.closest('.sec-tab') : null;
  if(!t) return;
  var sec = t.closest('.site-view');
  if(!sec) return;
  switchSecTab(sec.getAttribute('data-view'), t.getAttribute('data-pane'));
}, false);

// 旧视图名 → 合并后的视图与页签（兼容历史深链 / 分享链接，如 ?view=policy）
var VIEW_ALIAS = {
  profile:   ['growth', 'profile'],
  companion: ['growth', 'companion'],
  archive:   ['growth', 'archive'],
  policy:    ['family', 'policy'],
  charity:   ['action', 'charity'],
  news:      ['community', 'news']
};

// 支持 ?view=xxx 深链直达：评审 / 分享链接可直接落到指定板块（如 ?view=policy、?view=chat）
(function () {
  var v = '';
  try { v = new URLSearchParams(location.search).get('view') || ''; } catch (e) {}
  window.__viewDeep = v; // 供 07-nav 判断是否跳过「默认回首页」
  if (!v) return;
  if (v === 'chat') return;
  if (VIEW_ALIAS[v]) { switchView(VIEW_ALIAS[v][0]); switchSecTab(VIEW_ALIAS[v][0], VIEW_ALIAS[v][1]); return; }
  if (siteViews.some(function (x) { return x.getAttribute('data-view') === v; })) switchView(v);
})();

// 导航栏链接（含键盘可达性：Tab 聚焦后回车/空格触发）
siteLinks.forEach(function(l){
  l.addEventListener('click', function(e){
    e.preventDefault(); e.stopPropagation();
    switchView(l.getAttribute('data-view'));
    var lb = document.getElementById('siteLinks');
    if(lb) lb.classList.remove('open');
  }, false);
  l.addEventListener('keydown', function(e){
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); l.click(); }
  }, false);
});
// 品牌区键盘可达
document.querySelectorAll('.site-brand').forEach(function(el){
  el.addEventListener('keydown', function(e){
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); switchView('home'); }
  }, false);
});
