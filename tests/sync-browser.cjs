const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { a, b, database, role, apply } = require('./sync-db.cjs');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

async function startFixture(enableCloud = true) {
  const assets = new Set(['index.html','manifest.json','app.js','cloud.js','sync-model.js','pwa.js',
    'pwa.css','planner-polish.css','sw.js','workspace-model.js','finance-view.js','finance-responsibility.js','workspace-ui.js','agenda-view.js','wishlist.js','schedule-rules.js','planner-extensions.js','planner-hub.js','planner-navigation.js','vendor/supabase.js','icons/karol-180.png','icons/karol-192.png','icons/karol-512.png']);
  const media = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json',
    '.css':'text/css', '.png':'image/png' };
  let origin;
  const server = http.createServer(async (request, response) => {
    const asset = request.url.split('?')[0].replace(/^\/Karol-os\//, '') || 'index.html';
    if (!assets.has(asset)) {
      response.writeHead(404).end();
      return;
    }
    const file = await fs.readFile(path.join(__dirname, '..', asset));
    const body = asset === 'cloud.js' && enableCloud
      ? file.toString().replace('https://karolinemonteiro66-lgtm.github.io', origin)
      : file;
    response.writeHead(200, { 'Content-Type': media[path.extname(asset)] }).end(body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  return { server, origin, url: origin + '/Karol-os/' };
}
const exp = Math.floor(Date.now()/1000)+3600;
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const session = id => ({access_token:[encode({alg:'HS256',typ:'JWT'}),encode({sub:id,exp,aud:'authenticated'}),'c2ln'].join('.'),
  refresh_token:'test',expires_at:exp,expires_in:3600,token_type:'bearer',user:{id,aud:'authenticated',email:id+'@example.test'}});
const timeout = 12000;
const locally = (page, fn, arg) => page.evaluate(fn, arg);
const wait = (page, fn, arg) => page.waitForFunction(fn,arg,{timeout});
const focus = page => locally(page,() => window.dispatchEvent(new Event('focus')));
const saved = (page, marker) => wait(page, selector => document.querySelector('#status').textContent.includes(selector),marker);
const taskRow = (page,name) => page.locator('#tasks .item').filter({hasText:name});
async function task(page,name) {
  await page.evaluate(() => changeTab('tarefas'));
  await page.locator('#taskName').fill(name);
  await page.locator('#taskForm button').click();
}
async function edit(page,name,fields) {
  await page.evaluate(() => changeTab('tarefas'));
  await taskRow(page,name).getByRole('button',{name:'Editar'}).click();
  for (const [field,value] of Object.entries(fields)) await page.locator('#'+field).fill(value);
  await page.locator('#editDialog button[type="submit"]').click();
}
async function net(device,online) {
  await device.ctx.setOffline(!online);
  await locally(device.page,online => window.dispatchEvent(new Event(online?'online':'offline')),online);
}
module.exports = {startFixture};

if (require.main === module) (async () => {
  const db = await database();
  await db.exec(await fs.readFile(path.join(__dirname,'../supabase/03_workspace.sql'),'utf8'));
  await db.exec(await fs.readFile(path.join(__dirname,'../supabase/04_workspace_extensions.sql'),'utf8'));
  await db.query('insert into public.karol_workspace_members values ($1)',[a]);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  const { server, origin, url } = await startFixture();
  const errors = [];
  let gate = Promise.resolve(), dropAck = false, replayed = false;
  const serial = action => {
    const next = gate.then(action);
    gate = next.catch(()=>{});
    return next;
  };
  async function device(id, legacy) {
    const ctx = await browser.newContext({serviceWorkers:'block'});
    await ctx.addInitScript(({session,legacy,origin}) => {
      if (location.origin !== origin || sessionStorage.getItem('test-setup')) return;
      localStorage.setItem('sb-lbsfawogmoclhvuhxylq-auth-token',JSON.stringify(session));
      if (legacy) localStorage.setItem('karol-os-v2',JSON.stringify(legacy));
      sessionStorage.setItem('test-setup','yes');
    }, {session:session(id),legacy,origin});
    await ctx.route('https://lbsfawogmoclhvuhxylq.supabase.co/**', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*',
        'access-control-allow-methods':'GET,POST,OPTIONS'};
      const send = (json,status=200)=>route.fulfill({json,status,headers});
      if (request.method()==='OPTIONS') return route.fulfill({status:204,headers});
      if (request.headers().authorization !== 'Bearer '+session(id).access_token) {
        return send({code:'42501'},403);
      }
      if (url.pathname==='/rest/v1/karol_records') {
        const queried = url.searchParams.get('user_id')?.slice(3);
        const after = Number(url.searchParams.get('change_id')?.slice(3) ?? 0);
        const size = Number(url.searchParams.get('limit') ?? 100);
        const result = await serial(() => role(db,id,db=> db.query(
          'select collection,record_id,payload,revision,change_id from public.karol_records where user_id=$1 and change_id>$2 order by change_id limit $3',
          [queried,after,size])));
        return send(result.rows);
      }
      if (url.pathname==='/rest/v1/rpc/karol_workspace_enabled') {
        const result = await serial(()=>role(db,id,db=>db.query('select public.karol_workspace_enabled() as enabled')));
        return send(result.rows[0].enabled);
      }
      if (url.pathname==='/rest/v1/rpc/karol_apply') {
        const {p_user,p_operation,p_collection,p_record,p_revision,p_base,p_next,p_restore} = request.postDataJSON();
        const result = await serial(() => apply(db,id,[p_user,p_operation,p_collection,p_record,p_revision,p_base,p_next,p_restore]));
        if (result.status === 'duplicate') replayed = true;
        if (dropAck && result.status === 'applied') {
          dropAck = false;
          return route.abort('failed');
        }
        return send(result);
      }
      return send({},404);
    });
    const page = await ctx.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog', dialog=>dialog.accept());
    await page.goto(url);
    await wait(page,()=> /Sincronizado|para revisar/.test(document.querySelector('#status').textContent));
    return {ctx,page};
  }

  try {
    const one = await device(a,{events:[],tasks:[{id:'local-old',name:'Só local',date:'2026-12-04'}]});
    const two = await device(a);
    const other = await device(b);
    await wait(two.page,()=>data.tasks.some(task=>task.name==='Só local'));
    assert.equal(await two.page.locator('#cloudAccount').textContent(),'Conta Google · '+a+'@example.test');
    assert.match(await two.page.locator('#cloudLastCheck').textContent(),/Última leitura confirmada/);
    await two.page.evaluate(() => changeTab('backup'));
    await two.page.locator('#cloudSyncNow').click();
    await saved(two.page,'Sincronizado');
    await wait(other.page,()=>data.tasks.length===0);

    // Duas alterações independentes no mesmo registro e uma criação em paralelo.
    await net(one,false);
    await edit(one.page,'original',{editName:'Nome final offline'});
    assert.equal(await locally(one.page, () => JSON.parse(localStorage.getItem('karol-os-v2'))._karolSync.queue.length), 1);
    await edit(two.page,'original',{editDate:'2026-12-29'});
    await task(two.page,'Criada em outro aparelho');
    await saved(two.page,'Sincronizado');
    await net(one,true);
    await one.page.reload();
    await saved(one.page,'Sincronizado');
    await focus(two.page);
    await wait(two.page,()=>data.tasks.some(task=>task.id==='old'&&task.name==='Nome final offline'&&task.date==='2026-12-29'));
    await wait(one.page,()=>data.tasks.some(task=>task.name==='Criada em outro aparelho'));

    // O servidor confirma uma criação e perde a resposta. O mesmo UUID não duplica.
    dropAck = true;
    await task(one.page,'Resposta perdida');
    await saved(one.page,'indisponível');
    await focus(one.page);
    await saved(one.page,'Sincronizado');
    assert.equal(replayed,true);
    await focus(two.page);
    await wait(two.page,()=>data.tasks.filter(task=>task.name==='Resposta perdida').length===1);

    // Dois valores diferentes no mesmo campo. Uma criação posterior continua fluindo.
    await net(one,false);
    await edit(one.page,'Nome final offline',{editName:'Nome local em disputa'});
    await task(one.page,'Não fica bloqueada');
    await edit(two.page,'Nome final offline',{editName:'Nome remoto em disputa'});
    await saved(two.page,'Sincronizado');
    await net(one,true);
    await saved(one.page,'para revisar');
    await wait(one.page,()=>sync.queue.length===0);
    await focus(two.page);
    await wait(two.page,()=>data.tasks.some(task=>task.name==='Não fica bloqueada'));
    await one.page.evaluate(() => changeTab('backup'));
    await one.page.locator('#syncConflicts summary').click();
    await one.page.getByRole('button',{name:'Usar versão sincronizada'}).click();
    await saved(one.page,'Sincronizado');

    // Exclusão e uma edição feita offline. O tombstone vence até revisão explícita.
    await net(one,false);
    await edit(one.page,'Nome remoto em disputa',{editName:'Edição durante exclusão'});
    await two.page.evaluate(() => changeTab('tarefas'));
    await taskRow(two.page,'Nome remoto em disputa').getByRole('button',{name:'Excluir'}).click();
    await saved(two.page,'Sincronizado');
    await net(one,true);
    await saved(one.page,'para revisar');
    const deleted = (await role(db,a,db=>db.query("select payload from public.karol_records where record_id='old'"))).rows[0];
    assert.equal(deleted.payload,null);
    await one.page.evaluate(() => changeTab('backup'));
    await one.page.locator('#syncConflicts summary').click();
    await one.page.getByRole('button',{name:'Usar versão sincronizada'}).click();
    await wait(one.page,()=>!data.tasks.some(task=>task.id==='old'));
    const late = await device(a,{events:[],tasks:[{id:'old',name:'Cópia anterior ao vínculo',date:'2026-12-04'}]});
    await saved(late.page,'para revisar');
    await late.page.evaluate(() => changeTab('backup'));
    await late.page.locator('#syncConflicts summary').click();
    await late.page.getByRole('button',{name:'Usar versão sincronizada'}).click();
    await wait(late.page,()=>!data.tasks.some(task=>task.id==='old'));

    await focus(other.page);
    await wait(other.page,()=>data.tasks.length===0);
    await one.page.evaluate(()=>{
      data.workspace.push({id:'photo-area-sync-test',type:'areaPhoto',name:'Quarto Matteo',area:'Matteo',thumbnail:document.createElement('canvas').toDataURL('image/jpeg',.6)});
      data.workspace.push({id:'quick-finance-test',type:'finance',name:'Conta entre aparelhos',
        direction:'Despesa',status:'Prevista',amount:'25.00',date:today()});
      data.wishes.push({id:'photobetween',name:'Foto entre aparelhos',price:'10',
        thumbnail:document.createElement('canvas').toDataURL('image/jpeg',.6)});
      save();
    });
    await saved(one.page,'Sincronizado');
    await focus(two.page);
    await wait(two.page,()=>wishProducts().some(row=>row.id==='photobetween' && validWishThumbnail(row.thumbnail)));
    await wait(two.page,()=>workspaceRecords('areaPhoto').some(row=>row.id==='photo-area-sync-test' && row.area==='Matteo' && validWishThumbnail(row.thumbnail)));
    await two.page.reload();
    await wait(two.page,()=>workspaceRecords('areaPhoto').some(row=>row.id==='photo-area-sync-test' && validWishThumbnail(row.thumbnail)));
    await two.page.evaluate(() => changeTab('financas'));
    // As despesas diretas ficam agrupadas na nova visão geral. Abra o grupo
    // de outras despesas para acessar a baixa sem duplicar lançamentos.
    const directExpenseGroup = two.page.locator('details[data-ws-entry^="origin:"][data-ws-entry$=":other"]');
    await directExpenseGroup.locator('summary').first().click();
    await directExpenseGroup.getByRole('checkbox',{name:'Marcar como paga: Conta entre aparelhos'}).click();
    await saved(two.page,'Sincronizado');
    const serverFinance = await role(db,a,db=>db.query("select payload,revision,change_id from public.karol_records where collection='workspace' and record_id='quick-finance-test'"));
    assert.equal(serverFinance.rows[0]?.payload?.status,'Realizada', 'A baixa precisa estar gravada no servidor antes de testar outro aparelho');
    console.log('DIAGNOSTICO_FINANCE',JSON.stringify({server:serverFinance.rows[0],one:await one.page.evaluate(()=>({cursor:sync?.cursor,version:sync?.versions?.[JSON.stringify(['workspace','quick-finance-test'])],queue:sync?.queue?.length,status:document.querySelector('#status')?.textContent}))}));
    await focus(one.page);
    // A confirmação remota pode chegar após o primeiro foco enquanto outro ciclo de sync termina.
    // Repetir a solicitação de atualização sem modificar os dados do usuário.
    await one.page.waitForFunction(() => workspaceRecords('finance').some(row=>row.id==='quick-finance-test' && row.status==='Realizada'),null,{timeout:30000}).catch(async error => {
      await focus(one.page);
      await wait(one.page,()=>workspaceRecords('finance').some(row=>row.id==='quick-finance-test' && row.status==='Realizada'));
    });
    await focus(other.page);
    assert.equal(await other.page.evaluate(()=>data.wishes.some(row=>row.id==='photobetween') || data.workspace.some(row=>row.id==='quick-finance-test')),false);
    // Metadados orçamentários usam o sync existente, sem tocar valores da despesa.
    await one.page.evaluate(()=>{
      data.workspace.push({id:'budget-sync-test',type:'finance',name:'Despesa de teste de divisão',direction:'Despesa',status:'Prevista',amount:'13.01',date:'2027-02-15'});
      financeResponsibilityStore({enabled:true,assignments:{'budget-sync-test':{owner:'shared',payer:'karol',receipts:[{id:'r',date:'2026-12-29',amount:'2.00'}]}}});
    });
    await saved(one.page,'Sincronizado');
    await focus(two.page);
    await wait(two.page,()=>financeResponsibilityConfig().assignments?.['budget-sync-test']?.owner==='shared');
    assert.equal(await two.page.evaluate(()=>financeResponsibilityConfig().assignments['budget-sync-test'].receipts[0].amount),'2.00');
    const privateBudget=await role(db,a,db=>db.query("select payload from public.karol_records where collection='workspace' and record_id='budget-sync-test'"));
    assert.equal(privateBudget.rows[0].payload.amount,'13.01');
    assert.equal(privateBudget.rows[0].payload.status,'Prevista');
    await focus(other.page);
    assert.equal(await other.page.evaluate(()=>financeResponsibilityConfig().assignments?.['budget-sync-test']!==undefined),false);
    assert.deepEqual(errors,[]);
    console.log('PASS: dois navegadores e uma conta isolada com SDK real e PostgreSQL, migração local, merge por campo, edição/criação independente, reenvio e revisão seletiva de edição/exclusão.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
})().catch(error=>{ console.error(error); process.exitCode=1; });
