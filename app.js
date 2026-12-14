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
  id,name,unit,pack,price,stock,sales,wh,group,tag,reason,shortageEnabled:id===6,
  madeOn:'2026-11-'+String(3+id*2).padStart(2,'0'),
  ratio7:['1.0926','0.8107','0.9281','0.8612','1.1053','0.7831','0.9426','1.0714','0.8267'][id],
  code:String(820101+id), barcode:'69000008201'+String(id+11), spec:`1件=${pack}${unit}`
}));
const stores = ['云杉路店','栖霞广场店'];
const warehouseNames = ['常温仓','冷链仓'];
const offerTabs = ['畅销品未订','大仓来货','常购商品'];
const nav = [['home','首页','House'],['category','分类','LayoutGrid'],['task','畅销品未订','Package'],['cart','采购车','ShoppingCart'],['orders','订单','FileText']];
const jobs = [['制单','Clipboard'],['待支付','Wallet'],['待收货','Truck'],['缺货订购池','PackageSearch'],['全部订单','ReceiptText']];
const scenarios = ['未达起送','已达起送','已截单'];
// 各演示场景对应一个配送日。配送进度与日历使用同一组单据。
const dispatchDay = which => which===2 ? 15 : 14;
function initialStore(store, scene) {
  const entry = (id,status,items,day,extra={}) => ({
    id:'DD'+(store+1)+'206'+id,status,items,day,wh:goods[Object.keys(items)[0]].wh,
    ...(['审核','待收货','已收货'].includes(status)?{reviewer:'示例审核员',reviewedAt:day.slice(0,-2)+String(Number(day.slice(-2))+2).padStart(2,'0')}:{}),...extra
  });
  const ordered=scene===2?[0,0]:scene===1?[112,68]:store?[67,51]:[88,64];
  const warehouseOrders=ordered.map((qty,wh)=>{
    if(!qty)return null;
    const split=Math.floor(qty/2);
    const lines=wh?{4:split,8:qty-split}:{3:split,6:qty-split};
    return entry(wh?'055':'056','审核',lines,wh?'12-13 09:20':'12-13 09:50',{countedFor:dispatchDay(scene)});
  }).filter(Boolean);
  return {
    wh:0, cart:store?{}:{3:1,6:1,8:1}, unchecked:[], taskEnabled:store===0, tasks:store?[]:[0,1,5],
    arrivals:store?[1]:[4,8],
    minimum:store?[80,45]:[100,60], cartUpdated:false, taskQty:{}, offer:store?1:0, category:0, orderTab:4,
    orders:[
      entry('061','待支付',{3:2},scene===2?'12-13 18:10':'12-13 16:20'),
      entry('063','审核',{0:1,1:2,5:1,7:3},'12-13 14:05',{direct:true,supplier:'示例食品供应商',reviewedAt:'12-13 14:12',reviewer:'示例审核员'}),
      entry('062','制单',{7:2},'12-13 13:20',{countedFor:14}),
      ...warehouseOrders,
      entry('060','待收货',{2:6},'12-12 16:32',{info:'配送中，预计今日 18:30 送达'}),
      entry('059','待收货',{3:4},'12-12 11:40',{info:'仓库处理中，预计明日送达'}),
      entry('058','缺货订单',{6:2},'12-12 09:15',{info:'未生效 · 等待仓库可供',reviewedAt:'12-12 09:16',sourceOrderId:'DD'+(store+1)+'206058',allocated:0,onOrder:2,inTransit:0}),
      entry('057','已收货',{3:2,6:2},'12-11 14:39'),
      entry('054','失效',{2:6,4:3},'12-10 00:24',{expired:true})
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
function shipment(wh=current().wh) {
  const s=current(), minimum=s.minimum[wh], due=dispatchDay(scene);
  const forDay=s.orders.filter(o=>!o.direct&&o.wh===wh&&o.countedFor===due);
  const approved=forDay.filter(o=>o.status==='审核');
  const count=approved.reduce((n,o)=>n+amount(o.items),0);
  const draft=forDay.reduce((n,o)=>o.status==='制单'?n+amount(o.items):n,0);
  // 采购车包括本仓未勾选的商品。只有审核单改变已下单量与起送差额。
  const inCart=amount(forWarehouse(s.cart,wh));
  const time=storeId?(wh?'17:30':'18:30'):(wh?'17:00':'18:00');
  return {name:warehouseNames[wh],count,minimum,draft,inCart,approved,due,
    day:`12月${due}日`,cut:(scene===2?'明日 ':'今日 ')+time,gap:Math.max(0,minimum-count)};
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
  return nav.filter(([id])=>id!=='task'||s.taskEnabled).map(([id,name,picture])=>`<button class="bottomTab ${id===page?'active':''}" data-do="nav" data-key="${id}" ${page===id?'aria-current="page"':''}>
    <span class="navIcon">${icon(picture,23,1.85)}${badge(id==='task'?s.tasks.length:id==='cart'?entries(s.cart).length:0)}</span>${name}</button>`).join('');
}
function dispatchMeter(d){
  const pending=d.draft+d.inCart;
  const total=d.count+pending;
  // 量超过起送标准时扩展横轴，保留起送刻度和浅蓝段。
  const scale=Math.max(d.minimum,total,1);
  const percent=n=>(100*n/scale)+'%';
  const overflow=total>d.minimum;
  const alt=`${d.name}起送量 ${d.minimum} 件，已下单（已审核）${d.count} 件。制单 ${d.draft} 件，采购车 ${d.inCart} 件，共 ${pending} 件未计入。${d.gap?'还差 '+d.gap+' 件起送':'已达起送量'}。查看配送日下单统计`;
  return `<button type="button" class="progressInfo" data-do="schedule" aria-label="${alt}">
    <span class="shipFigures">
      <span class="${overflow?'meterTarget':''}">本仓起送量 <b>${d.minimum}</b> 件</span>
      <span class="meterRule">仅计入已审核订单${arrow()}</span>
    </span>
    <span class="progress" aria-hidden="true">
      <span class="meterDone" style="width:${percent(d.count)}"></span>
      <span class="meterPending" style="width:${percent(pending)}"></span>
      ${overflow?`<i class="meterMark" style="left:${percent(d.minimum)}"></i>`:''}
    </span>
    <span class="meterLegend">
      <span class="meterApproved">已审核 <b>${d.count}</b> 件</span>
      <span class="meterWaiting">制单 <b>${d.draft}</b> 件 <span class="meterPlus">+</span> 采购车 <b>${d.inCart}</b> 件</span>
    </span>
  </button>`;
}
function dispatch(){
  const d=shipment();
  const closed=scene===2 && !d.count;
  const state=closed?'closed':d.gap?'open':'reached';
  const title=closed?'今日已截单':d.gap?`还差 <strong>${d.gap}</strong> 件起送`:'已达起送量';
  return `<section id="dispatch" class="dispatch ${state}">
    <div class="summary">
      <div class="shipHead">
        <button class="warehouse" data-do="warehouse">${icon('Store',16,1.9)}${d.name}${icon('ChevronDown',15,2)}</button>
        <button class="shipDate" data-do="schedule">${d.day}配送 ${arrow()}</button>
      </div>
      <button class="shipInfo" data-do="schedule">
        <span class="gapText">${title}</span>
        <span class="cutTime">${icon('Clock3',15,2)}${d.cut.slice(0,-5)}<b>${d.cut.slice(-5)}</b> 截单</span>
      </button>
    </div>
    ${dispatchMeter(d)}
  </section>`;
}
function orderShortcuts(){
  const s=current();
  return `<section class="rail" id="pending">${jobs.map(([title,picture],i)=>{
    const count=s.orders.filter(o=>o.status===(i===3?'缺货订单':title)).length;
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
function qtyControl(id){
  const s=current();
  const qty=s.cart[id]||0;
  const label=goods[id].name;
  if(!qty) return `<button class="addWrap" data-do="increase" data-key="${id}" aria-label="加购${label}"><span class="add">${icon('Add',22,2.3)}</span></button>`;
  return `<div class="qty" data-mode="cart">
    <button class="inc" aria-label="减少${label}" data-do="decrease" data-key="${id}"><span>${icon('Minus',17,2)}</span></button>
    <input class="num" data-quantity="${id}" aria-label="修改${label}数量，当前${qty}件" inputmode="numeric" value="${qty}">
    <button class="inc" aria-label="增加${label}" data-do="increase" data-key="${id}"><span>${icon('Add',18,2)}</span></button></div>`;
}
function product(id) {
  const g=goods[id], s=current();
  const arrival=s.offer===1 || page==='arrivals';
  const tagType={热销:'hot',必卖:'sky',特价:'rose',新品:'mint'}[g.tag];
  const hint=arrival?'此前仓缺，现已恢复可订':g.spec;
  const days=s.offer===0&&!arrival?`<span class="warn">约可售 ${categoryMetrics(g).days} 天</span>`:'';
  return `<article class="goods">
    <button class="pic" data-do="detail" data-key="${id}" aria-label="查看${g.name}">${art(id)}</button>
    <div class="flex">
      <button class="goodTitle" data-do="detail" data-key="${id}">${pill(g.tag,tagType)}${g.name}</button>
      <div class="meta"><span>库存 <b>${stockOf(g)}</b> ${g.unit}</span><span>7日均销 <b>${g.sales}</b> ${g.unit}</span></div>
      <div class="${arrival?'reason':'meta'}">${hint}${days}</div>
      <div class="goodFooter">${price(g)}${qtyControl(id)}</div>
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
    <div class="filters">${offerTabs.map((name,i)=>!i&&!s.taskEnabled?'':`<button data-do="offer" data-key="${i}" aria-pressed="${s.offer===i}" class="${s.offer===i?'active':''}">${name}${i<2?' '+[s.tasks,s.arrivals][i].length:''}</button>`).join('')}</div>
    ${ids.map(id=>product(id)).join('')||empty('当前没有待处理商品','可切换到常购商品继续选品')}
    </section>
    <section class="offerList"><div class="offerHead"><h2>按分类选品</h2><button data-do="category" data-key="0" class="link gray">全部分类 ${arrow()}</button></div>
    <div class="rail" style="margin:0;padding:0 4px 12px">${[4,5,6,7,8].map((n,i)=>`<button data-do="category" data-key="${n}">${art([0,1,2,3,7][i]).replace('style="','style="width:46px;')}${groups[n]}</button>`).join('')}</div></section>`;
}
function arrivalView(){
  const ids=current().arrivals;
  return '<div class="offerList">'+(ids.map(id=>product(id)).join('')||empty('暂无恢复可订的商品'))+'</div>';
}
function buyBar(){
  const s=current();
  if(['home','arrivals'].includes(page)&&s.cartUpdated&&amount(s.cart)){
    return `<div class="inline flex">${icon('ShoppingCart',19)} <span class="sub small">${entries(s.cart).length} 项 · ${amount(s.cart)} 件</span> ${amountText(subtotal(s.cart))}</div><button class="primary compact" data-do="nav" data-key="cart">查看采购车</button>`;
  }
  const footer={cart:cartFooter,checkout:checkoutFooter,task:taskFooter,product:detailFooter,
    orders:orderAmountBar,orderDetail:orderRouteFooter,outOfStock:orderRouteFooter};
  return footer[page]?.()||'';
}

const guideItems = [
  ['Scan','找商品','find','输入品名或条码，也可模拟连续扫码录入数量。'],
  ['Truck','看起送进度','dispatch','深蓝是已审核量，浅蓝是制单和采购车合计。点进度条看配送统计。'],
  ['Clipboard','处理订单','pending','按待办进入订单列表，缺货商品可查看来源单号。'],
  ['Tags','逛专题','special','进入特价或新品专区，直接选品加购。'],
  ['PackageCheck','补畅销品','offers','对照库存和均销补货，也可点「去处理」批量制单。']
];
function contextNote(){
  const s=current();
  const bySheet={
    warehouse:['选择发货仓','切换后，首页按该仓展示下单统计。'],
    scan:['扫码演示','这里用样例条码演示录入，真实相机与扫码结果页待核。'],
    remove:['删除商品','确认后同步采购车数量和已选金额。'],
    cartClear:['清除商品','按所选发货仓清除商品，其他发货仓的商品仍在采购车。'],
    cartLines:['商品清单','查看该发货仓的已选商品、数量和金额。'],
    cartTotal:['金额明细','按已勾选商品核对金额、数量和体积。'],
    orderRemark:['单据备注','填写后点确定回到制单详情，保存后可在订单列表查看。'],
    cartRemark:['备注','备注按发货仓保存，返回填写订单时回显。'],
    shopOption:['选择门店','按筛选条件缩小当前可选门店范围。']
  };
  if(sheet)return bySheet[sheet.type];
  const notes={
    category:['分类选品','横向选分类，左侧选分组。上滑商品列表收起顶部分类图。「参考」最多选 6 项，「过滤」可组合查询。'],
    cart:['采购车',s.cartSearch!==undefined?'输入商品名称、代码或条码查询采购车，点左上角返回。':!amount(s.cart)?'当前采购车为空，点「去采购」进入分类选品。':`当前勾选 ${entries(pickedCart()).length} 项、${amount(pickedCart())} 件。点仓名可整组选择，结算时按发货仓拆分。`],
    task:['畅销品未订','试点门店的「缺品补单」在此沿用新名称。按分类选品，勾选带入 1 件，修改数量后可生成订单。'],
    orders:['门店订单','可按商品或订单号搜索。门店下方进入缺货订购池，右侧「统计」查看配送日下单情况。'],
    checkout:['填写订单','核对收货门店、分仓清单和备注。保存、审核均使用本地模拟数据。'],
    orderDetail:['订单详情','按单据状态显示信息。制单时可改量并保存，审核通过进入下单成功页。'],
    outOfStock:['缺货订购池','按状态和时间查询，查看要货量和预分配量。演示商品在「未生效」中。'],
    product:['商品详情','查看规格、销售和库存、订购属性及基本信息，底部修改数量并确认。'],
    schedule:['配送日下单统计','按仓和配送日查看起送量与下单情况。日期可展开到整月，示例仅提供本轮排程。'],
    shops:['选择门店','云杉路店有补货任务，采购车内已放入示例商品。栖霞广场店未启用任务，初始采购车为空。'],
    success:['下单成功','此处仅演示审核通过的结果，点击返回列表查看对应单据。'],
    arrivals:['大仓来货','展示之前加购遇到仓缺、现已恢复可订的示例商品。'],
    search:['搜索商品','输入商品名称、编码或条码，选择联想词或点搜索。本次样例覆盖仓配商品。']
  };
  return notes[page];
}
function renderGuide(){
  const note=contextNote();
  const d=shipment();
  const activeScene=scene===2?2:Number(!d.gap);
  const intro=note?note[1]:current().taskEnabled?'点击说明定位到对应区域。切换门店可查看空采购车。':'本店演示未启用补货任务的情况。切回云杉路店可查看畅销品未订。';
  const pending=d.draft+d.inCart;
  const hint=(scene===2?'下一配送日 · ':'')+
    `${d.name}已审核 ${d.count} 件，${d.gap?'还差 '+d.gap+' 件起送':'已达起送量'}。`+
    (pending?`浅蓝 ${pending} 件未计入。`:'')+
    (pending+d.count>d.minimum?'竖线表示起送量。':'');
  guide.innerHTML=`<div class="eyebrow">新零帮 APP <span class="dot"></span>交互原型<button class="mobileClose" data-do="guideClose" aria-label="关闭说明">${icon('Close',21)}</button></div>
    <div class="guideHead"><h2>${note?note[0]:'门店订单首页'}</h2><button data-do="reset" class="reset">${icon('RotateCcw',15)}重置演示</button></div>
    <p class="desc">${intro}</p>${scopeMessage?`<p class="scope-note" role="status">${escapeText(scopeMessage)}</p>`:''}
    <div class="notes">${guideItems.filter(x=>current().taskEnabled||x[2]!=='offers').map(([glyph,name,key,description])=>`<button data-do="spot" data-key="${key}" class="noteButton ${focusSection===key?'selected':''}"><span class="noteIcon">${icon(glyph,19)}</span>
      <span><b>${name}</b><span class="words">${description}</span></span><span class="go">${icon('Right',18)}</span></button>`).join('')}</div>
    <div class="between"><b>配送场景</b>${note?'<button class="link" data-do="nav" data-key="home">返回首页</button>':'<span class="muted small">模拟数据</span>'}</div>
    <div class="scenarios">${scenarios.map((label,i)=>`<button class="${activeScene===i?'active':''}" data-do="scene" data-key="${i}" aria-pressed="${activeScene===i}">${label}</button>`).join('')}</div>
    <div class="guideFooter"><span>${hint}</span></div>`;
  $('mobileGuide').innerHTML=`${icon('Information',14)} 原型说明与场景　·　模拟数据`;
}
function rememberScroll(){
  scrollState[page]={
    taskTop:document.querySelector('.repl-content')?.scrollTop||0,
    taskSide:document.querySelector('.repl-side')?.scrollTop||0,
    taskRail:document.querySelector('.repl-top')?.scrollLeft||0,
    top:screenArea.scrollTop, catalog:document.querySelector('.catalog')?.scrollTop||0,menu:document.querySelector('.menu')?.scrollTop||0};
}
function render(keep=true){
  if(keep)rememberScroll();
  const s=current();
  const positions=scrollState[page]||{};
  const headers={
    home:storeHeader,category:categoryHeader,task:taskHeader,cart:cartHeader,checkout:checkoutHeader,
    orders:orderBar,search:categorySearchHeader,outOfStock:orderRouteHeader,orderDetail:orderRouteHeader,
    product:detailHeader,schedule:scheduleHeader,shops:shopHeader,success:successHeader,arrivals:()=>topbar('大仓来货')
  };
  const content={
    home:homeView,category:categoryView,task:taskView,cart:cartView,checkout:checkoutView,
    orders:ordersScreen,search:searchResults,outOfStock:orderRouteView,orderDetail:orderRouteView,
    product:detailView,schedule:scheduleView,shops:shopView,success:successView,arrivals:arrivalView
  };
  $('phone').dataset.page=page;
  $('status').innerHTML=`<b>${scene===2?'18:20':'16:30'}</b><span>${icon('Signal',17,2.8)}${icon('Wifi',17,2.6)}${icon('Battery',22,2)}</span>`;
  $('appbar').innerHTML=headers[page]();
  screenArea.dataset.page=page;
  screenArea.innerHTML=content[page]();
  $('tabs').innerHTML=nav.some(([key])=>key===page)&&!(page==='cart'&&s.cartSearch!==undefined)?bottomNav():'';
  $('buybar').innerHTML=buyBar();
  screenArea.scrollTop=positions.top||0;
  if(page==='task'){
    const list=document.querySelector('.repl-content');
    if(list){
      list.scrollTop=positions.taskTop||0;
      document.querySelector('.repl-side').scrollTop=positions.taskSide||0;
      document.querySelector('.repl-top').scrollLeft=positions.taskRail||0;
    }
  }
  if(page==='category'){
    document.querySelector('.catalog').scrollTop=positions.catalog||0;
    document.querySelector('.menu').scrollTop=positions.menu||0;
  }
  categoryAfterRender();
  renderSheet();
  renderGuide();
}
function openSheet(type,opts={}){
  scopeMessage='';
  if(!sheet)lastFocus=document.activeElement;
  sheet={type,...opts};
  renderSheet();
  renderGuide();
}
let lastFocus=null;
function closeSheet(){
  sheet=null;
  renderSheet();
  renderGuide();
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
}
function clearTransientUI(){
  scopeMessage='';
  odClosePanel();
  closeCatLayer();
  clearTimeout(toastTimer);
  $('toast').classList.remove('show');
}
function navigate(next,push=false){
  clearTransientUI();
  rememberScroll();
  if(push)stack.push(page);
  else stack=[];
  if(next===page)delete scrollState[next];
  if(next==='cart'&&stack.at(-1)==='search')delete current().cartSearch;
  if(next==='home'&&page==='orders')delete scrollState.home;
  if(next==='search'){query='';categoryStartSearch()}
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
  if(page==='home'){prototypeBoundary('工作台');return}
  if(page==='cart'&&current().cartSearch!==undefined){delete current().cartSearch;render();return}
  clearTransientUI();
  rememberScroll();
  page=stack.pop()||'home';
  render(false);
}
function scanBody(){
  return `<div class="inset"><p>${sheet.error?'未识别到商品，请核对条码后重新扫描。':sheet.result||'选择一件商品模拟扫码，录入数量后可以继续扫描。'}</p></div>
    ${[0,1,2].map(id=>`<button class="pickrow scanPanel" data-do="scanMatch" data-key="${id}">${art(id)}<div class="flex"><b>${goods[id].name}</b><small>${goods[id].barcode}</small></div>${arrow()}</button>`).join('')}
    <button class="pickrow" data-do="scanFail"><b>模拟未识别条码</b>${arrow()}</button>
    <div class="sheetActions"><button data-do="close" class="outline">结束扫码</button><button data-do="nav" data-key="cart" class="primary">查看采购车</button></div>`;
}
function pendingQty(id) {
  return current().orders.filter(o=>!o.direct&&['待收货','审核'].includes(o.status)).reduce((t,o)=>t+(o.items[id]||0),0);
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
  const title=cartSheetTitle(sheet.type)||{
    warehouse:'选择发货仓',scan:'模拟扫码',remove:'确认删除商品？',shopOption:shopFilterNames[sheet.index]
  }[sheet.type];
  let content;
  switch(sheet.type){
    case 'warehouse':content=chooseWarehouse();break;
    case 'scan':content=scanBody();break;
    case 'shopOption':
      content=[...sheet.options,'全部'].map((v,i)=>`<button class="pickrow" data-route="setShop" data-id="${i}">${v}</button>`).join('');
      break;
    default:content=cartSheetBody(sheet.type);
  }
  modal.innerHTML=`<button class="mask" data-do="close" aria-label="关闭弹层" tabindex="-1"></button><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="sheetHead"><h2 id="sheetTitle">${title}</h2><button data-do="close" aria-label="关闭">${icon('Close',22)}</button></div><div class="sheetBody">${content}</div></section>`;
  Array.from(modal.querySelectorAll('.sheet button')).find(b=>b.offsetWidth)?.focus({preventScroll:true});
}
function changeQty(id,n,mode){
  const s=current();
  if(n>999){tell('演示数量最多 999 件');return}
  if(n<=0){
    if(page==='category'||page==='search'){
      const s=current();
      delete s.cart[id];
      s.unchecked=s.unchecked.filter(k=>k!==id);
      render();return;
    }
    openSheet('remove',{id});return;
  }
  else {
    s.cartUpdated=true;
    s.cart[id]=n;
    s.unchecked=s.unchecked.filter(x=>x!==id);
  }
  render();
  if(mode==='cart' && page==='home'){
    const added = screenArea.querySelector(`[data-quantity="${id}"]`);
    if(added){
      // 首次加购会升起采购车汇总，保持刚操作的步进器可见。
      added.classList.add('updated');
      const rect=added.getBoundingClientRect();
      const below=rect.bottom-screenArea.getBoundingClientRect().bottom;
      if(below>-6)screenArea.scrollTop+=below+12;
    }
  }
}
function markEffective(items){
  const s=current();
  s.tasks=s.tasks.filter(id=>!items[id]);
  s.arrivals=s.arrivals.filter(id=>!items[id]);
}
function createOrders(task,approved){
  const s=current(), selected=task?taskSelections():pickedCart();
  if(!amount(selected))return;
  const created=[];
  warehouseNames.forEach((name,wh)=>{
    const items=forWarehouse(selected,wh);
    if(!amount(items))return;
    const order={
      id:'DD'+(storeId+1)+'206'+ticket++,wh,items,status:approved?'审核':'制单',countedFor:dispatchDay(scene),
      day:scene===2?'12-13 18:20':'12-13 16:30',
      remark:task?'':s.cartNotes?.[wh]||'',
      info:approved?'审核通过 · 等待仓库收单':'待审核'
    };
    created.push(order);
    if(!task)delete s.cartNotes?.[wh];
    if(approved){
      order.reviewer='示例审核员';order.reviewedAt=order.day;
    }
  });
  s.orders.unshift(...created);
  if(!task){
    s.cartUpdated=false;
    for(const [g] of entries(selected))delete s.cart[g.id];
    s.unchecked=entries(s.cart).map(([g])=>g.id);
    delete s.cartSearch;
  }
  markEffective(selected);
  sheet=null;
  if(approved){
    showSuccess(created);
  }else if(task&&created.length===1){
    resetOrderList(4);
    s.orderTab=4;
    openOrder(created[0].id);
    tell('保存成功');
  }else{
    orderLanding(4);
    tell('保存成功');
  }
}
function showSuccess(orders){
  recentOrders=orders;
  current().orderTab=4;
  resetOrderList(4);
  navigate('success');
  stack=['orders'];
  tell('审核成功');
}
function approveOrder(id){
  const s=current(),o=s.orders.find(item=>item.id===id);
  if(o?.status!=='制单')return;
  o.status='审核';
  o.reviewer='示例审核员';o.reviewedAt=scene===2?'12-13 18:20':'12-13 16:30';
  o.info='审核通过 · 等待仓库收单';
  o.countedFor=dispatchDay(scene);
  markEffective(o.items);
  showSuccess([o]);
}
function toggleSelected(id,mode){
  const s=current(),prop='unchecked';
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
  clearTransientUI();
  page='home';
  sheet=null;
  scrollState={};
  query='';
  stack=[];
  focusSection='';
  guide.classList.remove('open');
  render(false);
}
document.addEventListener('focusin',e=>{
  if(e.target.matches('[data-quantity]'))e.target.select();
});
document.addEventListener('keydown',e=>{
  if(e.target.matches('[data-quantity]')&&e.key==='Enter')e.target.blur();
});
document.addEventListener('change',e=>{
  const field=e.target;
  if(!field.matches('[data-quantity]'))return;
  const id=Number(field.dataset.quantity);
  const previous=current().cart[id]||0;
  const value=field.value.trim();
  if(!/^[0-9]{1,3}$/.test(value)){
    field.value=previous;
    tell('请输入有效的整件数量');
    return;
  }
  const n=Number(value);
  if(!n){
    field.value=previous;
    changeQty(id,0,'cart');
    return;
  }
  current().cart[id]=n;
  current().cartUpdated=true;
  current().unchecked=current().unchecked.filter(k=>k!==id);
  // 失焦后保留当前指针按下的按钮，点击完成再刷新页面。
  const currentPage=page;
  setTimeout(()=>{if(page===currentPage && field.isConnected && !sheet)render()},120);
});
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
      if(key==='orders'){
        if(page==='orders')return;
        if(stack.at(-1)==='orders')back();
        else orderLanding(4);
        break;
      }
      navigate(key);break;
    case 'back':back();break;
    case 'close':closeSheet();break;
    case 'store':openStores();break;
    case 'schedule':openSchedule();break;
    case 'warehouse':case 'scan':openSheet(action);break;
    case 'chooseStore':chooseStore(id);break;
    case 'chooseWh':s.wh=id;sheet=null;render();break;
    case 'search':navigate('search',true);break;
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
    case 'detail':openProduct(id,mode);break;
    case 'increase':case 'decrease':{
      const value=s.cart[id]||0;
      changeQty(id,value+(action==='increase'?1:-1),mode);
      break;
    }
    case 'select':toggleSelected(id,mode);break;
    case 'selectAll':
      s.unchecked=s.unchecked.length?[]:entries(s.cart).map(([g])=>g.id);
      render();break;
    case 'removeLine':{
      const line=sheet.id;
      const wh=goods[line].wh;
      delete s.cart[line];
      if(!amount(forWarehouse(s.cart,wh)))delete s.cartNotes?.[wh];
      s.unchecked=s.unchecked.filter(k=>k!==line);
      sheet=null;render();tell('已从采购车移除');break;
    }
    case 'checkout':navigate('checkout',true);break;
    case 'saveOrder':createOrders(false,false);break;
    case 'approveCart':createOrders(false,true);break;
    case 'createTask':createOrders(true,false);break;
    case 'orderTab':orderLanding(id);break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented)return;
  if(e.key==='Escape')back();
  if(e.key==='Tab'&&sheet&&!guide.classList.contains('open')){
    const els=Array.from(modal.querySelectorAll('.sheet button:not([disabled]), .sheet input, .sheet textarea')).filter(el=>el.offsetWidth);
    if(!els.length)return;
    if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els[els.length-1].focus()}
    else if(!e.shiftKey&&document.activeElement===els[els.length-1]){e.preventDefault();els[0].focus()}
  }
});
render(false);
