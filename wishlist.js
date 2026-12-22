const defaultWishLists = ['Bebê','Casa','Moda','Pessoal','Outros'];
const allWishes = '';

function wishProducts() {
  return data.wishes.filter(record => record.kind !== 'list');
}

function wishLists() {
  const lists = new Map(defaultWishLists.map(name => ['list:' + name, {id:'list:' + name, name}]));
  for (const product of wishProducts()) {
    if (product.listId) continue;
    const name = product.category || 'Outros';
    if (!lists.has('list:' + name)) lists.set('list:' + name, {id:'list:' + name,name});
  }
  for (const list of data.wishes.filter(record => record.kind === 'list')) lists.set(list.id,list);
  return [...lists.values()];
}

function wishListId(product) {
  return product.listId || 'list:' + (product.category || 'Outros');
}

let selectedWishList = allWishes;
let onlyWishFavorites = false;
let renderedWishCards;
let editingWish;
let wishThumbnail = '';
let wishPhotoBlob;
let wishPhotoSequence = 0;
const validWishThumbnail = value=>typeof value==='string' && value.length<=48000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value);

function updateWishPhotoPreview() {
  const preview = $('wishPhotoPreview');
  preview.hidden = !validWishThumbnail(wishThumbnail);
  if (preview.hidden) preview.removeAttribute('src');
  else preview.src = wishThumbnail;
}

async function prepareWishPhoto(blob) {
  if (!blob?.type.startsWith('image/') || blob.size>20*1024*1024) {
    $('wishLookupStatus').textContent = 'Escolha uma imagem de até 20 MB.';
    return;
  }
  wishPhotoBlob = blob;
  const version = ++wishPhotoSequence;
  const source = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    if (version!==wishPhotoSequence) return;
    const crop = $('wishPhotoCrop').checked;
    const width = crop ? Math.min(image.width,image.height) : image.width;
    const height = crop ? width : image.height;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    for (const size of [480,360,280,200,140]) {
      const scale = Math.min(1,size/Math.max(width,height));
      canvas.width = Math.max(1,Math.round(width*scale));
      canvas.height = Math.max(1,Math.round(height*scale));
      context.fillStyle = '#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,(image.width-width)/2,(image.height-height)/2,width,height,0,0,canvas.width,canvas.height);
      const thumbnail = canvas.toDataURL('image/jpeg',.72);
      if (!validWishThumbnail(thumbnail)) continue;
      wishThumbnail = thumbnail;
      updateWishPhotoPreview();
      $('wishLookupStatus').textContent = 'Foto preparada. Salve o produto para guardar a imagem.';
      return;
    }
    throw new Error();
  } catch {
    if (version===wishPhotoSequence) $('wishLookupStatus').textContent = 'Não foi possível preparar esta imagem. Tente uma captura de tela em JPEG ou PNG.';
  } finally { URL.revokeObjectURL(source); }
}

function renderWishlist() {
  const lists = wishLists();
  const products = wishProducts();
  const current = $('wishCategory').value;
  const options = lists.map(list=>`<option value="${esc(list.id)}">${esc(list.name)}</option>`).join('');
  $('wishCategory').innerHTML = options;
  $('wishCategory').value = lists.some(list=>list.id===current) ? current : (selectedWishList || lists[0].id);
  const listSelector = $('wishListToRename');
  const renameTarget = listSelector.value;
  listSelector.innerHTML = options;
  if (lists.some(list=>list.id===renameTarget)) listSelector.value = renameTarget;
  $('wishFilters').innerHTML = '<option value="">Todas as listas</option>' + options;
  $('wishFilters').value = selectedWishList;
  $('wishFavorites').setAttribute('aria-pressed', String(onlyWishFavorites));
  $('wishFavorites').classList.toggle('alt', !onlyWishFavorites);
  $('wishFavorites').textContent = onlyWishFavorites ? '♥ Favoritos' : '♡ Favoritos';
  $('wishPriorityFilterLabel').hidden = !onlyWishFavorites;
  const priority = $('wishPriorityFilter').value;
  const visible = products.filter(product=>(!selectedWishList || wishListId(product)===selectedWishList) &&
    (!onlyWishFavorites || product.fav && (!priority ||
      (product.favoritePriority || 'unassigned') === priority)));
  const priced = visible.filter(product=>amountInCents(product.price) > 0 || /^0+(?:[.,]0{1,2})?$/.test(String(product.price ?? '')));
  const total = priced.reduce((sum,product)=>sum+amountInCents(product.price),0);
  const missing = visible.length - priced.length;
  $('wishCount').textContent = visible.length + (visible.length === 1 ? ' item' : ' itens');
  $('wishTotal').textContent = (onlyWishFavorites ? 'Total dos favoritos' : selectedWishList ? 'Total da lista' : 'Total de todas as listas') + ' · ' + money(total);
  $('wishAverage').textContent = onlyWishFavorites && priced.length
    ? 'Média por item com preço · ' + money(Math.round(total / priced.length)) : '';
  $('wishMissingPrices').textContent = missing ? missing + (missing === 1 ? ' item sem preço' : ' itens sem preço') : '';
  const names = new Map(lists.map(list=>[list.id,list.name]));
  const cards = visible.map(product=>{
      const url = wishLegacyStoreUrl(product);
      const image = validWishThumbnail(product.thumbnail) ? product.thumbnail : (url === wishStoreUrl(product.image) ? '' : publicProductUrl(product.image));
      const name = esc(product.name);
      const link = url ? `href="${esc(url)}" target="_blank" rel="noopener noreferrer"` : '';
      const photo = image ? `<img class="wish-photo" hidden src="${esc(image)}" alt="" referrerpolicy="no-referrer">` : '';
      return `<div class="wishcard"><div class="wish-photo-frame">
        ${url && photo ? `<a class="wish-photo-link" ${link} aria-label="Abrir ${name} na loja" hidden>${photo}</a>` : photo}
        <div class="wish-photo-status"><small class="muted" hidden>Foto indisponível</small>
        <button type="button" class="alt" data-wish-action="photo" data-id="${esc(product.id)}">Adicionar foto</button></div>
        </div>
        <div class="wishheart"></div><strong>${url ? `<a class="wish-product-link" ${link}>${name}</a>` : name}</strong>
        <small>${esc(names.get(wishListId(product)) || 'Outros')}</small>
        ${url?`<small>${esc(new URL(url).hostname.replace(/^www\./,''))}</small>`:''}
        <label class="checkline"><input type="checkbox" data-wish-bought="${esc(product.id)}" ${product.bought?'checked':''}> Comprado</label>
        <div class="wishprice">${product.price ? money(amountInCents(product.price)) : 'Preço não informado'}</div>
        <div class="wish-card-actions">${url?`<a ${link} class="linkbtn">Abrir loja ↗</a>`:
          `<button type="button" class="alt" data-wish-action="link" data-id="${esc(product.id)}">Adicionar link</button>`}
        <details class="wish-actions" data-wish-menu="${esc(product.id)}"><summary aria-label="Opções de ${esc(product.name)}" title="Opções">⋯</summary><div class="wish-action-menu">${workspaceButton('Planejar compra','wishPlan',product.id)}${workspaceButton('Criar meta','wishGoal',product.id)}
        ${workspaceButton('Registrar despesa','wishPaid',product.id)}${workspaceButton('Vincular ao Matteo','wishBaby',product.id)}
        <button class="alt" data-wish-action="edit" data-id="${esc(product.id)}">Editar</button>
        <label>Prioridade<select data-wish-priority="${esc(product.id)}"><option value="">Sem prioridade</option>
        <option value="1">Favoritos 1</option><option value="2">Favoritos 2</option></select></label>
        <button class="alt" data-wish-action="fav" data-id="${esc(product.id)}"></button>
        <button class="alt" data-wish-action="delete" data-id="${esc(product.id)}" aria-label="Excluir desejo">Excluir</button></div></details></div></div>`;
    }).join('') || (onlyWishFavorites ? '<p class="muted">Nenhum favorito nesta seleção.</p>' :
      '<p class="muted">Nenhum produto nesta lista.</p>');
  const container = $('wishItems');
  if (cards !== renderedWishCards) {
    const openMenus = new Set([...container.querySelectorAll('details[open]')].map(menu=>menu.dataset.wishMenu));
    container.innerHTML = cards;
    for (const menu of container.querySelectorAll('details')) {
      menu.open = openMenus.has(menu.dataset.wishMenu);
    }
    renderedWishCards = cards;
  }
  const favoriteButtons = container.querySelectorAll('[data-wish-action="fav"]');
  favoriteButtons.forEach((button,index)=>{
    const favorite = Boolean(visible[index].fav);
    const heart = button.closest('.wishcard').querySelector('.wishheart');
    const label = favorite ? '♥ Favorito' : '♡ Favoritar';
    if (button.textContent !== label) button.textContent = label;
    if (heart.textContent !== label[0]) heart.textContent = label[0];
    const select = button.closest('.wishcard').querySelector('[data-wish-priority]');
    const priority = favorite ? visible[index].favoritePriority || '' : '';
    if (select.value !== priority) select.value = priority;
  });
}

function wishLegacyStoreUrl(product) {
  const address = wishStoreUrl(product?.url);
  if (address) return address;
  const legacy = wishStoreUrl(product?.image);
  if (!legacy) return '';
  try {
    const host = new URL(legacy).hostname.toLowerCase();
    return /(^|\\.)(tiktok\\.com|shopee\\.com\\.br|shein\\.com|amazon\\.com\\.br|lojasrenner\\.com\\.br|magazineluiza\\.com\\.br|mercadolivre\\.com\\.br|meli\\.la|aliexpress\\.com)$/.test(host) ? legacy : '';
  } catch { return ''; }
}

function wishStoreUrl(value) {
  const text = String(value || '').trim();
  const markdown = /^\[[^\]]*\]\((https?:\/\/[^\s]+)\)$/i.exec(text);
  const address = markdown ? markdown[1].replace(/\\&/g,'&') : text;
  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::[0-9]+)?(?:[/?#]|$)/i.test(address)) {
    return safeStoreUrl('https://' + address);
  }
  if (!/\s/.test(address)) return safeStoreUrl(address);
  // Alguns apps incluem o nome do produto junto do endereço ao compartilhar.
  const links = address.match(/https?:\/\/[^\s<>"']+/gi) || [];
  return links.length === 1 ? safeStoreUrl(links[0].replace(/[.,;!?]+$/,'')) : '';
}

function publicProductUrl(value, base) {
  if (!value) return '';
  try {
    const url = new URL(value,base);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname) ||
      /\.(?:localhost|local|internal|test|invalid|example)$/i.test(url.hostname)) return '';
    return url.href;
  } catch { return ''; }
}

function parseProductDetails(html, url) {
  // O conteúdo da loja é analisado em um template inerte, sem executar scripts ou carregar elementos.
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  const meta = key=>[...root.querySelectorAll('meta')].find(node=>
    node.getAttribute('property')===key || node.getAttribute('name')===key || node.getAttribute('itemprop')===key)?.content;
  function productObject(node) {
    if (Array.isArray(node)) return node.map(productObject).find(Boolean);
    if (!node || typeof node !== 'object') return undefined;
    return [node['@type']].flat().some(type=>typeof type==='string' && /(?:^|[/#])Product$/.test(type))
      ? node : productObject(node['@graph']) || productObject(node.mainEntity);
  }
  const product = [...root.querySelectorAll('script[type="application/ld+json"]')].map(node=>{
    try { return productObject(JSON.parse(node.textContent)); } catch { return undefined; }
  }).find(Boolean);
  const offer = [product?.offers].flat().find(item=>item?.priceCurrency==='BRL' && item.price != null);
  const currency = offer?.priceCurrency || meta('product:price:currency') || meta('og:price:currency') || meta('priceCurrency');
  const value = String(offer?.price ?? meta('product:price:amount') ?? meta('og:price:amount') ?? meta('price') ?? '');
  const image = [product?.image].flat().map(item=>typeof item==='string'?item:item?.url || item?.contentUrl).find(Boolean);
  return {
    name:String(product?.name || meta('og:title') || '').trim().slice(0,140),
    image:publicProductUrl(image || meta('og:image:secure_url') || meta('og:image') || meta('twitter:image'),url),
    price:currency?.toUpperCase()==='BRL' && /^\d{1,9}(?:[.,]\d{1,2})?$/.test(value) ? value.replace(',','.') : ''
  };
}

async function lookupWishProduct() {
  const input = $('wishUrl');
  const url = publicProductUrl(wishStoreUrl(input.value));
  const status = $('wishLookupStatus');
  if (!url) { status.textContent = 'Informe um link HTTPS público do produto.'; return; }
  const button = $('wishLookup');
  button.disabled = true;
  status.textContent = 'Buscando dados do produto…';
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),8000);
  try {
    const response = await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'follow',
      signal:controller.signal});
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error();
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = '';
    let bytes = 0;
    try {
      while (bytes < 1500000) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.length;
        html += decoder.decode(part.value,{stream:true});
      }
    } finally { await reader.cancel(); }
    if (publicProductUrl(wishStoreUrl(input.value))!==url) { status.textContent = ''; return; }
    const details = parseProductDetails(html,publicProductUrl(response.url) || url);
    const matched = [['wishName',details.name],['wishPrice',details.price],['wishImage',details.image]];
    for (const [id,value] of matched) {
      if (!$(id).value && value) $(id).value = value;
    }
    status.textContent = matched.some(([,value])=>value)
      ? 'Dados disponíveis preenchidos. Confira o preço e a variante antes de salvar.'
      : 'A loja não informou foto ou preço em reais. Você pode preencher manualmente.';
  } catch {
    status.textContent = 'A loja não disponibilizou os dados por este link. Você pode salvar o link e preencher os campos manualmente.';
  } finally { clearTimeout(timer); button.disabled = false; }
}

function updateWishList(id, name) {
  const listName = name.trim();
  if (!listName || wishLists().some(list=>list.id!==id && list.name.toLocaleLowerCase('pt-BR')===listName.toLocaleLowerCase('pt-BR'))) {
    alert('Escolha um nome diferente para a lista.');
    return false;
  }
  const existing = data.wishes.find(record=>record.id===id && record.kind==='list');
  if (existing) existing.name = listName;
  else data.wishes.push({id,kind:'list',name:listName});
  selectedWishList = id;
  save();
  $('wishCategory').value = id;
  return true;
}

function initWishlist() {
  $('wishCreateList').onsubmit = event=>{
    event.preventDefault();
    if (updateWishList(uid(),$('wishNewListName').value)) event.target.reset();
  };
  $('wishRenameList').onsubmit = event=>{
    event.preventDefault();
    if (updateWishList($('wishListToRename').value,$('wishRenamedListName').value)) $('wishRenamedListName').value = '';
  };
  $('wishLookup').onclick = lookupWishProduct;
  $('wishUrl').addEventListener('paste',event=>{
    const shared = event.clipboardData?.getData('text/plain');
    const address = wishStoreUrl(shared);
    if (address) {
      event.preventDefault();
      $('wishUrl').value = address;
    }
    setTimeout(()=>{
      if (!$('wishLookup').disabled && publicProductUrl(wishStoreUrl($('wishUrl').value)) && !$('wishName').value) lookupWishProduct();
    },0);
  });
  $('wishFile').onchange = event=>{ if (event.target.files[0]) prepareWishPhoto(event.target.files[0]); };
  $('wishPhotoCrop').onchange = ()=>{ if (wishPhotoBlob) prepareWishPhoto(wishPhotoBlob); };
  $('wishPhotoDrop').onpaste = event=>{
    const file = [...(event.clipboardData?.files || [])].find(item=>item.type.startsWith('image/'));
    if (file) { event.preventDefault(); prepareWishPhoto(file); }
  };
  $('wishPhotoRemove').onclick = ()=>{
    wishPhotoSequence++;
    wishThumbnail = '';
    wishPhotoBlob = undefined;
    $('wishFile').value = $('wishImage').value = '';
    updateWishPhotoPreview();
  };
  $('wishPriorityFilter').onchange = renderWishlist;
  $('wishItems').onchange = event=>{
    if (event.target.matches('[data-wish-priority]')) {
      const product = wishProducts().find(row=>row.id===event.target.dataset.wishPriority);
      if (!product) return;
      product.favoritePriority = event.target.value;
      if (product.favoritePriority) product.fav = true;
      save();
      return;
    }
    const product = wishProducts().find(row=>row.id===event.target.dataset.wishBought);
    if (product) { product.bought = event.target.checked; save(); }
  };
  $('wishCancelEdit').onclick = clearWishEditor;
  $('wishForm').onsubmit = event=>{
    event.preventDefault();
    const address = $('wishUrl').value.trim();
    const current = editingWish && wishProducts().find(product=>product.id===editingWish);
    const url = wishStoreUrl(address) || (!address && current ? wishLegacyStoreUrl(current) : '');
    const image = $('wishImage').value.trim();
    if ((address && !url) || (image && !publicProductUrl(image))) {
      alert('Confira o endereço da loja e o link HTTPS da foto.');
      return;
    }
    const name = $('wishName').value.trim();
    if (!name) return;
    const listId = $('wishCategory').value;
    if (editingWish && !current) { clearWishEditor(); return; }
    const existingBytes = wishProducts().filter(item=>item.id!==current?.id && validWishThumbnail(item.thumbnail))
      .reduce((sum,item)=>sum+item.thumbnail.length,0);
    if (wishThumbnail && wishThumbnail!==current?.thumbnail && existingBytes+wishThumbnail.length>600000) {
      $('wishLookupStatus').textContent = 'O espaço para fotos locais está cheio. Remova uma foto ou use um link direto.';
      return;
    }
    const values = {name,url,image,thumbnail:wishThumbnail || null,listId,category:wishLists().find(list=>list.id===listId)?.name || 'Outros',
      price:$('wishPrice').value,fav:$('wishFav').checked};
    if (current) Object.assign(current,values,values.fav ? {} : {favoritePriority:''});
    else data.wishes.push({id:uid(),...values});
    selectedWishList = listId;
    clearWishEditor();
    save();
  };
  $('wishFavorites').onclick = ()=>{
    onlyWishFavorites = !onlyWishFavorites;
    renderWishlist();
  };
  $('wishFilters').onchange = event=>{
    selectedWishList = event.target.value;
    $('wishCategory').value = selectedWishList || wishLists()[0].id;
    renderWishlist();
  };
  const photoState = event => {
    const photo = event.target;
    if (!photo.matches('.wish-photo')) return;
    const loaded = event.type === 'load';
    const photoLink = photo.closest('.wish-photo-link');
    (photoLink || photo).hidden = !loaded;
    const fallback = photo.closest('.wish-photo-frame').querySelector('.wish-photo-status');
    fallback.hidden = loaded;
    fallback.querySelector('small').hidden = loaded;
  };
  $('wishItems').addEventListener('load', photoState, true);
  $('wishItems').addEventListener('error', photoState, true);
  $('wishItems').onclick = event=>{
    const button = event.target.closest('[data-wish-action]');
    if (!button) return;
    const product = wishProducts().find(record=>record.id===button.dataset.id);
    if (!product) return;
    if (['edit','photo','link'].includes(button.dataset.wishAction)) {
      editingWish = product.id;
      wishPhotoSequence++;
      wishPhotoBlob = undefined;
      $('wishFile').value = '';
      wishThumbnail = validWishThumbnail(product.thumbnail) ? product.thumbnail : '';
      updateWishPhotoPreview();
      for (const [field,key] of [['Name','name'],['Price','price'],['Image','image']]) {
        $('wish'+field).value = product[key] || '';
      }
      $('wishUrl').value = wishLegacyStoreUrl(product);
      $('wishFav').checked = Boolean(product.fav);
      $('wishCategory').value = wishListId(product);
      $('wishFormTitle').textContent = 'Editar produto';
      $('wishCancelEdit').hidden = false;
      const focusField = {photo:'wishFile',link:'wishUrl',edit:'wishName'}[button.dataset.wishAction];
      $(focusField).focus();
      return;
    }
    if (button.dataset.wishAction==='fav') {
      product.fav = !product.fav;
      if (!product.fav) product.favoritePriority = '';
    }
    if (button.dataset.wishAction==='delete') {
      if (data.workspace.some(row=>row.source==='wish:'+product.id)) { alert('Este produto tem registros vinculados.'); return; }
      if (!confirm('Remover da Wishlist?')) return;
      data.wishes = data.wishes.filter(row=>row.id!==product.id);
    }
    save();
  };
}

function clearWishEditor() {
  editingWish = undefined;
  wishPhotoSequence++;
  wishPhotoBlob = undefined;
  wishThumbnail = '';
  updateWishPhotoPreview();
  $('wishForm').reset();
  $('wishCategory').value = selectedWishList || wishLists()[0].id;
  $('wishLookupStatus').textContent = '';
  $('wishFormTitle').textContent = 'Guardar um desejo';
  $('wishCancelEdit').hidden = true;
}
