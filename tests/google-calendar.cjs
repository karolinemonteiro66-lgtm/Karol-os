const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const {startFixture} = require('./sync-browser.cjs');
const scope = 'https://www.googleapis.com/auth/calendar.app.created';

(async () => {
 const fixture = await startFixture(false);
 const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try {
  const context = await browser.newContext({serviceWorkers:'block'});
  const remote = new Map([
   ['single',{id:'single',summary:'Importado de teste',start:{date:'2026-12-08'},end:{date:'2026-12-09'},etag:'"v1"'}],
   ['series1',{id:'series1',recurringEventId:'series',summary:'Recorrência de teste',
    start:{dateTime:'2026-12-08T13:00:00Z'},end:{dateTime:'2026-12-08T14:00:00Z'}}]
  ]);
  await context.route('https://accounts.google.com/o/oauth2/v2/auth?*',async route => {
   const parameters = new URL(route.request().url()).searchParams;
   assert.equal(parameters.get('scope'),scope);
   const redirect = new URL(parameters.get('redirect_uri'));
   assert.equal(redirect.origin,fixture.origin);
   redirect.hash = new URLSearchParams({state:parameters.get('state'),access_token:'qa-token',scope,expires_in:'3600'});
   await route.fulfill({status:302,headers:{location:redirect.href}});
  });
  await context.route('https://www.googleapis.com/calendar/v3/**',async route => {
   const req = route.request();
   const url = new URL(req.url());
   const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
   if (req.method()==='OPTIONS') return route.fulfill({status:204,headers});
   assert.equal(req.headers().authorization,'Bearer qa-token');
   const respond = json => route.fulfill({json,headers});
   if (url.pathname.endsWith('/events') && req.method()==='GET') {
    assert.equal(url.searchParams.get('singleEvents'),'true');
    assert.ok(url.searchParams.get('timeMin') && url.searchParams.get('timeMax'));
    return respond({items:[...remote.values()]});
   }
   if (req.method()==='POST') {
    const event = req.postDataJSON();
    assert.match(event.id,/^karol[a-f0-9]{64}$/);
    remote.set(event.id,event);
    return respond(event);
   }
   if (req.method()==='PATCH') {
    const id = url.pathname.split('/').pop();
    assert.equal(req.headers()['if-match'],'"v1"');
    const patched = {...remote.get(id),...req.postDataJSON()};
    remote.set(id,patched);
    return respond(patched);
   }
   throw new Error('Chamada não esperada: '+url.pathname);
  });
  const page = await context.newPage();
  await page.goto(fixture.url);
  await page.locator('[data-tab="calendario"]').click();
  await page.locator('summary').filter({hasText:'Google Agenda'}).click();
  await page.locator('#calendarClientId').fill('teste.apps.googleusercontent.com');
  await page.locator('#calendarSelectedId').fill('calendario-de-teste');
  await page.locator('#googleCalendarConnect').click();
  await page.waitForFunction(()=>document.querySelector('#googleCalendarStatus').textContent.includes('Conta conectada'));
  await page.evaluate(()=>{data.events.push({id:'native-id',name:'Exportado de teste',date:'2026-12-09',googleSync:true});save();});
  await page.locator('#googleCalendarSync').click();
  await page.waitForFunction(()=>document.querySelector('#googleCalendarStatus').textContent.startsWith('3 alterado'));
  assert.equal(await page.evaluate(()=>data.events.length),3);
  assert.equal(await page.evaluate(()=>data.events.find(row=>row.google.id==='series1').time),'10:00');
  assert.ok(await page.evaluate(()=>data.events.find(row=>row.google.id==='series1').google.readOnly));
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('qa-token')),false);

  await page.evaluate(()=>{data.events.find(row=>row.google.id==='single').name='Editado localmente';save();});
  remote.get('single').description = 'Editado no Google';
  await page.locator('#googleCalendarSync').click();
  await page.waitForFunction(()=>document.querySelector('#googleCalendarStatus').textContent.startsWith('1 alterado'));
  assert.equal(remote.get('single').summary,'Editado localmente');
  assert.equal(remote.get('single').description,'Editado no Google');
  assert.equal(await page.evaluate(()=>data.events.length),3);
  console.log('PASS: OAuth simulado, escopo e janela, importar/exportar, atualização bilateral, recorrência de leitura, fuso e token fora do armazenamento.');
 } finally {
  await browser.close();
  await new Promise(resolve=>fixture.server.close(resolve));
 }
})().catch(error=>{ console.error(error); process.exitCode=1; });
