const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const reader=require('../vendor/sheetjs-0.20.3.min.js');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>').at(-1).split('initReg();initEval();')[0];
const nodes={};
function element(id){
  return nodes[id]??={value:'',focus(){},dataset:{},classList:{toggle(){},add(){},remove(){}},style:{setProperty(){}},querySelector:element,addEventListener(){},setAttribute(){}};
}
const env={window:{XLSX:reader,addEventListener(){}},location:{hash:''},document:{createElement:element,head:{appendChild(){}},querySelector:element,querySelectorAll:()=>[],getElementById:element,addEventListener(){},body:element('body'),documentElement:element('doc')},
  assert,reader,console,TextEncoder,TextDecoder,addEventListener(){},setTimeout,clearTimeout,
  oldFile:process.argv[2]?fs.readFileSync(process.argv[2]):null};
const url='http://127.0.0.1:9124/ccnn/test.json?ns=demo-hca-import';
env.db=async paths=>{
  const response=await fetch(url,{method:paths?'PATCH':'GET',headers:{Authorization:'Bearer owner'},body:JSON.stringify(paths)});
  assert(response.ok);
  return response.json();
};
vm.runInNewContext(source+'\n('+exercise.toString()+')()',env).catch(err=>{console.error(err.stack?.slice(-1400));process.exitCode=1;});

async function exercise(){
  const assignment={id:'social',materia:'social',curso:'6to EGB',anio:'2026-2027',docente:'Docente'};
  S.asg=[assignment];buildCatalog();
  const a='CS.3.1.1',b='CS.3.1.2';
  S.plans=[[a,b],[b,'CS.3.1.3'],['CS.3.1.4']].map((codes,i)=>({...assignment,assignmentId:'social',parcial:i+1,codes}));
  const draft={...blankE(),...assignment,id:null,asgId:'social',nombre:'Social Studies',tipo:'Examen Parcial',parcial:1};
  X.d=draft;
  let fail=true,bytes;
  Object.assign(Cloud,{mode:'online',connected:true,me:{role:'docente',name:'Docente'},uid:'teacher',F:{
    ref:()=>'test',update:async(_,paths)=>{if(fail)throw Error('simulated');await db(paths);}
  }});

  download=(_,data)=>{bytes=data;};
  toast=()=>{};renderAll=()=>{};fillExam=()=>{};renderExamAll=()=>{};
  assert.equal(examCurriculum({...draft,tipo:'Examen Quimestral'}).items.size,4);
  assert.equal(examCurriculum(draft).items.size,2);
  if(oldFile){
    const old=reader.read(oldFile);
    const rows=questionImportRows(reader.utils.sheet_to_json(old.Sheets.Preguntas,{header:1}));
    assert.equal(validateQuestionImport(rows,examCurriculum(draft).items,[]).filter(q=>q.ok).length,2);
    assert.equal(readQuestionWorkbook(reader,oldFile).length,0);
    console.log('Legacy workbook: 2 recognized codes, 2 placeholders ignored');
  }
  S.plans[0].codes=[' cs.3.1.1.\u200b',b];
  await downloadQuestionTemplate();
  assert(bytes?.length);
  const workbook=reader.read(bytes,{type:'array'});
  assert.equal(workbook.SheetNames.join('|'),'Evaluación|Destrezas disponibles|Instrucciones');
  assert.equal(workbook.Sheets['Evaluación']['!ref'],'A1:D1');
  assert.equal(workbook.Sheets['Destrezas disponibles'].A2.v,a);
  assert.equal(workbook.Workbook.Names[0].Name,'CodigosHCA');
  const xml=reader.CFB.read(bytes,{type:'buffer'});
  const part=name=>new TextDecoder().decode(reader.CFB.find(xml,'/xl/'+name).content);
  assert.match(part('worksheets/sheet1.xml'),/showErrorMessage="0"/);
  assert.match(part('styles.xml'),/cellXfs count="3"/);
  reader.utils.sheet_add_aoa(workbook.Sheets['Evaluación'],[
    [1,'Selección múltiple',a+', '+b,2],[2,'Selección múltiple','cs.3.1.2.','2,5'],
    [3,'Texto',a+'|'+b,2.5],[4,'Texto',b,3]
  ],{origin:'A2'});
  const filled=reader.write(workbook,{type:'array',bookType:'xlsx'});
  const rows=readQuestionWorkbook(reader,filled);
  assert.equal(rows.length,4);
  const allowed=examCurriculum(draft).items;
  assert(validateQuestionImport(rows,allowed,[]).every(q=>q.ok));
  assert(!validateQuestionImport([{...rows[0],codes:'CS.3.1.3'}],allowed,[])[0].ok);
  assert.equal(readQuestionWorkbook(reader,reader.write(workbook,{type:'array',bookType:'xls'})).length,4);
  assert.equal(parseQuestionText('Número de pregunta;Pregunta;Código de destreza;Puntaje\n1;Texto;CS.3.1.1;2,5').length,1);
  $('#imName').value=draft.nombre;
  $('#imTarget').value='10';
  await importQuestions(rows);
  assert.equal($('#imOk').disabled,false);
  await $('#imOk').onclick();
  assert.equal(draft.preguntas.length,0);
  fail=false;
  await $('#imOk').onclick();
  assert(X.id);
  const exam=(await db()).exams[X.id];
  assert.equal(exam.preguntas.length,4);
  assert.equal(new Set(exam.preguntas.map(q=>q.id)).size,4);
  const first=exam.preguntas[0];
  assert(first.skills.every(s=>skillScore({[first.id]:2},first,s)===1&&s.max===1));
  assert(validateQuestionImport(rows,allowed,exam.preguntas).every(q=>!q.ok));
  const term={...draft,preguntas:[],nombre:'Quimestral',tipo:'Examen Quimestral'};
  X.d=term;X.id=null;
  S.loadedPlans=new Set();
  setTimeout(()=>S.loadedPlans.add('social'),30);
  await downloadQuestionTemplate();
  const termBook=reader.read(bytes,{type:'array'});
  assert.equal(termBook.Sheets['Destrezas disponibles'].C3.v,'P1, P2');
  assert.equal(termBook.Sheets['Destrezas disponibles']['!ref'],'A1:C5');
  reader.utils.sheet_add_aoa(termBook.Sheets['Evaluación'],[[1,'Selección múltiple',a+';'+b,5],[2,'Selección múltiple','CS.3.1.3\nCS.3.1.4',5]],{origin:'A2'});
  const termRows=readQuestionWorkbook(reader,reader.write(termBook,{type:'array',bookType:'xlsx'}));
  $('#imName').value=term.nombre;
  await importQuestions(termRows);
  assert.equal($('#imOk').disabled,false);
  await $('#imOk').onclick();
  const stored=(await db()).exams[X.id];
  assert.equal(stored.preguntas.length,2);
  assert.equal(stored.preguntas[1].skills[1].code,'CS.3.1.4');
  console.log('PASS quimestral: delayed plans, three partials, unique codes and persisted questions');
  console.log('PASS XLSX, XLS, CSV, planning scope, repeated titles, decimal scores, retry and emulator readback');
}
