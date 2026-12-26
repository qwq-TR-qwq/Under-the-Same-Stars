// 求助资源地图省级残联官网链接一致性与可达性专项验证
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const CDP_PORT = 9243, HTTP_PORT = 8656;
const ROOT = path.resolve(__dirname, '../..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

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
      '--user-data-dir=' + process.env.TEMP + '\\edge_cdp_prov_' + Date.now(), 'about:blank'], { stdio: 'ignore' });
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
  await send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/index.html?view=impact` });
  await sleep(2600);

  let pass = 0, fail = 0;
  function check(name, cond, detail) { if (cond) { pass++; console.log('  PASS ' + name); } else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' → ' + detail : '')); } }

  console.log('=== 1. 权威省份表 ===');
  const policyProv = await evalJS(`window.__policy && window.__policy.PROV ? window.__policy.PROV.length : 0`);
  check('08-policy 暴露 31 省核验表', policyProv === 31, policyProv);
  const scCu = await evalJS(`window.__policy.PROV.filter(function(p){return p.k==='四川';})[0].cu`);
  check('四川残联官网为可访问的 http 地址', scCu === 'http://www.scdpf.org.cn/', scCu);

  console.log('=== 2. 成效透明求助资源地图 ===');
  const optCount = await evalJS(`document.querySelectorAll('#provSel option').length - 1`);
  check('省份下拉含 31 个选项', optCount === 31, optCount);
  async function selectProv(name) {
    return evalJS(`(function(){
      var sel=document.getElementById('provSel');
      var opt=Array.prototype.slice.call(sel.options).filter(function(o){return o.textContent===${JSON.stringify(name)};})[0];
      if(!opt) return 'NO_OPT';
      sel.value=opt.value; sel.dispatchEvent(new Event('change',{bubbles:true}));
      var a=document.querySelector('#provOut .imp-link');
      return a ? a.getAttribute('href') : 'NO_LINK';
    })()`);
  }
  const sc = await selectProv('四川');
  check('四川入口不再使用失效的 https', sc === 'http://www.scdpf.org.cn/', sc);
  const hn = await selectProv('湖南');
  check('湖南入口修正为 hndpf.org', hn === 'https://www.hndpf.org/', hn);
  const hi = await selectProv('海南');
  check('海南入口修正为 hidpf.org.cn', hi === 'https://www.hidpf.org.cn/', hi);
  const sx = await selectProv('陕西');
  check('陕西入口修正为 sndpf.cn', sx === 'http://www.sndpf.cn/', sx);
  const ha = await selectProv('河南');
  check('河南入口修正为 henancjr.org.cn', ha === 'http://henancjr.org.cn/', ha);

  console.log('=== 3. 一致性与去重 ===');
  const urls = await evalJS(`window.__policy.PROV.map(function(p){return p.cu;})`);
  const dup = urls.filter((u, i) => urls.indexOf(u) !== i);
  check('31 省残联官网无重复域名', dup.length === 0, dup.join(','));
  const allMatch = await evalJS(`(function(){
    var sel=document.getElementById('provSel'), p=window.__policy.PROV;
    for(var i=0;i<p.length;i++){
      var opt=Array.prototype.slice.call(sel.options).filter(function(o){return o.textContent===p[i].k;})[0];
      if(!opt) return false;
      sel.value=opt.value; sel.dispatchEvent(new Event('change',{bubbles:true}));
      var a=document.querySelector('#provOut .imp-link');
      if(!a || a.getAttribute('href')!==p[i].cu) return false;
    }
    return true;
  })()`);
  check('求助资源地图 31 省链接与政策板块完全一致', allMatch === true, allMatch);
  check('零 JS 异常与 console.error', consoleErrors.length === 0, consoleErrors.join(' | '));

  console.log(`\nRESULT ${fail === 0 ? 'PASS' : 'FAIL'} ${pass}/${pass + fail}`);
  ws.close(); edge.kill(); srv.close();
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
