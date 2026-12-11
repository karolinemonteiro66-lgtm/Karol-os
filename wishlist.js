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
let editingWish;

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
  const visible = products.filter(product=>!selectedWishList || wishListId(product)===selectedWishList);
  const priced = visible.filter(product=>amountInCents(product.price) > 0 || /^0+(?:[.,]0{1,2})?$/.test(String(product.price ?? '')));
  const total = priced.reduce((sum,product)=>sum+amountInCents(product.price),0);
  const missing = visible.length - priced.length;
  $('wishCount').textContent = visible.length + (visible.length === 1 ? ' item' : ' itens');
  $('wishTotal').textContent = (selectedWishList ? 'Total da lista' : 'Total de todas as listas') + ' · ' + money(total);
  $('wishMissingPrices').textContent = missing ? missing + (missing === 1 ? ' item sem preço' : ' itens sem preço') : '';
  const names = new Map(lists.map(list=>[list.id,list.name]));
  $('wishItems').innerHTML = visible
    .sort((a,b)=>Number(b.fav)-Number(a.fav)).map(product=>{
      const image = publicProductUrl(product.image);
      const url = safeStoreUrl(product.url);
      return `<div class="wishcard">${image?`<img class="wish-photo" hidden src="${esc(image)}" alt="" referrerpolicy="no-referrer"><small class="wish-photo-status muted" hidden>Foto indisponível</small>`:''}
        <div class="wishheart">${product.fav?'♥':'♡'}</div><strong>${esc(product.name)}</strong>
        <small>${esc(names.get(wishListId(product)) || 'Outros')}</small>
        <div class="wishprice">${product.price ? money(amountInCents(product.price)) : 'Preço não informado'}</div>
        <div class="wish-card-actions">${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="linkbtn">Abrir loja ↗</a>`:''}
        <details class="wish-actions"><summary aria-label="Opções de ${esc(product.name)}" title="Opções">⋯</summary><div class="wish-action-menu">${workspaceButton('Planejar compra','wishPlan',product.id)}${workspaceButton('Criar meta','wishGoal',product.id)}
        ${workspaceButton('Registrar despesa','wishPaid',product.id)}${workspaceButton('Vincular ao Matteo','wishBaby',product.id)}
        <button class="alt" data-wish-action="edit" data-id="${esc(product.id)}">Editar</button>
        <button class="alt" data-wish-action="fav" data-id="${esc(product.id)}">${product.fav?'♥ Favorito':'♡ Favoritar'}</button>
        <button class="alt" data-wish-action="delete" data-id="${esc(product.id)}" aria-label="Excluir desejo">Excluir</button></div></details></div></div>`;
    }).join('') || '<p class="muted">Nenhum produto nesta lista.</p>';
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
  const url = publicProductUrl(input.value.trim());
  const status = $('wishLookupStatus');
  if (!url) { status.textContent = 'Informe um link HTTPS público do produto.'; return; }
  const button = $('wishLookup');
  button.disabled = true;
  status.textContent = 'Buscando dados do produto…';
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),8000);
  try {
    const response = await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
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
    if (publicProductUrl(input.value.trim())!==url) { status.textContent = ''; return; }
    const details = parseProductDetails(html,url);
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
  $('wishCancelEdit').onclick = clearWishEditor;
  $('wishForm').onsubmit = event=>{
    event.preventDefault();
    const url = $('wishUrl').value.trim();
    const image = $('wishImage').value.trim();
    if (url && !safeStoreUrl(url) || image && !publicProductUrl(image)) {
      alert('Confira o endereço da loja e o link HTTPS da foto.');
      return;
    }
    const name = $('wishName').value.trim();
    if (!name) return;
    const listId = $('wishCategory').value;
    const current = editingWish && wishProducts().find(product=>product.id===editingWish);
    if (editingWish && !current) { clearWishEditor(); return; }
    const values = {name,url,image,listId,category:wishLists().find(list=>list.id===listId)?.name || 'Outros',
      price:$('wishPrice').value,fav:$('wishFav').checked};
    if (current) Object.assign(current,values);
    else data.wishes.push({id:uid(),...values});
    selectedWishList = listId;
    clearWishEditor();
    save();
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
    photo.hidden = !loaded;
    photo.nextElementSibling.hidden = loaded;
  };
  $('wishItems').addEventListener('load', photoState, true);
  $('wishItems').addEventListener('error', photoState, true);
  $('wishItems').onclick = event=>{
    const button = event.target.closest('[data-wish-action]');
    if (!button) return;
    const product = wishProducts().find(record=>record.id===button.dataset.id);
    if (!product) return;
    if (button.dataset.wishAction==='edit') {
      editingWish = product.id;
      for (const [field,key] of [['Name','name'],['Url','url'],['Price','price'],['Image','image']]) {
        $('wish'+field).value = product[key] || '';
      }
      $('wishFav').checked = Boolean(product.fav);
      $('wishCategory').value = wishListId(product);
      $('wishFormTitle').textContent = 'Editar produto';
      $('wishCancelEdit').hidden = false;
      $('wishName').focus();
      return;
    }
    if (button.dataset.wishAction==='fav') product.fav = !product.fav;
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
  $('wishForm').reset();
  $('wishCategory').value = selectedWishList || wishLists()[0].id;
  $('wishLookupStatus').textContent = '';
  $('wishFormTitle').textContent = 'Guardar um desejo';
  $('wishCancelEdit').hidden = true;
}
