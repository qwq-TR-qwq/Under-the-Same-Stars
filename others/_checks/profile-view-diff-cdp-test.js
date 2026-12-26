/* 回归：查看画像选中某次历史时，须像成长轨迹一样标注「较上一次的更新」
 * 验证：选第 2 次版本时出现对比说明（新增/有更新计数）与逐条 pfv-new/pfv-chg 标注；
 *       选第 1 次版本（无上一版）不出现对比；选当前画像不出现对比。
 */
const APP='http://127.0.0.1:8643/index.html';
const http=require('http'); const {spawn}=require('child_process');
const edge=spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',['--headless=new','--remote-debugging-port=9228','--no-first-run','--disable-gpu','--user-data-dir='+process.env.TEMP+'\\edge_pvd_'+Date.now(),'about:blank']);
function findWs(){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:9228,path:'/json/list'},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{const t=JSON.parse(d).find(x=>x.type==='page');t?res(t.webSocketDebuggerUrl):rej('no page')}catch(e){rej(e)}});}).on('error',rej);});}
(async()=>{
  for(let i=0;i<20;i++){try{await findWs();break;}catch(e){await new Promise(r=>setTimeout(r,300));}}
  const ws=new WebSocket(await findWs());await new Promise(r=>{ws.onopen=r;});let id=0;const cbs={};
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&cbs[d.id])cbs[d.id](d);if(d.method==='Runtime.exceptionThrown')console.log('JS_EXC:',JSON.stringify(d.params.exceptionDetails.exception&&d.params.exceptionDetails.exception.description||d.params.exceptionDetails.text));};
  function send(method,params){return new Promise(res=>{id++;cbs[id]=res;ws.send(JSON.stringify({id,method,params:params||{}}));});}
  async function evalJS(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true});if(r.result&&r.result.exceptionDetails)return 'EXCEPTION';return r.result&&r.result.result?r.result.result.value:undefined;}
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let pass=0, fail=0;
  function check(name, ok, detail){ if(ok){pass++;console.log('  PASS '+name);}else{fail++;console.log('  FAIL '+name+(detail?' :: '+JSON.stringify(detail):''));} }
  await send('Page.enable');await send('Runtime.enable');
  await send('Page.navigate',{url:APP});await sleep(6000);

  console.log('DEBUG_PAGE:', await evalJS(`JSON.stringify({href:location.href,title:document.title,scripts:document.scripts.length,profile:typeof window.__profile,policy:typeof window.__policy,impact:typeof window.__impact})`));
  console.log('\n=== 造两版有差异的快照 ===');
  await evalJS(`switchView('growth');window.__profile.clear();window.__profile.clearHistory();'ok'`);await sleep(150);
  const seeded = await evalJS(`(function(){
    var s1={name:'小宇',age:'6岁 小学',lang:'很少开口说话',sensory:'怕吹风机声音',trigger:'人多会捂耳朵',likes:'喜欢听红绿灯的歌',goal:'学会排队等待',extra:''};
    var s2={name:'小宇',age:'6岁 小学',lang:'会用图片卡表达需求',sensory:'怕吹风机声音',trigger:'人多会捂耳朵',likes:'喜欢听红绿灯的歌和数数字',goal:'学会排队等待；能安静吃完一顿饭',extra:'本月开始对绘本感兴趣'};
    localStorage.setItem('xyn_profile_history_v1', JSON.stringify([
      {at:Date.now()-86400000*7, note:'测试保存一', data:s1},
      {at:Date.now(),           note:'测试保存二', data:s2}
    ]));
    return (JSON.parse(localStorage.getItem('xyn_profile_history_v1'))||[]).length;
  })()`);
  check('历史快照 2 条', seeded === 2, seeded);

  console.log('\n=== 打开查看画像，选第 2 次 ===');
  console.log('DEBUG_OPEN:', await evalJS(`(function(){try{window.__profile.openView('view');return 'OK '+JSON.stringify((document.getElementById('pfvLayer')||{}).innerHTML.slice(0,160));}catch(e){return 'ERR '+e.stack;}})()`));await sleep(150);
  await evalJS(`document.querySelector('#pfvLayer [data-pfv="sel"][data-i="1"]').click();'ok'`);await sleep(150);
  const r1 = await evalJS(`(function(){var p=document.querySelector('#pfvLayer .pfv-paper');return {lead:p.textContent,hasNew:!!p.querySelector('.pfv-new'),hasChg:!!p.querySelector('.pfv-chg'),newCount:p.querySelectorAll('.pfv-new').length,chgCount:p.querySelectorAll('.pfv-chg').length};})()`);
  check('出现对比说明（含上一版日期与计数）', /与上一版（第 1 次/.test(r1.lead) && /新增 1 项/.test(r1.lead) && /有更新 3 项/.test(r1.lead), r1);
  check('逐条标注：新增=1（extra）', r1.newCount === 1, r1);
  check('逐条标注：有更新=3（lang、likes、goal）', r1.chgCount === 3, r1);

  console.log('\n=== 选第 1 次（无上一版，不出现对比）===');
  await evalJS(`document.querySelector('#pfvLayer [data-pfv="sel"][data-i="0"]').click();'ok'`);await sleep(150);
  const r2 = await evalJS(`(function(){var p=document.querySelector('#pfvLayer .pfv-paper');return {hasCmpLead:/与上一版/.test(p.textContent),hasNew:!!p.querySelector('.pfv-new'),hasChg:!!p.querySelector('.pfv-chg')};})()`);
  check('无对比说明与标注', r2.hasCmpLead===false && r2.hasNew===false && r2.hasChg===false, r2);

  console.log('\n=== 选当前画像（不出现对比）===');
  await evalJS(`document.querySelector('#pfvLayer [data-pfv="sel"][data-i="-1"]').click();'ok'`);await sleep(150);
  const r3 = await evalJS(`(function(){var p=document.querySelector('#pfvLayer .pfv-paper');return {hasCmpLead:/与上一版/.test(p.textContent),hasNew:!!p.querySelector('.pfv-new')};})()`);
  check('当前画像无对比', r3.hasCmpLead===false && r3.hasNew===false, r3);

  console.log('\n=== 成长轨迹不受影响（仍有标注）===');
  await evalJS(`window.__profile.openView('track');'ok'`);await sleep(150);
  const r4 = await evalJS(`(function(){var p=document.querySelector('#pfvLayer .pfv-paper');return {vers:p.querySelectorAll('.pfv-ver').length,marks:p.querySelectorAll('.pfv-new,.pfv-chg').length};})()`);
  check('轨迹 2 个版本 + 4 处标注', r4.vers === 2 && r4.marks === 4, r4);
  await evalJS(`window.__profile.closeView();window.__profile.clearHistory();window.__profile.clear();'ok'`);

  console.log('\n============================');
  console.log(`结果: PASS ${pass} / FAIL ${fail}`);
  console.log('============================');
  edge.kill();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2);});
