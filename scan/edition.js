'use strict';
// 扫码版独立入口。沿用原有门店、单据、采购车与任务状态，不影响根路径版本。
(() => {
  const appGuide = renderGuide;
  const stockNote = contextNote;
  const originalTaskRow = taskRow;
  const originalHeader = storeHeader;
  const originalDispatch = dispatch;
  const ordinary = [4,2,0,1,3,6];
  const homeTabs = [['home','首页','House'],['category','分类','LayoutGrid'],['scan','扫码订货','ScanBarcode'],['cart','采购车','ShoppingCart'],['orders','订单','FileText']];
  const scanner = window.storeScanner;

  // 本仓已审核量决定达标。未审核部分至多填到起送线，图例始终显示实际件数。
  dispatch = function(){
    const d=shipment(), pending=d.draft+d.inCart;
    const html=originalDispatch();
    if(d.gap && pending<=d.gap)return html;
    const card=document.createElement('template');
    card.innerHTML=html;
    const root=card.content;
    if(!d.gap){
      root.querySelector('.progressInfo').remove();
      root.querySelector('.gapText').insertAdjacentHTML('afterbegin',icon('CircleCheck',22,2));
    }else{
      root.querySelector('.meterTarget')?.classList.remove('meterTarget');
      root.querySelector('.meterMark')?.remove();
      root.querySelector('.meterDone').style.width=(100*d.count/d.minimum)+'%';
      root.querySelector('.meterPending').style.width=(100*d.gap/d.minimum)+'%';
    }
    return card.innerHTML;
  };
  storeHeader = function(){
    const wrapper=document.createElement('div');
    wrapper.innerHTML=originalHeader();
    wrapper.querySelector('.scan')?.remove();
    return wrapper.innerHTML;
  };
  bottomNav = function(){
    if(page==='task')return '';
    return homeTabs.map(([id,label,artName])=>id==='scan'
      ? `<button class="bottomTab scanLaunch" id="scanLaunch" aria-label="扫码订货" data-do="scan"><span class="scanOrb">${icon(artName,30,2)}</span><span>${label}</span></button>`
      : `<button class="bottomTab ${id===page?'active':''}" data-do="nav" data-key="${id}" ${id===page?'aria-current="page"':''}><span class="navIcon">${icon(artName,23,1.85)}${id==='cart'?badge(entries(current().cart).length):''}</span>${label}</button>`).join('');
  };
  // 同一个任务列表供应首页和批量页，采购车保持原来的独立数量。
  function homeItem(id,kind){
    const g=goods[id], m=categoryMetrics(g);
    const type={热销:'hot',必卖:'sky',特价:'rose',新品:'mint'}[g.tag];
    const pushed=kind==='task';
    const taskAmount=current().taskQty[id]||0;
    return `<article class="goods">
      <button class="pic" data-do="detail" data-key="${id}" aria-label="查看${g.name}">${art(id)}</button>
      <div class="flex">
        <button class="goodTitle" data-do="detail" data-key="${id}">${pill(g.tag,type)}${g.name}</button>
        <div class="meta"><span>库存 <b>${m.stock}</b> ${g.unit}</span><span>14日均销 <b>${m.avg14}</b> ${g.unit}</span></div>
        <div class="meta"><span>${g.spec}</span>${pushed?`<span class="warn">约可售 ${m.days} 天</span>`:''}</div>
        ${pushed&&taskAmount?`<div class="inTask">批量已选 ${taskAmount} 件</div>`:''}
        <div class="goodFooter">${price(g)}${qtyControl(id)}</div>
      </div></article>`;
  }
  taskRow=function(id){
    const row=originalTaskRow(id),n=current().cart[id];
    return !n?row:row.replace('<div class="repl-buy">',`<div class="inTask">采购车已有 ${n} 件</div><div class="repl-buy">`);
  };
  homeView=function(){
    const s=current(), rem=s.taskEnabled?s.tasks:[], have=rem.length>0;
    const push=have?`<section class="offerList priorityGoods" id="offers" aria-label="畅销品未订">
      <div class="offerHead"><div class="inline"><h2>畅销品未订 <strong>${rem.length}</strong></h2><span class="hHint">20:00 截止</span></div>
      <button class="link" data-ed="batch">批量处理 ${arrow()}</button></div>
      ${rem.map(id=>homeItem(id,'task')).join('')}
    </section>`:'';
    return `${dispatch()}${orderShortcuts()}${push}${banners()}
      <section class="offerList" id="otherGoods">
        <div class="offerHead"><h2>常购商品</h2></div>
        ${ordinary.map(id=>homeItem(id,'usual')).join('')}
      </section>
      <section class="offerList"><div class="offerHead"><h2>按分类选品</h2><button data-do="category" data-key="0" class="link gray">全部分类 ${arrow()}</button></div>
       <div class="rail browseGroups">${[4,5,6,7,8].map((n,i)=>`<button data-do="category" data-key="${n}">${art([0,1,2,3,7][i])}${groups[n]}</button>`).join('')}</div></section>`;
  };
  guideItems.splice(0,guideItems.length,
    ['ScanBarcode','扫码订货','scanLaunch',scanner.isPreview()?'先进入取景界面，再选择扫码场景或使用后置摄像头。':'点底部蓝色按钮，直接打开后置摄像头。'],
    ['PackageCheck','首页补货','offers','首页看推送商品，单品加购或点「批量处理」。'],
    ['ClipboardList','商品详情','find','看销售商品和订货规格，确认数量后再添加。'],
    ['Truck','起送进度','dispatch','深蓝是已审核量，浅蓝是制单和采购车合计。']
  );
  contextNote=function(){
    if(scanner.isOpen())return ['扫码订货','识别后会打开商品详情。核对规格和数量，添加后自动回到扫码。'];
    if(!sheet&&page==='product')return ['商品详情',detailState.fromScan?'本次新增量与采购车已有量分开显示。确认添加后继续扫码。':'查看商品、订货规格和库存。规格行和底部数量同步。'];
    if(!sheet&&page==='task')return ['批量处理','勾选商品后生成制单。请留意同一商品在采购车里已有的数量。'];
    return stockNote();
  };
  renderGuide=function(){
    const examples=scanner.demoGuide();
    guide.classList.toggle('scenarioPanel',Boolean(examples));
    if(examples){
      guide.innerHTML=examples;
      $('mobileGuide').innerHTML=icon('ScanBarcode',15)+' 扫码场景 · 仅原型演示';
      return;
    }
    const offered=guideItems.find(a=>a[2]==='offers');
    offered[3]=current().tasks.length?'首页看推送商品，单品加购或点「批量处理」。':'本店的推送商品已处理，可继续查看常购商品。';
    const delivery=shipment();
    const progressNote=guideItems.find(a=>a[2]==='dispatch');
    progressNote[1]=delivery.gap?'起送进度':'已达起送量';
    progressNote[3]=delivery.gap?'深蓝是已审核量，浅蓝是制单和采购车合计。':'点击配送卡查看本仓的配送日下单统计。';
    appGuide();
    const caption=guide.querySelector('.guideFooter span');
    const pending=delivery.draft+delivery.inCart;
    if(!delivery.gap){
      caption.textContent=delivery.name+'已达起送量，'+delivery.cut+' 截单。';
    }else if(pending>=delivery.gap){
      caption.textContent=delivery.name+'已审核 '+delivery.count+' 件，还差 '+delivery.gap+' 件。制单和采购车共 '+pending+' 件，尚未计入起送。';
    }
    if(page==='home'&&!sheet&&!scanner.isOpen()){
      guide.querySelector('.guideHead h2').textContent='门店订单 · 扫码版';
      guide.querySelector('.desc').textContent='首页可查看推送商品，点底部中间的「扫码订货」进入取景页。';
    }
    const extra=document.createElement('div');
    extra.className='editionTools';
    extra.innerHTML=`<a href="./samples.html" target="_blank" rel="noopener">${icon('ScanBarcode',16)} 打开示例条码</a><button data-scan-act="manual">手动输入条码</button><a href="../" target="_blank" rel="noopener">原版首页 ${icon('ArrowUpRight',14)}</a>`;
    guide.append(extra);
    $('mobileGuide').innerHTML=`${icon('Information',14)} 扫码版说明与示例条码　·　模拟数据`;
  };
  const homeSpot=spotlight;
  spotlight=function(key){
    if(key==='scanLaunch'){
      if(!document.getElementById('scanLaunch'))navigate('home');
      guide.classList.remove('open');
      const el=$('scanLaunch');
      el.classList.add('spotScan');
      setTimeout(()=>el.classList.remove('spotScan'),1500);
      return;
    }
    if(key==='find'){
      if(page==='product'){guide.classList.remove('open');screenArea.scrollTop=0;return}
      openProduct(current().tasks[0]??0,'cart');return;
    }
    homeSpot(key==='offers'&&!current().tasks.length?'otherGoods':key);
  };
  function confirmProduct(){
    if(page!=='product'||!detailState)return;
    const {id,qty,fromScan}=detailState,s=current();
    const n=Number(qty);
    if(!Number.isInteger(n)||n<=0){tell('请输入有效的订货数量');return}
    const sum=fromScan?(s.cart[id]||0)+n:n;
    if(sum>999){tell('当前示例最多支持 999 件');return}
    s.cart[id]=sum;
    s.cartUpdated=true;
    s.unchecked=s.unchecked.filter(k=>k!==id);
    back();
    if(fromScan)scanner.resume(id,n);
    else tell('已更新采购车');
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn||btn.disabled)return;
    const kind=btn.dataset.ed, action=btn.dataset.scanAct;
    if(btn.dataset.do==='scan'||action==='manual'){
      e.preventDefault();e.stopImmediatePropagation();
      scanner.open(action);return;
    }
    if(action==='confirmProduct'){e.stopImmediatePropagation();confirmProduct();return}
    if(kind==='batch'){e.stopImmediatePropagation();navigate('task',true)}
  },true);
  render(false);
})();
