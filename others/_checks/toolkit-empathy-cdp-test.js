// 三项体验专项验证：共情重排去银河图标 / 视觉提示卡每步配图+导出图片 / 工具箱 tab 点击高亮
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9232, HTTP_PORT = 8652;
const ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

(async () => {
  const srv = http.createServer((req, rep) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    fs.readFile(f, (e, b) => {
      if (e) { rep.writeHead(404); rep.end('404'); return; }
      rep.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      rep.end(b);
    });
  });
  await new Promise(r => srv.listen(HTTP_PORT, '127.0.0.1', r));
  const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + CDP_PORT, '--window-size=1300,900',
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_tk_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    try { targets = await new Promise((res, rej) => http.get('http://127.0.0.1:' + CDP_PORT + '/json', r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))); }).on('error', rej)); if (targets.length) break; } catch (e) {}
  }
  if (!targets) { console.log('CDP 连接失败'); edge.kill(); srv.close(); process.exit(1); }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = {}; const consoleErrors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(JSON.stringify(m.params.exceptionDetails.text || m.params.exceptionDetails.exception));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push('console.error: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  const send = (method, params) => new Promise(res => { const i = ++id; pending[i] = res; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  async function evalJS(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) return '__ERR__:' + (r.result.exceptionDetails.text || ''); return r.result && r.result.result ? r.result.result.value : undefined; }
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__pngCalls = []; window.__dlNames = [];
    var __toDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function(){ var r = __toDataURL.apply(this, arguments); window.__pngCalls.push(String(r).slice(0, 30)); return r; };
    var __click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function(){ if(this.download) window.__dlNames.push(this.download); return __click.apply(this, arguments); };
  ` });
  await send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/index.html` });
  await sleep(2600);

  let pass = 0, fail = 0;
  function check(name, cond, detail) { if (cond) { pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' → ' + detail : '')); } }

  console.log('\n=== 1. 共情体验重排 + 去掉银河图标 ===');
  await evalJS(`switchView('empathy');'ok'`); await sleep(200);
  const emp = await evalJS(`(function(){
    var box=document.querySelector('.emp-intro');
    var cols=box?getComputedStyle(box).gridTemplateColumns.split(' ').filter(Boolean).length:0;
    return { hasIc:!!document.querySelector('.emp-intro-ic'), hasGalaxy:box?box.textContent.indexOf('🌌')>=0:false,
      cols:cols, senses:document.querySelectorAll('.emp-senses li').length,
      btn:!!document.querySelector('[data-act="open-sense"]'), tag:!!document.querySelector('.emp-intro-tag') };
  })()`);
  check('已移除 🌌 图标容器', emp.hasIc === false && emp.hasGalaxy === false, JSON.stringify(emp));
  check('重排为左右双栏', emp.cols === 2, 'cols=' + emp.cols);
  check('三个感官线索标签', emp.senses === 3, 'n=' + emp.senses);
  check('体验入口按钮与标签保留', emp.btn === true && emp.tag === true);
  const senseOpen = await evalJS(`(function(){document.querySelector('[data-act="open-sense"]').click();var o=document.getElementById('senseOverlay');var on=!!(o&&o.classList.contains('on'));if(o)o.classList.remove('on');return on;})()`);
  check('进入星星的视角按钮可触发', senseOpen === true);

  console.log('\n=== 2. AI 工具箱 tab 点击高亮 ===');
  await evalJS(`switchView('toolkit');'ok'`); await sleep(200);
  for (const t of ['story', 'visual', 'abc', 'clinic']) {
    const r = await evalJS(`(function(){
      document.querySelector('.tk-tab[data-tab="${t}"]').click();
      var on=Array.prototype.slice.call(document.querySelectorAll('.tk-tab.on')).map(function(b){return b.getAttribute('data-tab');});
      var sel=document.querySelector('.tk-tab[data-tab="${t}"]').getAttribute('aria-selected');
      var v=document.getElementById('tk'+'${t}'[0].toUpperCase()+'${t}'.slice(1));
      return {on:on,sel:sel,shown:!!v&&!v.hidden};
    })()`);
    check(`点击 ${t} 仅其高亮且面板显示`, r.on.length === 1 && r.on[0] === t && r.sel === 'true' && r.shown, JSON.stringify(r));
  }

  console.log('\n=== 3. 视觉提示卡每步配图 + 导出 PNG ===');
  // 固定走本地模板，避免在线通道波动影响测试
  await evalJS(`window.__aiReady=function(){return false;};document.querySelector('.tk-tab[data-tab="visual"]').click();
    document.getElementById('visualAct').value='洗手';document.querySelector('[data-act="gen-visual"]').click();'ok'`);
  await sleep(400);
  const vis = await evalJS(`(function(){
    var cards=document.querySelectorAll('#visualPaper .tk-vcard');
    var svgs=document.querySelectorAll('#visualPaper .tk-vart svg');
    var shapes=document.querySelectorAll('#visualPaper .tk-vart svg path, #visualPaper .tk-vart svg circle, #visualPaper .tk-vart svg rect');
    var texts=Array.prototype.slice.call(document.querySelectorAll('#visualPaper .tk-vtext')).map(function(x){return x.textContent;});
    var uniq={};svgs.forEach(function(s){uniq[s.innerHTML]=1;});
    return {cards:cards.length,svgs:svgs.length,shapes:shapes.length,texts:texts,uniq:Object.keys(uniq).length,
      saveBtn:!!document.querySelector('[data-act="save-visual-img"]')};
  })()`);
  check('每步一张图卡且均含 SVG 插画', vis.cards >= 4 && vis.cards === vis.svgs && vis.shapes >= vis.cards * 3, JSON.stringify(vis));
  check('各步插画随动作变化不重复', vis.uniq >= Math.min(4, vis.cards), 'uniq=' + vis.uniq + '/' + vis.cards);
  check('洗手步骤采用儿童友好具体动作', vis.texts.join('|').indexOf('水龙头') >= 0 && vis.texts.join('|').indexOf('泡泡') >= 0, vis.texts.join('|'));
  check('有「保存为图片」按钮', vis.saveBtn === true);
  await evalJS(`document.querySelector('[data-act="save-visual-img"]').click();'ok'`);
  await sleep(700);
  const dl = await evalJS(`JSON.stringify({png:window.__pngCalls,names:window.__dlNames})`);
  const dlObj = JSON.parse(dl);
  check('点击后真实生成 PNG 并触发下载', dlObj.png.some(x => x.indexOf('data:image/png') === 0) && dlObj.names.some(x => x.indexOf('视觉提示卡-') === 0 && x.slice(-4) === '.png'), dl);
  await evalJS(`document.querySelector('[data-act="print-visual"]').click();'ok'`);
  await sleep(200);
  const pSvg = await evalJS(`document.querySelectorAll('#toolkitPrint .tk-vart svg').length`);
  check('打印层同样包含每步插画', pSvg === vis.cards, 'svg=' + pSvg + ' cards=' + vis.cards);
  await evalJS(`document.getElementById('tkClose').click();'ok'`);

  console.log('\n=== 4. 零 JS 异常 ===');
  check('无 console.error / exception', consoleErrors.length === 0, consoleErrors.join(' ; '));
  console.log(`\n结果: PASS ${pass} / FAIL ${fail}`);
  ws.close(); edge.kill(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
