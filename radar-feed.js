/* Radar de notícias: somente manchetes reais do arquivo atualizado pelo GitHub Actions. */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','"':'&#39;'}[c]));
async function load(){
 const tiles=document.querySelectorAll('[data-radar-topic]');if(!tiles.length)return;
 try{
  const response=await fetch('./radar-news.json?ts='+Math.floor(Date.now()/1800000),{cache:'no-store'});
  if(!response.ok)throw Error('Atualização ainda indisponível');
  const data=await response.json();
  for(const tile of tiles){
   const items=Array.isArray(data.topics?.[tile.dataset.radarTopic])?data.topics[tile.dataset.radarTopic].slice(0,2):[];
   tile.querySelector('.lp-news-items').innerHTML=items.length?items.map(item=>{
    let href='';try{const u=new URL(item.url);if(u.protocol==='https:')href=u.href}catch{}
    return href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(item.title)+'<small>'+esc(item.source||'Fonte externa')+'</small></a>':'';
   }).join(''):'<span class="lp-news-empty">Sem manchetes recentes disponíveis.</span>';
  }
  const updated=document.getElementById('lpRadarUpdated');
  if(updated&&data.updated_at){const date=new Date(data.updated_at);if(!isNaN(date))updated.textContent='Atualizado em '+new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(date)+'. Toque em uma manchete para ler a fonte.'}
 }catch{
  for(const tile of tiles)tile.querySelector('.lp-news-items').innerHTML='<span class="lp-news-empty">Aguardando a primeira atualização das notícias.</span>';
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load);else load();
})();
