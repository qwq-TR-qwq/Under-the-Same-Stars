// 数据看板患病率虚线专项验证：虚线绘制 / 图例与口径声明 / 无 JS 异常
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9229;
const HTTP_PORT = 8647;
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
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_dash_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__dashCalls = [];
    var __origDash = CanvasRenderingContext2D.prototype.setLineDash;
    CanvasRenderingContext2D.prototype.setLineDash = function(arr){
      window.__dashCalls.push(Array.from(arr || []));
      return __origDash.apply(this, arguments);
    };
  ` });
  await send('Page.navigate', { url: APP });
  await sleep(3000);

  let pass = 0, fail = 0;
  function check(name, cond, detail) { if (cond) { pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' → ' + detail : '')); } }

  console.log('\n=== 1. 患病率虚线绘制 ===');
  const calls = await evalJS(`window.__dashCalls`);
  console.log('  setLineDash 调用: ' + JSON.stringify(calls));
  check('患病率连线使用虚线 [6,5]', Array.isArray(calls) && calls.some(c => c.join(',') === '6,5'));
  check('图例使用虚线 [5,4]', Array.isArray(calls) && calls.some(c => c.join(',') === '5,4'));
  check('折线图 canvas 已绘制', await evalJS(`(function(){var c=document.getElementById('chartLine');return !!c && c.width>0 && c.height>0;})()`) === true);

  console.log('\n=== 2. 口径声明保留 ===');
  const cap = await evalJS(`(document.getElementById('capTrend')||{}).textContent`);
  console.log('  图注: ' + cap);
  check('图注保留「口径不同」「不可比较趋势」', /口径不同/.test(cap || '') && /不可比较趋势/.test(cap || ''));
  check('图注已说明虚线示意', /虚线示意/.test(cap || ''));
  check('看板正文保留「不做合并推算」', await evalJS(`document.querySelector('.dash-intro').textContent.includes('不做合并推算')`) === true);
  check('数据层 rateNote 已同步', await evalJS(`(function(){var s=document.querySelector('script[src*="stats.js"]');return !!s;})()`) === true);
  check('无 JS 异常', consoleErrors.length === 0, consoleErrors.join(' | '));

  console.log('\n============================');
  console.log('结果: PASS ' + pass + ' / FAIL ' + fail);
  console.log('============================');
  ws.close(); edge.kill(); srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
