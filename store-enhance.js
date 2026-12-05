(() => {
  const A = window.AURA;
  if (!A) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const css = document.createElement('link'); css.rel='stylesheet'; css.href=new URL('store-enhance.css',document.baseURI).href; document.head.append(css);

  function applyTheme() {
    const theme=A.config.theme||{}; const root=document.documentElement;
    for(const [key,value] of Object.entries(theme)){ if(/^#[0-9a-f]{6}$/i.test(value)) root.style.setProperty(`--${key}`,value); }
    if(A.config.name) document.title=document.title.replace('AURA',A.config.name);
  }

  function addCurrencySwitch() {
    const tools=$('.header-tools'); if(!tools || $('#aura-currency')) return;
    const button=document.createElement('button'); button.type='button'; button.id='aura-currency'; button.className='currency-switch';
    const update=()=>{const currency=localStorage.getItem('aura:currency')||'IQD';button.textContent=currency==='USD'?'د.ع':'$';button.title=currency==='USD'?'عرض بالدينار العراقي':'عرض بالدولار';};
    button.onclick=()=>{localStorage.setItem('aura:currency',(localStorage.getItem('aura:currency')||'IQD')==='IQD'?'USD':'IQD');location.reload();}; update(); tools.append(button);
  }

  function addSecretEntry() {
    const publicLink=$('footer a[href="editor.html"]'); if(publicLink) publicLink.hidden=true;
    const trigger=$('.announcement'); if(!trigger || trigger.dataset.sarahReady) return; trigger.dataset.sarahReady='1'; let taps=0, timer;
    trigger.addEventListener('click',()=>{ taps++; clearTimeout(timer); timer=setTimeout(()=>{taps=0;},1800); if(taps>=5){taps=0;location.href=new URL('editor.html',document.baseURI).href;} });
  }

  function productById(id){return A.products.find(product=>product.id===id);}
  function renderQuickButtons(){
    $$('.product-card').forEach(card=>{ if(card.querySelector('[data-quick-view]')) return; const favorite=card.querySelector('[data-favorite]'); const id=favorite?.dataset.favorite; if(!id)return; const button=document.createElement('button'); button.type='button'; button.className='quick-view-button'; button.dataset.quickView=id; button.textContent='معاينة سريعة'; card.querySelector('.product-visual')?.append(button); });
  }

  function openQuickView(id){
    const p=productById(id); if(!p)return; let dialog=$('#aura-quick-dialog');
    if(!dialog){dialog=document.createElement('dialog');dialog.id='aura-quick-dialog';dialog.className='quick-dialog';document.body.append(dialog);}
    dialog.innerHTML=`<button class="quick-close" type="button" aria-label="إغلاق">×</button><div class="quick-content"><img src="${esc(p.images?.[0]||p.thumbnail||'assets/logo.jpg')}" alt="${esc(p.name)}"><div class="quick-copy"><span class="eyebrow">${esc(A.cats[p.category]||'AURA')}</span><h2>${esc(p.name)}</h2><div class="detail-price">${A.money(p.price)}</div><p>${esc(p.description||'تفاصيل القطعة متوفرة من المتجر.')}</p><form id="quick-form">${p.sizes?.length?`<label for="quick-size">المقاس</label><select id="quick-size" required><option value="">اختاري المقاس</option>${p.sizes.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`:`<label for="quick-size">المقاس</label><input id="quick-size" placeholder="اكتبي المقاس"><p class="field-note">المقاس يُؤكد مع المتجر.</p>`}${p.colors?.length?`<label for="quick-color">اللون</label><select id="quick-color" required><option value="">اختاري اللون</option>${p.colors.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`:`<label for="quick-color">اللون</label><input id="quick-color" placeholder="اكتبي اللون أو الموديل">`}<div class="quick-actions"><button class="btn" type="submit">أضيفي للسلة</button><a class="btn outline" href="products/${encodeURIComponent(p.id)}.html">التفاصيل</a></div></form></div></div>`;
    $('.quick-close',dialog).onclick=()=>dialog.close(); $('#quick-form',dialog).onsubmit=e=>{e.preventDefault();const size=$('#quick-size',dialog).value.trim(),color=$('#quick-color',dialog).value.trim();A.addToCart(p,size,color,1);dialog.close();}; dialog.showModal();
  }

  function createDrawer(){
    if($('#aura-cart-drawer'))return; const link=$('a[href="cart.html"]'); if(!link)return;
    link.addEventListener('click',event=>{event.preventDefault();const drawer=$('#aura-cart-drawer');renderDrawer();drawer.showModal();});
    const drawer=document.createElement('dialog');drawer.id='aura-cart-drawer';drawer.className='cart-drawer';document.body.append(drawer);
  }
  function renderDrawer(){
    const drawer=$('#aura-cart-drawer'); if(!drawer)return; const cart=A.cart, products=A.products; const items=cart.map((item,index)=>({item,index,p:productById(item.id)})).filter(x=>x.p);
    const count=cart.reduce((sum,item)=>sum+item.qty,0); const subtotal=items.reduce((sum,x)=>sum+(x.p.price||0)*x.item.qty,0); const fees=A.config.shippingFees||{};
    drawer.innerHTML=`<div class="drawer-head"><h2>سلتك <small>(${count})</small></h2><button class="drawer-close" type="button" aria-label="إغلاق">×</button></div><div class="drawer-body">${items.length?items.map(x=>`<article class="drawer-item"><img src="${esc(x.p.thumbnail||x.p.images?.[0]||'assets/logo.jpg')}" alt="${esc(x.p.name)}"><div><strong>${esc(x.p.name)}</strong><small>${esc(x.item.size||'المقاس للتأكيد')} · ${esc(x.item.color||'اللون للتأكيد')}</small><small>${A.money(x.p.price)} × ${x.item.qty}</small></div><button type="button" data-drawer-remove="${x.index}">إزالة</button></article>`).join(''):`<p class="drawer-empty">السلة فارغة حالياً.<br>اختاري قطعة حتى تبدأ الطلب.</p>`}<div class="drawer-province"><label for="drawer-province">المحافظة لحساب التوصيل</label><select id="drawer-province"><option value="">اختاري المحافظة</option>${Object.keys(fees).map(province=>`<option value="${esc(province)}">${esc(province)}</option>`).join('')}</select></div><div class="drawer-summary"><div class="summary-row"><span>مجموع القطع</span><strong>${subtotal?A.money(subtotal):'يُؤكد مع المتجر'}</strong></div><div class="summary-row aura-shipping-row"><span>التوصيل</span><strong>اختاري المحافظة</strong></div><a class="btn" href="checkout.html">إتمام الطلب</a></div></div>`;
    $('.drawer-close',drawer).onclick=()=>drawer.close(); $$('#drawer-province').forEach(()=>{}); const province=$('#drawer-province',drawer); province.onchange=()=>{$('.aura-shipping-row strong',drawer).textContent=province.value&&fees[province.value]!=null?A.money(fees[province.value]):'اختاري المحافظة';}; $$('[data-drawer-remove]',drawer).forEach(button=>button.onclick=()=>{cart.splice(Number(button.dataset.drawerRemove),1);A.save();renderDrawer();});
  }

  function enhanceCheckout(){
    if(document.body.dataset.page!=='checkout')return; const province=$('#province'), summary=$('.order-summary'); if(!province||!summary)return; const fees=A.config.shippingFees||{};
    const update=()=>{let row=$('.aura-shipping-row',summary); if(!row){row=document.createElement('div');row.className='summary-row aura-shipping-row';summary.prepend(row);}row.innerHTML=`<span>أجور التوصيل</span><strong>${province.value&&fees[province.value]!=null?A.money(fees[province.value]):'تُحسب حسب المحافظة'}</strong>`;}; province.addEventListener('change',update); update(); $('#checkout-form')?.addEventListener('submit',()=>setTimeout(()=>{const output=$('#order-text');if(output&&!output.value.includes('رقم الفاتورة')){const invoice='AURA-'+Date.now().toString(36).toUpperCase();output.value=`رقم الفاتورة: ${invoice}\n`+output.value;}if(output&&province.value&&fees[province.value]!=null&&!output.value.includes('أجور التوصيل'))output.value+=`\nأجور التوصيل: ${A.money(fees[province.value])}`;},0));
  }

  document.addEventListener('click',event=>{const quick=event.target.closest('[data-quick-view]');if(quick){event.preventDefault();openQuickView(quick.dataset.quickView);}});
  applyTheme(); addCurrencySwitch(); addSecretEntry(); renderQuickButtons(); createDrawer(); enhanceCheckout();
})();
