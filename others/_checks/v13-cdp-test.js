// v13.1 国赛增强综合验证：八个板块渲染 / 切换 / 交互 / 长期记忆 / 可信度 / 本人视角 / 无报错
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9227;
const HTTP_PORT = 8645;
const ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function httpGetJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function startServer() {
  return new Promise(res => {
    const srv = http.createServer((req, rep) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      fs.readFile(f, (err, buf) => {
        if (err) { rep.writeHead(404); rep.end('404'); return; }
        rep.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
        rep.end(buf);
      });
    });
    srv.listen(HTTP_PORT, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  const srv = await startServer();
  const APP = `http://127.0.0.1:${HTTP_PORT}/index.html`;
  const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + CDP_PORT, '--window-size=1300,900',
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_v13_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 40; i++) { await sleep(250); try { targets = await httpGetJSON(`http://127.0.0.1:${CDP_PORT}/json`); if (targets && targets.length) break; } catch (e) {} }
  if (!targets) { console.log('CDP 连接失败'); edge.kill(); srv.close(); process.exit(1); }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {}; const consoleErrors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(JSON.stringify(m.params.exceptionDetails.text || m.params.exceptionDetails.exception));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push('console.error: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  function send(method, params) { return new Promise(res => { const i = ++id; pending[i] = res; ws.send(JSON.stringify({ id: i, method, params: params || {} })); }); }
  async function evalJS(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) return '__ERR__:' + (r.result.exceptionDetails.text || ''); return r.result && r.result.result ? r.result.result.value : undefined; }

  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: APP });
  await sleep(3000);

  let pass = 0, fail = 0;
  function check(name, cond, detail) { if (cond) { pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' → ' + detail : '')); } }

  console.log('\n=== 0. 加载与模块 ===');
  const vInfo = await evalJS(`({ver:(document.querySelector('.site-ver b')||{}).textContent, navLinks:document.querySelectorAll('.site-links a[data-view]').length, views:document.querySelectorAll('.site-view[data-view]').length, scripts:document.querySelectorAll('script[src*="others/js/"]').length})`);
  console.log('  版本=' + vInfo.ver + ' 导航链接=' + vInfo.navLinks + ' 板块=' + vInfo.views + ' 脚本=' + vInfo.scripts);
  check('版本 v13.2.1', vInfo.ver === 'v13.2.1', vInfo.ver);
  check('导航 16 入口（重组后）', vInfo.navLinks === 16, vInfo.navLinks);
  check('板块 15 个（合并后）', vInfo.views === 15, vInfo.views);
  check('导航 5 个身份分组 + 给我自己在「我是谱系伙伴」组内', await evalJS(`document.querySelectorAll('.site-links .nav-group').length`) === 5 && await evalJS(`!!document.querySelector('.site-links .nav-group .nav-drop a[data-view="myself"]')`));
  check('27 个脚本(26模块+stats)', vInfo.scripts === 27, vInfo.scripts);
  for (const f of ['__companion', '__toolkit', '__action', '__empathy', '__impact', '__plan', '__aiJSON', 'switchView',
                   '__profile', '__trust', '__myself', '__extras', '__selfMode']) {
    check('全局 ' + f, await evalJS(`typeof ${f} !== 'undefined'`) === true);
  }

  const views = ['growth', 'toolkit', 'action', 'empathy', 'impact', 'myself', 'family', 'community'];
  console.log('\n=== 1. 八板块切换渲染 ===');
  for (const v of views) {
    const r = await evalJS(`(function(){switchView('${v}');var on=document.querySelector('.site-view[data-view="${v}"]');return {bodyOn:document.body.classList.contains('site-view-on'), shown:on&&on.classList.contains('on'), heading:(on&&on.querySelector('h2')||{}).textContent};})()`);
    await sleep(200);
    check(v + ' 显示 + 标题(' + r.heading + ')', r.shown === true && !!r.heading, JSON.stringify(r));
  }

  console.log('\n=== 1b. 合并板块子页签 ===');
  check('growth 默认画像页签', await evalJS(`(function(){return document.querySelector('#pane-profile').classList.contains('on') && !document.querySelector('#pane-profile').hidden;})()`) === true);
  check('growth 三个页签按钮', await evalJS(`document.querySelectorAll('.site-view[data-view="growth"] .sec-tab').length`) === 3);
  await evalJS(`(function(){document.querySelector('.site-view[data-view="growth"] .sec-tab[data-pane="pane-companion"]').click();})()`);
  await sleep(150);
  check('growth 切陪伴档案页签', await evalJS(`(function(){return !document.querySelector('#pane-companion').hidden && document.querySelector('#pane-profile').hidden;})()`) === true);
  await evalJS(`(function(){document.querySelector('.site-view[data-view="growth"] .sec-tab[data-pane="pane-archive"]').click();})()`);
  await sleep(150);
  check('growth 切成长档案页签', await evalJS(`(function(){return !document.querySelector('#pane-archive').hidden && document.querySelector('#pane-companion').hidden;})()`) === true);
  check('family 两个页签', await evalJS(`document.querySelectorAll('.site-view[data-view="family"] .sec-tab').length`) === 2);
  await evalJS(`switchView('family');(function(){document.querySelector('.site-view[data-view="family"] .sec-tab[data-pane="pane-policy"]').click();})()`);
  await sleep(150);
  check('family 切政策页签且选择器可用', await evalJS(`(function(){return !document.querySelector('#pane-policy').hidden && !!document.getElementById('policyRegion');})()`) === true);
  await evalJS(`(function(){window.__gotoTab('action','charity');})()`);
  await sleep(150);
  check('action 公益参与页签（含志愿者表单）', await evalJS(`(function(){return !document.querySelector('#pane-charity').hidden && !!document.getElementById('volForm');})()`) === true);
  await evalJS(`(function(){window.__gotoTab('community','news');})()`);
  await sleep(150);
  check('community 公益动态页签（含时间线）', await evalJS(`(function(){return !document.querySelector('#pane-news').hidden && document.querySelectorAll('#pane-news .tl-item').length === 5;})()`) === true);

  console.log('\n=== 2. 陪伴档案空态 ===');
  await evalJS(`localStorage.removeItem('xyn_plan_v1');window.__companion.render();'ok'`);
  check('陪伴档案空态渲染', await evalJS(`!!document.querySelector('.comp-empty .comp-primary')`) === true);
  check('空态有「开始」按钮文案', (await evalJS(`(document.querySelector('.comp-empty h3')||{}).textContent||''`)).includes('陪伴计划'));

  console.log('\n=== 3. 微行动打卡 ===');
  await evalJS(`window.__action.render();'ok'`);
  const act0 = await evalJS(`(document.querySelector('.act-score-n b')||{}).textContent`);
  await evalJS(`document.querySelector('[data-act="toggle"]').click();'ok'`);
  await sleep(150);
  const act1 = await evalJS(`(document.querySelector('.act-score-n b')||{}).textContent`);
  check('微行动打卡加分 ' + act0 + '→' + act1, parseInt(act1) > parseInt(act0), act0 + '→' + act1);

  console.log('\n=== 4. 场景清单 ===');
  check('场景清单 4 项', await evalJS(`document.querySelectorAll('.act-scene').length`) === 4);

  console.log('\n=== 5. 求助资源地图 ===');
  await evalJS(`window.__impact.render();'ok'`);
  const provN = await evalJS(`document.querySelectorAll('#provSel option').length`);
  check('省份下拉有 32 项(31省+提示)', provN === 32, provN);
  await evalJS(`(function(){var s=document.getElementById('provSel');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(200);
  check('选择省份后出现入口', await evalJS(`document.querySelectorAll('#provOut .imp-link').length >= 2`) === true);

  console.log('\n=== 6. 本机足迹 ===');
  check('公益足迹 5 张卡', await evalJS(`document.querySelectorAll('.imp-fp').length`) === 5);

  console.log('\n=== 7. 案例卡片 ===');
  check('真实案例 3 张', await evalJS(`document.querySelectorAll('.imp-case').length`) === 3);

  console.log('\n=== 8. AI 工具箱 tab ===');
  await evalJS(`switchView('toolkit');'ok'`);
  for (const t of ['story', 'visual', 'abc', 'clinic']) {
    const ok = await evalJS(`(function(){var b=document.querySelector('.tk-tab[data-tab="${t}"]');b.click();var v=document.getElementById('tk' + '${t}'[0].toUpperCase() + '${t}'.slice(1));return !!v && !v.hidden;})()`);
    check('tab ' + t + ' 切换', ok === true);
  }
  await evalJS(`document.querySelector('.tk-tab[data-tab="abc"]').click();'ok'`);
  check('行为记录表渲染', await evalJS(`!!document.getElementById('abcA')`) === true);

  console.log('\n=== 9. 共情体验 ===');
  await evalJS(`switchView('empathy');(document.getElementById('empText')||{}).value&&0;'ok'`);
  check('共情板块有体验入口', await evalJS(`!!document.querySelector('[data-act="open-sense"]')`) === true);

  console.log('\n=== 10. 深链 ===');
  await send('Page.navigate', { url: APP + '?view=toolkit' });
  await sleep(2200);
  check('?view=toolkit 深链直达', await evalJS(`document.querySelector('.site-view[data-view="toolkit"]').classList.contains('on')`) === true);
  await send('Page.navigate', { url: APP + '?view=policy' });
  await sleep(2200);
  check('?view=policy 旧链兼容 → family+政策页签', await evalJS(`(function(){var f=document.querySelector('.site-view[data-view="family"]');return f.classList.contains('on') && !document.querySelector('#pane-policy').hidden;})()`) === true);
  await send('Page.navigate', { url: APP + '?view=companion' });
  await sleep(2200);
  check('?view=companion 旧链兼容 → growth+陪伴档案页签', await evalJS(`(function(){var g=document.querySelector('.site-view[data-view="growth"]');return g.classList.contains('on') && !document.querySelector('#pane-companion').hidden;})()`) === true);

  console.log('\n=== 11. 孩子画像 + 长期记忆 ===');
  await evalJS(`switchView('growth');window.__profile.clear();window.__profile.clearTimeline();window.__profile.render();'ok'`);
  check('画像卡渲染', await evalJS(`!!document.querySelector('#profileHost .pf-card')`) === true);
  check('画像 8 个输入项', await evalJS(`document.querySelectorAll('#profileHost [data-pf]').length`) === 8);
  // 填一项并保存 → systemPrompt 应包含该内容
  await evalJS(`(function(){var i=document.querySelector('#profileHost [data-pf="sensory"]');i.value='怕吹风机';document.querySelector('[data-pf-act="save"]').click();})()`);
  await sleep(150);
  check('画像已生效徽标', await evalJS(`(document.querySelector('#profileHost .pf-state')||{}).classList.contains('on')`) === true);
  check('systemPrompt 含画像内容', (await evalJS(`window.__profile.systemPrompt()`)).includes('怕吹风机'));
  // 关键：inject 把画像挂到 messages 的 system 段
  const injected = await evalJS(`(function(){var m=[{role:'user',content:'你好'}];var o=window.__profile.inject(m);return {n:o.length,sys:o[0].role==='system',has:o[0].content.includes('怕吹风机'),origUnchanged:m[0].content==='你好'};})()`);
  check('inject 前置 system 段', injected.sys === true && injected.n === 2, JSON.stringify(injected));
  check('inject 含画像且不改原数组', injected.has === true && injected.origUnchanged === true, JSON.stringify(injected));
  const injected2 = await evalJS(`(function(){var m=[{role:'system',content:'原有'}, {role:'user',content:'hi'}];var o=window.__profile.inject(m);return {n:o.length, keep:o[0].content.indexOf('原有')===0, has:o[0].content.includes('怕吹风机')};})()`);
  check('inject 追加到已有 system', injected2.n === 2 && injected2.keep === true && injected2.has === true, JSON.stringify(injected2));
  const injectSrc = await evalJS(`(async function(){var r=await fetch('others/js/03-ai-core.js');var t=await r.text();return {inject:(t.match(/__profile\\.inject/g)||[]).length, trust:(t.match(/__trust\\.append/g)||[]).length};})()`);
  check('03-ai-core 两处画像注入', injectSrc.inject >= 2, JSON.stringify(injectSrc));
  check('03-ai-core 两处可信度 append', injectSrc.trust >= 2, JSON.stringify(injectSrc));

  console.log('\n=== 12. 记忆时间线（打卡回写） ===');
  await evalJS(`window.__profile.clearTimeline();'ok'`);
  await evalJS(`window.__profile.record('check','测试打卡');window.__profile.render();'ok'`);
  check('时间线出现一条记录', await evalJS(`document.querySelectorAll('#profileHost .pf-tl-list li').length`) === 1);

  const recSrc = await evalJS(`(async function(){var fs=['16-plan','17-companion','18-toolkit','19-action','24-myself','25-extras'];var o={};for(var i=0;i<fs.length;i++){var r=await fetch('others/js/'+fs[i]+'.js');var t=await r.text();o[fs[i]]=(t.match(/__profile\\.record/g)||[]).length;}return o;})()`);
  check('打卡/生成均写记忆时间线', Object.keys(recSrc).every(k => recSrc[k] >= 1), JSON.stringify(recSrc));

  console.log('\n=== 13. 可信度分级 ===');
  check('四级分类-有据可查', await evalJS(`window.__trust.classify({hits:[1]})`) === 'grounded');
  check('四级分类-本机模板', await evalJS(`window.__trust.classify({offline:true})`) === 'local');
  check('四级分类-AI生成', await evalJS(`window.__trust.classify({})`) === 'generated');
  check('四级分类-医疗边界', await evalJS(`window.__trust.classify({text:'能治好吗，要不要用药'})`) === 'medical');
  check('医疗条含就医提示', (await evalJS(`window.__trust.banner({text:'能治好吗'})`)).includes('就医'));
  // 真实 DOM：把可信度条注入一个容器
  await evalJS(`(function(){var d=document.createElement('div');d.id='__trustProbe';d.innerHTML='<p>x</p>';document.body.appendChild(d);window.__trust.decorate(d,{hits:[1]});})()`);
  check('decorate 幂等注入', await evalJS(`document.querySelectorAll('#__trustProbe > .trust-bar').length`) === 1);
  await evalJS(`window.__trust.decorate(document.getElementById('__trustProbe'),{offline:true});`);
  check('decorate 二次不重复', await evalJS(`document.querySelectorAll('#__trustProbe > .trust-bar').length`) === 1);

  console.log('\n=== 14. 给我自己 + 全局视角 ===');
  await evalJS(`switchView('myself');window.__myself.render();'ok'`);
  check('本人视角内容渲染', await evalJS(`!!document.querySelector('#selfBody .self-lead')`) === true);
  check('沟通卡 4 张', await evalJS(`document.querySelectorAll('#selfBody .self-card').length`) === 4);
  check('需求按钮 6 个', await evalJS(`document.querySelectorAll('#selfBody .self-need').length`) === 6);
  await evalJS(`window.__selfMode.set(true);'ok'`);
  check('开启 myself-mode class', await evalJS(`document.documentElement.classList.contains('myself-mode')`) === true);
  check('画像 systemPrompt 切第一人称', (await evalJS(`window.__profile.systemPrompt()`)).includes('第一人称'));
  check('segSelf 回显', await evalJS(`(function(){window.__set.open();var b=document.querySelector('#segSelf button[data-v="self"]');var on=b&&b.classList.contains('on');window.__set.close();return on;})()`) === true);
  await evalJS(`window.__selfMode.set(false);'ok'`);
  check('关闭后 class 移除', await evalJS(`document.documentElement.classList.contains('myself-mode')`) === false);

  console.log('\n=== 15. 成长档案包 / 演示 / 洞察 ===');
  await evalJS(`switchView('growth');window.__gotoTab('growth','archive');window.__extras.renderArchive();'ok'`);
  check('档案包导出区渲染', await evalJS(`!!document.querySelector('#archiveBody .ex-sec')`) === true);
  check('跨周洞察 4 项指标', await evalJS(`document.querySelectorAll('#archiveBody .ex-metrics > div').length`) === 4);
  check('一键打包按钮存在', await evalJS(`!!document.querySelector('[data-ex="export-bundle"]')`) === true);
  check('AI 回顾按钮存在', await evalJS(`!!document.querySelector('[data-ex="ai-insight"]')`) === true);
  check('bundle HTML 可生成', (await evalJS(`window.__extras.shell('t','<p>ok</p>')`)).includes('<p>ok</p>'));

  console.log('\n=== 16. 可信度条进入真实工具产物（静态接入点） ===');
  const decoSrc = await evalJS(`(async function(){var fs=['17-companion','18-toolkit','19-action'];var o={};for(var i=0;i<fs.length;i++){var r=await fetch('others/js/'+fs[i]+'.js');var t=await r.text();o[fs[i]]=(t.match(/__trust\\.decorate/g)||[]).length;}return o;})()`);
  check('陪伴小结挂可信度条', decoSrc['17-companion'] >= 1, JSON.stringify(decoSrc));
  check('社交故事/视觉卡挂可信度条', decoSrc['18-toolkit'] >= 2, JSON.stringify(decoSrc));
  check('志愿匹配挂可信度条', decoSrc['19-action'] >= 1, JSON.stringify(decoSrc));

  console.log('\n=== 17. JS 报错 ===');
  check('无 JS 异常', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 400));

  console.log('\n============================');
  console.log('结果: PASS ' + pass + ' / FAIL ' + fail);
  console.log('============================');
  ws.close(); edge.kill(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('测试崩溃:', e); process.exit(2); });
