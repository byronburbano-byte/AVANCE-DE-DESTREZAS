const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const reader=require('../vendor/sheetjs-0.20.3.min.js');
const source=fs.readFileSync('index.html','utf8').split('initReg();initEval();')[0];
async function exercise(){
  initEval();
  buildCatalog();
  const assignment={id:'a',docente:'Test',curso:'6to EGB',materia:'social',anio:'2026-2027'};
  const exam={...blankE(),...assignment,id:'exam',assignmentId:'a',asgId:'a',nombre:'Test',preguntas:[{id:'q',texto:'test',max:2,code:'CS.3.1.1'},{id:'q2',texto:'test2',max:2,code:'CS.3.1.2'}],notas:{s:{q:1,q2:1}}};
  S.asg=[assignment];S.exams=[exam];S.rows=[];S.tab='eval';
  S.courseRosters={'2026-2027':{'6to EGB':{s:{id:'s',nombre:'Student',curso:'6to EGB'}}}};
  Object.assign(Cloud,{mode:'online',connected:true,uid:'test',ws:'test',me:{role:'docente',email:'test@example.test'}});
  Object.assign(X,{id:exam.id,d:cloneE(exam),sub:'cal',dirty:false});
  Cloud.F={ref:()=>'',query:()=>'',orderByChild:()=>'',equalTo:()=>'',get:async()=>({child:()=>({val:()=>exam})})};
  window.writes=[];
  push=async paths=>{
    if(window.interrupt){
      await new Promise(resolve=>window.resume=resolve);
      window.interrupt=false;
      return false;
    }
    if(Object.keys(paths).some(p=>p.includes('/notas/')))window.writes.push(paths);
    return true;
  };
  toast=()=>{};
  openGradeDraft(exam.id);renderG();
  window.api={
    draft:()=>gradeDraft(exam.id),
    type:value=>{
      const input=document.querySelector('[data-g="s|q"]');
      input.value=value;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    },
    offline:()=>{Cloud.connected=false;renderPendingGrades();},
    reconnect:()=>{Cloud.connected=true;scheduleGrades(10);},
    paste:text=>pasteGrades(text,['s'],questionColumns(exam),0,0),
    rows:working=>gradeExportRows(exam,working),
    updateRemote:()=>{exam.notas.s.q=.8;exam.gradeVersions={s:{q:1}};},
    save:()=>savePendingGrades(),
    export:exportGrades,
    status:()=>$('#gPending').textContent
  };
}
async function test(){
  const browser=await chromium.launch({executablePath:process.env.HCA_CHROME,headless:true});
  try{
    const context=await browser.newContext();
    await context.route('**/*',route=>route.request().url()==='http://localhost:5999/'?
      route.fulfill({contentType:'text/html',body:source+'\n('+exercise.toString()+')();</script></body></html>'}):route.abort());
    async function tab(){
      const page=await context.newPage();
      page.on('pageerror',e=>console.error(e.message));
      page.on('dialog',d=>d.accept());
      await page.goto('http://localhost:5999/');
      await page.waitForFunction(()=>window.api,null,{timeout:4000});
      return page;
    }
    const a=await tab(),b=await tab();
    await a.waitForFunction(()=>api.status().includes('otra pestaña'),null,{timeout:3000});
    await a.evaluate(()=>{api.offline();api.paste(' \t0');});
    assert.deepEqual(await a.evaluate(()=>api.draft()),{'s|q2':'0'});
    await a.evaluate(()=>api.paste('1,5\t3'));
    assert.deepEqual(await a.evaluate(()=>api.draft()),{'s|q2':'0'});
    await a.evaluate(()=>api.type('1,5'));
    const backup=await a.evaluate(()=>api.rows(true));
    assert.equal(backup[1][10],1.5);
    assert.equal(backup[1][11],0);
    assert.equal(backup[1][15],'Pendiente');
    assert.equal((await a.evaluate(()=>api.rows(false)))[1][10],1);
    await a.addScriptTag({path:'vendor/sheetjs-0.20.3.min.js'});
    for(const format of ['csv','xlsx']){
      const pending=a.waitForEvent('download',{timeout:5000});
      await a.evaluate(format=>api.export(true,format),format);
      const data=fs.readFileSync(await (await pending).path());
      if(format==='csv')assert.match(data.toString(),/Pendiente/);
      else{
        const book=reader.read(data);
        const row=reader.utils.sheet_to_json(book.Sheets.Calificaciones,{header:1})[1];
        assert.equal(row[10],1.5);
        assert.equal(row[11],0);
        assert.equal(row[15],'Pendiente');
      }
    }
    await b.addScriptTag({path:'vendor/sheetjs-0.20.3.min.js'});
    await b.evaluate(()=>api.type('0.25'));
    const confirmed=b.waitForEvent('download',{timeout:5000});
    await b.evaluate(()=>api.export(false,'xlsx'));
    const serverBook=reader.read(fs.readFileSync(await (await confirmed).path()));
    const confirmedRow=reader.utils.sheet_to_json(serverBook.Sheets.Calificaciones,{header:1})[1];
    assert.equal(confirmedRow[10],1);
    assert.equal(confirmedRow[15],'Firebase');
    await b.waitForFunction(()=>writes.length===1,null,{timeout:4500});
    assert.equal(await b.evaluate(()=>api.status().includes('Guardado en Firebase')),true);
    assert.equal(await a.evaluate(()=>api.draft()['s|q']),'1,5');
    await a.close();
    const c=await tab();
    await c.waitForFunction(()=>api.draft()['s|q']==='1,5',null,{timeout:3000});
    await c.evaluate(()=>api.reconnect());
    await c.waitForFunction(()=>writes.length===1,null,{timeout:3000});
    assert.equal((await c.evaluate(()=>writes[0]))['exams/exam/notas/s/q'],1.5);
    await b.evaluate(()=>{api.type('1.8');api.updateRemote();});
    await b.waitForFunction(()=>api.status().includes('conflicto'),null,{timeout:4200});
    assert.equal(await b.evaluate(()=>writes.length),1);
    assert.equal(await b.evaluate(()=>api.draft()['s|q']),'1.8');
    await b.evaluate(()=>api.save());
    assert.equal(await b.evaluate(()=>writes.length),2);
    await b.evaluate(()=>{window.interrupt=true;api.type('1.25');api.save();});
    await b.waitForFunction(()=>window.resume);
    await b.evaluate(()=>{api.offline();window.resume();});
    assert.equal(await b.evaluate(()=>api.draft()['s|q']),'1.25');
    await b.evaluate(()=>api.reconnect());
    await b.waitForFunction(()=>writes.length===3,null,{timeout:3000});
    assert.equal(await b.evaluate(()=>Object.keys(api.draft()).length),0);
    console.log('PASS CSV and XLSX downloads, interrupted write and retry');
    console.log('PASS Chrome tabs, blank paste and zero, invalid paste, CSV/XLSX source, idle autosave, crash recovery, reconnect, conflict prompt');
  }finally{await browser.close();}
}
test().catch(e=>{console.error(e.message);process.exitCode=1;});
