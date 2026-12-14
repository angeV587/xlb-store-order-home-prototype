'use strict';

// 扫码版本沿用门店订单的商品、购物车与单据，不另存第二套数量。
(() => {
  const tabs = [['basic','商品信息'],['stock','库存信息'],['price','价格信息'],['sales','销售分析']];
  const shortCodes = ['YQSP','MRJG','XZCZ','HYQQ','GGNCN','YWHTC','HQKLWH','CMGZRT','MLHC'];
  const productInfo = () => goods[detailState.id];
  const inCart = () => current().cart[detailState.id] || 0;
  const buttonName = () => detailState.fromScan ? '添加并继续扫' : inCart() ? '确认修改' : '添加';
  const row = (k,v) => `<div class="sd-field"><dt>${k}</dt><dd>${v}</dd></div>`;
  const splitPrice = (cents,unit) => `<strong>¥${money(cents)}</strong><small> /${unit}</small>`;
  const count = (n,unit) => `<b>${n}</b><small> ${unit}</small>`;
  const productOrders = g => current().orders.filter(o=>o.items[g.id]>0 && ['审核','待收货','已收货'].includes(o.status));
  const ongoing = g => productOrders(g).filter(o=>!o.direct&&o.status!=='已收货');
  const onWay = g => ongoing(g).filter(o=>o.status==='待收货'&&o.info?.startsWith('配送中'));
  function recordList(g,rows){
    return rows.map(o=>`<div class="sd-record">
      <span>${escapeText(o.id)}<small>${o.direct?'直供':'仓配'} · ${o.status} · ${escapeText(o.day)}</small></span>
      <b>${o.items[g.id]} 件</b></div>`).join('') || '<p class="sd-none">暂无相关单据</p>';
  }
  function controls(where){
    const {qty,fromScan} = detailState;
    const key = fromScan?'本次新增数量':'订货数量';
    return `<div class="sd-actions">
      <div class="sd-step">
        <button type="button" data-sd="less" aria-label="${where}减少一件" ${qty<=1?'disabled':''}>${icon('Minus',15,2)}</button>
        <input type="text" autocomplete="off" inputmode="numeric" enterkeyhint="done" data-sd-qty aria-label="${where}${key}（件）" value="${qty}">
        <button type="button" data-sd="more" aria-label="${where}增加一件" ${qty>=(999-(fromScan?inCart():0))?'disabled':''}>${icon('Add',16,2)}</button>
      </div>
      <button type="button" data-scan-act="confirmProduct" class="sd-confirm" ${!qty || qty+(fromScan?inCart():0)>999?'disabled':''}>${buttonName()}</button>
    </div>`;
  }
  function basketLine(){
    const {qty,fromScan}=detailState;
    const n=inCart();
    const v=qty+(fromScan?n:0);
    if(!qty || v>999)return v>999?'合计超过演示范围，请调整数量':'请输入 1 至 999 的整件数量';
    return fromScan ? `已在车 ${n} 件　<span>本次新增 ${qty} 件</span>　合计 ${v} 件`
      : n ? `已在车 ${n} 件　<span>调整为 ${qty} 件</span>` : `订货数量 <span>${qty} 件</span>`;
  }
  function salesProduct(g,m){
    const codes=cartCodes(g);
    const more=codes.length>1?`<details class="sd-extra"><summary>更多条码（${codes.length-1}）${icon('ChevronDown',12)}</summary>${codes.slice(1).map(c=>`<div>${escapeText(c)}</div>`).join('')}</details>`:'';
    return `<section class="sd-panel" id="sd-basic">
      <div class="sd-title"><h2>销售商品信息</h2><span class="sd-tag">标准商品</span></div>
      <div class="sd-summary">${art(g.id)}<div><h3>${escapeText(g.name)}</h3>
        <p>${escapeText(groups[g.group])} · ${warehouseNames[g.wh]}</p>
        <div class="sd-price">零售价　${splitPrice(retailSample[g.id],g.unit)}</div>
      </div></div>
      <dl class="sd-pair">${row('商品代码',g.code)}${row('保质期',m.shelfLife+' 天')}</dl>
      <dl>${row('商品条码',escapeText(codes[0])+more)}</dl>
      <details class="sd-basic-extra"><summary>更多基本信息 ${icon('ChevronDown',14)}</summary>
        <dl>${row('速记码',shortCodes[g.id]||'—')}${row('基本单位',g.unit)}${row('配送单位','件')}${row('换算率',g.pack)}${row('成本核算方式','移动加权平均')}</dl>
      </details>
    </section>`;
  }
  function specBlock(g){
    return `<section class="sd-panel">
      <div class="sd-title"><h2>订货规格</h2><span>共 1 个</span></div>
      <div class="sd-spec"><div><h3>${escapeText(g.name)}</h3><p>${g.spec}</p></div><div class="sd-price">${splitPrice(g.price,'件')}</div></div>
      <div class="sd-quantity"><span>${detailState.fromScan?'本次新增':'订货数量'}（件）</span>${controls('规格栏')}</div>
      <details class="sd-records"><summary>${icon('Clipboard',16)}订货记录 ${icon('ChevronDown',14)}</summary>
      ${recordList(g,productOrders(g))}</details>
    </section>`;
  }
  function calendar(g){
    // 原型业务日与订单列表、配送日历一致。签收状态没有实收日期时，不把下单日当到货日。
    const dayMs=86400000, today=Date.UTC(2026,11,13), start=today-29*dayMs;
    const dates = new Set(productOrders(g).map(o=>o.day.slice(0,5)));
    const arrivals = new Set(productOrders(g).filter(o=>o.receivedAt).map(o=>o.receivedAt.slice(0,5)));
    const cells = Array(new Date(start).getUTCDay()).fill('<i></i>');
    for(let i=0;i<30;i++){
      const date=new Date(start+i*dayMs);
      const day=date.getUTCDate(),month=date.getUTCMonth()+1;
      const id=date.toISOString().slice(5,10), ordered=dates.has(id),received=arrivals.has(id);
      const desc=`${month}月${day}日${ordered?'，有要货':''}${received?'，有到货':''}`;
      cells.push(`<span class="${i===29?'current':''}" aria-label="${desc}">${i===29?'今':day===1?month+'月':day}<i>${ordered?'<b></b>':''}${received?'<b class="received"></b>':''}</i></span>`);
    }
    return `<section class="sd-panel">
      <div class="sd-title"><h2>要/到货日历</h2><span>近 30 天</span></div>
      <div class="sd-days"><span>11.14 – 12.13</span><span><i></i>要货</span><span><i class="received"></i>到货</span></div>
      <div class="sd-calendar">${Array.from('日一二三四五六').map(s=>`<small>${s}</small>`).join('')}${cells.join('')}</div>
      ${!arrivals.size?'<p class="sd-none">暂无可核对的到货日期</p>':''}
    </section>`;
  }
  function inventory(g,m){
    const line=(title,n,rows)=>`<details class="sd-records"><summary>${title}<b>${n} 件</b>${icon('ChevronDown',14)}</summary>${recordList(g,rows)}</details>`;
    return `<section class="sd-panel" id="sd-stock">
      <div class="sd-title"><h2>库存信息</h2><span>${escapeText(stores[storeId])}</span></div>
      <p class="sd-caption">对应商品　${escapeText(g.name)}</p>
      <div class="sd-summary-box"><div>库存数量<strong>${count(m.stock,g.unit)}</strong></div><div>可用天数<strong>${count(m.days,'天')}</strong></div></div>
      ${line('在订数量',m.pending,ongoing(g))}${line('在途库存',m.transit,onWay(g))}
    </section>`;
  }
  function sales(g,m){
    return `<section class="sd-panel" id="sd-price">
      <div class="sd-title"><h2>价格信息</h2><span>当前订货规格</span></div>
      <div class="sd-summary-box"><div>配送价<div class="sd-price">${splitPrice(g.price,'件')}</div></div><div>零售价<div class="sd-price">${splitPrice(retailSample[g.id],g.unit)}</div></div></div>
      <dl>${row('订购上限','—')}${row('订购下限','—')}${row('订购基数','1 件')}</dl>
    </section><section class="sd-panel" id="sd-sales">
      <div class="sd-title"><h2>销售分析</h2><span>${escapeText(stores[storeId])}</span></div>
      <div class="sd-summary-box">${[['今日销量',m.today],['昨日销量',m.yesterday],['7 日均销',g.sales],['14 日均销',m.avg14]].map(([label,val])=>`<div>${label}<strong>${count(val,g.unit)}</strong></div>`).join('')}</div>
    </section>`;
  }
  detailHeader=function(){
    return `<div class="sd-titlebar">${backBtn()}<h1>商品详情</h1>
      <button data-do="scan" aria-label="扫码订货">${icon('Scan',22,1.9)}</button>
      <button data-do="nav" data-key="cart" aria-label="采购车">${icon('ShoppingCart',22,1.8)}${badge(entries(current().cart).length)}</button></div>
      <nav class="sd-menu" aria-label="商品详情分区">${tabs.map(([id,name],i)=>`<button data-sd="jump" data-target="${id}" aria-pressed="${!i}">${name}</button>`).join('')}</nav>`;
  };
  detailView=function(){
    const g=productInfo(),m=categoryMetrics(g);
    return `<div class="sd-body">${salesProduct(g,m)}${specBlock(g)}${calendar(g)}${inventory(g,m)}${sales(g,m)}</div>`;
  };
  detailFooter=function(){
    const g=productInfo();
    return `<div class="sd-dock">
      <button class="sd-fold" data-sd="fold" aria-expanded="false" aria-controls="sd-expanded">
        <span>${basketLine()}</span>${icon('ChevronUp',16)}</button>
      <div id="sd-expanded" hidden><h3>${escapeText(g.name)}</h3><p>${warehouseNames[g.wh]}　${g.spec}　配送价 ¥${money(g.price)}/件</p></div>
      <div class="sd-bottom"><div><span>${g.spec}</span><div class="sd-price">${splitPrice(g.price,'件')}</div></div>${controls('底栏')}</div>
      <div class="sd-sum" hidden>${detailState.fromScan?'本次新增金额':'商品金额'} <b>¥${money(detailState.qty*g.price)}</b></div>
    </div>`;
  };

  function setQty(n,source){
    const raw=String(n), value=/^[1-9]\d{0,2}$/.test(raw)?Number(raw):0;
    const total=value+(detailState.fromScan?inCart():0);
    const ok=value>0&&total<=999;
    detailState.qty=value;
    document.querySelectorAll('[data-sd-qty]').forEach(input=>{
      if(input!==source)input.value=value?String(value):'';
      input.setAttribute('aria-invalid',String(!ok));
    });
    document.querySelectorAll('.sd-actions .sd-confirm').forEach(b=>b.disabled=!ok);
    document.querySelectorAll('[data-sd="less"]').forEach(b=>b.disabled=value<=1);
    document.querySelectorAll('[data-sd="more"]').forEach(b=>b.disabled=total>=999);
    const line=document.querySelector('.sd-fold>span');
    line.innerHTML=basketLine();
    line.classList.toggle('sd-error',!ok);
    document.querySelector('.sd-sum b').textContent=ok?'¥'+money(value*productInfo().price):'—';
  }
  function fold(open){
    const toggle=document.querySelector('.sd-fold');
    if(!toggle)return;
    toggle.setAttribute('aria-expanded',String(open));
    $('sd-expanded').hidden=!open;
    document.querySelector('.sd-sum').hidden=!open;
  }
  function selected(id){
    document.querySelectorAll('.sd-menu button').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.target===id)));
  }
  let goal=null;
  function syncTabs(){
    if(page!=='product'||!$('sd-basic'))return;
    const top=screenArea.getBoundingClientRect().top;
    const end=screenArea.scrollTop>=screenArea.scrollHeight-screenArea.clientHeight-1;
    let id=tabs[0][0];
    for(const [k] of tabs)if($('sd-'+k).getBoundingClientRect().top<=top+14)id=k;
    selected(end?tabs.at(-1)[0]:id);
  }
  screenArea.addEventListener('scroll',()=>{
    if(page!=='product')return;
    if(goal!==null&&Math.abs(screenArea.scrollTop-goal)<=1)return;
    goal=null;
    fold(false);syncTabs();
  },{passive:true});
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-sd]');
    if(!button||page!=='product')return;
    switch(button.dataset.sd){
      case 'fold':fold(button.getAttribute('aria-expanded')!=='true');return;
      case 'jump':{
        const key=button.dataset.target;
        fold(false);
        const section=$('sd-'+key);
        const dy=(section.getBoundingClientRect().top-screenArea.getBoundingClientRect().top)*screenArea.offsetHeight/screenArea.getBoundingClientRect().height;
        goal=Math.max(0,Math.min(screenArea.scrollHeight-screenArea.clientHeight,screenArea.scrollTop+dy-10));
        screenArea.scrollTop=goal;
        selected(key);return;
      }
      case 'more':setQty(detailState.qty+1);return;
      case 'less':setQty(Math.max(1,detailState.qty-1));return;
    }
  });
  document.addEventListener('focusin',e=>{if(e.target.matches('[data-sd-qty]'))e.target.select()});
  document.addEventListener('input',e=>{if(e.target.matches('[data-sd-qty]'))setQty(e.target.value,e.target)});
  document.addEventListener('keydown',e=>{if(e.target.matches('[data-sd-qty]')&&e.key==='Enter')e.target.blur()});
})();
