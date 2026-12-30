const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { startFixture } = require('./sync-browser.cjs');

async function fillWorkspace(page, selector, fields) {
  await page.locator(selector).click();
  const form = page.locator('#workspaceForm');
  for (const [key,value] of Object.entries(fields)) {
    const control = form.locator(`[name="${key}"]`);
    if (await control.locator('xpath=ancestor::details[not(@open)]').count()) {
      await form.locator('details.finance-more > summary').click();
    }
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
    await page.locator('#plannerMore').click();
    await page.locator('#plannerMenu').getByRole('button',{name:'Wishlist'}).click();
    assert.equal(await page.locator('#wishForm').isVisible(),true);
    await page.locator('#plannerAdd').click();
    await page.locator('#plannerMenu').getByRole('button',{name:'Receita',exact:true}).click();
    assert.equal(await page.locator('#workspaceEditTitle').textContent(),'Receita');
    await page.locator('#workspaceCancel').click();
    await page.locator('#mobilePlannerNav [data-goto="inicio"]').click();
    // Aguarda a primeira navegação já após a recarga automática do novo service worker.
    assert.ok(await page.evaluate(()=>[...document.styleSheets].some(sheet=>sheet.href?.includes('planner-polish.css'))));
    for(const width of [390,1440]){
      await page.setViewportSize({width,height:844});
      assert.equal(await page.locator('#dailyList').evaluate(el=>getComputedStyle(el).display),'grid');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sem estouro horizontal');
    }
    await page.setViewportSize({width:390,height:844});

    // Pilhas de cartões fora das grades: coordenadas reais em três larguras.
    const spacingPreviousArea=await page.evaluate(()=>area);
    await page.evaluate(()=>{
      const d=today(),base={type:'finance',direction:'Receita',status:'Prevista',date:d,amount:'10.00',companyKey:company};
      data.workspace.push({...base,id:'spacing-fee-1',name:'Honorário de teste 1'},{...base,id:'spacing-fee-2',name:'Honorário de teste 2'});
      data.events.push({id:'spacing-event-1',name:'Consulta de teste 1',date:d,area:'Matteo'}, {id:'spacing-event-2',name:'Consulta de teste 2',date:d,area:'Matteo'});
      changeTab('trabalho');renderWorkspace();
    });
    async function assertStackGap(selector) {
      const cards=page.locator(selector);
      assert.equal(await cards.count(),2,'dois cartões na pilha');
      for(const width of [390,768,1440]) {
        await page.setViewportSize({width,height:844});
        const bounds=await cards.evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width};}));
        assert.ok(bounds.every(r=>r.width>0),'cartões visíveis');
        assert.ok(bounds[1].top-bounds[0].bottom>=9,'separação vertical mínima em '+width);
      }
    }
    await assertStackGap('#workspaceCompanyDetails > [data-ws-entry^="spacing-fee-"]');
    await page.evaluate(()=>{area='Matteo';changeTab('areas');renderWorkspace();});
    await assertStackGap('#workspaceBabyBody > .item:has([data-id^="spacing-event-"])');
    await page.evaluate(previous=>{data.workspace=data.workspace.filter(r=>!r.id.startsWith('spacing-fee-'));data.events=data.events.filter(r=>!r.id.startsWith('spacing-event-'));area=previous;changeTab('inicio');render();},spacingPreviousArea);
    await page.setViewportSize({width:390,height:844});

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
    assert.equal(await page.locator('#week > .day').count(),7);
    const columns=await page.locator('#week').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(columns,2);
    const positions=await page.locator('#week > .day').evaluateAll(days=>days.map(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y})));
    assert.equal(positions[0].y,positions[1].y);
    assert.ok(positions[1].x>positions[0].x);
    assert.ok(positions[2].y>positions[0].y);
    await page.evaluate(()=>{
      const tuesday=parse(iso(monday(anchor)));
      tuesday.setDate(tuesday.getDate()+1);
      data.events.push({id:'tall-day',name:'Compromisso extenso '.repeat(20),date:iso(tuesday)});
      render();
    });
    const heights=await page.locator('#week > .day').evaluateAll(days=>days.map(el=>el.getBoundingClientRect().height));
    assert.ok(Math.abs(heights[0]-heights[1])<1);
    await page.evaluate(()=>{data.events=data.events.filter(row=>row.id!=='tall-day');render();});
    assert.doesNotMatch(await page.locator('#priorities').textContent(),/Nesta semana/);
    assert.match(await page.locator('#priorities').textContent(),/Destaque futuro/);
    assert.match(await page.locator('#upcoming').textContent(),/Futuro normal/);
    // Mais adiante: exclui somente os vencimentos financeiros gerados, não
    // compromissos manuais da mesma área nem retornos reais do workspace.
    await page.evaluate(({near,later})=>{
      const finance=(id,name,date,direction)=>({id,name,date,direction,type:'finance',status:'Prevista',amount:'30'});
      data.workspace.push(
        finance('test-later-fin-expense','Despesa automática futura',later,'Despesa'),
        finance('test-later-fin-receipt','Receita automática futura',later,'Receita'),
        finance('test-later-fin-week','Conta automática na semana',near,'Despesa'),
        {id:'test-later-follow',type:'follow',name:'Compromisso de retorno futuro',status:'Pendente',date:later,followDate:later,area:'Negócios'});
      data.events.push({id:'test-later-manual-fin',name:'Reunião financeira marcada',area:'Finanças',date:later});
      render();
    },{near,later});
    const upcoming = await page.locator('#upcoming').textContent();
    assert.match(upcoming,/Reunião financeira marcada/);
    assert.match(upcoming,/Compromisso de retorno futuro/);
    assert.doesNotMatch(upcoming,/Despesa automática futura|Receita automática futura/);
    assert.match(await page.locator('#week').textContent(),/Conta automática na semana/);
    await page.locator('#next').click();
    assert.match(await page.locator('#week').textContent(),/Destaque futuro/);
    assert.match(await page.locator('#week').textContent(),/Despesa automática futura/);
    assert.match(await page.locator('#week').textContent(),/Receita automática futura/);
    await page.evaluate(()=>{
      data.workspace=data.workspace.filter(row=>!row.id.startsWith('test-later-'));
      data.events=data.events.filter(row=>row.id!=='test-later-manual-fin');
      render();
    });
    assert.doesNotMatch(await page.locator('#priorities').textContent(),/Destaque futuro/);
    await page.locator('#now').click();
    await page.setViewportSize({width:1440,height:844});
    assert.equal(await page.locator('#week').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),7);
    await page.setViewportSize({width:390,height:844});

    // Named groups hide their contents, preserve dates and completion, and survive reload.
    for (const [group,name,mode] of [['Matteo','Separar enxoval','repeat'],['Casa','Organizar armário','once']]) {
      await page.locator('.lp-add-checklist').click();
      await page.locator('#dailyGroup').fill(group);
      await page.locator('#dailyName').fill(name);
      await page.locator('#dailyMode').selectOption(mode);
      await page.locator('#dailyForm button').click();
      await page.locator('#dailyForm').waitFor({state:'hidden'});
    }
    const matteoChecklist=page.locator('#dailyList details[data-group="Matteo"]');
    const casaChecklist=page.locator('#dailyList details[data-group="Casa"]');
    assert.equal(await matteoChecklist.locator('.dailyrow').isVisible(),false);
    assert.equal(await casaChecklist.locator('.dailyrow').isVisible(),false);
    assert.ok(await page.locator('#dailyGroupNames option[value="Matteo"]').count());
    await matteoChecklist.locator('summary').click();
    await matteoChecklist.locator('input').check();
    assert.match(await matteoChecklist.locator('summary').textContent(),/1\/1/);
    assert.equal(await casaChecklist.locator('.dailyrow').isVisible(),false);
    await page.locator('#dailyTomorrow').click();
    assert.equal(await casaChecklist.count(),0);
    assert.equal(await matteoChecklist.locator('input').isChecked(),false);
    await page.locator('#dailyToday').click();
    await page.reload();
    assert.equal(await matteoChecklist.locator('.dailyrow').isVisible(),false);
    await matteoChecklist.locator('summary').click();
    assert.equal(await matteoChecklist.locator('input').isChecked(),true);

    // Manage an existing checklist without recreating records or resetting dates.
    const beforeGroup=await page.evaluate(()=>{
      const repeat=data.dailyItems.find(row=>row.checklistName==='Matteo');
      data.dailyOnce.push({id:'past-matteo-checklist',name:'Lembrete anterior',date:'2026-01-05',checkedDates:['2026-01-05'],checklistName:'Matteo'});
      data.dailyItems.push({id:'legacy-checklist-item',name:'Lembrete legado',checkedDates:[today()]});
      save();
      return {id:repeat.id,checkedDates:repeat.checkedDates};
    });
    await matteoChecklist.locator('summary').click();
    await matteoChecklist.getByRole('button',{name:'Gerenciar checklist Matteo'}).click();
    assert.equal(await matteoChecklist.getAttribute('open'),null);
    await page.locator('#dailyRenameName').fill('Casa');
    await page.getByRole('button',{name:'Renomear checklist'}).click();
    assert.match(await page.locator('#dailyManageMessage').textContent(),/Já existe/);
    await page.locator('#dailyRenameName').fill('Rotina Matteo');
    await page.getByRole('button',{name:'Renomear checklist'}).click();
    assert.equal(await matteoChecklist.count(),0);
    const renamed=page.locator('#dailyList details[data-group="Rotina Matteo"]');
    assert.deepEqual(await page.evaluate(id=>{const row=data.dailyItems.find(x=>x.id===id);return {id:row.id,checkedDates:row.checkedDates}},beforeGroup.id),beforeGroup);
    assert.equal(await page.evaluate(()=>data.dailyOnce.find(x=>x.id==='past-matteo-checklist').checklistName),'Rotina Matteo');
    await renamed.getByRole('button',{name:'Gerenciar checklist Rotina Matteo'}).click();
    await page.locator('#dailyAddToGroup').click();
    assert.equal(await page.locator('#dailyGroup').inputValue(),'Rotina Matteo');
    await page.locator('#dailyName').fill('Novo lembrete');
    await page.locator('#dailyMode').selectOption('repeat');
    await page.locator('#dailyForm button').click();
    await page.locator('#dailyForm').waitFor({state:'hidden'});
    assert.match(await renamed.locator('summary').textContent(),/1\/2/);
    const casaRecord=await page.evaluate(()=>data.dailyOnce.find(row=>row.checklistName==='Casa'));
    await casaChecklist.getByRole('button',{name:'Gerenciar checklist Casa'}).click();
    await page.locator('#dailyMoveGroup').fill('Rotina Matteo');
    await page.getByRole('button',{name:'Mover lembrete'}).click();
    assert.equal(await casaChecklist.count(),0);
    assert.deepEqual(await page.evaluate(id=>data.dailyOnce.find(row=>row.id===id),casaRecord.id),{...casaRecord,checklistName:'Rotina Matteo'});
    const legacy=page.locator('#dailyList details[data-group="Meu checklist"]');
    await legacy.getByRole('button',{name:'Gerenciar checklist Meu checklist'}).click();
    await page.locator('#dailyRenameName').fill('Rotinas antigas');
    await page.getByRole('button',{name:'Renomear checklist'}).click();
    assert.equal(await page.evaluate(()=>data.dailyItems.find(x=>x.id==='legacy-checklist-item').checklistName),'Rotinas antigas');
    const oldRoutines=page.locator('#dailyList details[data-group="Rotinas antigas"]');
    await oldRoutines.getByRole('button',{name:'Gerenciar checklist Rotinas antigas'}).click();
    page.once('dialog',dialog=>dialog.dismiss());
    await page.locator('#dailyDeleteGroup').click();
    assert.equal(await oldRoutines.count(),1);
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#dailyDeleteGroup').click();
    assert.equal(await oldRoutines.count(),0);
    assert.equal(await renamed.count(),1);
    await page.reload();
    assert.equal(await renamed.count(),1);

    await page.locator('[data-tab="areas"]').evaluate(node=>node.click());
    await page.locator('summary').filter({hasText:'Aguardando retorno'}).click();
    await fillWorkspace(page,'#workspaceFollow [data-workspace-action="create"]',{
      name:'Retorno de teste', person:'Fornecedor', date:later, followDate:day, checklist:true
    });
    await page.locator('[data-tab="inicio"]').evaluate(node=>node.click());
    assert.match(await page.locator('#dailyList').textContent(),/Retorno de teste/);
    await page.locator('[data-tab="areas"]').evaluate(node=>node.click());
    const follow = page.locator('#workspaceFollow .workspace-entry');
    await follow.locator('summary').click();
    await follow.getByRole('button',{name:'Arquivar'}).click();
    assert.equal(await follow.count(),0);
    await page.locator('#workspaceFollow').getByRole('button',{name:'Ver arquivados'}).click();
    await follow.locator('summary').click();
    await follow.getByRole('button',{name:'Reativar'}).click();
    assert.equal(await page.evaluate(()=>workspaceRecords('follow')[0].archived),false);

    await page.locator('[data-tab="trabalho"]').evaluate(node=>node.click());
    await page.locator('summary').filter({hasText:'Minhas oportunidades'}).click();
    await fillWorkspace(page,'#workspaceOpportunities [data-workspace-action="create"]',{
      name:'Oportunidade de teste', companyName:'Empresa fictícia', interview:day, date:later, time:'09:30', status:'Entrevista agendada'
    });
    await page.locator('[data-tab="calendario"]').evaluate(node=>node.click());
    await page.locator(`#monthGrid [data-date="${day}"]`).click();
    assert.match(await page.locator('#dayItems').textContent(),/Entrevista · Oportunidade de teste/);
    assert.equal(await page.evaluate(()=>data.events.some(row=>row.name.includes('Oportunidade'))),false);

    await page.locator('[data-tab="areas"]').evaluate(node=>node.click());
    assert.match(await page.locator('#workspaceFollow').textContent(),/Retornos de oportunidades.*Empresa fictícia/s);
    assert.equal(await page.evaluate(()=>workspaceRecords('follow').length),1);
    await page.locator('#areaButtons button').getByText('Finanças',{exact:true}).click();
    assert.equal(await page.locator('#workspaceFinance').isVisible(),true);
    const financeTab = page.locator('#tabs [data-tab="tarefas"] + [data-tab="financas"]');
    await financeTab.evaluate(node=>node.click());
    assert.equal(await financeTab.getAttribute('aria-current'),'page');
    // Dois cartões de despesas com quantidades diferentes de texto precisam
    // ficar alinhados na mesma linha, sem valores/checks saltando de posição.
    await page.evaluate(()=>{
      const date=today(),base={type:'finance',direction:'Despesa',status:'Prevista',nature:'Fixo',date};
      data.workspace.push({...base,id:'layout-align-short',name:'Internet casa',amount:'30.00'},
        {...base,id:'layout-align-long',name:'Internet residencial com detalhes adicionais para verificar quebra de linha responsiva',amount:'1234.56'});
      financeMonth=date.slice(0,7);financeSection='overview';renderWorkspace();
    });
    const alignedCards=page.locator('details[data-ws-entry^="origin:"][data-ws-entry$=":fixed"] > ul > li');
    assert.equal(await alignedCards.count(),2);
    for(const width of [390,768,1440]){
      await page.setViewportSize({width,height:844});
      const geometry=await alignedCards.evaluateAll(cards=>cards.map(el=>{
        const rect=el.getBoundingClientRect(),value=el.querySelector(':scope > strong').getBoundingClientRect(),check=el.querySelector(':scope > .finance-check-target').getBoundingClientRect();
        return {top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right,height:rect.height,valueCenter:value.top+value.height/2,checkCenter:check.top+check.height/2,overflow:el.scrollWidth>el.clientWidth+1};
      }));
      assert.ok(geometry.every(card=>!card.overflow),'cartões sem estouro lateral');
      assert.ok(Math.max(geometry[1].left-geometry[0].right,geometry[1].top-geometry[0].bottom)>=8,'espaço entre cartões de despesas em '+width);
      if(width===1440) {
        assert.ok(Math.abs(geometry[0].top-geometry[1].top)<1,'cartões na mesma linha');
        assert.ok(Math.abs(geometry[0].height-geometry[1].height)<1,'altura uniforme');
        assert.ok(Math.abs(geometry[0].valueCenter-geometry[1].valueCenter)<1,'valores alinhados');
        assert.ok(Math.abs(geometry[0].checkCenter-geometry[1].checkCenter)<1,'checks alinhados');
      }
      const metrics=await page.locator('.finance-origin-summary .finance-detail > div').evaluateAll(cards=>cards.map(el=>({top:el.getBoundingClientRect().top,valueBottom:el.querySelector('strong').getBoundingClientRect().bottom})));
      for(const a of metrics)for(const b of metrics)if(Math.abs(a.top-b.top)<1)assert.ok(Math.abs(a.valueBottom-b.valueBottom)<1,'valores do resumo na mesma base');
    }
    await page.evaluate(()=>{
      const date=today(),cardId='layout-align-install-card',base={type:'finance',direction:'Despesa',status:'Prevista',nature:'Variável',date,cardId,amount:'10'};
      data.workspace.push({id:cardId,type:'card',name:'Cartão de teste de layout'},
        {...base,id:'layout-align-install-first',name:'Parcelada 1',cadence:'Parcelada',occurrences:4},
        {...base,id:'layout-align-install-next:1',name:'Parcelada 2',series:'layout-align-install-next',cadence:'Parcelada',occurrences:6},
        {...base,id:'layout-align-install-single',name:'Compra única',cadence:'Única',occurrences:1});
      financeSection='expenses';financeStatus='';renderWorkspace();
    });
    const installmentGroup=page.locator('details[data-ws-entry^="card-group:layout-align-install-card:"]');
    await installmentGroup.evaluate(el=>el.open=true);
    const firstInstall=page.locator('details[data-ws-entry="layout-align-install-first"]'),nextInstall=page.locator('details[data-ws-entry="layout-align-install-next:1"]'),singleInstall=page.locator('details[data-ws-entry="layout-align-install-single"]');
    assert.equal(await firstInstall.locator('.finance-installment-badge').textContent(),'1/4');
    assert.equal(await nextInstall.locator('.finance-installment-badge').textContent(),'2/6');
    assert.equal(await singleInstall.locator('.finance-installment-badge').count(),0);
    const composition=installmentGroup.locator(':scope > summary .finance-invoice-composition');
    assert.match(await composition.locator('[data-invoice-single]').textContent(),/10,00/);
    assert.match(await composition.locator('[data-invoice-installments]').textContent(),/20,00/);
    const listTotal=page.locator('[data-finance-list-total]');
    for(const width of [390,768,1440]) {
      await page.setViewportSize({width,height:844});
      assert.equal(await listTotal.isVisible(),true);
      assert.ok(await page.locator('.finance-list-total').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'total de despesas sem estouro em '+width);
      assert.ok(await composition.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'subtotais da fatura não estouram em '+width);
      const colors=await Promise.all([firstInstall,nextInstall,singleInstall].map(entry=>entry.evaluate(el=>getComputedStyle(el.closest('li')).backgroundColor)));
      assert.equal(colors[0],colors[1],'parceladas usam mesmo tom');
      assert.notEqual(colors[0],colors[2],'parceladas distinguem-se da compra única em '+width);
      for(const entry of [firstInstall,nextInstall]) assert.ok(await entry.locator('.finance-installment-badge').isVisible(),'badge visível em '+width);
    }
    await page.evaluate(()=>{financeSection='income';renderWorkspace();});
    assert.equal(await listTotal.isVisible(),true);
    await page.evaluate(()=>{financeSection='overview';data.workspace=data.workspace.filter(row=>!row.id.startsWith('layout-align-'));financeMonth='';renderWorkspace();});
    await page.setViewportSize({width:390,height:844});
    for (const [direction,title] of [['Receita','Receita'],['Despesa','Despesa']]) {
      await page.locator(`[data-finance-add="${direction}"]`).click();
      assert.equal(await page.locator('#workspaceEditTitle').textContent(),title);
      assert.equal(await page.locator('#workspace-category').isVisible(),direction==='Despesa');
      assert.equal(await page.locator('#workspace-realized').isVisible(),false);
      assert.equal(await page.locator('#workspace-cardId').count(),direction==='Receita' ? 0 : 1);
      await page.locator('#workspaceDialog').getByRole('button',{name:'Cancelar'}).click();
    }
    assert.equal(await page.locator('#workspaceFinance').isVisible(),true);
    await page.locator('[data-finance-section="expenses"]').click();
    await fillWorkspace(page,'#workspaceFinance [data-type="finance"][data-workspace-action="create"]',{
      name:'Compra de teste',date:day,amount:'10.00',cadence:'Parcelada',occurrences:'3'
    });
    assert.deepEqual(await page.evaluate(()=>workspaceRecords('finance').map(row=>row.amount)),['3.34','3.33','3.33']);
    const followingMonth = await page.evaluate(date=>datePlusMonths(date,1).slice(0,7),day);
    await page.locator('#workspaceFinanceMonth').fill(followingMonth);
    await page.locator('#workspaceFinanceMonth').dispatchEvent('change');
    const secondInstallment=page.locator('#workspaceFinance .finance-installment-badge[aria-label="Parcela 2 de 3"]');
    assert.equal(await secondInstallment.textContent(),'2/3');
    await page.locator('[data-finance-section="overview"]').click();
    const directExpenses = page.locator('details[data-ws-entry^="origin:"][data-ws-entry$=":other"]');
    await directExpenses.locator('summary').first().click();
    assert.match(await directExpenses.textContent(),/Compra de teste.*3,33/s);
    assert.equal(await page.getByText('A receber e a pagar neste mês',{exact:true}).count(),0);
    assert.match(await page.locator('.finance-snapshot').textContent(),/A pagar no mês.*3,33/s);
    assert.equal(await page.locator('.finance-origin-summary [data-finance-check]').count(),1);
    await directExpenses.locator('[data-finance-check]').click();
    assert.equal(await page.evaluate(()=>workspaceRecords('finance').filter(row=>row.status==='Realizada').length),1);
    await page.locator('#financeUndo').click();
    assert.equal(await page.evaluate(()=>workspaceRecords('finance').filter(row=>row.status==='Realizada').length),0);
    await page.locator('[data-finance-pending="income"]').click();
    assert.equal(await page.locator('#financeStatus').inputValue(),'Prevista');
    await page.locator('[data-finance-section="overview"]').click();
    await page.locator('[data-finance-pending="expenses"]').click();
    assert.equal(await page.locator('#financeStatus').inputValue(),'Prevista');
    await page.locator('#financeStatus').selectOption('');
    await page.locator('#workspaceFinance .workspace-entry summary').click();
    await page.getByRole('button',{name:'Registrar valor parcial'}).click();
    await page.locator('#financePartialAmount').fill('1.00');
    await page.locator('#financePartialForm button[type="submit"]').click();
    await page.locator('#financePartialDialog').waitFor({state:'hidden'});
    const split = await page.evaluate(()=>{
      const row = workspaceRecords('finance').find(item=>item.series && item.partialPayments?.length);
      return financeCashEntries([row],[]).map(entry=>[entry.status,entry.amount]);
    });
    assert.deepEqual(split,[['Realizada','1.00'],['Prevista','2.33']]);


    await page.locator('[data-finance-section="cards"]').click();
    await fillWorkspace(page,'#workspaceFinance [data-type="card"][data-workspace-action="create"]',{
      name:'Cartão de teste',closingDay:'31',dueDay:'31'
    });
    const card = await page.evaluate(()=>workspaceRecords('card')[0].id);
    await page.locator('[data-finance-section="expenses"]').click();
    await page.locator('#workspaceFinance [data-type="finance"][data-workspace-action="create"]').click();
    await page.locator('#workspace-name').fill('Rascunho preservado');
    page.once('dialog',dialog=>dialog.accept('Alimentação'));
    await page.locator('[data-finance-add-option="financeCategory"]').click();
    assert.equal(await page.locator('#workspace-category').inputValue(),'Alimentação');
    assert.equal(await page.locator('#workspace-name').inputValue(),'Rascunho preservado');
    const methodDialogs = dialog=>dialog.type()==='prompt' ? dialog.accept('Cartão da casa') : dialog.accept();
    page.on('dialog',methodDialogs);
    await page.locator('[data-finance-add-option="financeMethod"]').click();
    await page.locator('#workspace-cardId').waitFor();
    page.off('dialog',methodDialogs);
    assert.equal(await page.locator('#workspace-method').inputValue(),'Cartão da casa');
    await page.locator('#workspaceCancel').click();

    await page.locator('[data-finance-section="expenses"]').click();
    await fillWorkspace(page,'#workspaceFinance [data-type="finance"][data-workspace-action="create"]',{
      name:'Compra no cartão',method:'Cartão de crédito',cardId:card,purchaseDate:day,invoiceOverride:'2027-01-12',amount:'40.00',nature:'Variável'
    });
    const due = await page.evaluate(()=>workspaceRecords('finance').find(row=>row.cardId).date);
    assert.equal(due,'2027-01-12');
    await page.locator('#workspaceFinanceMonth').fill(due.slice(0,7));
    await page.locator('#workspaceFinanceMonth').dispatchEvent('change');
    // Regressão: grupos de compras são recolhidos, abrem e persistem durante a renderização.
    await page.locator('[data-finance-section="overview"]').click();
    assert.match(await page.locator('.finance-origin-summary .finance-detail').textContent(), /Compras nos cartões[^\d]*40,00/);
    const overviewCard = page.locator('details[data-ws-entry^="origin:2027-01:card:"]');
    assert.equal(await overviewCard.count(),1);
    assert.equal(await overviewCard.evaluate(node=>node.open),false);
    await overviewCard.locator('summary').first().click();
    assert.equal(await overviewCard.getByText('Compra no cartão',{exact:true}).isVisible(),true);
    await page.evaluate(()=>renderWorkspace());
    assert.equal(await overviewCard.evaluate(node=>node.open),true);
    await page.locator('[data-finance-section="expenses"]').click();
    const expenseCard = page.locator('details[data-ws-entry^="card-group:"]');
    assert.equal(await expenseCard.count(),1);
    await expenseCard.locator('summary').first().click();
    assert.equal(await expenseCard.getByText('Compra no cartão',{exact:true}).isVisible(),true);
    await page.locator('[data-finance-section="cards"]').click();
    await page.locator('[data-pay-invoice]').click();
    assert.equal(await page.evaluate(()=>workspaceRecords('cardPayment').filter(row=>row.quickInvoice && row.status!=='Cancelada').length),1);
    await page.locator('[data-finance-section="expenses"]').click();
    assert.equal(await expenseCard.count(),0,'Fatura quitada não deve aparecer em Todas');
    await page.locator('#financeStatus').selectOption('Prevista');
    assert.equal(await expenseCard.count(),0,'Fatura quitada não deve aparecer em Pendentes');
    await page.locator('#financeStatus').selectOption('Realizada');
    assert.equal(await expenseCard.count(),0,'Histórico de faturas pagas fica em Cartões');
    await page.locator('#financeStatus').selectOption('');
    await page.locator('[data-finance-section="overview"]').click();
    assert.equal(await overviewCard.count(),0,'Faturas quitadas não aparecem como grupos em aberto');
    assert.match(await page.locator('.finance-origin-summary .finance-detail').textContent(), /Compras nos cartões[^\d]*40,00/);
    await page.locator('[data-finance-section="cards"]').click();
    assert.equal(await page.locator('[data-undo-invoice]').count(),1,'Pagamento preservado no histórico');
    await page.locator('[data-undo-invoice]').click();
    assert.equal(await page.evaluate(()=>workspaceRecords('cardPayment').filter(row=>row.quickInvoice && row.status==='Cancelada').length),1);
    await page.locator('[data-finance-section="expenses"]').click();
    await page.locator('#financeStatus').selectOption('Prevista');
    assert.equal(await expenseCard.count(),1,'Desfazer pagamento reabre a fatura');
    await page.locator('#financeStatus').selectOption('');
    await page.locator('[data-finance-section="cards"]').click();
    await page.locator('summary').filter({hasText:'Cartão de teste ·'}).click();
    await fillWorkspace(page,'#workspaceFinance [data-workspace-action="payInvoice"]',{amount:'40.00',realized:day});
    const moneyCheck = await page.evaluate(()=>{
      const ledger = workspaceRecords('finance');
      const invoices = financeInvoices(ledger,workspaceRecords('cardPayment'));
      const cash = financeCashEntries(ledger,invoices);
      return {remaining:invoices[0].total-invoices[0].paid,
        cashOut:cash.filter(row=>row.status==='Realizada' && row.type==='cardPayment').reduce((sum,row)=>sum+amountInCents(row.amount),0),
        direct:cash.filter(row=>row.name==='Compra no cartão').length,
        monthClamped:financeCardDue('2027-01-31',31,31)};
    });
    assert.deepEqual(moneyCheck,{remaining:0,cashOut:4000,direct:0,monthClamped:'2027-02-28'});
    const cycles = await page.evaluate(()=>{
      const basic = {closingDay:5,dueDay:12};
      return ['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-10','2027-01-06'].map(date=>financeCardCycle(date,basic).due)
        .concat(financeCardCycle('2026-12-05',{...basic,closingRule:'Próxima fatura'}).due,
          financeCardCycle('2028-01-30',{closingDay:31,dueDay:31}).due,
          financeCardCycle('2026-12-03',{...basic,dueCycle:'Mês seguinte'}).due);
    });
    assert.deepEqual(cycles,['2026-12-12','2026-12-12','2026-12-12','2027-01-12','2027-01-12','2027-02-12',
      '2027-01-12','2028-02-29','2027-01-12']);
    assert.equal(await page.evaluate(()=>financeCardCycle('2026-12-05',{
      closingDay:5,dueDay:12,cycleExceptions:'2026-12-07, 2026-12-16'
    }).due),'2026-12-16');
    assert.equal(await page.evaluate(()=>{
      const card = {id:'refund-card',closingDay:5,dueDay:12};
      const charge = {id:'x',type:'finance',cardId:card.id,date:'2026-12-12',amount:'100'};
      const refund = {...charge,id:'y',amount:'20',cardRefund:true};
      return financeInvoices([charge,refund],[])[0].total;
    }),8000);

    await page.locator('[data-finance-section="income"]').click();
    await page.locator('#workspaceFinanceMonth').fill('2026-12');
    await page.locator('#workspaceFinanceMonth').dispatchEvent('change');
    await fillWorkspace(page,'#workspaceFinance [data-type="finance"][data-workspace-action="create"]',{
      name:'Receita dia 5',date:'2026-12-05',amount:'500'
    });
    const salary = page.locator('#workspaceFinance .workspace-entry').filter({hasText:'Receita dia 5'});
    await salary.locator('summary').click();
    await fillWorkspace(page,'#workspaceFinance .workspace-entry [data-workspace-action="edit"]',{
      cadence:'Mensal',generateSeries:true,occurrences:'3'
    });
    await fillWorkspace(page,'#workspaceFinance [data-type="finance"][data-workspace-action="create"]',{
      name:'Receita dia 20',date:'2026-12-20',amount:'500',cadence:'Mensal',occurrences:'3'
    });
    const january = await page.evaluate(()=>{
      const rows = workspaceRecords('finance').filter(row=>row.direction==='Receita');
      return {dates:rows.map(row=>row.date).sort(),totals:financeTotals(rows,'2027-01','2027-01-31')};
    });
    assert.deepEqual(january.dates,['2026-12-05','2026-12-20','2027-01-05','2027-01-20','2027-02-05','2027-02-20']);
    assert.equal(january.totals.expectedIncome,100000);
    assert.equal(january.totals.priorIncome,100000);
    assert.equal(january.totals.received,0);
    await page.locator('#workspaceFinanceMonth').fill('2027-01');
    await page.locator('#workspaceFinanceMonth').dispatchEvent('change');
    await page.getByRole('checkbox',{name:'Marcar como recebida: Receita dia 5'}).click();
    assert.equal(await page.evaluate(()=>workspaceRecords('finance').find(row=>row.name==='Receita dia 5'&&row.date==='2027-01-05').status),'Realizada');
    await page.getByRole('checkbox',{name:'Desfazer baixa: Receita dia 5'}).click();
    await page.locator('#openPlannerSearch').click();
    await page.locator('#plannerSearchInput').fill('receita DIA 5');
    await page.locator('#plannerSearchResults button').first().click();
    assert.equal(await page.locator('#workspace-name').inputValue(),'Receita dia 5');
    await page.locator('#workspaceCancel').click();


    await page.locator('[data-tab="areas"]').evaluate(node=>node.click());
    await page.locator('#areaButtons button').getByText('Saúde',{exact:true}).click();
    await page.evaluate(day=>{data.events.push({id:'saude-legado',name:'Consulta pessoal antiga',date:day,area:'Saúde & bebê'});save();},day);
    assert.match(await page.locator('#areaItems').textContent(),/Consulta pessoal antiga/);
    assert.doesNotMatch(await page.locator('#workspaceBaby').textContent(),/Consulta pessoal antiga/);
    assert.equal(await page.locator('#eventArea option[value="Saúde & bebê"]').textContent(),'Saúde');
    assert.equal(await page.locator('#workspaceBaby').isVisible(),false);
    await page.locator('#areaButtons button').getByText('Matteo',{exact:true}).click();
    assert.equal(await page.locator('#workspaceBaby').isVisible(),true);
    assert.doesNotMatch(await page.locator('#areaItems').textContent(),/Consulta pessoal antiga/);
    await fillWorkspace(page,'#workspaceBaby [data-type="baby"][data-workspace-action="create"]',{
      name:'Item de enxoval de teste',category:'Enxoval',amount:'12.00',quantity:'2',bought:'1'
    });
    assert.match(await page.locator('#workspaceBaby').textContent(),/Item de enxoval de teste/);

    await page.locator('[data-matteo-calendar]').click();
    assert.equal(await page.locator('#eventArea').inputValue(),'Matteo');
    await page.locator('#eventName').fill('Compromisso de teste do Matteo');
    await page.locator('#eventForm button').click();
    await page.locator('[data-tab="areas"]').evaluate(node=>node.click());
    assert.match(await page.locator('#workspaceBaby').textContent(),/Compromisso de teste do Matteo/);
    assert.equal(await page.evaluate(()=>data.events.filter(event=>event.name==='Compromisso de teste do Matteo').length),1);
    await page.locator('#areaButtons button').getByText('Saúde',{exact:true}).click();
    assert.doesNotMatch(await page.locator('#areaItems').textContent(),/Compromisso de teste do Matteo/);
    await page.locator('#areaButtons button').getByText('Matteo',{exact:true}).click();
    await page.locator('#workspaceBabyList').selectOption('Enxoval');
    await fillWorkspace(page,'#workspaceBaby [data-type="baby"][data-workspace-action="create"]',{
      name:'Item novo de enxoval',amount:'125.00'
    });
    assert.match(await page.locator('#workspaceBaby').textContent(),/Orçamento informado.*137,00/);
    await page.locator('#workspaceBabyList').selectOption('Quarto');
    assert.doesNotMatch(await page.locator('#workspaceBaby').textContent(),/Item novo de enxoval/);


    await page.route('https://loja.example.com/produto',route=>route.fulfill({contentType:'text/html',
      headers:{'access-control-allow-origin':'*'},body:`<meta property="og:title" content="Produto de teste">
      <meta property="og:image" content="/produto.png"><meta property="product:price:currency" content="BRL">
      <meta property="product:price:amount" content="29.90">`}));
    await page.route('https://loja.example.com/produto.png',route=>route.fulfill({status:404}));
    await page.locator('[data-tab="wishlist"]').evaluate(node=>node.click());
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
    assert.match(await page.locator('#wishTotal').textContent(),/29,90/);
    assert.equal(await page.locator('#wishCount').textContent(),'1 item');
    await page.evaluate(listId=>{
      data.wishes.unshift({id:'wish-scroll-test',name:'Item anterior',listId,price:'10'});
      renderWishlist();
    },listId);
    await page.locator('#wishFavorites').click();
    assert.match(await page.locator('#wishTotal').textContent(),/Total dos favoritos.*0,00/);
    await page.locator('#wishFavorites').click();
    const targetWish = page.locator('#wishItems .wishcard').filter({hasText:'Produto de teste'});
    assert.equal(await targetWish.getByRole('link',{name:'Produto de teste',exact:true}).getAttribute('href'),'https://loja.example.com/produto');
    const frames = await page.locator('#wishItems .wish-photo-frame').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().height));
    assert.equal(frames.length,2);
    assert.ok(frames[0]>0 && frames[0]===frames[1]);
    assert.equal(await page.locator('#wishItems .wishcard').first().getByRole('button',{name:'Adicionar foto'}).isVisible(),true);
    await targetWish.locator('summary').click();
    const favorite = targetWish.locator('[data-wish-action="fav"]');
    await favorite.evaluate(node=>node.scrollIntoView({block:'center'}));
    const beforeFavorite = await page.evaluate(()=>scrollY);
    const originalButton = await favorite.elementHandle();
    await favorite.click();
    assert.equal(await originalButton.evaluate(node=>node.isConnected),true);
    assert.equal(await page.evaluate(()=>scrollY),beforeFavorite);
    assert.match(await page.locator('#wishItems .wishcard').first().textContent(),/Item anterior/);
    assert.equal(await targetWish.locator('details').evaluate(menu=>menu.open),true);
    await targetWish.locator('[data-wish-priority]').selectOption('1');
    const earlierWish = page.locator('#wishItems .wishcard').filter({hasText:'Item anterior'});
    const renner = 'https://www.lojasrenner.com.br/p/mag-soft-multi-make-mousse-face-lips-soft-matte-mboom/-/A-931694258-br.lr?sku=931694282&p=refreshContent';
    assert.deepEqual(await page.evaluate(url=>[wishStoreUrl(url),wishStoreUrl('[Produto]('+url.replace('&',String.fromCharCode(92)+'&')+')')],renner),[renner,renner]);
    await earlierWish.getByRole('button',{name:'Adicionar link'}).click();
    assert.equal(await page.locator('#wishUrl').evaluate(node=>node===document.activeElement),true);
    await page.locator('#wishUrl').fill('Nome do produto\nhttps://loja.example.com/item-anterior?sku=123&cor=rosa');
    await page.getByRole('button',{name:'Salvar na Wishlist'}).click();
    assert.equal(await earlierWish.getByRole('link',{name:'Abrir loja'}).getAttribute('href'),'https://loja.example.com/item-anterior?sku=123&cor=rosa');

    await earlierWish.locator('summary').click();
    await earlierWish.locator('[data-wish-priority]').selectOption('2');
    await page.locator('#wishFavorites').click();
    assert.match(await page.locator('#wishTotal').textContent(),/39,90/);
    await page.locator('#wishPriorityFilter').selectOption('1');
    assert.equal(await page.locator('#wishCount').textContent(),'1 item');
    assert.match(await page.locator('#wishAverage').textContent(),/29,90/);
    await page.locator('#wishPriorityFilter').selectOption('2');
    assert.match(await page.locator('#wishTotal').textContent(),/10,00/);
    await page.locator('#wishPriorityFilter').selectOption('');
    await page.locator('#wishFavorites').click();
    await page.evaluate(()=>{
      data.wishes=data.wishes.filter(row=>row.id!=='wish-scroll-test');
      renderWishlist();
    });
    await page.locator('#wishFavorites').click();
    assert.match(await page.locator('#wishTotal').textContent(),/Total dos favoritos.*29,90/);
    await page.locator('#wishFilters').selectOption('list:Casa');
    assert.match(await page.locator('#wishTotal').textContent(),/Total dos favoritos.*0,00/);
    await page.locator('#wishFilters').selectOption(listId);
    await page.locator('#wishFavorites').click();

    await page.locator('#wishItems .wish-photo-status').waitFor();
    const menu = page.locator('#wishItems details');
    assert.equal(await menu.getByRole('button',{name:'Planejar compra'}).count(),0);
    await menu.locator('summary').click();
    await menu.getByRole('button',{name:'Planejar compra'}).waitFor();
    await page.locator('#wishFilters').selectOption('list:Casa');
    assert.equal(await page.locator('#wishCount').textContent(),'0 itens');
    await page.locator('#wishFilters').selectOption(listId);
    assert.equal(await page.evaluate(()=>wishProducts().find(product=>product.name==='Produto de teste').listId),listId);
    await page.locator('#wishItems .wish-photo-status button').click();
    const png = Buffer.from(await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]),'base64');
    await page.locator('#wishFile').setInputFiles({name:'foto.png',mimeType:'image/png',buffer:png});
    await page.locator('#wishPhotoPreview').waitFor();
    await page.getByRole('button',{name:'Salvar na Wishlist'}).click();
    assert.ok(await page.evaluate(()=>wishProducts()[0].thumbnail.startsWith('data:image/jpeg;base64,')));


    for (const width of [320,390,900,1440]) {
      await page.setViewportSize({width,height:800});
      for (const tab of ['inicio','calendario','tarefas','areas','trabalho','financas','ingles','radar','salvos','wishlist','fitness','notas','projetos','backup']) {
        await page.evaluate(target=>changeTab(target),tab);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`sem estouro lateral: ${tab}, ${width}px`);
      }
    }
    await page.locator('[data-tab="backup"]').evaluate(node=>node.click());
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export').click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(),/life-planner-backup/);
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const backup = JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(backup.workspace.filter(row=>row.type==='finance').length,10);
    const fresh = await browser.newContext();
    try {
      const restored = await fresh.newPage();
      restored.on('dialog', dialog=>dialog.accept());
      await restored.goto(fixture.url);
      await restored.locator('[data-tab="backup"]').evaluate(node=>node.click());
      await restored.locator('#import').setInputFiles({
        name:'backup-isolado.json',mimeType:'application/json',buffer:Buffer.concat(chunks)
      });
      await restored.waitForFunction(()=>workspaceRecords('finance').length===10);
      assert.deepEqual(await restored.evaluate(()=>data.workspace.map(record=>record.id).sort()),
        backup.workspace.map(record=>record.id).sort());
    } finally {
      await fresh.close();
    }
    await context.setOffline(true);
    await page.reload();
    assert.equal(await page.evaluate(()=>workspaceRecords('finance').length),10);
    assert.ok(await page.evaluate(()=>wishProducts()[0].thumbnail.startsWith('data:image/jpeg;base64,')));
    await page.locator('#openPlannerSearch').click();
    await page.locator('#plannerSearchInput').fill('opOrTuniDAde');
    assert.match(await page.locator('#plannerSearchResults').textContent(),/Oportunidade de teste/);
    await page.locator('#plannerSearch').getByRole('button',{name:'Fechar'}).click();
    await page.locator('[data-tab="financas"]').evaluate(node=>node.click());
    await page.locator('[data-finance-section="expenses"]').click();
    const createExpense = '#workspaceFinance [data-type="finance"][data-workspace-action="create"]';
    await fillWorkspace(page,createExpense,{
      name:'Assinatura no cartão',method:'Cartão da casa',cardId:card,purchaseDate:'2026-12-31',
      amount:'25.00',cadence:'Mensal',recurrenceEnd:'2027-02-28'
    });
    assert.deepEqual(await page.evaluate(()=>workspaceRecords('finance').filter(row=>row.name==='Assinatura no cartão')
      .map(row=>[row.purchaseDate,row.date])),[
        ['2026-12-31','2027-01-31'],['2027-01-31','2027-02-28'],['2027-02-28','2027-03-31']
      ]);
    await fillWorkspace(page,createExpense,{
      name:'Parcelamento na virada',method:'Cartão de crédito',cardId:card,purchaseDate:'2026-11-30',
      amount:'10.00',cadence:'Parcelada',occurrences:'3'
    });
    assert.deepEqual(await page.evaluate(()=>workspaceRecords('finance').filter(row=>row.name==='Parcelamento na virada')
      .map(row=>[row.date,row.amount])),[
        ['2026-12-31','3.34'],['2027-01-31','3.33'],['2027-02-28','3.33']
      ]);


    // Controle separado, futuras da mesma série e retorno à visão original.
    const responsibilityFixture=await page.evaluate(()=>{
      const date=today()<'2027-01-15'?'2027-01-15':today(),base={type:'finance',direction:'Despesa',status:'Prevista',nature:'Fixo',date,amount:'20.01'};
      const rows=[{...base,id:'resp-fixture',name:'Despesa exclusiva de teste',seriesCreated:true,cadence:'Mensal',occurrences:2},
        {...base,id:'resp-fixture:1',name:'Próxima despesa teste',series:'resp-fixture',date:datePlusMonths(date,1)}];
      data.workspace.push(...rows);financeMonth=date.slice(0,7);financeSection='expenses';financeStatus='';changeTab('financas');renderWorkspace();
      return JSON.stringify(rows);
    });
    const toggle=page.locator('[data-finance-resp-action="toggle"]');
    // Dezembro/janeiro/fevereiro conservam o mesmo fluxo original; divisão aparece no lugar certo.
    if(!(await page.evaluate(()=>financeResponsibilityEnabled())))await toggle.click();
    await page.locator('[data-finance-section="overview"]').click();
    for(const width of [390,768,1440]){
      await page.setViewportSize({width,height:844});
      for(const month of ['2026-12','2027-01','2027-02']){
        await page.locator('#workspaceFinanceMonth').fill(month);
        const main=page.locator('#workspaceFinance');
        assert.equal(await main.locator('.finance-snapshot').count(),1);
        assert.equal(await main.locator('.finance-origin-summary').count(),1);
        assert.equal(await main.locator('.finance-origin-summary .finance-resp-summary').count(),month<'2027-01'?0:1);
        assert.ok(await main.locator('.finance-origin-summary').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'despesas por origem sem overflow '+month+' '+width);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'visão geral sem overflow '+month+' '+width);
        const order=await main.evaluate(el=>[...el.querySelectorAll('.finance-snapshot,.finance-origin-summary,.finance-resp-summary,.finance-resp-projection')].map(x=>x.className));
        assert.equal(order[0],'finance-snapshot');
        if(month>='2027-01')assert.deepEqual(order.slice(0,4),['finance-snapshot','finance-origin-summary','finance-resp-summary','finance-resp-projection']);
      }
    }
    await page.evaluate(()=>{financeMonth=workspaceRecords('finance').find(r=>r.id==='resp-fixture').date.slice(0,7);financeSection='expenses';renderWorkspace();});
    if(!(await page.evaluate(()=>financeResponsibilityEnabled())))await toggle.click();
    await page.evaluate(()=>financeResponsibilityStore({caioTransfersToKarol:true}));
    const respEntry=page.locator('details[data-ws-entry="resp-fixture"]');
    await respEntry.locator('summary').click();
    await respEntry.getByRole('button',{name:'Compartilhada 50/50'}).click();
    assert.equal(await respEntry.getByRole('button',{name:'Ele me repassa',exact:true}).getAttribute('aria-pressed'),'true');
    page.once('dialog',d=>d.accept());
    await respEntry.getByRole('button',{name:'Aplicar às próximas da série'}).click();
    assert.equal(await page.evaluate(()=>financeResponsibilityConfig().assignments['resp-fixture:1'].owner),'shared');
    const fixtureReceiptDate=await page.evaluate(()=>today());
    const receiptPrompts=d=>d.message().startsWith('Valor recebido')?d.accept('3,00'):d.accept(fixtureReceiptDate);
    page.on('dialog',receiptPrompts);
    await respEntry.getByRole('button',{name:'Registrar repasse recebido'}).click();
    page.off('dialog',receiptPrompts);
    assert.equal(await page.evaluate(()=>financeResponsibilityParts(workspaceRecords('finance').find(r=>r.id==='resp-fixture')).received),300);
    await page.locator('#financeResponsibilityFilter').selectOption('caio');
    assert.equal(await respEntry.count(),0);
    await page.locator('#financeResponsibilityFilter').selectOption('shared');
    assert.equal(await respEntry.count(),1);
    await respEntry.locator('summary').click();
    if(!(await respEntry.evaluate(el=>el.open)))await respEntry.locator('summary').click();
    for(const width of [390,768,1440]){
      await page.setViewportSize({width,height:844});
      assert.ok(await respEntry.locator('.finance-resp-control').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'controles de responsabilidade em '+width);
    }
    await toggle.click();
    assert.equal(await page.locator('.finance-resp-summary').count(),0);
    assert.equal(await page.evaluate(()=>financeResponsibilityConfig().assignments['resp-fixture'].owner),'shared');
    await toggle.click();
    if(!(await respEntry.evaluate(el=>el.open)))await respEntry.locator('summary').click();
    page.once('dialog',d=>d.accept());
    await respEntry.getByRole('button',{name:'Desfazer último recebimento'}).click();
    assert.equal(await page.evaluate(()=>financeResponsibilityParts(workspaceRecords('finance').find(r=>r.id==='resp-fixture')).received),0);
    assert.equal(await page.evaluate(()=>JSON.stringify(workspaceRecords('finance').filter(r=>r.id.startsWith('resp-fixture')))),responsibilityFixture);
    assert.deepEqual(errors,[]);
    console.log('PASS: seções exclusivas, projeções no calendário e checklist, parcelamento, Matteo, quatro larguras e recarga offline.');
  } finally {
    await browser.close();
    await new Promise(resolve=>fixture.server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});


