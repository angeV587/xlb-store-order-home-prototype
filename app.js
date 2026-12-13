'use strict';

const $ = id => document.getElementById(id);
const screenArea = $('screen');
const modal = $('overlay');
const guide = $('guide');
function icon(name, size=20, stroke=1.7) {
  return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`;
}
function escapeText(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
const money = cents => (cents/100).toFixed(2);
const groups = ['全部商品','新品上市','特价专区','必卖商品','膨化零食','坚果炒货','饮料乳品','饼干糕点','糖巧海苔','常温仓'];
const goods = [
  ['原切薯片 原味 75g','袋',16,5280,6,4,0,4,'热销','近 7 天售出 28 袋'],
  ['每日坚果 混合果仁 25g','袋',30,7680,5,3,0,5,'必卖','距上次订货 9 天'],
  ['鲜榨橙汁 300ml','瓶',15,4970,2,5,1,6,'热销','近 7 天售出 35 瓶'],
  ['黄油曲奇饼干 120g','盒',12,5880,22,3,0,7,'特价','配送特价，每件立减 6 元'],
  ['高钙纯牛奶 250ml','盒',12,3360,42,8,1,6,'必卖','大仓已到货，可重新订购'],
  ['原味海苔脆 32g','袋',20,6480,4,2,0,8,'必卖','近 7 天售出 14 袋'],
  ['黑巧克力威化 86g','盒',12,4680,29,4,0,7,'特价','配送特价，每件立减 4 元'],
  ['草莓果汁软糖 80g','袋',20,4980,16,4,0,8,'新品','新品上市，首批可订'],
  ['茉莉花茶 无糖 500ml','瓶',15,4350,12,6,1,6,'新品','大仓已到货，可重新订购']
].map(([name,unit,pack,price,stock,sales,wh,group,tag,reason],id)=>({
  id,name,unit,pack,price,stock,sales,wh,group,tag,reason,
  code:String(820101+id), barcode:'69000008201'+String(id+11), spec:`1件=${pack}${unit}`
}));
const stores = ['云杉路店','栖霞广场店'];
const warehouseNames = ['常温仓','饮品仓'];
const offerTabs = ['畅销品未订','大仓来货','常购商品'];
const nav = [['home','首页','House'],['category','分类','LayoutGrid'],['task','畅销品未订','Package'],['cart','采购车','ShoppingCart'],['orders','订单','FileText']];
const jobs = [['制单','Clipboard'],['待支付','Wallet'],['待收货','Truck'],['缺货订单','PackageSearch'],['全部订单','ReceiptText']];
const scenarios = ['未达起送','已达起送','已截单'];
function initialStore(store, scene) {
  const entry = (id,status,items,day,extra={}) => ({
    id:'DD'+(store+1)+'206'+id,status,items,day,wh:goods[Object.keys(items)[0]].wh,...extra
  });
  return {
    wh:0, cart:store?{4:2}:{3:2,8:1}, unchecked:[], tasks:store?[0,2]:[0,1,5],
    arrivals:store?[1]:[4,8],
    ordered:scene===2?[0,0]:scene===1?[112,68]:store?[67,51]:[88,64],
    minimum:store?[80,45]:[100,60], cartUpdated:false, taskQty:{}, taskSkip:[], offer:0, category:0, orderTab:4,
    orders:[
      entry('062','制单',{7:2},'12-13 13:20'),
      entry('061','待支付',{3:2},'12-13 11:30'),
      entry('060','待收货',{2:6},'12-12 16:32',{info:'配送中，预计今日 18:30 送达'}),
      entry('059','待收货',{3:4},'12-12 11:40',{info:'仓库处理中，预计明日送达'}),
      entry('058','缺货订单',{6:2},'12-12 09:15',{info:'未生效 · 等待仓库可供'}),
      entry('057','已收货',{3:2,6:2},'12-11 14:39')
    ]
  };
}
function freshDemo(){
  return scenarios.map((_,j)=>stores.map((_,i)=>initialStore(i,j)));
}
let data=freshDemo(), storeId=0, scene=0;
const current=()=>data[scene][storeId];
const stockOf = g => g.stock + storeId*2;
const entries = map => Object.entries(map).filter(([,v])=>v>0).map(([k,v])=>[goods[k],v]);
const subtotal = map => entries(map).reduce((total,[item,n])=>total+item.price*n,0);
const amount = map => entries(map).reduce((total,[,n])=>total+n,0);
const forWarehouse = (map,w) => Object.fromEntries(entries(map).filter(([g])=>g.wh===w).map(([g,n])=>[g.id,n]));
const pickedCart=()=>Object.fromEntries(entries(current().cart).filter(([g])=>!current().unchecked.includes(g.id)).map(([g,n])=>[g.id,n]));
function taskSelections(){
  const s=current();
  return Object.fromEntries(s.tasks.filter(id=>!s.taskSkip.includes(id)).map(id=>[id,s.taskQty[id]||1]));
}
function shipment(wh=current().wh) {
  const s=current(), count=s.ordered[wh], minimum=s.minimum[wh];
  const time=storeId?(wh?'17:30':'18:30'):(wh?'17:00':'18:00');
  const day=scene===2?'12月15日':'12月14日';
  return {name:warehouseNames[wh],count,minimum,day,cut:(scene===2?'明日 ':'今日 ')+time,
    gap:Math.max(0,minimum-count), inCart:amount(forWarehouse(s.cart,wh))};
}
let page='home',sheet=null,query='',stack=[],focusSection='',ticket=101;
let scrollState={};
let toastTimer, spotTimer;
function tell(message) {
  window.clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').classList.add('show');
  toastTimer=window.setTimeout(()=>$('toast').classList.remove('show'),2000);
}
function art(id) {
  return `<span class="productArt" style="--x:${(id%3)*50}%;--y:${Math.floor(id/3)*50}%" role="img" aria-label="${goods[id].name}"></span>`;
}
const badge=n=>n>0?`<span class="count">${n}</span>`:'';
const pill=(text,type='sky')=>`<span class="pill ${type}">${text}</span>`;
const kv=(label,value)=>`<div class="kv"><span>${label}</span><strong>${value}</strong></div>`;
const price=g=>`<span class="price"><small>¥</small>${money(g.price)}<em> /件</em></span>`;
const amountText=cents=>`<span class="price"><small>¥</small>${money(cents)}</span>`;
const arrow=()=>icon('Right',15);
const backBtn=()=>`<button class="back" data-do="back" aria-label="返回">${icon('Back',25,2)}</button>`;
function topbar(title,suffix='') {
  return `<div class="bar">${backBtn()}<h1 class="title">${title}</h1>${suffix||'<span class="filler"></span>'}</div>`;
}
function searchBox(active=false) {
  const selector = active ?
    `<input id="query" type="search" autocomplete="off" placeholder="搜索商品名称、编码或条码" value="${escapeText(query)}" aria-label="搜索商品">` :
    `<button class="fake" data-do="search">搜索商品名称、编码或条码</button>`;
  return `<div class="searchLine" id="find">
    <div class="searchbox">${icon('Search',18)}${selector}</div>
    <button class="scan" data-do="scan" aria-label="扫码订货">${icon('Scan',21,2)}扫码</button>
    ${active?'<button data-do="back" class="cancelSearch">取消</button>':''}
  </div>`;
}
function storeHeader(){
  return `<div class="bar">${backBtn()}<h1>门店订单</h1>
    <button class="store" data-do="store"><span>${stores[storeId]}</span>${icon('ChevronDown',15)}</button>
    <button class="tool" data-do="schedule">${icon('Calendar',18)}配送日历</button>
  </div>${searchBox()}`;
}
function bottomNav(){
  const s=current();
  return nav.map(([id,name,picture])=>`<button class="bottomTab ${id===page?'active':''}" data-do="nav" data-key="${id}" ${page===id?'aria-current="page"':''}>
    <span class="navIcon">${icon(picture,23,1.85)}${badge(id==='task'?s.tasks.length:id==='cart'?entries(s.cart).length:0)}</span>${name}</button>`).join('');
}
function dispatch(){
  const d=shipment();
  const closed=scene===2 && !d.count;
  const state=closed?'closed':d.gap?'open':'reached';
  const title=closed?'今日已截单':d.gap?`还差 <strong>${d.gap}</strong> 件起送`:'已达起送量';
  const rate=Math.min(100,100*d.count/d.minimum);
  return `<section id="dispatch" class="dispatch ${state}">
    <div class="summary">
      <div class="shipHead">
        <button class="warehouse" data-do="warehouse">${d.name}${icon('ChevronDown',15,2)}</button>
        <button class="shipDate" data-do="schedule">${d.day}配送 ${arrow()}</button>
      </div>
      <button class="shipInfo" data-do="schedule">
        <span class="gapText">${title}</span>
        <span class="cutTime">${icon('Clock3',15,2)}${d.cut} 截单</span>
      </button>
    </div>
    <button class="progressInfo" data-do="schedule" aria-label="查看配送进度，已下单 ${d.count} 件，起送量 ${d.minimum} 件">
      <span class="shipFigures"><span>已下单 <b>${d.count}</b> / ${d.minimum} 件</span>
        <span>本仓采购车 <b>${d.inCart}</b> 件</span></span>
      <span class="progress"><span style="width:${rate}%"></span></span>
    </button>
  </section>`;
}
function orderShortcuts(){
  const s=current();
  return `<section class="rail" id="pending">${jobs.map(([title,picture],i)=>{
    const count=s.orders.filter(o=>o.status===title).length;
    return `<button data-do="orderTab" data-key="${i}">
      <span class="quickIcon">${icon(picture,25,1.85)}${badge(count)}</span>${i===0?'待审核':title}</button>`;
  }).join('')}</section>`;
}
function banners(){
  return `<div class="features padded" id="special">
    <button class="feature" data-do="category" data-key="2">
      <b>特价专区</b><small>精选好价 ${arrow()}</small>
    </button>
    <button class="feature" data-do="category" data-key="1">
      <b>新品上市</b><small>近 7 天上新 ${arrow()}</small>
    </button>
  </div>`;
}
function qtyControl(id,mode='cart'){
  const s=current();
  const qty=mode==='task'?s.taskQty[id]||1:s.cart[id]||0;
  const label=goods[id].name;
  if(!qty) return `<button class="addWrap" data-do="increase" data-key="${id}" aria-label="加购${label}"><span class="add">${icon('Add',22,2.3)}</span></button>`;
  return `<div class="qty" data-mode="${mode}">
    <button class="inc" aria-label="减少${label}" data-do="decrease" data-key="${id}" ${mode==='task'&&qty===1?'disabled':''}><span>${icon('Minus',17,2)}</span></button>
    <button class="num" data-do="edit" data-key="${id}" aria-label="修改${label}数量，当前${qty}件">${qty}</button>
    <button class="inc" aria-label="增加${label}" data-do="increase" data-key="${id}"><span>${icon('Add',18,2)}</span></button></div>`;
}
function checker(id,mode,checked){
  return `<button class="check ${checked?'active':''}" data-do="select" data-key="${id}" data-mode="${mode}" role="checkbox" aria-checked="${checked}" aria-label="选择${goods[id].name}">${checked?icon('Check',14,2.3):''}</button>`;
}
function product(id,mode='home'){
  const g=goods[id],s=current(),inCart=mode==='listCart',isTask=mode==='task';
  const isArrival=mode==='home'&&(s.offer===1||page==='arrivals');
  const hint=isArrival?'此前仓缺，现已恢复可订':isTask&&s.cart[id]?`采购车已有 ${s.cart[id]} 件，请核对`:g.spec;
  const tagType={热销:'hot',必卖:'sky',特价:'rose',新品:'mint'}[g.tag];
  return `<article class="goods">
    ${inCart?checker(id,'cart',!s.unchecked.includes(id)):isTask?checker(id,'task',!s.taskSkip.includes(id)):''}
    <button class="pic" data-do="detail" data-key="${id}" aria-label="查看${g.name}">${art(id)}</button>
    <div class="flex">
      <button class="goodTitle" data-do="detail" data-key="${id}">${pill(g.tag,tagType)}${g.name}</button>
      ${inCart?`<div class="meta">${g.spec} · ${g.code}</div>`:`<div class="meta"><span>库存 <b>${stockOf(g)}</b> ${g.unit}</span><span>7日均销 <b>${g.sales}</b> ${g.unit}</span></div>
      <div class="${isArrival||isTask&&s.cart[id]?'reason':'meta'}">${hint}${!isArrival&&!isTask&&mode==='home'&&s.offer===0?`<span class="warn">约可售 ${Math.ceil(stockOf(g)/g.sales)} 天</span>`:''}</div>`}
      <div class="goodFooter">${price(g)}${qtyControl(id,isTask?'task':'cart')}</div>
    </div>
    </article>`;
}
function empty(title,info='',button=''){
  return `<div class="noData">${icon('PackageOpen',38,1.4)}<h3>${title}</h3>${info}${button}</div>`;
}
function homeView(){
  const s=current();
  const ids=[s.tasks,s.arrivals,[4,2,0,1,3,6]][s.offer];
  return `${dispatch()}${orderShortcuts()}${banners()}
    <section class="offerList" id="offers">
    <div class="offerHead"><div class="inline"><h2>补货提醒</h2>${s.offer===0&&s.tasks.length?'<span class="hHint">20:00 截止</span>':''}</div>
      <button class="link gray" data-do="offerMore" ${!ids.length?'hidden':''}>${['去处理','查看全部','全部商品'][s.offer]} ${arrow()}</button></div>
    <div class="filters">${offerTabs.map((name,i)=>`<button data-do="offer" data-key="${i}" aria-pressed="${s.offer===i}" class="${s.offer===i?'active':''}">${name}${i<2?' '+[s.tasks,s.arrivals][i].length:''}</button>`).join('')}</div>
    ${ids.map(id=>product(id)).join('')||empty('当前没有待处理商品','可切换到常购商品继续选品')}
    </section>
    <section class="offerList"><div class="offerHead"><h2>按分类选品</h2><button data-do="category" data-key="0" class="link gray">全部分类 ${arrow()}</button></div>
    <div class="rail" style="margin:0;padding:0 4px 12px">${[4,5,6,7,8].map((n,i)=>`<button data-do="category" data-key="${n}">${art([0,1,2,3,7][i]).replace('style="','style="width:46px;')}${groups[n]}</button>`).join('')}</div></section>`;
}
function categoryView(){
  const cat=current().category;
  const list=goods.filter(g=>cat===0||(cat===9&&g.wh===0)||(cat===1&&g.tag==='新品')||(cat===2&&g.tag==='特价')||(cat===3&&g.tag==='必卖')||g.group===cat);
  return `<div class="category"><div class="menu scrollable">${groups.map((name,i)=>`<button class="${cat===i?'active':''}" data-do="category" data-key="${i}">${name}</button>`).join('')}</div>
    <div class="catalog scrollable">${list.map(g=>product(g.id,'category')).join('')}</div></div>`;
}
function arrivalView(){
  const ids=current().arrivals;
  return '<div class="offerList">'+(ids.map(id=>product(id)).join('')||empty('暂无恢复可订的商品'))+'</div>';
}
function searchResults() {
  const term=query.trim().toLowerCase();
  const ids=goods.filter(g=>[g.name,g.code,g.barcode,groups[g.group]].some(t=>t.toLowerCase().includes(term)));
  return `<section class="offerList"><div class="offerHead"><h2>${term?'搜索结果 · '+ids.length:'全部商品'}</h2></div>
    ${ids.map(g=>product(g.id,'search')).join('')||empty('未找到匹配商品','请检查名称、商品编码或条码','<button class="secondary full" data-do="clearQuery">清空搜索</button>')}</section>`;
}
function taskView() {
  const s=current();
  return `<div class="taskInfo"><b>${s.tasks.length?'待补货 '+s.tasks.length+' 项':'本次任务已处理'}</b><p>${s.tasks.length?'今日 20:00 截止，确认数量后可直接生成门店订单。':'当前门店已无待补货商品。'}</p></div>
    <section class="offerList">${s.tasks.map(id=>product(id,'task')).join('')||empty('暂无待补商品','','<button class="secondary" data-do="nav" data-key="home">返回首页</button>')}</section>`;
}
function cartView(){
  const s=current();
  if(!amount(s.cart))return empty('采购车还是空的','去看看本店需要补哪些商品','<button class="primary" data-do="category" data-key="0">去选品</button>');
  return warehouseNames.map((name,w)=>{
    const lines=entries(forWarehouse(s.cart,w));
    if(!lines.length)return '';
    return `<section class="offerList"><h3 class="cartTitle inline">${icon('Store',18)}${name}</h3>${lines.map(([g])=>product(g.id,'listCart')).join('')}</section>`;
  }).join('')+'<p class="footnote">采购车按实际发货仓分组，已勾选商品进入结算。</p>';
}
function buyBar(){
  const s=current();
  if(['home','category','arrivals','search'].includes(page)&&s.cartUpdated&&amount(s.cart)){
    return `<div class="inline flex">${icon('ShoppingCart',19)} <span class="sub small">${entries(s.cart).length} 项 · ${amount(s.cart)} 件</span> ${amountText(subtotal(s.cart))}</div><button class="primary compact" data-do="nav" data-key="cart">查看采购车</button>`;
  }
  if(page==='checkout')return `<div class="flex">${amountText(subtotal(pickedCart()))}</div><button data-do="saveOrder" class="outline" style="min-height:42px;font-size:14px">保存制单</button><button class="primary" data-do="approveCart">模拟审核</button>`;
  const task=page==='task';
  if(!(task||page==='cart'))return '';
  const chosen=task?taskSelections():pickedCart();
  const total=task?current().tasks.length:entries(current().cart).length;
  if(!total)return '';
  const all=entries(chosen).length===total;
  return `<button class="inline" data-do="selectAll"><span class="check ${all?'active':''}">${all?icon('Check',13,2.5):''}</span>全选</button>
    <div class="flex r">${amountText(subtotal(chosen))}<div class="soft">${entries(chosen).length} 项，${amount(chosen)} 件</div></div>
    <button class="primary" data-do="${task?'confirmTask':'checkout'}" ${!amount(chosen)?'disabled':''}>${task?'生成订单':'结算'}</button>`;
}
function orderLines(items) {
  return entries(items).map(([g,n])=>`<div class="orderLine">${art(g.id)}<div class="flex">${g.name}<div class="soft">¥${money(g.price)}/件 × ${n}</div></div><b>¥${money(g.price*n)}</b></div>`).join('');
}
function checkoutView(){
  const items=pickedCart();
  return `<div class="panel padded checkoutCard">${kv('要货门店',stores[storeId])}${kv('订单类型','普通仓配')}</div>`+
    warehouseNames.map((name,w)=>{
      const parts=forWarehouse(items,w);
      if(!amount(parts))return '';
      return `<section class="panel padded checkoutCard">${kv(name,shipment(w).day+'配送')}${orderLines(parts)}
        <div class="orderFooter">${amount(parts)} 件　小计 ${amountText(subtotal(parts))}</div></section>`;
    }).join('')+'<p class="footnote">演示环境仅模拟仓配制单与审核通过。审核通过后可回首页查看各仓起送进度。</p>';
}
function orderView(){
  const s=current();
  const filtered=s.orders.filter(o=>s.orderTab===4||o.status===jobs[s.orderTab][0]);
  return `<div class="quickbar noBar">${[4,0,1,2,3].map(i=>`<button data-do="orderTab" data-key="${i}" class="${s.orderTab===i?'active':''}">${jobs[i][0]}</button>`).join('')}</div>`+
    (filtered.map(o=>`<section class="order panel padded"><div class="between"><span class="orderTitle">${warehouseNames[o.wh]} · ${o.id}</span>${pill(o.status,o.status==='待支付'?'hot':'sky')}</div>
      <div class="soft">${o.day}　${stores[storeId]}</div>
      <div class="orderLine">${entries(o.items).slice(0,3).map(([g])=>art(g.id)).join('')}<div class="soft r">${amount(o.items)} 件<br>${amountText(subtotal(o.items))}</div></div>
      ${o.info?`<p class="soft" style="margin-bottom:9px">${o.info}</p>`:''}
      <div class="orderFooter"><button class="outline" data-do="order" data-key="${o.id}">查看详情</button></div></section>`).join('')||empty('当前暂无相关订单'));
}

const guideItems = [
  ['Scan','找商品','find','输入品名或条码，也可连续扫码录入数量。'],
  ['Truck','看配送','dispatch','切换发货仓，核对起送差额、截单时间和配送日。'],
  ['Clipboard','处理订单','pending','按待办进入订单列表，缺货商品可追踪原单。'],
  ['Tags','逛专题','special','进入特价或新品专区，直接选品加购。'],
  ['PackageCheck','补畅销品','offers','对照库存和均销补货，也可点「去处理」批量制单。']
];
function contextNote(){
  const s=current();
  if(sheet){
    const notes={
      schedule:['配送安排','按当前仓查看本轮已下单量、起送差额、配送日及下一轮截单。切换仓库时，所有读数一起更新。'],
      store:['门店切换','每家门店单独保存采购车、订单和待处理任务。切回原门店可以接着选品。'],
      warehouse:['发货仓切换','切换的是配送进度卡。商品和订单仍属当前门店，采购车内按实际发货仓分组。'],
      scan:['连续扫码','点任一模拟商品体验识别结果，也可以试扫未识别条码。加购成功后自动回到扫码。'],
      detail:['商品详情','核对商品单位、配送价、库存和动销，点数量可以清空重输。确认后同步采购车，取消时保留原值。'],
      edit:['修改数量','编辑过程中可以清空。确认时按示例整件规格校验，合计金额与生效数量同步更新。'],
      confirmTask:['生成门店订单','按发货仓生成制单状态订单。有效制单会更新任务角标，起送进度按已下单统计更新。'],
      order:['订单详情','从原单核对发货仓、明细和当前状态。待支付与待收货只演示状态和去向。'],
      done:['操作结果','返回首页核对角标和配送进度，或直接查看刚刚生成的订单。'],
      workbench:['工作台入口','本原型聚焦门店订单。可以从这里重新进入订货首页。'],
      remove:['移除商品','确认后同步更新商品列表、采购车金额与品项数。']
    };
    return notes[sheet.type];
  }
  const pages={
    arrivals:['大仓来货','本店上次尝试加购时仓缺的商品，恢复可订后在此显示。已有缺货订单可从首页查看原单。'],
    category:['分类选品','选择分类或专题，点加号放入采购车。切到采购车再回来，可以继续浏览原来的分类。'],
    cart:['采购车',`本店已选 ${entries(pickedCart()).length} 项、${amount(pickedCart())} 件。可勾选、改量后结算，核对按仓拆分的商品。`],
    task:['畅销品未订',`当前门店还有 ${s.tasks.length} 个待补品项。加入采购车后仍保留提醒，示例中有效仓配制单后更新任务。`],
    orders:['门店订单','首页的待审核对应制单状态。也可直接查看待支付、待收货和独立的缺货订单。'],
    checkout:['填写订单','选择保存制单或模拟审核。示例中的有效制单可以完成对应任务，模拟审核通过才会增加仓库配送进度。'],
    search:['搜索商品','试试「薯片」「牛奶」或商品编码 820101。清空搜索可继续找货，退出回到原页面。']
  };
  return pages[page];
}
function renderGuide(){
  const note=contextNote();
  const d=shipment();
  const activeScene=scene===2?2:Number(!d.gap);
  const intro=note?note[1]:'点击说明定位到对应区域，或直接在原型中试用。';
  const hint=scene===2?'本轮已结束，进度切到下一配送日。':d.gap?`${d.name}还差 ${d.gap} 件，采购车内 ${d.inCart} 件尚未计入。`:`${d.name}已达起送，仍可在截单前继续订货。`;
  guide.innerHTML=`<div class="eyebrow">新零帮 APP <span class="dot"></span>交互原型<button class="mobileClose" data-do="guideClose" aria-label="关闭说明">${icon('Close',21)}</button></div>
    <div class="guideHead"><h2>${note?note[0]:'门店订单首页'}</h2><button data-do="reset" class="reset">${icon('RotateCcw',15)}重置演示</button></div>
    <p class="desc">${intro}</p>
    <div class="notes">${guideItems.map(([glyph,name,key,description])=>`<button data-do="spot" data-key="${key}" class="noteButton ${focusSection===key?'selected':''}"><span class="noteIcon">${icon(glyph,19)}</span>
      <span><b>${name}</b><span class="words">${description}</span></span><span class="go">${icon('Right',18)}</span></button>`).join('')}</div>
    <div class="between"><b>配送场景</b>${note?'<button class="link" data-do="nav" data-key="home">返回首页</button>':'<span class="muted small">模拟数据</span>'}</div>
    <div class="scenarios">${scenarios.map((label,i)=>`<button class="${activeScene===i?'active':''}" data-do="scene" data-key="${i}" aria-pressed="${activeScene===i}">${label}</button>`).join('')}</div>
    <div class="guideFooter"><span>${hint}</span></div>`;
  $('mobileGuide').innerHTML=`${icon('Information',14)} 原型说明与场景　·　模拟数据`;
}
function rememberScroll(){
  scrollState[page]={top:screenArea.scrollTop, catalog:document.querySelector('.catalog')?.scrollTop||0,menu:document.querySelector('.menu')?.scrollTop||0};
}
function render(keep=true){
  if(keep)rememberScroll();
  const s=current();
  const positions=scrollState[page]||{};
  const headers={arrivals:'大仓来货',cart:'采购车',task:'畅销品未订',orders:'订单',checkout:'填写订单'};
  const content={arrivals:arrivalView,home:homeView,category:categoryView,cart:cartView,task:taskView,orders:orderView,checkout:checkoutView,search:searchResults};
  $('status').innerHTML=`<b>${scene===2?'18:20':'16:30'}</b><span>${icon('Signal',17,2.8)}${icon('Wifi',17,2.6)}${icon('Battery',22,2)}</span>`;
  $('appbar').innerHTML=page==='home'||page==='category'?storeHeader():page==='search'?searchBox(true):topbar(headers[page]);
  screenArea.dataset.page=page;
  screenArea.innerHTML=content[page]();
  $('tabs').innerHTML=page==='checkout'||page==='search'?'':bottomNav();
  $('buybar').innerHTML=buyBar();
  if(page==='search'){
    $('query').addEventListener('input',e=>{query=e.target.value; screenArea.innerHTML=searchResults();screenArea.scrollTop=0;});
    $('query').addEventListener('keydown',e=>{if(e.key==='Enter') e.target.blur()});
  }
  screenArea.scrollTop=positions.top||0;
  if(page==='category'){
    document.querySelector('.catalog').scrollTop=positions.catalog||0;
    document.querySelector('.menu').scrollTop=positions.menu||0;
  }
  if(page==='orders'){
    const currentButton=document.querySelector('.quickbar .active');
    if(currentButton)currentButton.parentElement.scrollLeft=currentButton.offsetLeft-80;
  }
  renderSheet();
  renderGuide();
}
function openSheet(type,opts={}){
  if(!sheet)lastFocus=document.activeElement;
  sheet={type,...opts};
  renderSheet();
  renderGuide();
}
let lastFocus=null;
function closeSheet(){
  const toScan=sheet?.fromScan;
  sheet=toScan?{type:'scan'}:null;
  renderSheet();
  renderGuide();
  if(!toScan && lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
}
function navigate(next,push=false){
  rememberScroll();
  if(push)stack.push(page);
  else stack=[];
  if(next===page)delete scrollState[next];
  if(next==='home'&&page==='orders')delete scrollState.home;
  if(next==='search')query='';
  page=next;
  sheet=null;
  focusSection='';
  guide.classList.remove('open');
  render(false);
  if(next==='search')$('query').focus();
}
function back(){
  if(guide.classList.contains('open')){guide.classList.remove('open');return}
  if(sheet){closeSheet();return}
  if(page==='home'){openSheet('workbench');return}
  rememberScroll();
  page=stack.pop()||'home';
  render(false);
}
function openGroup(n) {
  const s=current();
  if(s.category!==n){
    s.category=n;
    delete scrollState.category;
  }
  if(page==='category'){
    const oldPos=document.querySelector('.menu').scrollTop;
    screenArea.innerHTML=categoryView();
    document.querySelector('.menu').scrollTop=oldPos;
    return;
  }
  navigate('category');
}
function selectOrderTab(n){
  current().orderTab=n;
  delete scrollState.orders;
  if(page==='orders'){render(false);return}
  navigate('orders');
}
function scheduleBody(){
  const s=current(),d=shipment();
  return `<div class="warehouseTabs">${warehouseNames.map((name,i)=>`<button class="${s.wh===i?'selected':''}" data-do="switchWh" data-key="${i}">${name}</button>`).join('')}</div>
    ${kv('配送日',d.day)}${kv('最晚截单',d.cut)}
    ${kv('本轮已下单',d.count+' 件')}${kv('起送量',d.minimum+' 件')}
    ${kv('起送进度',d.gap?'还差 '+d.gap+' 件':'已达到起送量')}
    ${kv('本仓采购车',d.inCart+' 件')}
    <div class="inset"><p>${scene===2?'今日截单已结束，当前显示下一配送日。':''}采购车中的商品尚未计入已下单量。起送进度按当前门店、发货仓和配送日分别统计。</p></div>
    <div class="fieldTitle">后续配送安排</div>
    ${[1,2].map(n=>kv('12月'+((scene===2?15:14)+n)+'日配送','12月'+((scene===2?14:13)+n)+'日 '+d.cut.slice(-5)+' 截单')).join('')}
    <div class="sheetActions"><button class="secondary" data-do="nav" data-key="cart">查看采购车</button><button class="primary" data-do="warehouseGoods">去选品</button></div>`;
}
function scanBody(){
  return `<div class="inset"><p>${sheet.error?'未识别到商品，请核对条码后重新扫描。':sheet.result||'选择一件商品模拟扫码，录入数量后可以继续扫描。'}</p></div>
    ${[0,1,2].map(id=>`<button class="pickrow scanPanel" data-do="scanMatch" data-key="${id}">${art(id)}<div class="flex"><b>${goods[id].name}</b><small>${goods[id].barcode}</small></div>${arrow()}</button>`).join('')}
    <button class="pickrow" data-do="scanFail"><b>模拟未识别条码</b>${arrow()}</button>
    <div class="sheetActions"><button data-do="close" class="outline">结束扫码</button><button data-do="nav" data-key="cart" class="primary">查看采购车</button></div>`;
}
function numberBlock(){
  return `<div class="formnum"><button data-do="minusDraft" aria-label="数量减一">${icon('Minus')}</button>
    <input inputmode="numeric" id="newQty" aria-label="新数量（件）" type="text" value="${sheet.qty}" maxlength="3">
    <button data-do="plusDraft" aria-label="数量加一">${icon('Add')}</button><span>件</span></div>
    <div class="qtyError" id="qtyError" role="alert"></div>`;
}
function detailBody() {
  const g=goods[sheet.id],s=current();
  const isTask=sheet.mode==='task';
  const inCart=s.cart[g.id]||0;
  const action=sheet.fromScan?'确认并继续扫码':isTask?'确认补货数量':inCart?'确认修改':'加入采购车';
  return `<div class="detailProduct">${art(g.id)}<div class="flex"><h3>${g.name}</h3>${price(g)}<p class="soft">${g.spec} · ${warehouseNames[g.wh]}</p></div></div>
    ${sheet.type==='detail'?`<div class="inset">${kv('商品编码',g.code)}${kv('门店库存',stockOf(g)+g.unit)}${kv('近 7 日均销',g.sales+g.unit)}${kv('在订数量',pendingQty(g.id)+' 件')}${kv('订购基数','1 件')}</div>
      <p class="sub">${s.arrivals.includes(g.id)?'上次加购时仓库缺货，现已恢复可订。':g.reason}</p>`:''}
    <div class="fieldTitle">${sheet.fromScan?'本次加购数量':'订货数量'}${inCart?`<span class="soft">　采购车已有 ${inCart} 件</span>`:''}</div>
    ${numberBlock()}<div class="between"><span class="sub">${sheet.fromScan?'本次加购金额':'商品金额'}</span><span class="price" id="lineAmount">¥${money(g.price*sheet.qty)}</span></div>
    <div class="sheetActions"><button class="outline" data-do="close">取消</button><button class="primary" data-do="saveQty" style="flex:2">${action}</button></div>`;
}
function pendingQty(id) {
  return current().orders.filter(o=>['待收货','缺货订单','审核'].includes(o.status)).reduce((t,o)=>t+(o.items[id]||0),0);
}
function orderBody(){
  const o=current().orders.find(x=>x.id===sheet.id);
  let action='';
  if(o.status==='制单')action='<button class="primary" data-do="approveOrder">模拟审核</button>';
  return `${kv('订单编号',o.id)}${kv('当前状态',o.status)}${kv('发货仓',warehouseNames[o.wh])}
    ${o.info?`<div class="inset"><p>${o.info}</p></div>`:''}
    ${orderLines(o.items)}${kv('订单合计',amountText(subtotal(o.items)))}
    <div class="sheetActions"><button class="outline" data-do="close">返回列表</button>${action}</div>`;
}
function chooseWarehouse(){
  return warehouseNames.map((name,i)=>{
    const d=shipment(i);
    return `<button class="pickrow" data-do="chooseWh" data-key="${i}"><span><b>${name}</b><small>${d.cut} 截单 · ${d.gap?'还差 '+d.gap+' 件':'已达起送'}</small></span>${i===current().wh?icon('Check',20):''}</button>`;
  }).join('');
}
function renderSheet(){
  for(const id of ['appbar','screen','buybar','tabs'])$(id).inert=Boolean(sheet);
  if(!sheet){modal.innerHTML='';return}
  const titles={schedule:'配送日历',store:'选择门店',warehouse:'选择发货仓',scan:'模拟扫码',detail:'商品详情',edit:'修改数量',remove:'移除商品',confirmTask:'生成门店订单',order:'订单详情',done:sheet.title,workbench:'工作台'};
  let content='';
  const s=current();
  switch(sheet.type){
    case 'schedule':content=scheduleBody();break;
    case 'warehouse':content=chooseWarehouse();break;
    case 'store':content=stores.map((name,i)=>`<button class="pickrow" data-do="chooseStore" data-key="${i}"><b>${name}</b>${i===storeId?icon('Check'):''}</button>`).join('');break;
    case 'scan':content=scanBody();break;
    case 'detail':case 'edit':content=detailBody();break;
    case 'order':content=orderBody();break;
    case 'remove':content=`<p>确认从采购车移除「${goods[sheet.id].name}」？</p><div class="sheetActions"><button data-do="close" class="outline">取消</button><button data-do="removeLine" class="primary">确认移除</button></div>`;break;
    case 'workbench':content=`<p class="footnote">当前为门店订单独立演示，点击入口重新进入。</p><button class="pickrow" data-do="nav" data-key="home"><b>门店订单</b>${arrow()}</button>`;break;
    case 'confirmTask':{
      const selected=taskSelections(), overlap=entries(selected).filter(([g])=>s.cart[g.id]);
      content=`${orderLines(selected)}${kv('合计',amountText(subtotal(selected)))}<div class="inset"><p>按仓生成制单状态的门店订单。${overlap.length?`其中 ${overlap.length} 项在采购车中也有记录，生成后请核对采购车，避免重复下单。`:''}</p></div>
        <div class="sheetActions"><button class="outline" data-do="close">返回核对</button><button class="primary" data-do="createTask">确认生成</button></div>`;
      break;
    }
    case 'done':content=`<div class="inset"><p>${sheet.message}</p></div><div class="sheetActions"><button class="secondary" data-do="nav" data-key="home">返回首页</button><button class="primary" data-do="newOrders">查看订单</button></div>`;break;
  }
  modal.innerHTML=`<button class="mask" data-do="close" aria-label="关闭弹层" tabindex="-1"></button><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="sheetHead"><h2 id="sheetTitle">${titles[sheet.type]}</h2><button data-do="close" aria-label="关闭">${icon('Close',22)}</button></div><div class="sheetBody">${content}</div></section>`;
  const number=$('newQty');
  if(number){
    number.addEventListener('focus',()=>number.select());
    number.addEventListener('input',validateNumber);
    number.addEventListener('keydown',e=>{if(e.key==='Enter')saveQty()});
    if(sheet.type==='edit')number.focus({preventScroll:true});
  }
  if(document.activeElement!==number)modal.querySelector('.sheetHead button').focus({preventScroll:true});
}

function validateNumber(){
  const value=$('newQty').value;
  const qty=Number(value);
  const valid=/^[0-9]{1,3}$/.test(value)&&qty>=1&&qty<=999;
  $('qtyError').textContent=valid?'':'请输入 1 至 999 的整件数量';
  $('lineAmount').textContent=valid?'¥'+money(qty*goods[sheet.id].price):'—';
  return valid;
}
function openProduct(id,mode,fromScan=false,edit=false){
  const s=current();
  const qty=fromScan?1:mode==='task'?s.taskQty[id]||1:s.cart[id]||1;
  openSheet(edit?'edit':'detail',{id,qty,mode,fromScan});
}
function changeQty(id,n,mode){
  const s=current();
  if(n>999){tell('演示数量最多 999 件');return}
  if(mode==='task')s.taskQty[id]=Math.max(1,n);
  else if(n<=0){openSheet('remove',{id});return}
  else {
    s.cartUpdated=true;
    s.cart[id]=n;
    s.unchecked=s.unchecked.filter(x=>x!==id);
  }
  render();
  if(mode==='cart' && page==='home'){
    const added = screenArea.querySelector(`[data-do="edit"][data-key="${id}"]`);
    if(added){
      // 首次加购会升起采购车汇总，保持刚操作的步进器可见。
      added.classList.add('updated');
      const rect=added.getBoundingClientRect();
      const below=rect.bottom-screenArea.getBoundingClientRect().bottom;
      if(below>-6)screenArea.scrollTop+=below+12;
    }
  }
}
function saveQty(){
  if(!validateNumber())return;
  const {id,mode,fromScan}=sheet;
  const value=Number($('newQty').value);
  const next=fromScan?(current().cart[id]||0)+value:value;
  if(next>999){$('qtyError').textContent='合计超过演示数量上限，请减少数量';return}
  sheet=fromScan?{type:'scan',result:`已加购 ${goods[id].name} × ${value} 件，可继续扫描。`}:null;
  changeQty(id,next,mode);
  if(!fromScan)tell(mode==='task'?'已更新补货数量':'采购车已更新');
}
function markEffective(items){
  const s=current();
  s.tasks=s.tasks.filter(id=>!items[id]);
  s.arrivals=s.arrivals.filter(id=>!items[id]);
}
function createOrders(task,approved){
  const s=current(),selected=task?taskSelections():pickedCart();
  if(!amount(selected))return;
  const created=[];
  warehouseNames.forEach((name,wh)=>{
    const items=forWarehouse(selected,wh);
    if(!amount(items))return;
    const order={id:'DD'+(storeId+1)+'206'+ticket++,wh,items,status:approved?'审核':'制单',day:scene===2?'12-13 18:20':'12-13 16:30',info:approved?'审核通过 · 等待仓库收单':'待审核'};
    created.push(order);
    if(approved)s.ordered[wh]+=amount(items);
  });
  s.orders.unshift(...created);
  if(!task){
    s.cartUpdated=false;
    for(const [g] of entries(selected))delete s.cart[g.id];
    s.unchecked=entries(s.cart).map(([g])=>g.id);
  }
  markEffective(selected);
  s.orderTab=approved?4:0;
  sheet=null;
  navigate('orders');
  openSheet('done',{title:approved?'模拟审核通过':'已生成门店订单',message:approved?
    `本次 ${created.length} 张订单共 ${amount(selected)} 件，已计入各仓对应配送日的下单量。`:
    `已生成 ${created.length} 张制单状态的订单。可在待审核中继续处理。${task&&entries(selected).some(([g])=>s.cart[g.id])?'采购车中还有同一商品，结算前请复核。':''}`});
}
function approveOrder(){
  const s=current(),o=s.orders.find(item=>item.id===sheet.id);
  if(o?.status!=='制单')return;
  o.status='审核';o.info='审核通过 · 等待仓库收单';
  s.ordered[o.wh]+=amount(o.items);
  markEffective(o.items);
  s.orderTab=4;
  sheet={type:'done',title:'模拟审核通过',message:`${warehouseNames[o.wh]}已下单量增加 ${amount(o.items)} 件，返回首页可查看最新进度。`};
  render();
}
function toggleSelected(id,mode){
  const s=current(),prop=mode==='task'?'taskSkip':'unchecked';
  s[prop]=s[prop].includes(id)?s[prop].filter(k=>k!==id):[...s[prop],id];
  render();
}
function spotlight(key){
  if(page!=='home'||sheet)navigate('home');
  guide.classList.remove('open');
  clearTimeout(spotTimer);
  document.querySelectorAll('.highlight').forEach(el=>el.classList.remove('highlight'));
  focusSection=key;
  renderGuide();
  const region=$(key);
  if(!region)return;
  const y=key==='find'?0:screenArea.scrollTop+region.getBoundingClientRect().top-screenArea.getBoundingClientRect().top-10;
  screenArea.scrollTo({top:Math.max(0,y),behavior:'smooth'});
  region.classList.add('highlight');
  spotTimer=setTimeout(()=>region.classList.remove('highlight'),1850);
}
function resetPage(){
  page='home';
  sheet=null;
  scrollState={};
  query='';
  stack=[];
  focusSection='';
  guide.classList.remove('open');
  render(false);
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-do]');
  if(!button||button.disabled)return;
  const action=button.dataset.do,key=button.dataset.key,id=Number(key);
  const s=current();
  const mode=button.closest('[data-mode]')?.dataset.mode||(page==='task'?'task':'cart');
  switch(action){
    case 'guide':guide.classList.add('open');guide.scrollTop=0;break;
    case 'guideClose':guide.classList.remove('open');break;
    case 'spot':spotlight(key);break;
    case 'scene':scene=id;data[scene][storeId]=initialStore(storeId,scene);resetPage();tell('已载入'+scenarios[id]+'示例');break;
    case 'reset':data=freshDemo();scene=0;storeId=0;ticket=101;resetPage();tell('已还原演示数据');break;
    case 'nav':
      if(key==='orders')s.orderTab=4;
      navigate(key);break;
    case 'back':back();break;
    case 'close':closeSheet();break;
    case 'store':case 'schedule':case 'warehouse':case 'scan':openSheet(action);break;
    case 'chooseStore':
      if(storeId===id){closeSheet();break}
      storeId=id;
      resetPage();
      tell('已切换到'+stores[id]);
      break;
    case 'switchWh':s.wh=id;render();break;
    case 'chooseWh':s.wh=id;sheet=null;render();break;
    case 'warehouseGoods':openGroup(s.wh?6:9);break;
    case 'search':navigate('search',true);break;
    case 'clearQuery':query='';render();$('query').focus();break;
    case 'category':openGroup(id);break;
    case 'scanFail':openSheet('scan',{error:true});break;
    case 'scanMatch':openProduct(id,'cart',true);break;
    case 'offer':{
      const anchor=$('offers').getBoundingClientRect().top;
      s.offer=id;
      render();
      screenArea.scrollTop+=$('offers').getBoundingClientRect().top-anchor;
      break;
    }
    case 'offerMore':if(!s.offer)navigate('task');else if(s.offer===1)navigate('arrivals',true);else openGroup(0);break;
    case 'detail':case 'edit':openProduct(id,mode,false,action==='edit');break;
    case 'plusDraft':case 'minusDraft':{
      const field=$('newQty');
      const n=Number(field.value)||0;
      field.value=Math.min(999,Math.max(1,n+(action==='plusDraft'?1:-1)));
      validateNumber();break;
    }
    case 'saveQty':saveQty();break;
    case 'increase':case 'decrease':{
      const value=mode==='task'?s.taskQty[id]||1:s.cart[id]||0;
      changeQty(id,value+(action==='increase'?1:-1),mode);
      break;
    }
    case 'select':toggleSelected(id,mode);break;
    case 'selectAll':{
      const task=page==='task';
      const prop=task?'taskSkip':'unchecked';
      s[prop]=s[prop].length?[]:task?[...s.tasks]:entries(s.cart).map(([g])=>g.id);
      render();break;
    }
    case 'removeLine':{
      const line=sheet.id;delete s.cart[line];s.unchecked=s.unchecked.filter(k=>k!==line);
      sheet=null;render();tell('已从采购车移除');break;
    }
    case 'checkout':navigate('checkout',true);break;
    case 'saveOrder':createOrders(false,false);break;
    case 'approveCart':createOrders(false,true);break;
    case 'confirmTask':openSheet('confirmTask');break;
    case 'createTask':createOrders(true,false);break;
    case 'approveOrder':approveOrder();break;
    case 'newOrders':sheet=null;render(false);break;
    case 'orderTab':selectOrderTab(id);break;
    case 'order':openSheet('order',{id:key});break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')back();
  if(e.key==='Tab'&&sheet&&!guide.classList.contains('open')){
    const els=modal.querySelectorAll('.sheet button:not([disabled]), .sheet input');
    if(!els.length)return;
    if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els[els.length-1].focus()}
    else if(!e.shiftKey&&document.activeElement===els[els.length-1]){e.preventDefault();els[0].focus()}
  }
});
render(false);
