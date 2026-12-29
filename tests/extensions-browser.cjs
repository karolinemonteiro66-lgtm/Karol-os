const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {startFixture}=require('./sync-browser.cjs');
(async()=>{
 const fixture=await startFixture(false);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(fixture.url);
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  const navigate=async tab=>{await page.locator('#lpMenuToggle').click();await page.locator(`[data-side-tab="${tab}"]`).click();};
  await navigate('trabalho');
  await page.locator('#lpShiftForm').waitFor();
  await page.evaluate(()=>{
   data.workspace.push({id:'co-test',type:'company',name:'Empresa fictícia'},{id:'staff-test',type:'staff',name:'Pessoa fictícia',companyKey:'co-test'});
   render();
  });
  await page.locator('#lpShiftCompany').selectOption('co-test');
  await page.locator('#lpShiftStaff').selectOption('staff-test');
  await page.locator('#lpShiftDate').fill('2027-02-01');
  await page.locator('#lpShiftStart').fill('17:40');
  await page.locator('#lpShiftEnd').fill('02:00');
  await page.locator('#lpShiftForm button').click();
  assert.match(await page.locator('#lpShiftList').textContent(),/Pessoa fictícia/);
  // Dados exclusivamente da fixture: dois turnos e duas folgas nas listas reais.
  await page.evaluate(()=>{
   const existing=data.workspace.find(r=>r.type==='shift');
   const month=today().slice(0,7);
   data.workspace.push({...existing,id:'spacing-shift-2',date:'2027-02-02'},
    {id:'spacing-leave-1',type:'shiftLeave',name:'Folga',companyId:'co-test',staffId:'staff-test',reason:'Folga',date:month+'-01'},
    {id:'spacing-leave-2',type:'shiftLeave',name:'Folga',companyId:'co-test',staffId:'staff-test',reason:'Folga',date:month+'-02'});
   render();
  });
  for(const selector of ['#lpShiftList > .item','#lpLeaveList > .item']){
   const cards=page.locator(selector);
   assert.equal(await cards.count(),2);
   for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:844});
    const bounds=await cards.evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width};}));
    assert.ok(bounds.every(r=>r.width>0)&&bounds[1].top-bounds[0].bottom>=9,'intervalo vertical em '+selector+' / '+width);
   }
  }
  await navigate('areas');
  await page.locator('#areaButtons button').getByText('Matteo',{exact:true}).click();
  await page.locator('#lpAreaPhotoManage').click();
  await page.locator('#lpAreaPhotoForm').waitFor();
  await page.locator('#lpAreaPhotoTitle').fill('Quarto de referência');
  const png=Buffer.from(await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]),'base64');
  await page.locator('#lpAreaPhotoFile').setInputFiles({name:'foto.png',mimeType:'image/png',buffer:png});
  await page.locator('#lpAreaPhotoSubmit').click();
  await page.waitForFunction(()=>document.querySelector('#lpAreaPhotos').textContent.includes('Quarto de referência'));
  assert.equal(await page.evaluate(()=>data.workspace.some(r=>r.type==='areaPhoto'&&r.area==='Matteo')),true);
  await navigate('wishlist');
  await page.evaluate(()=>{
    data.wishes.push({id:'wish-test',kind:'product',name:'Foto de teste',category:'Casa',thumbnail:'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==',url:'https://example.com/item'});
    render();
  });
  assert.equal(await page.locator('#wishItems .wishcard').count()>0,true);
  await page.reload();
  await navigate('areas');
  await page.locator('#areaButtons button').getByText('Saúde',{exact:true}).click();
  assert.doesNotMatch(await page.locator('#lpAreaPhotos').textContent(),/Quarto de referência/);
  await page.locator('#areaButtons button').getByText('Matteo',{exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#lpAreaPhotos').textContent.includes('Quarto de referência'));
  assert.equal(await page.evaluate(()=>data.workspace.some(r=>r.type==='areaPhoto'&&r.area==='Matteo')),true);
  await navigate('trabalho');
  assert.match(await page.locator('#lpShiftList').textContent(),/Pessoa fictícia/);
  assert.deepEqual(errors,[]);
  console.log('Fluxos de escalas e fotos: aprovados');
 }finally{await browser.close();await new Promise(resolve=>fixture.server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
