const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>').at(-1).split('</script>')[0];
const elements={},storage=new Map(),errors=[];
function el(id){return elements[id]??={value:'',innerHTML:'',dataset:{mode:'ex'},options:[],classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:el,addEventListener(){},appendChild(){},focus(){},scrollIntoView(){}}}
const env={confirm:()=>true,window:{addEventListener(){}},location:{hash:''},document:{head:el('head'),documentElement:el('doc'),body:el('body'),querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:el,getElementById:el},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},setTimeout(){},clearTimeout(){},addEventListener(){},console,assert,errors,storage};
vm.runInNewContext(code.split('initReg();initEval();')[0]+'\n'+'('+exercise.toString()+')()',env).catch(e=>{console.error(e);process.exitCode=1})

async function exercise(){

  const calls=[],listeners={},messages=[];
  toast=(kind,msg)=>messages.push([kind,msg]);
  renderAll=()=>{};renderCloud=()=>{};fillAsgSelects=()=>{};renderExList=()=>{};renderExamAll=()=>{};
  let fail=false,hold=false,done;
  const F={ref:(db,path)=>path,set:async()=>{},query:(ref,k,id)=>ref+':'+id,orderByChild:k=>k,equalTo:v=>v,
    onValue:(path,cb,err)=>{listeners[path]={cb,err};return ()=>delete listeners[path]},
    update:async(ref,paths)=>{if(fail)throw Error('denied');if(hold)await new Promise(resolve=>done=resolve);calls.push(paths)}};
  const year="2026-2027",course="3ro BGU";
  Object.assign(Cloud,{mode:'online',connected:true,uid:'u',me:{name:'Profe',email:'u@example.test',role:'docente',uid:'u'},F,db:{}});
  const a={id:'a',anio:year,curso:course,docente:'Profe',materia:'math',email:Cloud.me.email,ownerUid:'u'};
  const e={...blankE(),...a,id:'ex',assignmentId:a.id,nombre:'Prueba',preguntas:[{id:'p1',max:2,code:'M.5.1.40',texto:'Uno'},{id:'p2',max:3,code:'M.5.1.40',texto:'Dos'}]};
  const studentList=Object.fromEntries(CURSOS.flatMap((curso,j)=>Array.from({length:12},(_,i)=>{const id='s'+j+'_'+i;return [id,{id,anio:year,curso,nombre:'Alumno '+i}]})));
  const rosters=sharedRosterProjection({students:studentList},year);
  const assignments=Object.fromEntries(CURSOS.map((curso,i)=>[curso===course?'a':'a'+i,{...a,curso,id:curso===course?'a':'a'+i}]));
  assignments.ignored={...a,id:'ignored',ownerUid:'other'};
  $('#cAnio').value=year;$('#cCurso').value=course;
  initEval();initCal();subscribeTeacher(F,sessionEpoch);
  const emit=(path,x)=>listeners[base()+'/'+path].cb({val:()=>x});
  emit('rosterVersion',1);emit('asg:'+a.email,assignments);await Promise.resolve();
  for(const c of CURSOS){
    emit('courseRosters/'+year+'/'+c,rosters[year][c]);openRoster(c,year);
    assert.equal(studentsOf(c,year).length,12);assert.equal(($('#teacherRoster').innerHTML.match(/<li /g)||[]).length,12);
    assert.equal(studentsOf(c,'2025-2026').length,0);
  }
  assert.equal(S.asg.length,15);renderCal();assert.match($('#calTable').innerHTML,/Alumno/);
  console.log('15 cursos, matrícula de lectura, aislamiento por año y propietario OK');
  const social={...e,id:'quiz',assignmentId:'a7',curso:'6to EGB',nombre:'Quimestral 6th grade',
    preguntas:Array.from({length:14},(_,i)=>({id:'p'+i,max:i<6?1:.5,code:'SS'+(i%8),texto:'Pregunta '+i}))};
  emit('exams:a7',{quiz:social});
  Object.assign(X,{id:social.id,d:cloneE(social),dirty:false,sub:'cal'});
  $('#gRoster').onclick();
  $('#pickName').value='Alumno 11';
  $('#pickName').oninput();
  assert.equal(($('#pickStudents').innerHTML.match(/data-pick=/g)||[]).length,1);
  $('#pickAll').onchange({target:{checked:false}});
  $('#pickCourse').value=social.curso;
  $('#pickPaste').value='Nueva\tEstudiante\nNueva Estudiante\nAlumno 1';
  $('#pickAdd').onclick();
  await $('#pickSave').onclick();
  const rows=Object.entries(calls.at(-1)).filter(([key])=>key.startsWith('exams/quiz/classList/students/'));
  assert.equal(rows.length,12);
  assert.equal(rows.filter(([,s])=>s.nombre==='Nueva Estudiante').length,1);
  assert(!rows.some(([,s])=>s.nombre==='Alumno 11'));
  const classList={enabled:true,students:Object.fromEntries(rows.map(([,s])=>[s.id,s]))};
  emit('exams:a7',{quiz:{...social,classList}});
  renderG();
  assert.equal(($('#gTable').innerHTML.match(/data-g=/g)||[]).length,168);
  assert.equal(studentsOf('6to EGB',year).length,12);
  console.log('6to EGB: búsqueda, exclusión, pegado sin duplicados, 12 x 14 celdas OK');
  calls.length=0;
  emit('exams:a',{ex:e});Object.assign(X,{id:e.id,d:cloneE(e),dirty:false,sub:'cal'});S.tab='eval';renderG();
  assert.equal(($('#gTable').innerHTML.match(/data-g=/g)||[]).length,24);
  const sid='s14_0',cell=sid+'|p1',path='exams/ex/notas/'+sid+'/p1';
  const input={value:'1,5',dataset:{g:cell},setAttribute(){},closest:selector=>selector==='tr'?{cells:[{},{},{}]}:input};
  const type=v=>{input.value=v;$('#gTable').oninput({target:input})};
  type('1,5');assert.equal(gradeDraft('ex')[cell],'1,5');
  emit('exams:a',{ex:e});renderG();assert.match($('#gTable').innerHTML,/value="1,5"/);
  await $('#gZero').onclick();assert.equal(gradeDraft('ex')[cell],'1,5');
  assert.equal(Object.keys(gradeDraft('ex')).length,24);
  fail=true;assert.equal(await savePendingGrades(),false);assert.equal(gradeDraft('ex')[cell],'1,5');fail=false;
  Cloud.connected=false;assert.equal(await savePendingGrades(),false);Cloud.connected=true;
  pendingMemory.clear();assert.equal(gradeDraft('ex')[cell],'1,5');
  type('2,5');assert.equal(await savePendingGrades(),false);type('1,5');
  X.sub='res';await $('#exSave').onclick();assert.equal(calls[0][path],1.5);assert.equal(calls[0]['exams/ex/notas/s14_1/p1'],0);
  assert.equal(storage.size,0);assert.equal(X.d.notas[sid].p1,1.5);
  console.log('24 notas, coma decimal, cero, rechazo, desconexión, recuperación y guardado desde otra pestaña OK');
  X.sub='cal';type('1');hold=true;const saved=savePendingGrades();type('0,75');hold=false;done();await saved;
  assert.equal(gradeDraft('ex')[cell],'0,75');await savePendingGrades();assert.equal(X.d.notas[sid].p1,.75);
  type('');await savePendingGrades();assert.equal(X.d.notas[sid].p1,undefined);
  console.log('Edición concurrente y borrado explícito OK');
  type('0,25');
  sessionEpoch++;Cloud.unsub.splice(0).forEach(fn=>fn());hydrate({});
  Object.assign(Cloud,{uid:'v',me:{...Cloud.me,uid:'v',email:'v@example.test'}});
  assert.equal(Object.keys(gradeDraft('ex')).length,0);
  subscribeTeacher(F,sessionEpoch);
  const b={...a,id:'b',email:Cloud.me.email,ownerUid:'v',materia:'chem'};
  emit('asg:'+b.email,{b});emit('rosterVersion',1);await Promise.resolve();
  const rosterPath='courseRosters/'+year+'/'+course;
  listeners[base()+'/'+rosterPath].err({code:'PERMISSION_DENIED'});
  assert.match(rosterMessage(course,year),/denegó/);Cloud.retryRosters();await Promise.resolve();
  emit(rosterPath,rosters[year][course]);assert.equal(studentsOf(course,year).length,12);
  assert.equal(studentsOf('1ro BGU',year).length,0);
  const second={...e,id:'ex2',materia:'chem',assignmentId:'b',notas:{}};
  emit('exams:b',{ex2:second});Object.assign(X,{id:'ex2',d:cloneE(second)});
  type('0,5');await savePendingGrades();
  assert.equal(X.d.notas[sid].p1,0.5);assert.equal(S.exams.length,1);
  assert.equal(calls.find(x=>x['exams/ex2/notas/'+sid+'/p1'])['exams/ex2/notas/'+sid+'/p1'],.5);
  assert.equal(examStudents({...second,group:true,roster:{[sid]:studentList[sid]}}).length,1);
  Cloud.me.role='coordinacion';const s=studentList[sid];
  await push({['students/'+sid]:s});assert.equal(calls.at(-1)[rosterPath+'/'+sid].nombre,s.nombre);
  console.log('Segundo docente, acceso denegado y reintento, grupo multinivel, publicación atómica OK');

}
