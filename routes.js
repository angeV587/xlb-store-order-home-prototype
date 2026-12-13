'use strict';

// 只在原型外标明没有下一级页面依据的入口。
let scopeMessage='';
function prototypeBoundary(label){
  scopeMessage=label+'已保留入口，后续操作待实页核对。';
  renderGuide();
  if(matchMedia('(max-width:700px)').matches){
    $('mobileGuide').textContent=scopeMessage;
    clearTimeout(prototypeBoundary.timer);
    prototypeBoundary.timer=setTimeout(renderGuide,3600);
  }
}
function openItemHistory(){prototypeBoundary('销售/库存信息详情')}
let scheduleDay=14;
let expandedMonth=false, deliveryFolded=false;
function openSchedule(){
  scheduleDay=scene===2?15:14;
  expandedMonth=false;
  deliveryFolded=false;
  delete scrollState.schedule;
  navigate('schedule',true);
}
function scheduleHeader(){
  return `<div class="route-head">${backBtn()}<h1>配送日下单统计</h1></div>`;
}
function scheduleView(){
  const s=current(),d=shipment();
  const due=scene===2?15:14;
  const weekStart=scheduleDay-(scheduleDay%7);
  const days=Array.from({length:expandedMonth?31:7},(_,i)=>i+(expandedMonth?1:weekStart));
  const hasRoute=scheduleDay===due;
  const total=hasRoute?d.count:0;
  const previous=due-1;
  const cal=days.map(day=>day<1||day>31?'<i></i>':`<button class="${day===13?'today':''} ${day===due?'due':''}" data-route="day" data-id="${day}" aria-pressed="${day===scheduleDay}">${day}</button>`).join('');
  const orders=s.orders.filter(o=>o.wh===s.wh&&o.status==='审核'&&o.countedFor===due);
  const itemCount=new Set(orders.flatMap(o=>Object.keys(o.items))).size;
  const items=(hasRoute?orders:[]).map(o=>`<div class="ship-row">
    <button data-route="copy" data-id="${o.id}">${o.id}</button><small>未配送</small>
  </div>`).join('');
  return `<div class="schedule-body">
    <button data-do="store" class="route-store">${icon('Store',18)}${stores[storeId]} ${icon('ChevronDown',14)}</button>
    <section class="route-card">
      <div class="between"><b>2026年12月</b><button class="link" data-route="month">${expandedMonth?'收起日期':'展开日期'}${icon(expandedMonth?'ChevronUp':'ChevronDown',14)}</button></div>
      <div class="route-calendar">${[...'一二三四五六日'].map(n=>`<span>${n}</span>`).join('')}${expandedMonth?'<i></i>':''}${cal}</div>
      <div class="route-legend"><span>配送日</span><span>当前日期</span><span>当前查看</span></div>
    </section>
    <div class="route-wh">${warehouseNames.map((name,i)=>`<button data-route="wh" data-id="${i}" aria-pressed="${i===s.wh}">${name}</button>`).join('')}</div>
    <p>预计配送时间　${hasRoute?`<b>2026-12-${due} 周${due===14?'一':'二'}</b>`:'<b class="warn">当前为非配送日期，无配送数据展示</b>'}</p>
    <p>门店截单时间　<b>${hasRoute?'12-'+previous+' '+d.cut.slice(-5):'—'}</b></p>
    <p class="soft">满足起送量后，截单时间内所下订单会在预计配送时间进行配送</p>
    <section class="route-card"><div class="between"><b>配送日所下订单（${hasRoute?orders.length:0}）</b>${items?'<span class="soft">点击单号可复制</span>':''}</div>
    ${items?`<button class="route-wave" data-route="fold">${icon('Clock3',16)}波次最晚送达　—　共 ${orders.length} 个订单 ${icon(deliveryFolded?'ChevronDown':'ChevronUp',15)}</button>${deliveryFolded?'':items}`:''}</section>
    <section class="route-card"><b>起送量情况</b><div class="route-grid"><span>配送仓</span><span>起送量<br>（件）</span><span>预发总量<br>（件）</span><span>起送相差<br>（件）</span>
      <b>${d.name}</b><b>${hasRoute?d.minimum:'—'}</b><b>${hasRoute?total:'—'}</b><b class="${d.gap?'warn':'good'}">${hasRoute?(d.gap||'可配送'):'—'}</b></div></section>
    <section class="route-card"><b>汇总数据</b><div class="route-counts">${['订货品项','预发品项','实发品项'].map((t,i)=>`<div>${t}<b>${hasRoute&&i!==2?itemCount:0}</b></div>`).join('')}</div></section></div>`;
}

let storeTerm='',storeFilters={};
const sampleShops=[['直','10001','华东一区','南京城区','江苏省南京市','示例一组','云杉路 8 号'],['加','10002','华东二区','南京东区','江苏省南京市','示例二组','栖霞路 12 号']];
const shopFilterNames=['组织部门','业务区域','行政区域','门店分组'];
function openStores(){
  storeTerm='';storeFilters={};
  delete scrollState.shops;
  navigate('shops',true);
}
function shopHeader(){
  return `<div class="route-head">${backBtn()}<h1>选择门店</h1><button data-route="filter" aria-label="门店筛选">${icon('Filter',21)}</button></div>
    <div class="route-finder"><button class="link" data-route="locate">${icon('Store',14)}重新定位</button>
    <div class="searchbox">${icon('Search',17)}<input type="search" id="shopSearch" placeholder="请输入门店名称" aria-label="搜索门店" value="${escapeText(storeTerm)}"></div>
    <div class="shop-filters">${shopFilterNames.map((name,i)=>`<button data-route="shopFilter" data-id="${i}" class="${storeFilters[i]?'brand':''}">${name}${icon('ChevronDown',11)}</button>`).join('')}</div></div>`;
}
function shopView(){
  const ids=sampleShops.map((_,i)=>i).filter(i=>stores[i].includes(storeTerm.trim())&&Object.entries(storeFilters).every(([k,v])=>!v||sampleShops[i][Number(k)+2]===v));
  return `<div class="shop-results"><div class="between soft"><span>筛选条件　${Object.values(storeFilters).filter(Boolean).join('、')||'门店状态 已开业'}</span><button class="link" data-route="clearShop">${icon('Delete',14)}清空</button></div>${ids.map(i=>{
    const x=sampleShops[i];
    return `<button class="shop-result" data-do="chooseStore" data-key="${i}"><span class="check ${i===storeId?'active':''}">${i===storeId?icon('Check',14):''}</span><span class="flex"><b>${pill(x[0],x[0]==='直'?'hot':'mint')}　${x[1]}｜${stores[i]}</b><small>${x[4]}${x[6]}</small></span>${pill('已开业','mint')}</button>`;
  }).join('')||empty('暂无数据')}</div>`;
}
function chooseStore(index){
  const next=stack.at(-1)||'home';
  if(index===storeId){back();return}
  storeId=index;
  scrollState={};query='';sheet=null;
  if(['cart','category','orders','outOfStock','schedule'].includes(next)){
    page=next;stack.pop();
    if(next==='orders'||next==='outOfStock')resetOrderList(next==='orders'?4:3);
    if(next==='orders')current().orderTab=4;
    if(next==='cart')delete current().cartSearch;
    render(false);
  }else resetPage();
}
function successHeader(){
  return `<div class="success-head">${backBtn()}<button data-do="nav" data-key="orders">返回列表</button></div>`;
}
let recentOrders=[];
function successView(){
  const paid=recentOrders.reduce((sum,o)=>sum+subtotal(o.items),0);
  return `<div class="success-body"><h2>${icon('Clock3',22)} 下单成功</h2>
    <p>要货金额 ¥${money(paid)}　预发金额 ¥${money(paid)}</p></div>`;
}
document.addEventListener('input',e=>{
  if(e.target.id==='shopSearch'){
    storeTerm=e.target.value;
    screenArea.innerHTML=shopView();
  }
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-route]');
  if(!b)return;
  const n=Number(b.dataset.id);
  switch(b.dataset.route){
    case 'wh':current().wh=n;break;
    case 'day':scheduleDay=n;break;
    case 'month':expandedMonth=!expandedMonth;break;
    case 'fold':deliveryFolded=!deliveryFolded;break;
    case 'copy':
      try {await navigator.clipboard.writeText(b.dataset.id);tell('复制成功')}catch{tell('请长按单号复制')}
      return;
    case 'locate':prototypeBoundary('重新定位');return;
    case 'filter':prototypeBoundary('门店筛选');return;
    case 'clearShop':storeTerm='';storeFilters={};break;
    case 'shopFilter':{
      const options=[...new Set(sampleShops.map(s=>s[n+2]))];
      openSheet('shopOption',{index:n,options});return;
    }
    case 'setShop':
      storeFilters[sheet.index]=sheet.options[n]||'';
      sheet=null;break;
  }
  render();
});
