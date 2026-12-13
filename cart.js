'use strict';

// 仅供本地演示的商品条码、每件体积和余额。金额一律按分汇总。
const cartSample = {
  barcodes: {3:['16900000820141','6900000820411'],8:['16900000820191']},
  volumes: [204,93,66,121,55,125,76,69,133],
  balances: [864270,621890]
};
function cartCodes(g){
  return [g.barcode,...(cartSample.barcodes[g.id]||[])];
}
function cartVolume(items){
  const units=entries(items).reduce((total,[g,n])=>total+cartSample.volumes[g.id]*n,0);
  return (units/10000).toFixed(4)+'m³';
}
function cartHeader(){
  const s=current();
  if(s.cartSearch!==undefined){
    return `<div class="xc-find">
      <button data-xcart="cancelSearch" aria-label="返回采购车">${icon('Back',24,1.9)}</button>
      <div class="xc-field">${icon('Search',18)}
        <input id="xc-search" type="search" autocomplete="off" placeholder="商品名称/代码/条码/供应商" aria-label="搜索采购车商品" value="${escapeText(s.cartSearch)}">
      </div>
    </div>`;
  }
  return `<div class="xc-header">
    <h1>采购车 <small>(${entries(s.cart).length})</small></h1>
    <button data-do="store" class="xc-store"><span>${stores[storeId]}</span>${icon('ChevronDown',14,2)}</button>
    <button data-xcart="search" aria-label="搜索采购车" class="xc-search-icon">${icon('Search',21,1.9)}</button>
  </div>`;
}
function cartTick(active){
  return `<span class="xc-dot ${active?'xc-picked':''}">${active?icon('Check',14,2.8):''}</span>`;
}
function cartCodeLine(g){
  const codes=cartCodes(g);
  const hasMore=codes.length>2;
  const expanded=page==='cart' && Boolean(current().expandedCartCodes?.has(g.id));
  const line=(code,i)=>`<span class="xc-code">${escapeText(code)}${i<codes.length-1?';':''}</span>`;
  const lines=codes.map(line);
  const extras=hasMore?`<span class="xc-extra" ${expanded?'':'hidden'}>${lines.slice(2).join('')}</span><button data-xcart="expand" data-key="${g.id}" aria-expanded="${expanded}">${expanded?'收起':'展开'}${icon(expanded?'ChevronUp':'ChevronDown',13)}</button>`:'';
  return `<div class="xc-barcode"><span>条码：</span><div>${lines.slice(0,2).join('')}${extras}</div></div>`;
}
function cartPrice(cents,unit=''){
  const [whole,fraction]=money(cents).split('.');
  return `<span class="price"><small>¥</small>${whole}<small>.${fraction}</small>${unit?`<em> /${unit}</em>`:''}</span>`;
}
function cartGoods(g,qty,readonly=false){
  const checked=!current().unchecked.includes(g.id);
  const tag=g.tag==='必卖'?'<span class="xc-mandatory">必卖</span>':
    g.tag==='新品'?'<span class="xc-new">15天新品</span>':'';
  const title=tag+escapeText(g.name);
  const regular=regularPrices[g.id];
  const unitPrice=`<div class="xc-prices">${cartPrice(g.price,'件')}${regular?`<del>¥${money(regular)}</del>`:''}</div>`;
  const meta=`${cartCodeLine(g)}<div class="xc-pack"><span>规格：</span>1*${g.pack}${g.unit}</div>`;
  const item=`<div class="xc-line ${readonly?'xc-readonly':''}">
    ${readonly?'':`<button class="xc-tick" data-do="select" data-mode="cart" data-key="${g.id}" role="checkbox" aria-checked="${checked}" aria-label="选择${g.name}">${cartTick(checked)}</button>`}
    ${readonly?art(g.id):`<button class="xc-picture" data-do="detail" data-key="${g.id}" aria-label="查看${g.name}">${art(g.id)}</button>`}
    <div class="xc-right">
      ${readonly?`<strong class="xc-name">${title}</strong>`:`<button class="xc-name" data-do="detail" data-key="${g.id}">${title}</button>`}
      ${meta}
      <div class="xc-item-foot">${unitPrice}${readonly?`<b class="xc-readqty">×${qty}</b>`:qtyControl(g.id)}</div>
    </div>
  </div>`;
  if(readonly)return item;
  return `<div class="xc-swipe">
    <button class="xc-delete" data-xcart="remove" data-key="${g.id}" aria-label="删除${g.name}">删除</button>
    ${item}
  </div>`;
}
function cartRows(){
  const s=current();
  const term=(s.cartSearch||'').trim().toLowerCase();
  if(s.cartSearch!==undefined&&!term)return '';
  if(!amount(s.cart)&&s.cartSearch===undefined){
    return `<div class="xc-empty">${icon('PackageOpen',82,1.2)}<p>采购车还是空的，快去选品补货吧</p>
      <button data-do="category" data-key="0">去采购</button></div>`;
  }
  const sections=warehouseNames.map((name,wh)=>{
    const all=entries(forWarehouse(s.cart,wh));
    const visible=all.filter(([g])=>!term||[g.name,g.code,...cartCodes(g)].some(value=>String(value).toLowerCase().includes(term)));
    if(!visible.length)return '';
    const picked=all.every(([g])=>!s.unchecked.includes(g.id));
    return `<section class="xc-group">
      <div class="xc-group-bar">
        <button class="xc-warehouse" data-xcart="warehouse" data-key="${wh}" role="checkbox" aria-checked="${picked}" aria-label="选择${name}全部商品">${cartTick(picked)}<span>${name}</span></button>
        <button class="xc-clear" data-xcart="clear" data-key="${wh}" aria-label="清除${name}全部商品">${icon('Delete',19)}</button>
      </div>
      ${visible.map(([g,n])=>cartGoods(g,n)).join('')}
    </section>`;
  }).join('');
  return sections||'<div class="xc-empty">未找到匹配的商品</div>';
}
function cartView(){
  return `<div id="xc-body">${cartRows()}</div>`;
}
function cartTotals(items){
  return `<div class="xc-totals">
    ${cartPrice(subtotal(items))}
    <div>品项 <b>${entries(items).length}</b>　数量 <b>${amount(items)}</b></div>
  </div>`;
}
function cartFooter(){
  const s=current(),picked=pickedCart();
  const isAll=amount(s.cart)>0&&entries(picked).length===entries(s.cart).length;
  return `<button class="xc-scan" data-do="scan" aria-label="扫码添加商品">${icon('Scan',25,1.9)}</button>
    ${amount(s.cart)||s.cartSearch!==undefined?`<div class="xc-buy">
      <button class="xc-select-all" role="checkbox" aria-checked="${isAll}" data-do="selectAll" ${amount(s.cart)?'':'disabled'}>${cartTick(isAll)}全选</button>
      ${cartTotals(picked)}
      <button class="xc-submit" data-do="checkout" ${amount(picked)?'':'disabled'}>结算</button>
    </div>`:''}`;
}
function checkoutHeader(){
  return `<div class="xc-checkout-header">${backBtn()}<h1>填写订单</h1></div>`;
}
function checkoutView(){
  const s=current(),items=pickedCart();
  return `<div class="xc-receiver"><span>收货门店</span>${stores[storeId]}</div>`+
    warehouseNames.map((name,wh)=>{
      const map=forWarehouse(items,wh),lines=entries(map);
      if(!lines.length)return '';
      const note=s.cartNotes?.[wh]||'';
      return `<section class="xc-shipment">
        <button class="xc-preview" data-xcart="lines" data-key="${wh}" aria-label="查看${name}商品清单">
          <strong>${name}</strong>
          <span class="xc-summary">
            <span class="xc-images">${lines.slice(0,3).map(([g])=>art(g.id)).join('')}</span>
            <span class="xc-line-count">共 ${lines.length} 项<small>${amount(map)} 件</small></span>
            ${icon('Right',16)}
          </span>
          <span class="xc-shipment-footer"><span>${cartVolume(map)}</span>${amountText(subtotal(map))}</span>
        </button>
        <button class="xc-note" data-xcart="remark" data-key="${wh}">
          备注<span class="${note?'':'xc-placeholder'}">${note?escapeText(note):'请填写备注信息'}</span>${icon('Right',16)}
        </button>
      </section>`;
    }).join('');
}
function checkoutFooter(){
  const items=pickedCart();
  return `<div class="xc-checkout-foot">
    <div class="xc-balance">可用余额 <b>¥${money(cartSample.balances[storeId])}</b></div>
    <div class="xc-summary-foot">
      <button class="xc-amount-detail" data-xcart="total">${cartTotals(items)}
        <span>明细${icon('ChevronUp',12)}</span>
      </button>
      <button class="xc-save" data-do="saveOrder" ${amount(items)?'':'disabled'}>保存</button>
      <button class="xc-submit" data-do="approveCart" ${amount(items)?'':'disabled'}>审核</button>
    </div>
  </div>`;
}
function cartSheetTitle(type){
  return {cartLines:'商品清单',cartTotal:'明细',cartRemark:'备注',orderRemark:'单据备注',cartClear:'清除商品？'}[type];
}
function cartSheetBody(type){
  const items=pickedCart(), s=current();
  if(type==='cartLines'){
    const selected=forWarehouse(items,sheet.wh);
    return `<div class="xc-line-sheet">
      <div class="xc-lines-count">共${entries(selected).length}项，数量${amount(selected)}</div>
      ${entries(selected).map(([g,n])=>cartGoods(g,n,true)).join('')}
    </div>`;
  }
  if(type==='cartRemark'||type==='orderRemark'){
    const note=type==='orderRemark'?orderUi.memo:s.cartNotes?.[sheet.wh]||'';
    return `<div class="xc-edit-note">
      <div class="xc-edit-title">
        <button data-do="close">取消</button><b>${cartSheetTitle(type)}</b><button data-xcart="saveNote">确定</button>
      </div>
      <div class="xc-textarea"><textarea maxlength="200" id="xc-note" aria-label="订单备注" placeholder="请填写备注信息">${escapeText(note)}</textarea>
      <span id="xc-limit">${note.length}/200</span></div>
    </div>`;
  }
  if(type==='cartTotal'){
    return `<div class="xc-breakdown">
      <h3>金额</h3>${kv('合计金额',amountText(subtotal(items)))}
      <h3>自选商品</h3>
      ${kv('金额',amountText(subtotal(items)))}${kv('品项',entries(items).length)}
      ${kv('数量',amount(items))}${kv('体积',cartVolume(items))}
    </div>`;
  }
  if(type==='cartClear'||type==='remove'){
    const group=type==='cartClear';
    return `<div class="xc-confirm">
      <h2>${group?'清除商品？':'确认删除商品？'}</h2>
      ${group?`<p>确定清除「${warehouseNames[sheet.wh]}」下的全部采购车商品？包含未勾选商品，清除后需重新加购。</p>`:''}
      <div><button data-do="close">取消</button>
      ${group?'<button data-xcart="confirmClear">确认清除</button>':'<button data-do="removeLine">删除</button>'}</div>
    </div>`;
  }
  return '';
}
function cartSelectWarehouse(wh){
  const s=current();
  const ids=Object.keys(forWarehouse(s.cart,wh)).map(Number);
  const alreadyAll=ids.every(id=>!s.unchecked.includes(id));
  s.unchecked=s.unchecked.filter(id=>!ids.includes(id));
  if(alreadyAll)s.unchecked.push(...ids);
  render();
}
function cartClearGroup(){
  if(sheet?.type!=='cartClear')return;
  const s=current(),wh=sheet.wh;
  for(const id of Object.keys(forWarehouse(s.cart,wh)))delete s.cart[id];
  s.unchecked=s.unchecked.filter(id=>s.cart[id]);
  delete s.cartNotes?.[wh];
  sheet=null;
  render();
  tell('清除成功');
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-xcart]');
  if(!el)return;
  const id=Number(el.dataset.key),s=current();
  switch(el.dataset.xcart){
    case 'search':
      s.cartScrollTop=screenArea.scrollTop;
      s.cartSearch='';
      render();
      screenArea.scrollTop=0;
      $('xc-search').focus();
      break;
    case 'cancelSearch':
      delete s.cartSearch;
      render();
      screenArea.scrollTop=s.cartScrollTop||0;
      delete s.cartScrollTop;
      break;
    case 'expand':{
      const show=el.getAttribute('aria-expanded')!=='true';
      if(page==='cart'){
        s.expandedCartCodes??=new Set();
        if(show)s.expandedCartCodes.add(id);
        else s.expandedCartCodes.delete(id);
      }
      el.previousElementSibling.hidden=!show;
      el.setAttribute('aria-expanded',String(show));
      el.innerHTML=show?'收起'+icon('ChevronUp',13):'展开'+icon('ChevronDown',13);
      break;
    }
    case 'warehouse':cartSelectWarehouse(id);break;
    case 'clear':openSheet('cartClear',{wh:id});break;
    case 'remove':openSheet('remove',{id});break;
    case 'confirmClear':cartClearGroup();break;
    case 'lines':openSheet('cartLines',{wh:id});break;
    case 'total':openSheet('cartTotal');break;
    case 'remark':
      openSheet('cartRemark',{wh:id});
      $('xc-note').focus({preventScroll:true});
      break;
    case 'saveNote':
      if(sheet?.type==='orderRemark'){
        orderUi.memo=$('xc-note').value;
        sheet=null;
        render();
        return;
      }
      if(sheet?.type!=='cartRemark')return;
      s.cartNotes??={};
      s.cartNotes[sheet.wh]=$('xc-note').value;
      sheet=null;
      render();
      break;
  }
});
document.addEventListener('input',event=>{
  if(event.target.id==='xc-search'){
    current().cartSearch=event.target.value;
    $('xc-body').innerHTML=cartRows();
    screenArea.scrollTop=0;
  }
  if(event.target.id==='xc-note')$('xc-limit').textContent=event.target.value.length+'/200';
});

// 左滑露出单行删除，纵向手势保留列表原生滚动。
let cartGesture;
document.addEventListener('pointerdown',event=>{
  const row=event.target.closest('.xc-swipe');
  const open=document.querySelector('.xc-swipe.show-delete');
  if(open&&open!==row)open.classList.remove('show-delete');
  if(!row||event.target.closest('.xc-tick,.xc-delete,.xc-barcode button,.qty'))return;
  cartGesture={row,x:event.clientX,y:event.clientY};
});
document.addEventListener('pointerup',event=>{
  if(!cartGesture)return;
  const {row,x,y}=cartGesture;
  cartGesture=null;
  const dx=event.clientX-x,dy=event.clientY-y;
  if(Math.abs(dx)>34 && Math.abs(dx)>Math.abs(dy)){
    row.classList.toggle('show-delete',dx<0);
    // 从商品图片或名称开始左滑时，忽略这一根手指抬起产生的点击。
    const ignoreSwipeClick=e=>{
      if(row.contains(e.target)){
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('click',ignoreSwipeClick,{capture:true,once:true});
    setTimeout(()=>document.removeEventListener('click',ignoreSwipeClick,true),0);
  }
});
document.addEventListener('pointercancel',()=>{cartGesture=null});
