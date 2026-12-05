(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const DEFAULT_CATEGORIES = {women:'الملابس النسائية', men:'الملابس الرجالية', kids:'ملابس الأطفال', shoes:'الأحذية', home:'المنزلي'};
  const PROVINCES = ['بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','دهوك','كركوك','الأنبار','صلاح الدين','ديالى','واسط','بابل','الديوانية','المثنى','ذي قار','ميسان','حلبجة'];
  const state = {products:[], store:{}, selectedId:null, queuedImages:[], token:'', busy:false};
  const notify = (message, error = false) => { const el = $('#connection-result'); if (el) { el.textContent = message; el.className = 'connection-result'+(error?' error':' success'); } };
  const split = value => String(value || '').split(/[,،\n]/).map(x => x.trim()).filter(Boolean);
  const numberOrNull = value => value === '' || value == null ? null : Math.max(0, Number(value));
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = value => String(value || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,38) || `aura-${Date.now()}`;
  const today = () => new Date().toISOString().slice(0,10);
  const dataUrl = file => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });

  function showView(name) {
    $$('.admin-view').forEach(view => { const active = view.id === `view-${name}`; view.hidden = !active; view.classList.toggle('active-view', active); });
    $$('.admin-nav button').forEach(button => button.classList.toggle('active', button.dataset.view === name));
    if (name === 'products' && !state.selectedId) newProduct();
    if (name === 'categories') renderCategories();
    if (name === 'appearance') renderAppearance();
    if (name === 'delivery') renderDelivery();
  }

  function unlock() {
    $('#login-screen').hidden = true;
    $('#dashboard').hidden = false;
    sessionStorage.setItem('aura:sarah-unlocked','1');
    loadRemote();
  }

  async function loadRemote() {
    try {
      const [products, store] = await Promise.all([fetch('data/products.json', {cache:'no-store'}), fetch('data/store.json?admin=1', {cache:'no-store'})]);
      if (!products.ok || !store.ok) throw Error('تعذر تحميل بيانات المتجر.');
      state.products = await products.json();
      state.store = await store.json();
      state.store.categories = {...DEFAULT_CATEGORIES, ...(state.store.categories || {})};
      state.store.theme = {paper:'#faf9f6', brown:'#332a22', gold:'#9c8054', cream:'#eee9df', ...(state.store.theme || {})};
      state.store.shippingFees = state.store.shippingFees || {};
      renderAll();
      $('#status-detail').textContent = `آخر قراءة للبيانات: ${new Date().toLocaleTimeString('ar-IQ',{hour:'2-digit',minute:'2-digit'})}`;
    } catch (error) {
      $('#status-detail').textContent = error.message;
      notify(error.message, true);
    }
  }

  function renderAll() {
    $('#stat-products').textContent = state.products.length;
    $('#stat-active').textContent = state.products.filter(p => p.active !== false).length;
    $('#stat-categories').textContent = Object.keys(state.store.categories || {}).length;
    renderCategoryOptions(); renderProducts(); renderCategories(); renderAppearance(); renderDelivery();
    const remembered = sessionStorage.getItem('aura:github-token');
    if (remembered) { state.token = remembered; $('#gh-token').value = remembered; $('#github-status').textContent = 'GitHub مربوط بهذا الجهاز'; }
  }

  function renderCategoryOptions() {
    const select = $('#p-category');
    select.innerHTML = Object.entries(state.store.categories).map(([key, label]) => `<option value="${escapeHtml(key)}">${escapeHtml(label)}</option>`).join('');
  }

  function renderProducts() {
    const query = ($('#product-search').value || '').trim().toLowerCase();
    const filter = $('#product-filter').value;
    const list = state.products.filter(p => (!query || `${p.name} ${p.sku || ''}`.toLowerCase().includes(query)) && (filter === 'all' || filter === 'active' && p.active !== false || filter === 'hidden' && p.active === false));
    $('#product-list').innerHTML = list.length ? list.map(p => `<button type="button" class="product-row ${p.id === state.selectedId ? 'active':''}" data-product-id="${escapeHtml(p.id)}"><img src="${escapeHtml(p.thumbnail || p.images?.[0] || 'assets/logo.jpg')}" alt=""><span><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(state.store.categories[p.category] || p.category)} · ${p.price == null ? 'استفسار' : new Intl.NumberFormat('ar-IQ').format(p.price)+' د.ع'}</small></span><b>${p.active === false ? 'مخفي':'ظاهر'}</b></button>`).join('') : '<p class="empty-admin">لا توجد منتجات مطابقة.</p>';
    $$('[data-product-id]').forEach(button => button.onclick = () => selectProduct(button.dataset.productId));
  }

  function clearProductForm() { $('#product-fields').disabled = true; $('#form-title').textContent = 'اختاري منتجاً'; $('#form-state').textContent = 'مسودة'; $('#image-preview').innerHTML = ''; state.queuedImages = []; }
  function selectProduct(id) {
    const product = state.products.find(p => p.id === id); if (!product) return;
    state.selectedId = id; state.queuedImages = []; $('#product-fields').disabled = false;
    $('#form-title').textContent = product.name; $('#form-state').textContent = product.active === false ? 'مخفي':'ظاهر';
    $('#p-name').value = product.name || ''; $('#p-sku').value = product.sku || ''; $('#p-category').value = product.category || Object.keys(state.store.categories)[0]; $('#p-price').value = product.price ?? ''; $('#p-old-price').value = product.compareAtPrice ?? ''; $('#p-stock').value = product.stock ?? ''; $('#p-description').value = product.description || ''; $('#p-sizes').value = (product.sizes || []).join('، '); $('#p-colors').value = (product.colors || []).join('، '); $('#p-images').value = (product.images || []).join('\n'); $('#p-source').value = product.source || ''; $('#p-date').value = product.publishedAt || today(); $('#p-active').checked = product.active !== false; $('#p-upload').value = '';
    renderImagePreview(product.images || []); renderProducts();
  }

  function newProduct() {
    state.selectedId = null; state.queuedImages = []; $('#product-fields').disabled = false; $('#product-form').reset(); $('#p-category').value = Object.keys(state.store.categories)[0] || 'women'; $('#p-date').value = today(); $('#p-active').checked = true; $('#form-title').textContent = 'منتج جديد'; $('#form-state').textContent = 'جديد'; $('#p-images').value = ''; $('#image-preview').innerHTML = ''; renderProducts();
  }

  function renderImagePreview(images) {
    $('#image-preview').innerHTML = images.map((image, index) => `<div><img src="${escapeHtml(image)}" alt="صورة ${index+1}"><button type="button" data-remove-image="${index}" aria-label="إزالة الصورة">×</button></div>`).join('');
    $$('[data-remove-image]').forEach(button => button.onclick = () => { const lines = $('#p-images').value.split('\n').map(x=>x.trim()).filter(Boolean); lines.splice(Number(button.dataset.removeImage), 1); $('#p-images').value = lines.join('\n'); renderImagePreview(lines); });
  }

  function readFormProduct() {
    const old = state.products.find(p => p.id === state.selectedId) || {};
    const name = $('#p-name').value.trim(); if (!name) throw Error('اكتبي اسم المنتج أولاً.');
    const id = old.id || `${slug(name)}-${Date.now().toString(36)}`;
    const images = $('#p-images').value.split('\n').map(x=>x.trim()).filter(Boolean).concat(state.queuedImages.map(x => x.data));
    return {...old, id, sku: $('#p-sku').value.trim() || `AURA-${String(state.products.length+1).padStart(3,'0')}`, name, category: $('#p-category').value, description: $('#p-description').value.trim(), price: numberOrNull($('#p-price').value), compareAtPrice: numberOrNull($('#p-old-price').value), stock: numberOrNull($('#p-stock').value), sizes: split($('#p-sizes').value), colors: split($('#p-colors').value), images: images.length ? images : ['assets/logo.jpg'], thumbnail: images[0] || 'assets/logo.jpg', source: $('#p-source').value.trim(), publishedAt: $('#p-date').value || today(), active: $('#p-active').checked};
  }

  function renderCategories() {
    $('#category-list').innerHTML = Object.entries(state.store.categories || {}).map(([key, label]) => `<div class="category-row" data-category-row="${escapeHtml(key)}"><label dir="ltr">${escapeHtml(key)}</label><input value="${escapeHtml(label)}" aria-label="اسم قسم ${escapeHtml(key)}"><button type="button" data-remove-category="${escapeHtml(key)}">حذف</button></div>`).join('');
    $$('#category-list input').forEach(input => input.oninput = () => { const key = input.closest('[data-category-row]').dataset.categoryRow; state.store.categories[key] = input.value.trim() || key; renderCategoryOptions(); $('#stat-categories').textContent = Object.keys(state.store.categories).length; });
    $$('[data-remove-category]').forEach(button => button.onclick = () => { const key = button.dataset.removeCategory; if (Object.keys(DEFAULT_CATEGORIES).includes(key)) { notify('خلي الأقسام الأساسية موجودة حتى ما تختفي روابط المتجر.', true); return; } delete state.store.categories[key]; renderCategories(); renderCategoryOptions(); });
  }

  function renderAppearance() {
    const s=state.store, t=s.theme || {};
    $('#s-name').value=s.name || 'AURA'; $('#s-instagram').value=s.instagram || ''; $('#s-tiktok').value=s.tiktok || ''; $('#s-rate').value=s.usdRate || 1300; $('#s-delivery-note').value=s.deliveryNote || ''; $('#s-whatsapp').checked=!!s.whatsappEnabled; $('#s-phone').value=s.whatsappPhone || '';
    for (const key of ['paper','brown','gold','cream']) $(`#theme-${key}`).value=t[key] || '#ffffff';
  }

  function renderDelivery() {
    const fees=state.store.shippingFees || {}; $('#province-fees').innerHTML=PROVINCES.map(province => `<div class="fee-row"><label for="fee-${escapeHtml(province)}">${escapeHtml(province)}</label><input id="fee-${escapeHtml(province)}" data-fee-province="${escapeHtml(province)}" type="number" min="0" step="500" inputmode="numeric" value="${fees[province] ?? ''}" placeholder="غير محدد"></div>`).join('');
  }

  function updateStateFromForms() {
    state.store.name=$('#s-name').value.trim() || 'AURA'; state.store.instagram=$('#s-instagram').value.trim(); state.store.tiktok=$('#s-tiktok').value.trim(); state.store.usdRate=numberOrNull($('#s-rate').value) || 1300; state.store.deliveryNote=$('#s-delivery-note').value.trim(); state.store.whatsappEnabled=$('#s-whatsapp').checked; state.store.whatsappPhone=$('#s-phone').value.trim(); state.store.theme={paper:$('#theme-paper').value,brown:$('#theme-brown').value,gold:$('#theme-gold').value,cream:$('#theme-cream').value}; state.store.shippingFees={}; $$('[data-fee-province]').forEach(input => { if (input.value !== '') state.store.shippingFees[input.dataset.feeProvince]=Number(input.value); });
  }

  function rememberToken() { state.token=$('#gh-token').value.trim(); if (state.token) sessionStorage.setItem('aura:github-token',state.token); $('#github-status').textContent=state.token?'GitHub مربوط بهذا الجهاز':'GitHub غير مربوط'; }
  function apiUrl(path) { const repo=$('#gh-repo').value.trim(); const branch=$('#gh-branch').value.trim() || 'main'; return {url:`https://api.github.com/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`, repo, branch}; }
  async function githubGet(path) { rememberToken(); if (!state.token) throw Error('اربط GitHub أولاً بوضع Fine-grained token.'); const {url}=apiUrl(path); const response=await fetch(url,{headers:{Authorization:`Bearer ${state.token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}}); if (response.status===404) return null; const data=await response.json(); if(!response.ok) throw Error(data.message || 'فشل الاتصال بـ GitHub.'); return data; }
  const utf8Base64 = text => { const bytes=new TextEncoder().encode(text); let binary=''; bytes.forEach(byte=>binary+=String.fromCharCode(byte)); return btoa(binary); };
  const dataBase64 = value => String(value).split(',')[1] || '';
  async function githubPut(path, content, message, sha=null) { const {url,repo,branch}=apiUrl(path); const body={message,content,branch}; if(sha) body.sha=sha; const response=await fetch(`https://api.github.com/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,{method:'PUT',headers:{Authorization:`Bearer ${state.token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:JSON.stringify(body)}); const data=await response.json(); if(!response.ok) throw Error(data.message || `فشل حفظ ${path}`); return data; }
  async function githubPutBase64(path, base64, message) { const old=await githubGet(path); return githubPut(path,base64,message,old?.sha || null); }
  async function testGithub() { try { rememberToken(); if(!state.token) throw Error('اكتبي Fine-grained token أولاً.'); const {repo}=apiUrl('data/store.json'); const response=await fetch(`https://api.github.com/repos/${repo}`,{headers:{Authorization:`Bearer ${state.token}`,Accept:'application/vnd.github+json'}}); const data=await response.json(); if(!response.ok) throw Error(data.message || 'تعذر الوصول للمستودع.'); $('#github-status').textContent='GitHub متصل'; notify(`تم الاتصال بنجاح بالمستودع ${data.full_name}.`); } catch(error) { notify(error.message,true); } }

  function productPage(p) { const title=escapeHtml(p.name); const description=escapeHtml(p.description || 'تفاصيل المنتج من متجر AURA.'); return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="../"><title>${title} | AURA</title><meta name="description" content="${description}"><meta name="theme-color" content="#332a22"><link rel="icon" href="assets/logo.jpg"><link rel="stylesheet" href="styles.css"><script src="app-whatsapp-v1.js" defer></script></head><body data-page="product" data-product="${escapeHtml(p.id)}"><div id="loader" aria-hidden="true"><img src="assets/logo.jpg" width="90" height="90" alt=""><span>AURA</span></div><header id="header"></header><main id="main" tabindex="-1"><div class="page-heading"><h1>${title}</h1><p>${description}</p></div></main><footer id="footer"></footer><div id="toast" role="status" aria-live="polite"></div></body></html>`; }

  async function publishGithub() {
    if (state.busy) return; state.busy=true; const button=$('#publish-github'); button.disabled=true; button.textContent='جارِ النشر...';
    try {
      rememberToken(); if(!state.token) throw Error('اكتبي Fine-grained token أولاً.'); updateStateFromForms();
      const productFile=await githubGet('data/products.json'); const storeFile=await githubGet('data/store.json'); if(!productFile || !storeFile) throw Error('ملفات المتجر الأساسية غير موجودة.');
      const published=[];
      for (let i=0;i<state.products.length;i++) { const original=state.products[i]; const copy=JSON.parse(JSON.stringify(original)); copy.images=[]; for(let j=0;j<(original.images||[]).length;j++){ const image=original.images[j]; if(String(image).startsWith('data:image/')){ const mime=image.slice(5,image.indexOf(';')); const ext=mime==='image/png'?'png':mime==='image/webp'?'webp':'jpg'; const path=`assets/products/${copy.id}-${j}.${ext}`; notify(`رفع صورة ${j+1} من منتج ${i+1}...`); await githubPutBase64(path,dataBase64(image),`Add product image ${copy.id}`); copy.images.push(path); } else copy.images.push(image); } copy.thumbnail=copy.images[0] || 'assets/logo.jpg'; published.push(copy); const pagePath=`products/${copy.id}.html`; if(!await githubGet(pagePath)) await githubPut(pagePath,utf8Base64(productPage(copy)),`Add product page ${copy.id}`); }
      const newProducts=JSON.stringify(published,null,2); const newStore=JSON.stringify({...state.store,reviewedAt:today()},null,2); notify('حفظ بيانات المنتجات...'); await githubPut('data/products.json',utf8Base64(newProducts),'Update AURA product catalogue',productFile.sha); notify('حفظ إعدادات المتجر...'); await githubPut('data/store.json',utf8Base64(newStore),'Update AURA store settings',storeFile.sha); state.products=published; state.store={...state.store,reviewedAt:today()}; renderAll(); $('#store-status').textContent='تم النشر بنجاح'; $('#status-detail').textContent='انتظري حتى يكتمل بناء GitHub Pages ثم افتحي المتجر.'; notify('تم النشر على GitHub. انتظري دقيقة أو دقيقتين حتى يظهر على المتجر.');
    } catch(error) { notify(error.message,true); } finally { state.busy=false; button.disabled=false; button.textContent='حفظ ونشر كل التعديلات'; }
  }

  $('#login-form').onsubmit = event => { event.preventDefault(); if ($('#admin-code').value === 'sarah') unlock(); else $('#login-error').textContent='الرمز غير صحيح. حاولي مرة ثانية.'; };
  $('#logout').onclick = () => { sessionStorage.removeItem('aura:sarah-unlocked'); sessionStorage.removeItem('aura:github-token'); location.reload(); };
  $$('.admin-nav button,[data-view]').forEach(button => button.onclick = () => showView(button.dataset.view));
  $('#new-product').onclick = () => { showView('products'); newProduct(); };
  $('#product-search').oninput = renderProducts; $('#product-filter').onchange = renderProducts;
  $('#p-upload').onchange = async event => { state.queuedImages=[]; for(const file of [...event.target.files]){ if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>4*1024*1024){notify('الصور يجب أن تكون JPG أو PNG أو WebP وأقل من 4MB.',true);continue;} state.queuedImages.push({data:await dataUrl(file),name:file.name}); } const existing=$('#p-images').value.split('\n').map(x=>x.trim()).filter(Boolean); renderImagePreview(existing.concat(state.queuedImages.map(x=>x.data))); };
  $('#product-form').onsubmit = event => { event.preventDefault(); try { const product=readFormProduct(); const index=state.products.findIndex(p=>p.id===state.selectedId); if(index>=0) state.products[index]=product; else state.products.push(product); state.selectedId=product.id; selectProduct(product.id); $('#form-state').textContent='تعديل غير منشور'; notify('تم حفظ التعديل داخل اللوحة. اضغطي «حفظ ونشر» حتى يظهر للزوار.'); } catch(error) { notify(error.message,true); } };
  $('#archive-product').onclick = () => { if(!state.selectedId)return; const p=state.products.find(x=>x.id===state.selectedId); if(p){p.active=!p.active;selectProduct(p.id);renderProducts();notify(p.active?'تم إظهار المنتج داخل المسودة.':'تم إخفاء المنتج داخل المسودة.');} };
  $('#delete-product').onclick = () => { if(!state.selectedId)return; if(!confirm('حذف المنتج من بيانات المتجر؟'))return; state.products=state.products.filter(p=>p.id!==state.selectedId); state.selectedId=null; clearProductForm(); renderProducts(); notify('تم حذف المنتج من المسودة.'); };
  $('#add-category').onclick = () => { const key=`category-${Date.now().toString(36)}`; state.store.categories[key]='قسم جديد'; renderCategories(); renderCategoryOptions(); notify('أضيف قسم جديد. اكتبي اسمه ثم انشري التعديلات.'); };
  $('#appearance-form').onsubmit = event => { event.preventDefault(); updateStateFromForms(); notify('تم حفظ إعدادات الهوية داخل اللوحة.'); };
  $('#delivery-form').onsubmit = event => { event.preventDefault(); updateStateFromForms(); notify('تم حفظ أجور التوصيل داخل اللوحة.'); };
  $('#gh-token').oninput = () => { state.token=$('#gh-token').value.trim(); $('#github-status').textContent=state.token?'GitHub جاهز للاختبار':'GitHub غير مربوط'; };
  $('#test-github').onclick=testGithub; $('#publish-github').onclick=publishGithub;
  if(sessionStorage.getItem('aura:sarah-unlocked')==='1') unlock();
})();
