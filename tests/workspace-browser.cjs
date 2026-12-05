const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { startFixture } = require('./sync-browser.cjs');

async function fillWorkspace(page, selector, fields) {
  await page.locator(selector).click();
  const form = page.locator('#workspaceForm');
  for (const [key,value] of Object.entries(fields)) {
    const control = form.locator(`[name="${key}"]`);
    if (typeof value === 'boolean') await control.setChecked(value);
    else if (await control.evaluate(node=>node.tagName) === 'SELECT') await control.selectOption(value);
    else await control.fill(value);
  }
  await form.getByRole('button',{name:'Salvar'}).click();
  await page.locator('#workspaceDialog').waitFor({state:'hidden'});
}

(async () => {
  const fixture = await startFixture(false);
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({ viewport:{width:390,height:844} });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(fixture.url);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const {day, later, near} = await page.evaluate(()=>{
      const shifted = (start,delta)=>{const date=parse(start);date.setDate(date.getDate()+delta);return iso(date);};
      const day=today();
      return {day,later:shifted(iso(monday(parse(day))),9),near:shifted(iso(monday(parse(day))),6)};
    });

    await page.evaluate(({later,near})=>{
      data.events.push(
        {id:'this-star',name:'Nesta semana',date:near,important:true,description:'Descrição da reunião'},
        {id:'next-star',name:'Destaque futuro',date:later,important:true},
        {id:'next-normal',name:'Futuro normal',date:later,important:false});
      save();
    },{later,near});
    assert.match(await page.locator('#week').textContent(),/Descrição da reunião/);
    assert.doesNotMatch(await page.locator('#priorities').textContent(),/Nesta semana/);
    assert.match(await page.locator('#priorities').textContent(),/Destaque futuro/);
    assert.match(await page.locator('#upcoming').textContent(),/Futuro normal/);
    await page.locator('#next').click();
    assert.match(await page.locator('#week').textContent(),/Destaque futuro/);
    assert.doesNotMatch(await page.locator('#priorities').textContent(),/Destaque futuro/);
    await page.locator('#now').click();

    await page.locator('[data-tab="areas"]').click();
    await page.locator('summary').filter({hasText:'Aguardando retorno'}).click();
    await fillWorkspace(page,'#workspaceFollow [data-workspace-action="create"]',{
      name:'Retorno de teste', person:'Fornecedor', date:later, followDate:day, checklist:true
    });
    await page.locator('[data-tab="inicio"]').click();
    assert.match(await page.locator('#dailyList').textContent(),/Retorno de teste/);
    await page.locator('[data-tab="areas"]').click();
    const follow = page.locator('#workspaceFollow .workspace-entry');
    await follow.locator('summary').click();
    await follow.getByRole('button',{name:'Arquivar'}).click();
    assert.equal(await follow.count(),0);
    await page.locator('#workspaceFollow').getByRole('button',{name:'Ver arquivados'}).click();
    await follow.locator('summary').click();
    await follow.getByRole('button',{name:'Reativar'}).click();
    assert.equal(await page.evaluate(()=>workspaceRecords('follow')[0].archived),false);

    await page.locator('[data-tab="trabalho"]').click();
    await page.locator('summary').filter({hasText:'Minhas oportunidades'}).click();
    await fillWorkspace(page,'#workspaceOpportunities [data-workspace-action="create"]',{
      name:'Oportunidade de teste', companyName:'Empresa fictícia', interview:day, time:'09:30', status:'Entrevista agendada'
    });
    await page.locator('[data-tab="calendario"]').click();
    await page.locator(`#monthGrid [data-date="${day}"]`).click();
    assert.match(await page.locator('#dayItems').textContent(),/Entrevista · Oportunidade de teste/);
    assert.equal(await page.evaluate(()=>data.events.some(row=>row.name.includes('Oportunidade'))),false);

    await page.locator('[data-tab="areas"]').click();
    await page.locator('#areaButtons button').getByText('Finanças',{exact:true}).click();
    assert.equal(await page.locator('#workspaceFinance').isVisible(),true);
    const financeTab = page.locator('#tabs [data-tab="tarefas"] + [data-tab="financas"]');
    await financeTab.click();
    assert.equal(await financeTab.getAttribute('aria-current'),'page');
    assert.equal(await page.locator('#workspaceFinance').isVisible(),true);
    await fillWorkspace(page,'#workspaceFinance [data-type="finance"][data-workspace-action="create"]',{
      name:'Compra de teste',date:day,amount:'10.00',cadence:'Parcelada',occurrences:'3'
    });
    assert.deepEqual(await page.evaluate(()=>workspaceRecords('finance').map(row=>row.amount)),['3.34','3.33','3.33']);
    await fillWorkspace(page,'#workspaceFinance [data-type="card"][data-workspace-action="create"]',{
      name:'Cartão de teste',closingDay:'31',dueDay:'31'
    });
    const card = await page.evaluate(()=>workspaceRecords('card')[0].id);
    await fillWorkspace(page,'#workspaceFinance [data-type="finance"][data-workspace-action="create"]',{
      name:'Compra no cartão',cardId:card,purchaseDate:day,amount:'40.00',nature:'Variável'
    });
    const due = await page.evaluate(()=>workspaceRecords('finance').find(row=>row.cardId).date);
    await page.locator('#workspaceFinanceMonth').fill(due.slice(0,7));
    await page.locator('#workspaceFinanceMonth').dispatchEvent('change');
    await page.locator('summary').filter({hasText:'Cartão de teste ·'}).click();
    await fillWorkspace(page,'#workspaceFinance [data-workspace-action="payInvoice"]',{amount:'40.00',realized:day});
    const moneyCheck = await page.evaluate(()=>{
      const ledger = workspaceRecords('finance');
      const invoices = financeInvoices(ledger,workspaceRecords('cardPayment'));
      const cash = financeCashEntries(ledger,invoices);
      return {remaining:invoices[0].total-invoices[0].paid,
        cashOut:cash.filter(row=>row.status==='Realizada').reduce((sum,row)=>sum+amountInCents(row.amount),0),
        direct:cash.filter(row=>row.name==='Compra no cartão').length,
        monthClamped:financeCardDue('2027-01-31',31,31)};
    });
    assert.deepEqual(moneyCheck,{remaining:0,cashOut:4000,direct:0,monthClamped:'2027-02-28'});
    await page.locator('[data-tab="areas"]').click();
    await page.locator('#areaButtons button').getByText('Saúde',{exact:true}).click();
    await page.evaluate(day=>{data.events.push({id:'saude-legado',name:'Consulta pessoal antiga',date:day,area:'Saúde & bebê'});save();},day);
    assert.match(await page.locator('#areaItems').textContent(),/Consulta pessoal antiga/);
    assert.doesNotMatch(await page.locator('#workspaceBaby').textContent(),/Consulta pessoal antiga/);
    assert.equal(await page.locator('#eventArea option[value="Saúde & bebê"]').textContent(),'Saúde');
    await fillWorkspace(page,'#workspaceBaby [data-type="baby"][data-workspace-action="create"]',{
      name:'Item de enxoval de teste',category:'Enxoval',amount:'12.00',quantity:'2',bought:'1'
    });
    assert.match(await page.locator('#workspaceBaby').textContent(),/Item de enxoval de teste/);

    await page.locator('[data-matteo-calendar]').click();
    assert.equal(await page.locator('#eventArea').inputValue(),'Matteo');
    await page.locator('#eventName').fill('Compromisso de teste do Matteo');
    await page.locator('#eventForm button').click();
    await page.locator('[data-tab="areas"]').click();
    assert.match(await page.locator('#workspaceBaby').textContent(),/Compromisso de teste do Matteo/);
    assert.equal(await page.evaluate(()=>data.events.filter(event=>event.name==='Compromisso de teste do Matteo').length),1);
    assert.doesNotMatch(await page.locator('#areaItems').textContent(),/Compromisso de teste do Matteo/);

    await page.route('https://loja.example.com/produto',route=>route.fulfill({contentType:'text/html',
      headers:{'access-control-allow-origin':'*'},body:`<meta property="og:title" content="Produto de teste">
      <meta property="og:image" content="/produto.png"><meta property="product:price:currency" content="BRL">
      <meta property="product:price:amount" content="29.90">`}));
    await page.route('https://loja.example.com/produto.png',route=>route.fulfill({status:404}));
    await page.locator('[data-tab="wishlist"]').click();
    await page.getByText('Gerenciar listas de compras',{exact:true}).click();
    await page.locator('#wishNewListName').fill('Compras de dezembro');
    await page.locator('#wishCreateList button').click();
    const listId = await page.locator('#wishCategory').inputValue();
    await page.locator('#wishUrl').fill('https://loja.example.com/produto');
    await page.locator('#wishLookup').click();
    await page.waitForFunction(()=>document.querySelector('#wishPrice').value==='29.90');
    assert.equal(await page.locator('#wishImage').inputValue(),'https://loja.example.com/produto.png');
    await page.getByRole('button',{name:'Salvar na Wishlist'}).click();
    await page.locator('#wishListToRename').selectOption(listId);
    await page.locator('#wishRenamedListName').fill('Lista renomeada');
    await page.locator('#wishRenameList button').click();
    assert.match(await page.locator('#wishItems').textContent(),/Lista renomeada/);
    assert.equal(await page.evaluate(()=>wishProducts().find(product=>product.name==='Produto de teste').listId),listId);

    for (const width of [320,390,900,1440]) {
      await page.setViewportSize({width,height:800});
      for (const tab of ['inicio','calendario','areas','trabalho']) {
        await page.locator(`[data-tab="${tab}"]`).click();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
    }
    await page.locator('[data-tab="backup"]').click();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export').click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(),/life-planner-backup/);
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const backup = JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(backup.workspace.filter(row=>row.type==='finance').length,4);
    await context.setOffline(true);
    await page.reload();
    assert.equal(await page.evaluate(()=>workspaceRecords('finance').length),4);
    assert.deepEqual(errors,[]);
    console.log('PASS: seções exclusivas, projeções no calendário e checklist, parcelamento, Matteo, quatro larguras e recarga offline.');
  } finally {
    await browser.close();
    await new Promise(resolve=>fixture.server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
