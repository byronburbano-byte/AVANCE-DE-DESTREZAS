const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>').at(-1).split('</script>')[0];
const elements={},storage=new Map(),errors=[];
function el(id){return elements[id]??={value:'',innerHTML:'',dataset:{mode:'ex'},options:[],classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:el,addEventListener(){},appendChild(){},focus(){},scrollIntoView(){}}}
const env={confirm:()=>true,window:{addEventListener(){}},location:{hash:''},document:{head:el('head'),documentElement:el('doc'),body:el('body'),querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:el,getElementById:el},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},setTimeout(){},clearTimeout(){},addEventListener(){},console,assert,errors,storage};
const {login,request,base:server}=require('./firebase-emulators.cjs');
const reader=require('../vendor/sheetjs-0.20.3.min.js');
const room='ccnn/differentiation';
let teacher;
async function patch(paths,status=200){
  const response=await fetch(server+room+'.json?ns=demo-hca&auth='+teacher.token,{
    method:'PATCH',body:JSON.stringify(paths)
  });
  assert.equal(response.status,status,(await response.text()).slice(0,100));
}
Object.assign(env,{reader,TextEncoder,TextDecoder,setTimeout,clearTimeout,patch,
  async seed(a,students,plans){
    await request('owner',room,{asg:{lang:a},courseRosters:{[a.anio]:{[a.curso]:students}},plans});
  },
  async reconnect(){
    teacher=await login('literature-test');
    return request(teacher,room+'/exams',undefined,200,{orderBy:'"assignmentId"',equalTo:'"lang"'});
  }});
env.window.XLSX=reader;
async function run(){
  await request('owner','.settings/rules',require('../database.rules.json'));
  env.user=teacher=await login('literature-test');
  await vm.runInNewContext(code.split('initReg();initEval();')[0]+'\n('+exercise.toString()+')()',env);
}
run().catch(err=>{console.error(err.stack?.slice(-1100));process.exitCode=1;});

async function exercise(){
  toast=(kind,msg)=>{if(kind!=='ok')console.log(kind,msg);};
  renderAll=fillExam=renderExamAll=()=>{};
  const year='2026-2027',course='3ro EGB';
  const asg={id:'lang',anio:year,curso:course,docente:'Docente',materia:'literature',email:user.email,ownerUid:user.uid};
  Object.assign(Cloud,{mode:'online',connected:true,uid:user.uid,me:{...user,name:'Docente',role:'docente'},
    F:{ref:()=>'',update:async(_,paths)=>{try{await patch(paths);}catch(err){console.error(err.message);throw err;}}}});
  const roster=Object.fromEntries(Array.from({length:15},(_,i)=>['s'+i,{id:'s'+i,nombre:'Alumno '+i,curso:course,anio:year}]));
  S.asg=[asg];S.courseRosters={[year]:{[course]:roster}};buildCatalog();
  const codes=destFor('literature',course,year).slice(0,3).map(d=>d.code);
  assert.equal(codes.length,3);
  S.plans=codes.map((code,i)=>({...asg,id:'p'+i,assignmentId:'lang',parcial:i+1,codes:[code]}));
  await seed(asg,roster,S.plans);
  const draft={...blankE(),...asg,id:null,asgId:'lang',nombre:'General',tipo:'Examen Quimestral',quimestre:1,parcial:3};
  X.d={...draft,preguntas:codes.map((code,i)=>({id:'q'+i,code,max:1,texto:'Texto '+i}))};
  assert.equal(await saveExam(),true);
  const parent=X.id,find=id=>S.exams.find(e=>e.id===id);
  async function grade(score){
    stageGrades(examStudents(X.d).flatMap(s=>questionColumns(X.d).map(column=>({sid:s.id,column,value:score}))));
    assert(hasGradeChanges());
    for(let n=0;n<100&&(hasGradeChanges()||savingGrades);n++)await new Promise(resolve=>setTimeout(resolve,80));
    assert(!hasGradeChanges()&&!savingGrades);
  }
  await grade(1);
  X.id=null;X.d={...draft,nombre:'Adaptada'};resetDifferentiation();
  assert.equal(examStudents(X.d).length,0);
  const subset=(...ids)=>Object.fromEntries(ids.map(id=>[id,roster[id]]));
  Object.assign(X.d.differentiated,{generalId:parent,students:subset('s0','s1','s2'),periods:[3],codes:[codes[2]]});
  renderDifferentiation();
  assert.equal(examCurriculum(X.d).items.size,1);
  assert.equal(examPeriods({...X.d,quimestre:2,differentiated:{periods:[3,4,6]}}).join(','),'4,6');
  let bytes;download=(_,data)=>{bytes=data;};
  await downloadQuestionTemplate();
  const book=reader.read(bytes,{type:'array'});
  const available=reader.utils.sheet_to_json(book.Sheets['Destrezas disponibles'],{header:1});
  assert.equal(available.length,2);assert.equal(available[1][0],codes[2]);
  reader.utils.sheet_add_aoa(book.Sheets['Evaluación'],[[1,'Explica',codes[2],2]],{origin:'A2'});
  const rows=readQuestionWorkbook(reader,reader.write(book,{type:'array',bookType:'xlsx'}));
  assert(!validateQuestionImport([{...rows[0],codes:codes[0]}],examCurriculum(X.d).items,[])[0].ok);
  $('#imName').value=X.d.nombre;$('#imTarget').value='2';
  await importQuestions(rows);
  const accepted=confirm;
  confirm=()=>false;await $('#imOk').onclick();assert(!X.id);
  confirm=accepted;await $('#imOk').onclick();assert(X.id);
  const alt=X.id,qid=X.d.preguntas[0].id;
  await grade(1);
  X.id=null;X.d=null;S.exams=[];sessionEpoch++;
  S.exams=Object.values(await reconnect());
  const g=find(parent),d=find(alt);
  const stale={sid:'s0',qid:'q0',before:{value:1,version:1},value:0};
  await patch(gradeChanges(g,[stale]),401);
  await patch(gradeChanges(g,[{...stale,value:null}]),401);
  await patch(gradeChanges(d,[{sid:'s7',qid,before:{value:null,version:0},value:1}]),401);
  assert.equal(g.notas.s0.q0,1);assert.equal(d.notas.s0[qid],1);
  assert.equal(examStudents(g).length,12);assert.equal(examStudents(d).length,3);
  assert.equal(studentExamScore(g,'s0').nota,null);
  assert.equal(destStats(g,codes[0]).n,12);assert.equal(reasonPeriods(d,codes[0]).length,0);
  assert.equal(assessedSkill(S.plans[2],codes[2]).avance,83);
  const [r]=examReport(S.exams);
  assert.equal(new Set(r.details.map(row=>row[0])).size,15);assert.equal(r.details.length,15);
  assert.match(r.summary,/15\/15.*0 pendientes.*100%.*9/);
  console.log('PASS 12 + 3, Excel P3, automatic saves, Auth re-login, 15 unique, 9/10, weighted P3 83%, P1/P2 excluded');
  const second={...d,id:'second',notas:{},gradeVersions:{},differentiated:{...d.differentiated,students:subset('s0')}};
  assert.match(validateDifferentiation(second),/ya tiene/);
  await patch({'exams/second':second,['exams/'+parent+'/alternatives/s0']:'second'},401);
  X.d=cloneE(d);X.id=alt;X.d.differentiated.students=subset('s1','s2');
  assert(await saveExam());
  X.id=null;X.d={...second,id:null,nombre:'Segunda'};
  assert(await saveExam());
  const stored=await reconnect();
  assert.equal(stored[alt].notas.s0[qid],1);assert.equal(stored[parent].notas.s0.q0,1);
  assert.equal(Object.keys(stored).length,3);
  assert.equal(examReport(Object.values(stored))[0].details.length,15);
  assert.equal(studentsOf(course,year).length,15);
  assert.equal(stored[alt].notas.s7,undefined);
  console.log('PASS stale grade and deletion rejected for substituted participant');
  console.log('PASS competing substitution denied, reassignment, two differentiated exams, historical grades retained');
}
