'use strict';

// 复用商城的门店、商品与订单状态，仅保留本次浏览的搜索和筛选条件。
const orderStates = ['全部','制单','待支付','审核','作废'];
const shortageStates = ['已生效','部分生效','未生效','已失效','已作废'];
let orderUi = {};
function resetOrderList(tab) {
  orderUi = {
    store:current(), entry:tab, tab:['制单','待支付','审核','','全部'][tab]||'全部',
    delivery:tab===2?'待收货':'全部', searchBy:'商品', term:'', author:'',
    period:'近7天', type:'', shortageTab:'未生效', shortageSearch:'',
    sorting:'配送时间',descending:true,expanded:true,folded:false,menu:false
  };
}
function orderLanding(tab){
  if(tab!==3||page!=='orders')resetOrderList(tab);
  if(tab===3){
    delete scrollState.outOfStock;
    navigate('outOfStock',page==='orders');
    return;
  }
  current().orderTab=tab;
  delete scrollState.orders;
  if(page==='orders')render(false);
  else navigate('orders');
}
function ensureOrderScope(){
  if(orderUi.store!==current() || orderUi.entry!==current().orderTab){
    resetOrderList(current().orderTab);
    orderUi.entry=current().orderTab;
  }
}
function orderStage(o) {
  if(['待收货','已收货'].includes(o.status))return '审核';
  if(o.status==='失效')return '作废';
  return o.status;
}
function orderMaker(o){
  return o.maker||'示例店长';
}
function orderDelivery(o){
  if(o.status==='已收货')return '全部送达';
  if(o.info?.startsWith('配送中'))return '配送中';
  if(o.info?.startsWith('仓库处理中'))return '仓库处理中';
  return o.status==='审核'?'待收单':'';
}
function orderMatches(g,term){
  return [g.name,...cartCodes(g),g.code].some(x=>String(x).toLowerCase().includes(term.trim().toLowerCase()));
}
function visibleOrders(){
  const u=orderUi;
  return current().orders.filter(o=>{
    if(o.status==='缺货订单')return false;
    if(u.tab!=='全部' && orderStage(o)!==u.tab)return false;
    if(u.delivery==='待收货' && o.status!=='待收货')return false;
    if(!['全部','待收货'].includes(u.delivery)&&orderDelivery(o)!==u.delivery)return false;
    if(u.author&&!orderMaker(o).includes(u.author))return false;
    if(u.type&&!['仓配','普通仓配'].includes(u.type))return false;
    if(u.period==='今天'&&!o.day.startsWith('12-13'))return false;
    if(u.period==='昨日'&&!o.day.startsWith('12-12'))return false;
    return u.searchBy==='订单'?o.id.toLowerCase().includes(u.term.toLowerCase()):entries(o.items).some(([g])=>orderMatches(g,u.term));
  });
}
function orderSearchBox(field,value,mode='',hint='搜索商品名称/代码/条码'){
  return `<div class="od-search">
    ${mode?`<button data-od="mode">${mode} ${icon('ChevronDown',13)}</button>`:''}
    ${icon('Search',18)}
    <input type="search" aria-label="${hint}" placeholder="${hint}" data-od-input="${field}" value="${escapeText(value)}" autocomplete="off">
    ${mode==='订单'?'':`<button data-od="lookup" aria-label="扫码查询">${icon('Scan',19)}</button>`}
  </div>`;
}
function orderBar(){
  ensureOrderScope();
  const u=orderUi;
  return `${topbar('门店订单')}
    ${orderSearchBox('list',u.term,u.searchBy,u.searchBy==='订单'?'搜索订单号':'搜索商品名称/代码/条码')}
    <div class="od-shop"><button data-do="store">${escapeText(stores[storeId])} ${icon('ChevronDown',15)}</button>
      <button data-od="merge">多单合并 ${icon('Boxes',15)}</button></div>
    <div class="od-tabs">${orderStates.map(t=>`<button data-od="tab" data-value="${t}" aria-pressed="${u.tab===t}">${t}</button>`).join('')}
      <button data-od="filter" class="od-filter ${u.author||u.type||u.period!=='全部'||u.delivery!=='全部'?'on':''}">筛选 ${icon('Filter',16)}</button></div>
    ${u.delivery==='待收货'?'<div class="od-filterline"><button data-od="clear-delivery">待收货　'+icon('Close',13)+'</button></div>':''}`;
}
function odCard(o){
  const list=entries(o.items),status=orderStage(o);
  const person=status==='审核'?'审核人':'制单人';
  const delivery=orderDelivery(o);
  return `<article class="od-card">
    <button class="od-main" data-od="open" data-value="${o.id}">
      <span class="od-line"><b>${o.id}</b><span class="od-tag">仓配</span>
        <span class="od-tag od-state" data-status="${status}">${o.status==='失效'?'失效':status}</span></span>
      <span class="od-gallery"><span class="od-thumbs">${list.slice(0,3).map(([g])=>art(g.id)).join('')}</span>
        <span class="od-money"><strong>¥${money(subtotal(o.items))}</strong>共 ${list.length} 项</span></span>
      <span class="od-meta"><span>${person}：</span><span>${escapeText(orderMaker(o))}</span><time>2026-${o.day}</time></span>
      ${o.remark?`<span class="od-meta">备注：${escapeText(o.remark)}</span>`:''}
    </button>
    ${delivery?`<div class="od-logistics"><span>${delivery}</span><button data-od="logistics" data-value="${o.id}">查看物流</button></div>`:''}
  </article>`;
}
function ordersScreen(){
  ensureOrderScope();
  const list=visibleOrders();
  return `<div id="od-list">${list.map(odCard).join('')}<p class="od-end">${list.length?'已加载全部':'暂无数据'}</p></div>
    <div class="od-tools">${orderUi.menu?`<button class="od-solid" data-od="shortage">${icon('Calendar',17)}缺货订单</button>
      <button class="od-solid" data-od="stats">${icon('Dashboard',17)}统计</button>`:''}
      <button data-od="menu" aria-label="订单功能菜单" aria-expanded="${orderUi.menu}">${icon(orderUi.menu?'Close':'ListOrdered',23)}</button>
    </div>`;
}
function orderAmountBar(){
  ensureOrderScope();
  const cents=visibleOrders().reduce((v,o)=>v+subtotal(o.items),0);
  return `<div class="od-summary">要货金额：<strong>¥${money(cents)}</strong></div>`;
}
function openOrder(id){
  const order=current().orders.find(o=>o.id===id);
  if(!order)return;
  if(order.status==='缺货订单'){orderLanding(3);return}
  ensureOrderScope();
  orderUi.menu=false;
  orderUi.selected=order;
  orderUi.detailSearch='';
  orderUi.expanded=true;
  orderUi.items={...order.items};
  orderUi.memo=order.remark||'';
  delete scrollState.orderDetail;
  navigate('orderDetail',true);
}
function orderRouteHeader(){
  if(page==='outOfStock'){
    const u=orderUi;
    return `${topbar('缺货订单')}${orderSearchBox('short',u.shortageSearch,'','请输入商品名称/代码/条码查询')}
      <div class="od-shop"><button data-do="store">${stores[storeId]} ${icon('ChevronDown',15)}</button>
      <button data-od="shortFilter">筛选 ${icon('Filter',15)}</button></div>
      <div class="od-tabs od-shorttabs">${shortageStates.map(t=>`<button data-od="shortTab" aria-pressed="${u.shortageTab===t}" data-value="${t}">${t}</button>`).join('')}</div>`;
  }
  const approved=orderStage(orderUi.selected)==='审核';
  return `${topbar(approved?'门店订单审核详情':'门店订单详情',`<button class="od-more" aria-label="更多操作" data-od="more">${icon('More',23,3)}</button>`)}
    ${orderSearchBox('detail',orderUi.detailSearch,'','商品名称/代码/条码搜索')}`;
}
function shortageLines(){
  const u=orderUi;
  const lines=current().orders.filter(o=>o.status==='缺货订单').flatMap(o=>entries(o.items).map(([g,n])=>({o,g,n,state:o.info?.split(' · ')[0]||'未生效'})));
  const amountBy=line=>u.sorting==='金额'?line.g.price*line.n:u.sorting==='数量'?line.n:u.sorting==='单价'?line.g.price:line.o.day;
  return lines.filter(line=>line.state===u.shortageTab&&orderMatches(line.g,u.shortageSearch))
    .sort((a,b)=>String(amountBy(a)).localeCompare(String(amountBy(b)),'zh-CN',{numeric:true})*(u.descending?-1:1));
}
function shortageView(){
  const u=orderUi,lines=shortageLines();
  const sorts=['金额','单价','数量','配送时间'];
  const toggles=sorts.map(t=>`<button data-od="sort" data-value="${t}" class="${u.sorting===t?'brand':''}">${t}${icon(u.sorting===t?u.descending?'ChevronDown':'ChevronUp':'ArrowUpDown',13)}</button>`).join('');
  return `<div class="od-sort">${toggles}</div>${lines.length?`<section class="od-card od-short">
    <button data-od="fold" class="od-group">${icon('Truck',18)}预计配送时间：— <span>共 ${lines.length} 个商品</span>${icon(u.folded?'ChevronUp':'ChevronDown',15)}</button>
    ${u.folded?'':lines.map(({g,n,o,state})=>`<article class="od-shortItem">
      <div class="od-product">${art(g.id)}<div><b>${g.name}</b> ${pill(state,'sky')}
      <p>代码：${g.code}　规格：${g.spec}</p><p>条码：${g.barcode}</p></div></div>
      <div class="od-totals"><span>要货数量<b>${n}</b></span><span>要货金额<b>${money(g.price*n)}</b></span><span>预分配量<b>—</b></span></div>
      <p>来源订单：${o.id}</p><p>门店补货单：—</p><p>有效日期：—</p>
      <div class="between"><span>在订数量：${n} 件</span><span>在途数量：0 件</span></div></article>`).join('')}
    </section>`:'<div class="od-end">暂无数据</div>'}`;
}
function orderProductRow([g,n]){
  const editable=orderUi.selected.status==='制单';
  const received=orderUi.selected.status==='已收货';
  const fields=categoryReferenceKeys(),m=categoryMetrics(g);
  const avg=fields.includes('14日均销')?`<span>14日均销：${m.avg14}${g.unit}</span>`:'';
  const stock=fields.includes('库存')?`<span>库存：${m.stock}${g.unit}</span>`:'';
  return `<article class="od-item">
    <div class="od-product">${editable?'':art(g.id)}<div class="flex"><div class="between"><b>${g.name}</b><strong>¥${money(g.price*n)}</strong></div>
      <div class="od-facts ${avg||stock?'':'editable'}"><span>规格：${g.spec}</span>${avg||stock&&'<span></span>'}
        <span>条码：${g.barcode}</span>${stock}</div></div></div>
    ${orderStage(orderUi.selected)==='审核'?`<div class="od-totals"><span>要货数量<b>${n} 件</b></span><span>实收数量<b>${received?n+' 件':'—'}</b></span></div>`:''}
    <div class="od-action"><span>¥${money(g.price)} /件</span>${editable?`<div class="od-step"><button data-od="less" data-value="${g.id}" aria-label="减少${g.name}">${icon('Minus',15)}</button><input value="${n}" inputmode="numeric" maxlength="3" data-od-qty="${g.id}" aria-label="${g.name}订货数量"><button data-od="plus" data-value="${g.id}" aria-label="增加${g.name}">${icon('Add',15)}</button></div>`:`<b>${n} 件</b>`}</div>
  </article>`;
}
function orderRouteView(){
  if(page==='outOfStock')return shortageView();
  const u=orderUi,o=u.selected;
  const approved=orderStage(o)==='审核';
  const rows=entries(u.items).filter(([g])=>orderMatches(g,u.detailSearch));
  return `<div class="od-detail">
    ${o.status==='制单'?'':`<div class="od-statebar ${approved?'ok':''}">${icon(approved?'CircleCheck':'Information',18)}${approved?'已审核':o.status}${approved?`<small>${orderDelivery(o)}</small>`:''}</div>`}
    <article class="od-card od-core"><button class="od-line" data-od="expand" aria-expanded="${u.expanded}">
      <b>${icon('Clipboard',17)} ${o.id}</b><span> ${icon(u.expanded?'ChevronUp':'ChevronDown',15)}</span></button>
      ${u.expanded?`<div class="od-fields">${o.status==='制单'?`<p>可用余额：<span>¥${money(cartSample.balances[storeId])}</span></p>`:''}
        <p>收货门店：<span>${stores[storeId]}</span></p>
        <p>订单类型：<span>仓配</span></p>
        <p>${approved?'审核人':'制单人'}：<span>${escapeText(orderMaker(o))} · 2026-${o.day}</span></p>
        ${o.status==='制单'?'':`<p>单据备注：<span>${escapeText(u.memo)||'—'}</span></p>`}
        ${o.status!=='制单'?`<div class="od-action"><span>品项 ${entries(u.items).length}　数量 ${amount(u.items)}</span> <strong>总金额 ¥${money(subtotal(u.items))}</strong></div>`:''}
      </div>`:''}
    </article>
    ${o.status==='制单'?`<button class="od-card od-remark" data-od="remark">单据备注<span>${escapeText(u.memo)||'请填写'} ${icon('Right',14)}</span></button>`:''}
    <article class="od-card"><div class="od-rowhead"><button data-od="boundary" class="od-default">默认排序 ${icon('ChevronDown',15)} ${icon('CircleHelp',15)}</button>
      ${o.status==='制单'?`<button data-od="addItem">${icon('Add',17)} 添加</button>`:''}</div>
      ${rows.map(orderProductRow).join('')||'<div class="od-end">暂无数据</div>'}
    </article>
  </div>`;
}
function orderRouteFooter(){
  if(page==='outOfStock'){
    const rows=shortageLines();
    return `<div class="od-fixed"><strong>¥${money(rows.reduce((v,l)=>v+l.n*l.g.price,0))}</strong>
      <p>条数 ${rows.length}　要货数量 ${rows.reduce((v,l)=>v+l.n,0)}　预分配量 —</p></div>`;
  }
  const u=orderUi;
  if(u.selected.status!=='制单')return '';
  return `<div class="od-fixed"><div class="between"><strong>¥${money(subtotal(u.items))}</strong>
    <button data-od="summary">明细 ${icon('ChevronUp',14)}</button></div>
    <p>体积 ${cartVolume(u.items)}　品项 ${entries(u.items).length}　数量 ${amount(u.items)}</p>
    <div class="od-actions"><button data-od="save">保存</button><button data-od="approve">审核</button></div></div>`;
}

function odClosePanel(){
  document.getElementById('od-layer')?.remove();
}
function odPanel(title,body,className=''){
  odClosePanel();
  const layer=document.createElement('div');
  layer.id='od-layer';
  layer.innerHTML=`<button class="od-mask" aria-label="关闭" data-od="dismiss"></button>
    <section class="od-panel ${className}" role="dialog" aria-label="${title}"><header><b>${title}</b>
    <button data-od="dismiss" aria-label="关闭面板">${icon('Close',20)}</button></header>${body}</section>`;
  $('phone').append(layer);
}
function odOptions(label,values,selected){
  return `<fieldset><legend>${label}</legend>${values.map(v=>`<label><input type="radio" name="${label}" value="${v}" ${v===selected?'checked':''}><span>${v}</span></label>`).join('')}</fieldset>`;
}
function orderFilters(){
  const u=orderUi;
  odPanel('筛选',`<form id="od-filterform">
    ${odOptions('订单类型',['全部','直供','直供非加点','直供加点','仓配','普通仓配','仓配-含越库','仓配-含自动统配','仓配-手动统配','仓配-含缺货订购','仓配-备货','仓配-含代销'],u.type||'全部')}
    <label class="od-author">制单人<input name="制单人" value="${escapeText(u.author)}" placeholder="请输入制单人姓名"></label>
    ${odOptions('时间类型',['制单时间'],'制单时间')}
    ${odOptions('日期范围',['全部','今天','昨日','近7天'],u.period)}
    ${odOptions('配送状态',['全部','待收单','已收单','仓库处理中','装车中','配送中','部分送达','全部送达'],u.delivery)}
    <div class="od-actions"><button type="button" data-od="resetFilter">重置</button><button type="button" data-od="apply">确定</button></div>
    </form>`,'od-filterpanel');
}
function odRefreshList(){
  const input=document.activeElement;
  if(page==='orders'){
    const list=visibleOrders();
    $('od-list').innerHTML=list.map(odCard).join('')+`<p class="od-end">${list.length?'已加载全部':'暂无数据'}</p>`;
    $('buybar').innerHTML=orderAmountBar();
  }else{
    screenArea.innerHTML=orderRouteView();
    $('buybar').innerHTML=orderRouteFooter();
  }
  if(input?.isConnected)input.focus({preventScroll:true});
  screenArea.scrollTop=0;
}
function odQuickChoices(title,actions){
  odPanel(title,actions.map(([name,action,key=''])=>`<button data-od="${action}" data-value="${key}" class="od-option">${name}</button>`).join(''));
}
function odSave(){
  const u=orderUi;
  u.selected.items={...u.items};
  u.selected.remark=u.memo;
}
document.addEventListener('input',e=>{
  const field=e.target.dataset.odInput;
  if(!field)return;
  const key={list:'term',detail:'detailSearch',short:'shortageSearch'}[field];
  orderUi[key]=e.target.value.trim();
  odRefreshList();
});
document.addEventListener('change',e=>{
  const k=e.target.dataset.odQty;
  if(k===undefined)return;
  const n=Number(e.target.value);
  if(!Number.isInteger(n)||n<1||n>999){
    e.target.value=orderUi.items[k];
    tell('请输入有效的订货数量');
    return;
  }
  orderUi.items[k]=n;
  // 保留已按下的保存或审核按钮，避免输入框失焦时重建列表吞掉点击。
  const lineTotal=e.target.closest('.od-item').querySelector('.od-product strong');
  lineTotal.textContent='¥'+money(goods[k].price*n);
  const footer=$('buybar').querySelector('.od-fixed');
  if(footer){
    footer.querySelector('strong').textContent='¥'+money(subtotal(orderUi.items));
    footer.querySelector('p').textContent='体积 '+cartVolume(orderUi.items)+'　品项 '+entries(orderUi.items).length+'　数量 '+amount(orderUi.items);
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.getElementById('od-layer')){
    e.stopImmediatePropagation();odClosePanel();
  }
},true);
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-od]');
  if(!button)return;
  const kind=button.dataset.od, value=button.dataset.value;
  const u=orderUi;
  switch(kind){
    case 'dismiss':odClosePanel();return;
    case 'mode':odQuickChoices('搜索方式',[['商品','searchMode','商品'],['订单','searchMode','订单']]);return;
    case 'searchMode':u.searchBy=value;u.term='';break;
    case 'tab':
      u.tab=value;u.delivery='全部';u.menu=false;delete scrollState.orders;odClosePanel();render(false);return;
    case 'clear-delivery':u.delivery='全部';break;
    case 'filter':orderFilters();return;
    case 'resetFilter':{
      const form=$('od-filterform');
      form.elements['制单人'].value='';
      for(const name of ['订单类型','配送状态'])form.elements[name].value='全部';
      form.elements['日期范围'].value='近7天';return;
    }
    case 'apply':{
      const fields=new FormData($('od-filterform'));
      u.type=fields.get('订单类型')==='全部'?'':fields.get('订单类型');
      u.period=fields.get('日期范围');
      u.author=fields.get('制单人').trim();
      u.delivery=fields.get('配送状态')||'全部';
      odClosePanel();delete scrollState.orders;render(false);return;
    }
    case 'menu':u.menu=!u.menu;break;
    case 'stats':u.menu=false;render();openSchedule();return;
    case 'shortage':u.menu=false;orderLanding(3);return;
    case 'shortTab':u.shortageTab=value;u.folded=false;delete scrollState.outOfStock;render(false);return;
    case 'sort':u.descending=u.sorting!==value||!u.descending;u.sorting=value;break;
    case 'fold':u.folded=!u.folded;break;
    case 'open':openOrder(value);return;
    case 'logistics':prototypeBoundary('查看物流');return;
    case 'merge':prototypeBoundary('多单合并');return;
    case 'more':{
      const actions=u.selected.status==='制单'?[['添加商品','addItem'],['复制单据','boundary'],['清空商品','boundary'],['作废','boundary'],['删除单据','boundary']]:[['复制单据','boundary']];
      odQuickChoices('更多操作',actions);return;
    }
    case 'addItem':odClosePanel();prototypeBoundary('添加商品');return;
    case 'remark':
      openSheet('orderRemark');
      $('xc-note').focus({preventScroll:true});
      return;
    case 'expand':u.expanded=!u.expanded;break;
    case 'plus':case 'less':{
      const n=u.items[value]+(kind==='plus'?1:-1);
      if(n<1||n>999){tell('当前示例支持 1 至 999 件');return}
      u.items[value]=n;break;
    }
    case 'summary':odPanel('明细',`<p>自选商品</p><p>合计金额　¥${money(subtotal(u.items))}</p><p>品项　${entries(u.items).length}　数量　${amount(u.items)} 件</p>`);return;
    case 'save':odSave();tell('保存成功');break;
    case 'approve':odSave();approveOrder(u.selected.id);return;
    case 'shortFilter':case 'lookup':case 'boundary':
      odClosePanel();prototypeBoundary(button.getAttribute('aria-label')||button.textContent.trim()||'筛选');return;
  }
  odClosePanel();render();
});
