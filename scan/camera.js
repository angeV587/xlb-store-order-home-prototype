'use strict';
/* 扫码版只查询当前演示商品。帧和手输条码仅在当前设备上使用。 */
window.storeScanner=(()=>{
  const shell=$('scanShell');
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const decoderURL='./engine/reader.js?v=977a4fd62e';
  const parts=['appbar','screen','buybar','tabs','overlay'];
  let active=null, reader=null, match=null;
  // 评审模式和真机模式分别进入。仅显式选择真机时才调用摄像头。
  const defaultMode=new URLSearchParams(location.search).get('mode')==='camera'?'camera':'preview';
  const scenes=[
    ['one','ScanBarcode','单个商品','直接查看商品详情，确认规格和数量。'],
    ['many','Boxes','多个商品','先核对候选商品，再选择要订的那一款。'],
    ['miss','PackageSearch','未识别','重新对准条码，或改用商品搜索。'],
    ['denied','CameraOff','相机未授权','查看授权提示，也可手动输入条码。']
  ];
  function demoDetail(){
    return !active&&page==='product'&&detailState?.fromScan&&match?.via==='preview';
  }
  function demoGuide(){
    const inDetail=demoDetail();
    if(!active?.mock&&!inDetail)return '';
    const selected=inDetail?match.scenario:(active.scenario||(active.phase==='finder'?'one':null));
    const tip=inDetail?'确认添加后返回取景界面，继续扫下一件。':
      active.phase==='choose'?'从匹配结果中选择一款商品，再核对规格和数量。':
      active.phase==='manual'?'输入示例条码或商品代码，按匹配结果展示商品。':
      selected==='denied'?'仅模拟未授权，不会申请相机权限或更改设备设置。':
      selected==='miss'?'重扫或改用搜索，之前加购的商品会保留。':
      '选择场景查看结果，或轻触取景框体验单品扫码。';
    return `<div class="eyebrow">新零帮 APP <span class="dot"></span>交互原型<button class="mobileClose" data-do="guideClose" aria-label="关闭说明">${icon('Close',21)}</button></div>
      <div class="guideHead"><h2>扫码订货</h2><button class="reset" data-scene="finder">${icon('RotateCcw',15)}回到取景</button></div>
      <p class="desc" role="status">${tip}</p>
      <section class="scanExamples" aria-label="扫码场景演示">
        <div class="sceneHead"><h3>选择扫码场景</h3><span>仅原型演示</span>
          <button class="phoneCamera" data-scene="camera">使用后置摄像头 ${arrow()}</button></div>
        <div class="scenarioGrid">${scenes.map(([value,glyph,title,summary])=>`<button data-scene="${value}" aria-pressed="${selected===value}">
            <span class="exampleIcon">${icon(glyph,21,1.8)}</span>
            <span><b>${title}</b><small>${summary}</small></span>${arrow()}
          </button>`).join('')}
        </div>
      </section>
      <p class="scenarioCaption">实际使用时，由相机权限和条码识别结果自动决定下一步。</p>
      <div class="editionTools"><button class="liveScan" data-scene="camera">${icon('Scan',17)}使用后置摄像头</button>
        <a href="./samples.html" target="_blank" rel="noopener">打开示例条码 ${icon('ArrowUpRight',14)}</a>
      </div>`;
  }
  function preview(s){
    s.phase='finder';
    const stage=$('viewfinder');
    stage.classList.add('live','demoFinder');
    stage.insertAdjacentHTML('afterbegin',`<button class="demoBarcode" data-camera="one" aria-label="模拟识别单个商品"><img src="./example.png" alt=""></button>`);
    say(s,'将商品条码放入框内');
  }
  function selectScene(key){
    if(!active?.mock&&!demoDetail())return;
    if(demoDetail()){
      guide.classList.remove('open');
      match=null;
      back();
    }
    if(key==='camera'){open('camera');return}
    open('preview',{scenario:key==='finder'?null:key});
    const s=active;
    if(key==='one'){
      resolve(s,goods[0].barcode,'preview');
    }else if(key==='many'){
      // 模拟一次多结果响应，不改变任何条码与商品的真实匹配关系。
      presentMatches(s,[goods[0],goods[1],goods[5]],'preview',null);
    }else if(key==='miss'){
      s.unmatched=true;
      message(s,'未识别到商品','请对准完整条码重新扫描，或按商品名称、代码搜索。');
    }else if(key==='denied'){
      message(s,'相机未授权','请在系统设置中允许访问相机，或手动输入商品条码。','重新扫码');
    }
  }
  function returnToFinder(){
    if(active?.mock||demoDetail()){selectScene('finder');return}
    open(active?.origin||defaultMode);
  }
  function leave(){
    if(!active)return;
    if(['choose','manual'].includes(active.phase)||(active.mock&&active.phase==='notice'))returnToFinder();
    else hide();
  }
  guide.addEventListener('click',e=>{
    const button=e.target.closest('[data-scene]');
    if(button)selectScene(button.dataset.scene);
  });

  function decoder(){
    if(!reader)reader=import(decoderURL).catch(err=>{reader=null;throw err});
    return reader;
  }
  let detector;
  async function readCode(frame,decode){
    if(detector===undefined){
      detector=null;
      try{
        if('BarcodeDetector' in window)detector=new window.BarcodeDetector({
          formats:['code_128','ean_13','ean_8','upc_a','upc_e']
        });
      }catch{detector=null}
    }
    if(detector){
      try{
        const found=await detector.detect(frame);
        if(found[0]?.rawValue)return found[0].rawValue;
      }catch{detector=null}
    }
    return decode(frame);
  }
  function stopStream(stream){
    if(stream)for(const t of stream.getTracks())t.stop();
  }
  function release(s){
    clearTimeout(s.timer);
    clearTimeout(s.warning);
    if(s.track)s.track.onended=null;
    stopStream(s.stream);s.stream=null;s.track=null;
    if(s.video){s.video.pause();s.video.srcObject=null}
    if(s.fileURL){URL.revokeObjectURL(s.fileURL);s.fileURL=null}
    canvas.width=canvas.height=0;
  }
  function hide(restore=true){
    if(!active)return;
    const s=active;active=null;release(s);
    shell.hidden=true;shell.replaceChildren();
    $('phone').classList.remove('scanning','demoScanning');
    for(const id of parts)$(id).inert=Boolean(sheet&&id!=='overlay');
    $('mobileGuide').inert=false;
    if(restore&&s.trigger?.isConnected)s.trigger.focus({preventScroll:true});
    renderGuide();
  }
  function say(s,text){
    const status=$('readStatus');
    if(s===active&&status)status.textContent=text;
  }
  function message(s,title,body,again='重新扫码'){
    if(active!==s)return;
    release(s);s.phase='notice';
    shell.querySelector('[data-camera=close]').setAttribute('aria-label',s.mock?'返回扫码':'退出扫码');
    $('viewfinder').className='readerStage isIdle';
    $('viewfinder').innerHTML=`<div class="readerNotice">
      <span class="readerBadge">${icon(s.unmatched?'ScanBarcode':'CameraOff',32)}</span>
      <h2>${escapeText(title)}</h2><p>${escapeText(body)}</p>
      <button type="button" class="readerRetry" data-camera="retry">${icon('RefreshCw',16)}${again}</button>
      <button type="button" class="readerSearch" data-camera="search">${icon('Search',16)}改用搜索</button></div>`;
    $('viewfinder').querySelector('h2').setAttribute('role','alert');
    renderGuide();
  }
  function frame(s){
    const g=entries(current().cart).length;
    shell.innerHTML=`<div class="readerHead">
      <button data-camera="close" aria-label="退出扫码">${icon('Back',25,2)}</button><h1>扫码订货</h1>
      <button data-camera="cart" aria-label="查看采购车，${g}项">${icon('ShoppingCart',23)}${badge(g)}</button>
    </div>
    <div class="readerPlace">${icon('Store',15)}${stores[storeId]}</div>
    <div class="readerStage" id="viewfinder">
      <video muted playsinline autoplay id="feed" aria-label="后置摄像头画面"></video>
      <div class="readerReticle" id="reticle" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>
      <p id="readStatus" role="status">正在打开后置摄像头…</p>
      <button class="readSame" data-camera="same" hidden>再次扫描同一商品</button>
    </div>
    <div class="readerTools">
      ${s.success?`<div class="readerSuccess">${icon('CircleCheck',16)}${escapeText(s.success)}</div>`:''}
      <div class="readerShortcuts">
        <button data-camera="manual">${icon('Keyboard',23)}手动输入</button>
        <button data-camera="file">${icon('Image',22)}识别图片</button>
        <button data-camera="search">${icon('Search',22)}商品搜索</button>
      </div>
      <input type="file" id="scanFile" accept="image/*" hidden>
      <p>仅识别原型商品，画面只在本机处理</p>
    </div>`;
    s.video=$('feed');
    s.video.muted=true;
    shell.querySelector('[data-camera=close]').focus({preventScroll:true});
  }
  function fail(s,e){
    if(s!==active)return;
    const tips={
      NotAllowedError:['未获得相机权限','请在浏览器的网站设置里允许使用相机，或手动输入商品条码。'],
      SecurityError:['相机访问受限','请使用手机浏览器打开本页并允许访问相机。'],
      NotReadableError:['摄像头暂时不可用','请关闭其他正在使用摄像头的应用后重试。'],
      OverconstrainedError:['未找到后置摄像头','请用手机打开此页面。也可以识别图片或手动输入。'],
      NotFoundError:['未找到后置摄像头','请在手机上打开此页面，或使用下方的手动输入或图片识别。'],
      Unsupported:['浏览器无法打开相机','请使用手机浏览器打开安全链接，或选择下方其他识别方式。'],
      Decode:['暂时无法识别条码','请重试，或输入商品条码、代码。']
    };
    const [title,desc]=tips[e?.name]||['摄像头暂时不可用','请重新打开相机，也可以手动输入商品条码。'];
    message(s,title,desc,'重新打开');
  }
  function manual(s,notice=''){
    release(s);s.phase='manual';
    shell.querySelector('[data-camera=close]').setAttribute('aria-label','返回取景');
    const box=$('viewfinder');box.className='readerStage isIdle';
    box.innerHTML=`<form id="scanEntry" class="manualBox"><h2>输入商品条码或代码</h2>
      <input aria-label="商品条码或代码" type="text" inputmode="numeric" placeholder="例如 820101" maxlength="64" autocomplete="off" required>
      <p id="manualHint" role="status">${escapeText(notice)}</p>
      <button type="submit" class="readerRetry">查询商品</button>
      <button type="button" data-camera="retry" class="manualReturn">返回扫码</button></form>`;
    const field=box.querySelector('input');
    box.querySelector('form').onsubmit=e=>{e.preventDefault();resolve(s,field.value,'manual')};
    if(!s.success)field.focus({preventScroll:true});
  }
  function handleProduct(s,id,via,code){
    if(active!==s)return;
    match={via,id,code,scenario:s.scenario,origin:s.origin};
    hide(false);
    // 详情里再次点扫码时，替换本商品；不嵌套多层失效的详情状态。
    if(page==='product')back();
    openProduct(id,'cart',true);
  }
  function resolve(s,raw,via){
    if(active!==s)return;
    const code=String(raw||'').trim();
    const hits=goods.filter(g=>[g.code,...cartCodes(g)].includes(code));
    if(!hits.length){
      const hint=code?'未找到对应商品，请核对条码或代码。':'请输入商品条码或代码。';
      if(via==='manual'){
        $('manualHint').textContent=hint;
        $('scanEntry').querySelector('input').select();return;
      }
      s.unmatched=true;
      message(s,'未匹配到示例商品',hint+'本原型只收录 9 款商品。');return;
    }
    presentMatches(s,hits,via,code);
  }
  function presentMatches(s,hits,via,code){
    if(!s || s!==active)return;
    if(hits.length===1){handleProduct(s,hits[0].id,via,code);return}
    release(s);s.phase='choose';
    shell.querySelector('[data-camera=close]').setAttribute('aria-label','返回扫码');
    const area=$('viewfinder');area.className='readerStage isIdle hasChoices';
    area.innerHTML=`<div class="choiceSheet">
      <div class="choiceHeading"><h2>识别到 ${hits.length} 个商品</h2>
        <button type="button" data-camera="retry" aria-label="返回取景">${icon('Close',22)}</button></div>
      <p>请选择要订购的商品</p>
      <div class="choiceList">${hits.map(g=>`<button type="button" class="scanChoice" data-match="${g.id}" aria-label="${escapeText(g.name)}，${g.spec}，${warehouseNames[g.wh]}，商品代码 ${g.code}">
        ${art(g.id)}<span><b>${escapeText(g.name)}</b><small>${g.spec} · ${warehouseNames[g.wh]}</small>
        <small>商品代码 ${g.code}</small></span>${arrow()}</button>`).join('')}</div>
      <button type="button" class="readerAgain" data-camera="retry">${icon('Scan',18)}重新扫码</button>
    </div>`;
    area.querySelectorAll('[data-match]').forEach(el=>el.onclick=()=>handleProduct(s,+el.dataset.match,via,code));
    renderGuide();
  }
  // 将扫码框映射到 object-fit:cover 后的源坐标，避免识别邻近货架上的条码。
  function takeFrame(s){
    const v=s.video, vw=v.videoWidth, vh=v.videoHeight;
    const rect=$('reticle')?.getBoundingClientRect(), bounds=v.getBoundingClientRect();
    const {width:w,height:h}=bounds;
    if(!vw||!vh||!w||!h||!rect)return false;
    const scale=Math.max(w/vw,h/vh);
    const sw=Math.min(vw,rect.width*1.08/scale),sh=Math.min(vh,rect.height*1.08/scale);
    const left=(vw-sw)/2;
    const top=Math.max(0,Math.min(vh-sh,(vh-sh)/2+(rect.top-bounds.top+rect.height/2-h/2)/scale));
    const ratio=Math.min(1,960/Math.max(sw,sh));
    const cw=Math.round(sw*ratio), ch=Math.round(sh*ratio);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
    ctx.drawImage(v,left,top,sw,sh,0,0,cw,ch);return true;
  }
  async function pump(s){
    if(s!==active||s.phase!=='live')return;
    try{
      if(s.video.readyState>=2&&takeFrame(s)){
        const raw=await readCode(canvas,s.decode);
        if(s!==active||s.phase!=='live')return;
        if(raw&&s.blocked!==raw){resolve(s,raw,'camera');return}
        if(s.blocked){
          if(raw===s.blocked){s.sawPrevious=true;s.emptySince=0}
          else if(!s.sawPrevious||!s.emptySince)s.emptySince=performance.now();
          else if(performance.now()-s.emptySince>650){
            s.blocked='';shell.querySelector('.readSame').hidden=true;say(s,'将商品条码放入框内');
          }
        }
      }
      if(active===s&&s.phase==='live')s.timer=setTimeout(()=>pump(s),135);
    }catch{if(active===s&&s.phase==='live')fail(s,{name:'Decode'})}
  }
  async function camera(s){
    let request;
    try{
      const media=navigator.mediaDevices;
      if(!window.isSecureContext||!media?.getUserMedia){fail(s,{name:'Unsupported'});return}
      if(media.getSupportedConstraints&& !media.getSupportedConstraints().facingMode){
        fail(s,{name:'OverconstrainedError'});return;
      }
      // 在点击事件内立即发出，只申请后置视频，不回退到前置相机。
      request=media.getUserMedia({audio:false,video:{facingMode:{exact:'environment'},width:{ideal:1280},height:{ideal:720}}});
      s.warning=setTimeout(()=>{if(active===s&&s.phase==='start')say(s,'请允许访问后置摄像头，或选择下方其他方式')},4200);
      const stream=await request;
      if(s!==active||s.phase!=='start'||document.hidden){stopStream(stream);return}
      s.stream=stream;s.track=stream.getVideoTracks()[0];
      if(!s.track||s.track.getSettings?.().facingMode==='user'){fail(s,{name:'OverconstrainedError'});return}
      s.track.onended=()=>fail(s,{name:'NotReadableError'});
      s.video.srcObject=stream;
      await s.video.play();
      if(s!==active||s.phase!=='start')return;
      try{s.decode=(await decoder()).decode}catch{fail(s,{name:'Decode'});return}
      if(s!==active||s.phase!=='start')return;
      s.phase='live';clearTimeout(s.warning);
      $('viewfinder').classList.add('live');
      if(s.blocked)shell.querySelector('.readSame').hidden=false;
      say(s,s.blocked?'移开上一件商品，继续扫描':'将商品条码放入框内');
      pump(s);
    }catch(e){if(active===s&&s.phase==='start')fail(s,e)}
  }
  async function fromImage(s,file){
    if(s!==active)return;
    release(s);s.phase='image';
    const stage=$('viewfinder');
    stage.className='readerStage isIdle';stage.innerHTML='<p role="status">正在识别条码…</p>';
    try{
      const pic=new Image();
      s.fileURL=URL.createObjectURL(file);
      pic.src=s.fileURL;
      const [lib]=await Promise.all([decoder(),pic.decode()]);
      if(active!==s||s.phase!=='image')return;
      const ratio=Math.min(1,1600/Math.max(pic.naturalWidth,pic.naturalHeight));
      canvas.width=Math.round(pic.naturalWidth*ratio);canvas.height=Math.round(pic.naturalHeight*ratio);
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(pic,0,0,canvas.width,canvas.height);
      const raw=await readCode(canvas,lib.decode);
      if(active!==s||s.phase!=='image')return;
      if(raw)resolve(s,raw,'image');
      else message(s,'未识别到条码','请拍摄清晰、完整的商品条码，或使用手动输入。');
    }catch{if(active===s&&s.phase==='image')fail(s,{name:'Decode'})}
  }
  function open(via=defaultMode,options={}){
    const origin=options.origin||(via==='camera'||via==='preview'?via:active?.origin||defaultMode);
    const trigger=active?.trigger||document.activeElement;
    if(active)hide(false);
    if(sheet)closeSheet();
    clearTransientUI();guide.classList.remove('open');
    const s={phase:'start',trigger,...options,origin,mock:origin==='preview'};active=s;
    shell.setAttribute('aria-modal',String(!s.mock));
    $('phone').classList.toggle('demoScanning',s.mock);
    parts.forEach(id=>$(id).inert=true);
    $('mobileGuide').inert=true;
    $('phone').classList.add('scanning');shell.hidden=false;
    frame(s);
    if(via==='preview')preview(s);
    if(via==='camera')camera(s);
    if(via==='manual')manual(s);
    if(via==='next'){
      s.phase='ready';
      const stage=$('viewfinder');stage.className='readerStage isIdle';
      stage.innerHTML=`<div class="readerNotice"><span class="readerBadge">${icon('CircleCheck',32)}</span><h2>已加入采购车</h2><p>${escapeText(s.success||'')}<br>可继续扫码或前往采购车核对。</p><button class="readerRetry" data-camera="retry">${icon('ScanBarcode',19)}继续扫码</button></div>`;
      shell.querySelector('.readerSuccess')?.remove();
    }
    renderGuide();
  }
  function resume(id,n){
    const success=goods[id].name+'　已加 '+n+' 件';
    if(match?.via==='camera'&&match.id===id)open('camera',{blocked:match.code,success});
    else if(match?.origin==='preview')open('preview',{success});
    else open('next',{success,origin:'camera'});
    match=null;
  }
  shell.addEventListener('click',e=>{
    const action=e.target.closest('[data-camera]')?.dataset.camera;
    if(!active||!action)return;
    if(action==='close'){leave();return}
    if(action==='one'){selectScene('one');return}
    if(action==='search'){
      hide(false);
      if(page!=='search')navigate('search',true);
      else $('query')?.focus();
      return;
    }
    if(action==='cart'){hide(false);if(page!=='cart')navigate('cart');return}
    if(action==='retry'){returnToFinder();return}
    if(action==='manual'){open('manual');return}
    if(action==='file'){$('scanFile').click();return}
    if(action==='same'){active.blocked='';shell.querySelector('.readSame').hidden=true;say(active,'将商品条码放入框内')}
  });
  shell.addEventListener('change',e=>{
    if(e.target.id==='scanFile'&&e.target.files?.[0]&&active){
      const file=e.target.files[0];open('image');fromImage(active,file);
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&demoDetail()&&!guide.classList.contains('open')){
      e.stopImmediatePropagation();e.preventDefault();returnToFinder();return;
    }
    if(!active)return;
    if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();leave();return}
    if(e.key==='Tab'&&!active.mock){
      const controls=[...shell.querySelectorAll('input,button')].filter(el=>!el.disabled&&el.offsetWidth);
      const first=controls[0],last=controls.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  },true);
  document.addEventListener('click',e=>{
    if(demoDetail() && e.target.closest('button[data-do="back"]')){
      e.stopImmediatePropagation();returnToFinder();return;
    }
    if(active&&e.target.closest('#guide button[data-do]'))hide(false);
  },true);
  function interrupt(){
    if(!active||!['start','live'].includes(active.phase))return;
    message(active,'扫描已暂停','为保护隐私，已关闭摄像头。','继续扫码');
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
  window.addEventListener('pagehide',()=>hide(false));
  return {open,resume,demoGuide,isOpen:()=>Boolean(active),isPreview:()=>defaultMode==='preview'};
})();
