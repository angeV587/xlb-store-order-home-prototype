'use strict';

// 门店选品的勾选和数量只对应当前任务，与普通采购车分开。
function taskSelections(){
  const s=current();
  return Object.fromEntries(s.tasks.filter(id=>s.taskQty[id]>0).map(id=>[id,s.taskQty[id]]));
}
function taskTree() {
  const s=current();
  const roots=[...new Set(s.tasks.map(id=>goods[id].group))];
  const root=roots.includes(s.taskRoot)?s.taskRoot:0;
  const sections=roots.filter(key=>!root||key===root).flatMap(key=>catalogByType[key]||[])
    .map(([name,ids])=>({name,ids:ids.filter(id=>s.tasks.includes(id)&&(!root||goods[id].group===root))}))
    .filter(t=>t.ids.length);
  const selected=sections.find(x=>x.name===s.taskGroup);
  const visible=selected?.ids||s.tasks.filter(id=>!root||goods[id].group===root);
  return {roots,root,sections,selected,visible};
}
function taskHeader(){
  const tree=taskTree();
  return `<div class="repl-heading">${backBtn()}<h1>门店选品</h1><span>${stores[storeId]}</span></div>
    <div class="repl-alert">${icon('CircleAlert',16,2)}以下商品为地区畅销品，推荐补货。</div>
    <div class="repl-top noBar">${[0,...tree.roots].map(key=>`<button data-repl="root" data-id="${key}" aria-pressed="${key===tree.root}">${key?groups[key]:'全部'}</button>`).join('')}</div>`;
}
function taskRow(id){
  const g=goods[id], n=current().taskQty[id]||0;
  const metrics=catalogValues(g);
  const refs=['14日均销','库存','在途数量','今日销量','保质期','可用天数'];
  return `<div class="repl-row">
    <button data-repl="choose" data-id="${id}" class="repl-tick" role="checkbox" aria-label="勾选${g.name}" aria-checked="${n>0}">
      <span class="check ${n?'active':''}">${n?icon('Check',14,2.5):''}</span>
    </button>
    <button data-repl="choose" data-id="${id}" class="repl-pic" aria-label="${n?'取消选择':'选择'}${g.name}">${art(id)}</button>
    <div class="repl-data">
      <button data-repl="choose" data-id="${id}" class="repl-name">${g.tag==='必卖'?'<span class="repl-tag">必卖</span>':''}${g.name}</button>
      <div class="repl-spec">规格：1*${g.pack}${g.unit}</div>
      <div class="repl-buy">${price(g)}
        <div class="repl-step">${n?`<button data-repl="minus" data-id="${id}" aria-label="减少${g.name}">${icon('Minus',15,2)}</button><input data-repl-num="${id}" inputmode="numeric" type="text" aria-label="${g.name}订货数量" value="${n}">`:''}
          <button data-repl="plus" data-id="${id}" aria-label="增加${g.name}">${icon('Add',18,2.2)}</button>
        </div>
      </div>
    </div>
    <div class="repl-facts">${refs.map(k=>`<span>${k} <b>${metrics[k]??'--'}</b></span>`).join('')}</div>
  </div>`;
}
function taskView(){
  const {selected,sections,visible}=taskTree();
  if(!current().tasks.length)return '<div class="repl-empty">当前暂无可补单商品</div>';
  return `<div class="repl-layout">
    <div class="repl-side scrollable">${sections.map((t,i)=>`<button data-repl="side" data-id="${i}" aria-pressed="${selected===t}">${t.name}</button>`).join('')}</div>
    <div class="repl-content scrollable"><div class="repl-subtitle"><b>${selected?.name||'全部'}</b> ${visible.length}个商品</div>
    ${visible.map(taskRow).join('')}</div></div>`;
}
function taskFooter(){
  const selected=taskSelections(),s=current(),total=amount(selected);
  const all=entries(selected).length===s.tasks.length&&total>0;
  return `<div class="repl-footer">
    <div class="flex">${amountText(subtotal(selected))}<div class="soft">已选 ${total}件</div></div>
    <button data-repl="all" class="outline" ${s.tasks.length?'':'disabled'}>${all?'取消全选':'全选'}</button>
    <button class="primary" data-do="createTask" ${total?'':'disabled'}>生成订单</button>
  </div>`;
}
function refreshTasks(restore=true){
  const left=document.querySelector('.repl-side')?.scrollTop||0;
  const right=document.querySelector('.repl-content')?.scrollTop||0;
  const top=document.querySelector('.repl-top')?.scrollLeft||0;
  render(false);
  const rail=document.querySelector('.repl-top');
  rail.scrollLeft=top;
  rail.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  if(restore&&document.querySelector('.repl-content')){
    document.querySelector('.repl-content').scrollTop=right;
    document.querySelector('.repl-side').scrollTop=left;
  }
}
function taskQuantity(id,n){
  const s=current();
  if(!s.tasks.includes(id))return;
  if(n>0)s.taskQty[id]=n;
  else delete s.taskQty[id];
}
document.addEventListener('click',event=>{
  const btn=event.target.closest('button[data-repl]');
  if(!btn||page!=='task')return;
  const s=current(),id=Number(btn.dataset.id),qty=s.taskQty[id]||0;
  const type=btn.dataset.repl;
  switch(type){
    case 'root':s.taskRoot=id;s.taskGroup='';break;
    case 'side':s.taskGroup=taskTree().sections[id]?.name||'';break;
    case 'choose':taskQuantity(id,qty?0:1);break;
    case 'plus':taskQuantity(id,qty+1);break;
    case 'minus':taskQuantity(id,qty-1);break;
    case 'all':{
      const all=s.tasks.every(key=>s.taskQty[key]>0);
      for(const key of s.tasks)taskQuantity(key,all?0:(s.taskQty[key]||1));
      break;
    }
  }
  refreshTasks(!['root','side'].includes(type));
  if(type==='side')document.querySelector('.repl-side [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
});
document.addEventListener('input',event=>{
  const field=event.target.closest('[data-repl-num]');
  if(!field)return;
  const value=field.value;
  if(!/^[0-9]*$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)>999){
    field.value=current().taskQty[field.dataset.replNum]||'';
    tell('示例仅支持 999 以内的整件数量');
    return;
  }
  taskQuantity(Number(field.dataset.replNum),Number(value));
  $('buybar').innerHTML=taskFooter();
});
document.addEventListener('focusout',event=>{
  if(page!=='task'||!event.target.matches('[data-repl-num]'))return;
  const field=event.target;
  if(Number(field.value)>0){field.value=Number(field.value);return}
  setTimeout(()=>{
    if(field.isConnected&&page==='task'&&!field.matches(':focus'))refreshTasks();
  },130);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.matches('[data-repl-num]'))e.target.blur();
});

// 商品详情共用同一商品资料，示例库存与销量由选品参考提供。
const retailSample=[450,360,450,690,390,450,550,370,390];
let detailState;
function openProduct(id,mode,fromScan=false) {
  const qty=fromScan?1:current().cart[id]||1;
  detailState={id,qty,fromScan,collapsed:new Set()};
  sheet=null;
  delete scrollState.product;
  navigate('product',true);
}
function detailHeader(){
  return topbar('商品详情','<button class="pd-feedback" data-pd="feedback">问题反馈</button>');
}
function detailSection(key,title,fields,action=false) {
  const hidden=detailState.collapsed.has(key);
  return `<section class="pd-block">
    <button class="pd-heading" data-pd="${action?'metrics':'toggle'}" data-name="${key}" ${action?'':`aria-expanded="${!hidden}"`}>
      <b>${title}</b><span>${action?'详情':hidden?'展开':'收起'} ${icon(action?'Right':hidden?'ChevronDown':'ChevronUp',15,2)}</span>
    </button>
    ${hidden?'':`<dl>${fields.map(([name,value])=>`<dt>${name}</dt><dd>${value}</dd>`).join('')}</dl>`}
  </section>`;
}
function detailView(){
  const g=goods[detailState.id],m=categoryMetrics(g);
  const basic=[['规格',`1*${g.pack}${g.unit}`],['保质期',m.shelfLife+'天'],['商品类型','标准商品'],['换算率',g.pack],['基本单位',g.unit],['配送单位','件'],
    ['配送价',`<strong>¥${money(g.price)}</strong>/件`],['零售价',`<strong>¥${money(retailSample[g.id])}</strong>/${g.unit}`]];
  const sales=[['当前库存',`<strong>${m.stock.toFixed(3)}</strong>/${g.unit}`],['今日销量',m.today],['昨日销量',m.yesterday],['7日均销',g.sales]];
  const details=[['商品代码',g.code],['商品条码',cartCodes(g).join('；')],['速记码',['YQSP','MRJG','XZCZ','HYQQ','GGNCN','YWHTC','HQKLWH','CMGZRT','MLHC'][g.id]],['商品分类',groups[g.group]],['成本核算方式','移动加权平均']];
  return `<div class="pd-picture">${art(g.id)}</div><div class="pd-cards">
    ${detailSection('basic',g.name,basic)}
    ${detailSection('sales','销售/库存信息',sales,true)}
    ${detailSection('buy','订购属性',[['订购上限','—'],['订购下限','—'],['订购基数','1']])}
    ${detailSection('more','基本信息',details)}</div>`;
}
function detailFooter(){
  const {id,qty}=detailState;
  return `<div class="pd-footer"><div class="between">
    <span>总金额 <strong id="pd-sum">¥${money(goods[id].price*qty)}</strong></span>
    <div class="pd-counter">
      <button data-pd="minus" aria-label="数量减一">${icon('Minus',16)}</button>
      <input id="pd-num" inputmode="numeric" aria-label="订货数量" type="text" value="${qty}">
      <button data-pd="plus" aria-label="数量加一">${icon('Add',16)}</button>件
    </div>
  </div><button data-pd="confirm" id="pd-ok" class="primary full">确定</button></div>`;
}
function adjustDetailQty(n) {
  const input=$('pd-num');
  if(!input)return;
  input.value=String(n);
  const valid=/^[0-9]{1,3}$/.test(input.value)&&Number(n)>=1;
  $('pd-ok').disabled=!valid;
  $('pd-sum').textContent=valid?'¥'+money(goods[detailState.id].price*Number(n)):'—';
  if(valid)detailState.qty=Number(n);
}
document.addEventListener('input',e=>{if(e.target.id==='pd-num')adjustDetailQty(e.target.value)});
document.addEventListener('focusin',e=>{if(e.target.id==='pd-num'||e.target.matches('[data-repl-num]'))e.target.select()});
document.addEventListener('keydown',e=>{if(e.target.id==='pd-num'&&e.key==='Enter')e.target.blur()});
document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-pd]');
  if(!btn)return;
  const view=detailState;
  switch(btn.dataset.pd){
    case 'toggle':{
      const k=btn.dataset.name;
      if(view.collapsed.has(k))view.collapsed.delete(k);else view.collapsed.add(k);
      const top=btn.getBoundingClientRect().top;
      render();
      const anchor=screenArea.querySelector('[data-name="'+k+'"]');
      screenArea.scrollTop+=anchor.getBoundingClientRect().top-top;
      return;
    }
    case 'minus':adjustDetailQty(Math.max(1,view.qty-1));return;
    case 'plus':adjustDetailQty(Math.min(999,view.qty+1));return;
    case 'feedback':prototypeBoundary('问题反馈');return;
    case 'metrics':openItemHistory();return;
    case 'confirm':{
      const s=current(),n=view.fromScan?(s.cart[view.id]||0)+view.qty:view.qty;
      if(n>999){tell('请核对数量，示例最多支持 999 件');return}
      s.cart[view.id]=n;
      s.cartUpdated=true;
      s.unchecked=s.unchecked.filter(id=>id!==view.id);
      back();
      if(view.fromScan)openSheet('scan',{result:`已加购 ${goods[view.id].name} × ${view.qty} 件，可继续扫描。`});
      else tell('已加入采购车');
      break;
    }
  }
});
