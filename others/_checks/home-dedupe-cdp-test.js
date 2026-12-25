// 首页去重（方案一）专项验证：场景式快捷卡 / 工具罗列块移除 / 本人视角入口 / 跳转目标保留 / 无 JS 异常
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9228;
const HTTP_PORT = 8646;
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
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_home_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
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

  console.log('\n=== 1. 快捷卡场景化（不再复述导航身份） ===');
  const cards = await evalJS(`Array.from(document.querySelectorAll('.site-quick .q-card')).map(c=>({title:c.querySelector('b').textContent.trim(),btns:Array.from(c.querySelectorAll('[data-goto]')).map(b=>({t:b.textContent.trim(),g:b.dataset.goto}))}))`);
  console.log('  卡片标题: ' + cards.map(c => c.title).join(' | '));
  check('快捷卡 3 张', cards.length === 3, cards.length);
  check('标题不含导航身份词（我想了解/我需要帮助/我要参与）', cards.every(c => !/我想了解|我需要帮助|我要参与/.test(c.title)));
  check('标题为场景式提问', cards.some(c => /第一次来/.test(c.title)) && cards.some(c => /家里有/.test(c.title)) && cards.some(c => /想为 TA/.test(c.title)));
  check('卡1 按钮目标保留 science + empathy', JSON.stringify(cards[0].btns.map(b => b.g)) === '["science","empathy"]', JSON.stringify(cards[0].btns.map(b => b.g)));
  check('卡2 按钮目标保留 family + family#policy', JSON.stringify(cards[1].btns.map(b => b.g)) === '["family","family#policy"]', JSON.stringify(cards[1].btns.map(b => b.g)));
  check('卡3 按钮目标保留 action#charity + action', JSON.stringify(cards[2].btns.map(b => b.g)) === '["action#charity","action"]', JSON.stringify(cards[2].btns.map(b => b.g)));

  console.log('\n=== 2. 工具罗列块移除 / 共情体验去重 ===');
  check('「四个工具，马上能用」块已移除', await evalJS(`!document.querySelector('.site-home').textContent.includes('四个工具，马上能用')`) === true);
  check('首页无 site-card 板块罗列', await evalJS(`document.querySelectorAll('.site-home .site-grid .site-card').length`) === 0);
  check('首页共情体验入口仅 1 处（场景卡按钮）', await evalJS(`document.querySelectorAll('.site-home [data-goto="empathy"]').length`) === 1, await evalJS(`document.querySelectorAll('.site-home [data-goto="empathy"]').length`));

  console.log('\n=== 3. 本人视角轻入口 ===');
  check('self-strip 存在', await evalJS(`!!document.querySelector('.site-home .self-strip')`) === true);
  check('self-strip 按钮指向 myself', await evalJS(`(document.querySelector('.site-home .self-strip [data-goto]')||{}).dataset.goto`) === 'myself');
  await evalJS(`document.querySelector('.site-home .self-strip [data-goto="myself"]').click();'ok'`);
  await sleep(350);
  check('点击后跳转 myself 板块', await evalJS(`document.querySelector('.site-view[data-view="myself"]').classList.contains('on')`) === true);

  console.log('\n=== 4. 样式与 JS 异常 ===');
  check('self-strip 浅色主题有配色规则', await evalJS(`(function(){var s=Array.from(document.styleSheets).some(function(ss){try{return Array.from(ss.cssRules).some(function(r){return r.selectorText&&r.selectorText.indexOf('html.theme-light .self-strip')>=0;});}catch(e){return false;}});return s;})()`) === true);
  check('无 JS 异常', consoleErrors.length === 0, consoleErrors.join(' | '));

  console.log('\n============================');
  console.log('结果: PASS ' + pass + ' / FAIL ' + fail);
  console.log('============================');
  ws.close(); edge.kill(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
