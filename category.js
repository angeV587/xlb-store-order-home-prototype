'use strict';

// 选品和搜索共用原型商品与采购车；样例指标按商品下标对应。
const catalogSamples = [
  [3.8,2,4,180,7,38], [3.2,3,2,270,5,31], [5.1,4,6,180,3,27],
  [2.9,3,4,365,2,19], [7.8,6,8,180,4,43], [2.3,1,2,180,1,16],
  [3.6,3,5,270,6,25], [4.2,2,4,365,9,23], [5.8,5,7,270,8,32]
];
function categoryMetrics(g) {
  const [avg14,today,yesterday,shelfLife,listedDay,warehouseStock]=catalogSamples[g.id];
  const stock=stockOf(g);
  const transit=current().orders.filter(o=>o.status==='待收货'&&o.info?.startsWith('配送中'))
    .reduce((n,o)=>n+(o.items[g.id]||0),0);
  return {avg14,today,yesterday,stock,transit,pending:pendingQty(g.id),days:!avg14||stock/avg14>99?'99+':Math.round(stock/avg14),
    shelfLife,listed:'2026-12-'+String(listedDay).padStart(2,'0'),warehouseStock};
}
const catalogDefaults=['14日均销','在途数量','在订数量','今日销量','商品日期','7日配销比'];
const catalogFieldNames=['14日均销','库存','在途数量','在订数量','今日销量','保质期','可用天数','零售价','毛利率','商品日期','7日配销比','商品体积'];
const catalogFilters=['仅看中心有货商品','缺货订购商品','仅查看门店无库存商品','仅查看当前配送日可下单商品'];
function catalogSortFields(){
  return catalogPrefs().section==='端堆商品'
    ?['销量','价格','门店库存','上架时间','端架编号','地堆编号']
    :['销量','门店库存','上架时间'];
}
// 编号、价格均为演示商品资料。
const shelfSamples={0:2,1:3,5:1},floorSamples={3:2,6:1};
const regularPrices={3:6480,6:5080};
const catalogState=new WeakMap();
function catalogPrefs(){
  const s=current();
  if(!catalogState.has(s)){
    catalogState.set(s,{section:'必卖商品',fields:[...catalogDefaults],filters:[],sort:'',dir:1,collapsed:false,leaf:'',history:[],searchTop:0,searchGroup:0,searchMode:'input',top:0,orderOffset:0});
  }
  return catalogState.get(s);
}
function categoryReferenceKeys(){return [...catalogPrefs().fields]}
function categoryStartSearch(){
  const prefs=catalogPrefs();
  prefs.searchMode='input';
  prefs.searchGroup=0;
  prefs.searchTop=0;
  delete scrollState.search;
}
const catalogGroups=[
  {key:0,label:'活动专区',artId:0},
  {key:8,get label(){return groups[8]},artId:7},
  {key:5,label:'坚果炒货',artId:1},
  {key:6,label:'饮料乳品',artId:4},
  {key:7,label:'饼干糕点',artId:3},
  {key:4,get label(){return groups[4]},artId:0}
];
const catalogTopics=[
  ['必卖商品','BadgeCheck','#ff3b52',g=>g.tag==='必卖'],
  ['端堆商品','Boxes','#855af3',g=>Boolean(shelfSamples[g.id]||floorSamples[g.id])],
  ['新品上市','PackagePlus','#00a870',g=>g.tag==='新品'],
  ['特价商品','Tags','#ff3b52',g=>g.tag==='特价'],
  ['超期未订','History','#f05400',()=>false],
  ['店长推荐','TrendUp','#0080ff',()=>false],
  ['自有品牌','PB','#e2423b',()=>false],
  ['定制零食','定','#8a9d23',()=>false],
  ['进口商品','进','#dc3c36',()=>false],
  ['秋冬单品','季','#a25c3b',()=>false]
];
const catalogByType={
  4:[['薯片',[0]]],
  5:[['定量坚果',[1]]],
  6:[['常温乳品',[4]],['果汁',[2]],['茶饮料',[8]]],
  7:[['曲奇饼干',[3]],['威化饼干',[6]]],
  8:[['软糖',[7]],['海苔',[5]]]
};
function catalogGroupsForSearch(){
  return [{key:0,label:'全部'},...catalogGroups.slice(1)];
}
function catalogInGroup(g,key){
  if(!key)return true;
  return catalogByType[key]?.some(([,ids])=>ids.includes(g.id));
}
function catalogSections(){
  const key=current().category;
  const byType=(catalogByType[key]||[]).map(([name,ids])=>[name,'','',g=>ids.includes(g.id)]);
  const topics=catalogTopics.map(([name,ic,color,match])=>[name,ic,color,g=>catalogInGroup(g,key)&&match(g)]);
  if(!key)return topics;
  const present=topics.filter(t=>goods.some(t[3]));
  return [...present,...byType];
}
function catalogLeaves(){
  const section=catalogPrefs().section;
  if(section==='端堆商品')return [['端架商品',g=>Boolean(shelfSamples[g.id])],['地堆商品',g=>Boolean(floorSamples[g.id])]];
  return [];
}
function catalogMenu(){
  const prefs=catalogPrefs(),items=entries(current().cart);
  return catalogSections().map(([name,pic,color,match],i)=>{
    const active=prefs.section===name;
    const count=pic?0:items.filter(([g])=>match(g)).length;
    const children=active?catalogLeaves().map(([label],j)=>`<button data-cat="leaf" data-id="${j}" class="cat-leaf" aria-pressed="${prefs.leaf===label}">${label}</button>`).join(''):'';
    return `<button class="${active?'active':''}" aria-pressed="${active}" data-cat="section" data-id="${i}">${pic?`<i style="background:${color}">${drawings[pic]?icon(pic,12,2):pic}</i>`:''}<span>${name}</span>${badge(count)}</button>${children}`;
  }).join('');
}
function catalogRail(search=false){
  const prefs=catalogPrefs();
  const chosen=search?prefs.searchGroup:current().category;
  const rows=search?catalogGroupsForSearch():catalogGroups;
  return `<div class="cat-rail ${search||prefs.collapsed?'cat-mini':''}"><div class="cat-tiles" aria-label="一级分类">
    ${rows.map(r=>{
      const count=entries(current().cart).filter(([g])=>r.key&&catalogInGroup(g,r.key)).length;
      return `<button data-cat="group" data-id="${r.key}" aria-pressed="${r.key===chosen}" class="cat-tile">
      ${r.artId==null?'':`<span class="cat-art">${art(r.artId)}</span>`}${r.label}${!search&&count?badge(count):''}</button>`;
    }).join('')}</div>
    <button class="cat-toggle" data-cat="expand" aria-label="展开全部分类">${icon('Menu',19,2)}</button></div>`;
}
function categoryHeader(){
  const p=catalogPrefs();
  return `<div class="cat-head ${p.collapsed?'cat-fold':''}">
    <div class="cat-headerRow">${backBtn()}<h1>门店订单</h1>
    <button class="cat-store" data-do="store"><span>${stores[storeId]}</span>${icon('ChevronDown',13)}</button>
    <button data-cat="references" class="cat-tool" aria-label="补货参考"><span>${icon('TrendUp',20)}<small>补货</small></span>参考</button>
    <button data-cat="filters" class="cat-tool ${p.filters.length?'cat-applied':''}" aria-label="过滤">${icon('Filter',20)}过滤</button></div>
    <div class="cat-searchRow">${backBtn()}<div class="cat-find"><button class="cat-field" data-do="search">${icon('Search',17)}<span>商品名称/代码/条码/供应商</span></button>
    <button class="cat-scan" data-do="scan" aria-label="扫码订货">${icon('Scan',21,1.9)}</button></div>
    <button class="cat-more" data-cat="unfold" aria-label="展开门店、参考和过滤">${icon('More',22,2)}</button></div>
    ${catalogRail()}</div>`;
}
function catalogValues(g){
  const m=categoryMetrics(g);
  return {
    '14日均销':m.avg14+g.unit,'库存':m.stock+g.unit,'在途数量':m.transit+'件','在订数量':m.pending+'件',
    '今日销量':m.today+g.unit,'零售价':'¥'+money(retailSample[g.id])+'/'+g.unit,'商品体积':cartVolume({[g.id]:1}),
    '保质期':m.shelfLife+'天','可用天数':m.days,'7日配销比':g.ratio7
  };
}
function catalogReferenceRows(g){
  const fields=categoryReferenceKeys(),vals=catalogValues(g);
  return fields.map(k=>k==='商品日期'
    ?`<span class="cat-date">生产日期 <b>${g.madeOn||'--'}</b></span><span>到期日期 <b>--</b></span>`
    :`<span>${k} <b>${vals[k]??'--'}</b></span>`).join('');
}
function catalogRow(g,search=false){
  const tag=['必卖','新品','特价'].includes(g.tag)?g.tag:'';
  const refs=catalogReferenceRows(g);
  const fixture=shelfSamples[g.id]?'端架 '+shelfSamples[g.id]+' 号':floorSamples[g.id]?'地堆 '+floorSamples[g.id]+' 号':'';
  const regular=regularPrices[g.id];
  return `<article class="cat-product ${search?'cat-product-search':''}">
    <div class="cat-product-top">
      <button class="cat-photo" data-do="detail" data-key="${g.id}" aria-label="查看${g.name}">${art(g.id)}</button>
      <div class="cat-core">
        <button class="cat-name" data-do="detail" data-key="${g.id}">${tag?`<span>${tag}</span>`:''}${g.name}</button>
        ${fixture?`<div class="cat-fixture">${fixture}</div>`:''}
        <div class="cat-spec">条码：<span>${g.barcode}</span></div>
        <div class="cat-spec">规格：<span>1*${g.pack}${g.unit}</span></div>
        <div class="cat-line"><div>${price(g)}${regular?`<del>¥${money(regular)}</del>`:''}</div>${qtyControl(g.id)}</div>
      </div>
    </div>
    ${refs?`<div class="cat-metrics">${refs}</div>`:''}
  </article>`;
}
function catalogProducts(){
  const p=catalogPrefs(),sections=catalogSections();
  const entry=sections.find(row=>row[0]===p.section)||sections[0];
  let list=goods.filter(entry[3]);
  const leaf=catalogLeaves().find(([label])=>label===p.leaf);
  if(leaf)list=list.filter(leaf[1]);
  if(p.filters.includes(0))list=list.filter(g=>categoryMetrics(g).warehouseStock>0);
  if(p.filters.includes(1))list=list.filter(g=>g.shortageEnabled===true);
  if(p.filters.includes(2))list=list.filter(g=>stockOf(g)<=0);
  if(p.filters.includes(3))list=list.filter(g=>g.orderableToday!==false);
  if(p.sort){
    const value=g=>({'销量':categoryMetrics(g).avg14,'门店库存':stockOf(g),'上架时间':categoryMetrics(g).listed,'价格':g.price,'端架编号':shelfSamples[g.id],'地堆编号':floorSamples[g.id]})[p.sort];
    list.sort((a,b)=>{
      const left=value(a),right=value(b);
      if(left===right)return 0;
      if(left==null||right==null)return left==null?1:-1;
      return (left>right?1:-1)*p.dir;
    });
  }
  return list.map(g=>catalogRow(g)).join('')||catalogEmpty();
}
function catalogEmpty(){return `<div class="cat-empty">${icon('PackageOpen',43,1.3)}暂无商品</div>`}
function categoryView(){
  const p=catalogPrefs(),sections=catalogSections();
  if(!sections.some(([name])=>name===p.section))p.section=sections[0][0];
  return `<div class="category cat-shell">
    <nav class="menu scrollable" aria-label="二级分类">${catalogMenu()}</nav>
    <div class="cat-content"><div class="cat-sort">${catalogSortFields().map((name,i)=>`<button data-cat="sort" data-id="${i}" class="${p.sort===name?(p.dir>0?'asc':'desc'):''}">${name}<span>${icon('ChevronUp',9,2.5)}${icon('ChevronDown',9,2.5)}</span></button>`).join('')}</div>
    <div class="catalog scrollable">${catalogProducts()}</div><span class="cat-index" aria-hidden="true"></span></div>
  </div>`;
}
function openGroup(n){
  const s=current(),prefs=catalogPrefs();
  s.category=n===1||n===2||n===3?0:n;
  prefs.section=({1:'新品上市',2:'特价商品',3:'必卖商品'})[n]||catalogSections()[0][0];
  prefs.sort='';
  prefs.leaf='';
  prefs.collapsed=page==='category'&&prefs.collapsed;
  prefs.orderOffset=0;
  prefs.top=0;
  delete scrollState.category;
  if(page==='category')render(false);
  else navigate('category');
}
function categorySearchHeader(){
  const result=catalogPrefs().searchMode==='results';
  return `<div class="cat-head cat-searchHead"><div class="cat-headerRow">${backBtn()}
    <div class="cat-find">${icon('Search',18)}<input type="search" id="query" aria-label="搜索商品" autocomplete="off" enterkeyhint="search" placeholder="可搜索商品/供应商" value="${escapeText(query)}">
    <button class="cat-clear" data-cat="clear" aria-label="清空输入" ${query?'':'hidden'}>${icon('CircleX',16)}</button></div>
    ${result?`<button class="cat-cart" data-cat="viewCart" aria-label="采购车">${icon('ShoppingCart',23)}${badge(entries(current().cart).length)}</button>`:'<button data-cat="submit" class="cat-submit">搜索</button>'}
    </div>${catalogRail(true)}</div>`;
}
function catalogMatches(){
  const term=query.trim().toLowerCase();
  return goods.filter(g=>{
    const codes=typeof cartCodes==='function'?cartCodes(g):[g.barcode];
    return catalogInGroup(g,catalogPrefs().searchGroup)&&[g.name,g.code,g.supplier,...codes].some(t=>t&&t.toLowerCase().includes(term));
  });
}
function searchResults(){
  const p=catalogPrefs();
  const words=query.trim();
  let result='';
  if(p.searchMode==='results'){
    const list=catalogMatches();
    result=list.map(g=>catalogRow(g,true)).join('')||catalogEmpty();
  }else if(words){
    result=catalogMatches().slice(0,10).map(g=>{
      const start=g.name.toLowerCase().indexOf(words.toLowerCase()),end=start+words.length;
      const label=start<0?escapeText(g.name):`${escapeText(g.name.slice(0,start))}<b>${escapeText(g.name.slice(start,end))}</b>${escapeText(g.name.slice(end))}`;
      return `<button class="cat-suggestion" data-cat="suggest" data-id="${g.id}">${icon('Search',16)}<span>${label}</span></button>`;
    }).join('')||catalogEmpty();
  }else{
    result=`<div class="cat-history"><div class="between"><b>搜索历史</b>${p.history.length?`<button data-cat="clearHistory" aria-label="清空搜索历史">${icon('Delete',17)}删除</button>`:''}</div>
    ${p.history.map((term,i)=>`<button class="cat-word" data-cat="history" data-id="${i}">${escapeText(term)}</button>`).join('')}</div>`;
  }
  return `<div class="cat-results">${result}${p.searchMode==='results'?`<button class="cat-floating" data-do="scan" aria-label="扫码订货">${icon('Scan',22,2)}</button>`:''}</div>`;
}
function categorySubmit(){
  if(!query.trim())return;
  const p=catalogPrefs();
  query=query.trim();
  p.history=[query,...p.history.filter(t=>t!==query)].slice(0,10);
  p.searchMode='results';
  delete scrollState.search;
  render(false);
}
function catalogRailPosition(){
  const p=catalogPrefs(),rail=document.querySelector('.cat-tiles');
  const key=page==='search'?'searchTop':p.collapsed?'compactTop':'top';
  rail.scrollLeft=p[key]||0;
  const selected=rail.querySelector('[aria-pressed="true"]');
  if(selected&&(selected.offsetLeft<rail.scrollLeft||selected.offsetLeft+selected.offsetWidth>rail.scrollLeft+rail.clientWidth)){
    rail.scrollLeft=selected.offsetLeft-(rail.clientWidth-selected.offsetWidth)/2;
  }
  rail.onscroll=()=>p[key]=rail.scrollLeft;
}
function catalogSetFold(collapsed){
  const p=catalogPrefs();
  if(p.collapsed===collapsed)return;
  p.collapsed=collapsed;
  document.querySelector('.cat-head').classList.toggle('cat-fold',collapsed);
  document.querySelector('.cat-rail').classList.toggle('cat-mini',collapsed);
  catalogRailPosition();
}
function catalogBindScroll(){
  const p=catalogPrefs();
  const list=document.querySelector('.catalog'),sort=document.querySelector('.cat-sort');
  sort.scrollLeft=p.orderOffset;
  sort.onscroll=()=>p.orderOffset=sort.scrollLeft;
  const indicator=document.querySelector('.cat-index');
  const rows=Array.from(list.querySelectorAll('.cat-product'));
  let timer,lastTop=list.scrollTop;
  list.onscroll=()=>{
    if(!list.isConnected||$('cat-layer')||list.scrollTop===lastTop)return;
    const top=list.scrollTop;
    // 收起后给列表多留一行空间。短列表触底时保持展开，避免高度来回跳。
    if(!p.collapsed&&top>24&&top>lastTop&&list.scrollHeight-list.clientHeight>95)catalogSetFold(true);
    else if(p.collapsed&&top<=2)catalogSetFold(false);
    lastTop=list.scrollTop;
    const edge=list.getBoundingClientRect().top;
    const first=rows.findIndex(row=>row.getBoundingClientRect().bottom>edge);
    if(first<0)return;
    indicator.innerHTML=`<span>${first+1}</span>${rows.length}`;
    indicator.classList.add('visible');
    clearTimeout(timer);
    timer=setTimeout(()=>indicator.classList.remove('visible'),850);
  };
  list.addEventListener('wheel',e=>{
    if(e.deltaY<0&&p.collapsed&&list.scrollTop<=2)catalogSetFold(false);
  },{passive:true});
}
function categoryAfterRender(){
  if(page!=='category'&&page!=='search')return;
  const p=catalogPrefs();
  catalogRailPosition();
  if(page==='category'){catalogBindScroll();return}
  const input=$('query');
  input.oninput=()=>{
    query=input.value;
    document.querySelector('.cat-clear').hidden=!query;
    if(p.searchMode==='results'){
      p.searchMode='input';
      const cart=document.querySelector('.cat-cart');
      if(cart)cart.outerHTML='<button data-cat="submit" class="cat-submit">搜索</button>';
    }
    screenArea.innerHTML=searchResults();
    screenArea.scrollTop=0;
  };
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)categorySubmit()};
}

function closeCatLayer(){
  const layer=$('cat-layer');
  if(!layer)return;
  layer.remove();
  for(const id of ['appbar','screen','buybar','tabs'])$(id).inert=Boolean(sheet);
  document.querySelector('.cat-head')?.removeAttribute('data-open');
  document.querySelector('.cat-searchRow')?.removeAttribute('inert');
  document.querySelector('.cat-rail')?.removeAttribute('inert');
}
function showCatLayer(type,draft){
  closeCatLayer();
  const p=catalogPrefs();
  const wrapper=document.createElement('div');
  wrapper.id='cat-layer';
  wrapper.className='cat-layer cat-layer-'+type;
  const ref=type==='references',filter=type==='filters';
  const values=draft||[...(ref?p.fields:p.filters)];
  const actionBar=`<footer><button class="outline" data-cat="resetOptions">重置</button><button class="primary" data-cat="applyOptions">确定</button></footer>`;
  const buttons=(ref?catalogFieldNames:catalogFilters).map((text,i)=>`<button data-cat="option" data-id="${i}" aria-pressed="${values.includes(ref?text:i)}">${text}</button>`).join('');
  let content;
  const head=document.querySelector('.cat-head');
  const below=head.querySelector('.cat-headerRow').offsetHeight+
    (type==='expand'&&page==='category'?head.querySelector('.cat-searchRow').offsetHeight:0);
  wrapper.style.setProperty('--cat-top',($('appbar').offsetTop+below)+'px');
  if(ref){
    content=`<div class="cat-refHead">最多展示6个参考数据<button data-cat="definitions" aria-label="字段释义">${icon('Information',16)}</button></div><div class="cat-fieldGrid">${buttons}</div>${actionBar}`;
  }else if(filter){
    content=`<h3>商品查询</h3><div class="cat-filterGrid">${buttons}</div>
    ${['商品品牌','商品部门'].map(name=>`<h3>${name}</h3><button class="cat-select" data-cat="select" data-label="${name}">选择</button>`).join('')}${actionBar}`;
  }else if(type==='expand'){
    content=`<div class="cat-expanded">${catalogRail(page==='search')}</div><button class="cat-collapse" data-cat="close">点击收起 ${icon('ChevronUp',15)}</button>`;
  }
  wrapper.innerHTML=`<button class="cat-shade" data-cat="close" aria-label="关闭面板"></button><section class="cat-panel" role="dialog" aria-modal="true" aria-label="${ref?'补货参考':filter?'筛选':'全部分类'}">${content}</section>`;
  $('phone').append(wrapper);
  for(const id of ['screen','buybar','tabs'])$(id).inert=true;
  $('appbar').inert=!(ref||filter);
  if(ref||filter){
    head.dataset.open=type;
    head.querySelector('.cat-searchRow').inert=true;
    head.querySelector('.cat-rail').inert=true;
  }
  function updateLimits(){
    if(!ref)return;
    wrapper.querySelectorAll('[data-cat="option"]').forEach(b=>{
      b.disabled=values.length>=6&&b.getAttribute('aria-pressed')!=='true';
    });
  }
  updateLimits();
  wrapper.querySelector('.cat-panel button')?.focus({preventScroll:true});
  wrapper.addEventListener('click',event=>{
    const btn=event.target.closest('button[data-cat]');
    if(!btn)return;
    const action=btn.dataset.cat;
    if(action==='group')return;
    event.stopPropagation();
    if(action==='close'){closeCatLayer();return}
    if(action==='select'){prototypeBoundary(btn.dataset.label);return}
    if(action==='option'){
      const i=Number(btn.dataset.id),v=ref?catalogFieldNames[i]:i;
      const selected=values.includes(v);
      if(selected)values.splice(values.indexOf(v),1);
      else values.push(v);
      btn.setAttribute('aria-pressed',String(!selected));
      updateLimits();
    }
    if(action==='resetOptions')showCatLayer(type,ref?[...catalogDefaults]:[]);
    if(action==='applyOptions'){
      if(ref)p.fields=catalogFieldNames.filter(name=>values.includes(name));
      else {
        p.filters=values;
        scrollState.category={};
      }
      closeCatLayer();
      render(ref);
    }
    if(action==='definitions'){
      const box=document.createElement('div');
      box.className='cat-definitions';
      box.innerHTML=`<div><h3>字段释义</h3>
        <p><b>在途数量</b> = 发货量 − 已收货量</p>
        <p><b>在订数量</b> = 已审核订单量 − 已收货量</p>
        <p><b>本店周转</b> = 库存 ÷ 近28天平均销售数量</p>
        <p><b>可用天数</b> = 门店基本库存数量 ÷ 近14日平均日销</p>
        <p>本店周转、可用天数的分母为0或结果超过99时，显示99+。</p>
        <p><b>毛利率</b> = 近14天毛利合计 ÷ 近14天销售金额合计，不含当天。销售金额为0时显示 --。</p>
        <button class="primary full" data-cat="dismissDefinitions">知道了</button></div>`;
      wrapper.append(box);
      box.querySelector('button').focus();
    }
    if(action==='dismissDefinitions')wrapper.querySelector('.cat-definitions')?.remove();
  });
}
document.addEventListener('keydown',e=>{
  const layer=$('cat-layer');
  if(!layer)return;
  if(e.key==='Escape'){
    e.preventDefault();e.stopImmediatePropagation();
    const definitions=layer.querySelector('.cat-definitions');
    if(definitions)definitions.remove();else closeCatLayer();
  }
  if(e.key==='Tab'){
    const region=layer.querySelector('.cat-definitions')||layer.querySelector('.cat-panel');
    const buttons=Array.from(region.querySelectorAll('button:not(:disabled)')).filter(x=>x.offsetWidth);
    if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus()}
    else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus()}
  }
},true);
document.addEventListener('click',event=>{
  const btn=event.target.closest('button[data-cat]');
  if(!btn){
    if($('cat-layer')&&!event.target.closest('#cat-layer'))closeCatLayer();
    return;
  }
  const id=Number(btn.dataset.id),p=catalogPrefs();
  switch(btn.dataset.cat){
    case 'references':case 'filters':case 'expand':
      if($('cat-layer')?.classList.contains('cat-layer-'+btn.dataset.cat))closeCatLayer();
      else showCatLayer(btn.dataset.cat);
      break;
    case 'unfold':catalogSetFold(false);break;
    case 'viewCart':navigate('cart',true);break;
    case 'clear':{
      const input=$('query');
      input.value='';
      input.oninput();
      input.focus();
      break;
    }
    case 'group':
      closeCatLayer();
      if(page==='search'){
        p.searchGroup=id;
        delete scrollState.search;
        render(false);
      }else openGroup(id);
      break;
    case 'section':case 'leaf': {
      if(btn.dataset.cat==='leaf')p.leaf=catalogLeaves()[id][0];
      else{p.section=catalogSections()[id][0];p.leaf=''}
      p.sort='';p.orderOffset=0;
      scrollState.category={top:0,catalog:0,menu:document.querySelector('.menu').scrollTop};
      render(false);
      break;
    }
    case 'sort':
      p.dir=p.sort===catalogSortFields()[id]?-p.dir:-1;
      p.sort=catalogSortFields()[id];
      scrollState.category={top:0,catalog:0,menu:document.querySelector('.menu').scrollTop};
      render(false);
      break;
    case 'suggest':query=goods[id].name;categorySubmit();break;
    case 'history':query=p.history[id];categorySubmit();break;
    case 'submit':categorySubmit();break;
    case 'clearHistory':p.history=[];render();break;
  }
});
