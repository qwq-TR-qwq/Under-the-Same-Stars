/* ===== 23-trust.js：可信度分级 + 医疗边界 =====
 * 把原来只在危机时刻触发的护栏，升级为贯穿全站的可信体系。
 * 每条 AI 产物按四级标注来源与边界：
 *   medical   涉及发育/诊断/用药/疗效 → 需专业评估（附就医提示）
 *   grounded  命中本站知识库且带依据  → 有据可查（可点「依据」核对）
 *   local     AI 不可用时的本机模板    → 本机模板（通用示例）
 *   generated 其余 AI 生成            → AI 生成 · 请复核
 * 对外：window.__trust
 */
(function(){
  'use strict';
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  /* 涉及专业判断的语义边界：命中即要求「请咨询专业人士」 */
  var MEDICAL = /(诊断|确诊|是不是自闭症|是不是孤独症|评估量表|发育评估|发育商|智力测验|基因检测|用药|停药|服药|药物|剂量|保健品|膳食补充|禁食|排毒|干细胞|神经反馈|针灸|疗效|治愈|能治好|能不能好|几岁会说话|康复训练|干预疗程|生物疗法|螯合|高压氧|特效|偏方)/;

  var LEVELS = {
    medical:   { cls:'tr-medical',   tag:'需专业评估', short:'需专业评估',
                 note:'这条内容涉及发育或医疗判断。本站不能替代医生、特教老师的评估；请到正规医院儿童发育行为科 / 儿童精神科，或咨询持证专业人员。' },
    grounded:  { cls:'tr-grounded',  tag:'有据可查',   short:'有据可查',
                 note:'回答依据了本站知识库条目，可点开下方「依据」逐条核对出处。' },
    local:     { cls:'tr-local',     tag:'本机模板',   short:'本机模板',
                 note:'当前 AI 未接入或离线，这里由本机模板生成，属通用示例，请按孩子实际情况调整。' },
    generated: { cls:'tr-generated', tag:'AI 生成 · 请复核', short:'AI 生成',
                 note:'由 AI 结合常识生成，不是专业诊断。请结合孩子实际情况判断，重要决定先问专业人士。' }
  };

  /* 判定等级。opts: { text, hits, offline, force, medical } */
  function classify(opts){
    opts = opts || {};
    if(opts.force && LEVELS[opts.force]) return opts.force;
    var text = String(opts.text || '');
    if(opts.medical || opts.force === 'medical' || MEDICAL.test(text)) return 'medical';
    if(opts.offline || opts.local) return 'local';
    if(opts.hits && opts.hits.length) return 'grounded';
    return 'generated';
  }

  function levelInfo(level){
    return LEVELS[level] || LEVELS.generated;
  }

  /* 生成一个完整的可信度条（标签 + 说明，可折叠） */
  function banner(opts){
    var lv = classify(opts), info = levelInfo(lv);
    var extra = '';
    if(lv === 'medical'){
      extra = '<div class="tr-medical-box"><b>就医 / 评估提示</b>' +
              '<p>涉及孩子发育、诊断或用药的问题，请前往正规医院儿童发育行为科、儿童保健科或儿童精神科；也可拨打 12320 卫生热线咨询。本站内容与 AI 回复均不构成医疗建议，不停药、不换药、不尝试未经证实的疗法。</p></div>';
    }
    return '<div class="trust-bar ' + info.cls + '" data-level="' + lv + '">' +
             '<span class="tr-badge">' + esc(info.tag) + '</span>' +
             '<span class="tr-note">' + esc(info.note) + '</span>' +
           '</div>' + extra;
  }

  /* 幂等注入：把可信度条放到容器最前 */
  function decorate(container, opts){
    if(!container) return null;
    var old = container.querySelector(':scope > .trust-bar');
    if(old) old.remove();
    var box = container.querySelector(':scope > .tr-medical-box');
    if(box) box.remove();
    var wrap = document.createElement('div');
    wrap.innerHTML = banner(opts);
    while(wrap.firstChild) container.insertBefore(wrap.firstChild, container.firstChild);
    return container;
  }

  /* 追加到容器末尾（用于聊天 bubble 等不宜置顶的场景） */
  function append(container, opts){
    if(!container) return null;
    if(container.querySelector(':scope > .trust-bar, .trust-bar')) return container;
    var wrap = document.createElement('div');
    wrap.innerHTML = banner(opts);
    while(wrap.firstChild) container.appendChild(wrap.firstChild);
    return container;
  }

  /* 给一段已有的 HTML 内容前置可信度条（不改原内容） */
  function prependHTML(html, opts){
    return banner(opts) + String(html || '');
  }

  /* 通用边界声明（可单独插入任何板块底部） */
  function disclaimer(){
    return '<p class="tr-disclaimer">本站为公益科普与陪伴工具，所有内容与 AI 回复仅供参考，' +
           '不构成医疗诊断、治疗方案或疗效承诺。涉及孩子发育、用药、诊断的决定，请以正规医院与持证专业人员的意见为准。</p>';
  }

  /* 医疗语义检测（供其它模块判断是否需要强制 medical 级） */
  function isMedical(text){
    return MEDICAL.test(String(text || ''));
  }

  window.__trust = {
    classify: classify, levelInfo: levelInfo, banner: banner,
    decorate: decorate, append: append, prependHTML: prependHTML,
    disclaimer: disclaimer, isMedical: isMedical, LEVELS: LEVELS
  };
})();
