const assert = require('node:assert/strict');
const rules = require('../database.rules.json');
const base = 'http://127.0.0.1:9123/';
const auth = 'http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo';
async function login(name) {
  const email = name+'@hopeacademy.edu.ec';
  const claims = {sub:name,email,email_verified:true,name};
  const response = await fetch(auth,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({requestUri:'http://localhost',returnSecureToken:true,
      postBody:new URLSearchParams({providerId:'google.com',id_token:JSON.stringify(claims)}).toString()})});
  const data = await response.json();
  assert(data.idToken,JSON.stringify(data.error));
  return {uid:data.localId,email,token:data.idToken};
}
async function request(user,path,body,status=200,params={}) {
  const query = new URLSearchParams({ns:'demo-hca',...params});
  if(user?.token)query.set('auth',user.token);
  const response = await fetch(base+path+'.json?'+query,{
    method:body===undefined?'GET':'PUT',body:JSON.stringify(body),
    headers:user==='owner'?{Authorization:'Bearer owner'}:{}});
  const result = await response.json();
  assert.equal(response.status,status,path+' '+JSON.stringify(result?.error));
  return result;
}
async function test(){
  await request('owner','.settings/rules',rules);
  const first=await login('social-test'),second=await login('math-test');
  const year='2026-2027',course='6to EGB',room='ccnn/integration/';
  const student={id:'s1',nombre:'Estudiante Uno',curso:course};
  const questions=Array.from({length:14},(_,i)=>({id:'q'+i,code:'skill'+(i%8),max:i<6?1:.5}));
  const asg={},exams={};
  for(const [id,user] of [['social',first],['math',second],['english',second]]){
    const a={id,anio:year,curso:course,docente:id,materia:id,email:user.email,ownerUid:user.uid};
    if(id==='english')Object.assign(a,{modalidad:'multinivel',curso:'grp_eg57_engi',band:'eg57',materia:'engi',cursos:{'5to EGB':true,'6to EGB':true}});
    asg[id]=a;
    exams[id]={...a,assignmentId:id,nombre:'Quimestral 6th grade',preguntas:questions};
    if(id==='english')Object.assign(exams[id],{group:true,roster:{s1:student}});
  }
  await request('owner',room.slice(0,-1),{asg,exams,students:{s1:student},courseRosters:{[year]:{[course]:{s1:student}}}});
  const roster=room+'courseRosters/'+year+'/'+course;
  await request(first,roster,undefined,401);
  const grant=(user,c)=>room+'rosterAccess/'+user.uid+'/'+year+'/'+c;
  await request(first,grant(first,course),'social');
  assert.deepEqual(await request(first,roster),{s1:student});
  await request(null,roster,undefined,401);
  await request(first,room+'students/s1',student,401);
  await request(first,grant(first,'5to EGB'),'social',401);
  await request(second,grant(second,'5to EGB'),'english');
  await request(second,grant(second,'9no EGB'),'english',401);
  const read=(user,id)=>request(user,room+'exams',undefined,200,{orderBy:'"assignmentId"',equalTo:JSON.stringify(id)});
  const before=(await read(first,'social')).social;
  assert.equal(before.preguntas.length,14);
  const extra={id:'extra',nombre:'Estudiante Dos',curso:course,active:true};
  const selection={enabled:true,students:{s1:{...student,active:true},extra}};
  await request(first,room+'exams/social/classList',selection);
  await request(second,room+'exams/english/classList',selection);
  await request(second,room+'exams/english/notas/extra/q0',1);
  await request(second,room+'exams/english/classList/students/extra',{...extra,curso:'9no EGB'},401);
  const grade=room+'exams/social/notas/extra/q0';
  await Promise.all([request(first,grade,.75),request(second,room+'exams/math/notas/s1/q0',0)]);
  await request(second,grade,.1,401);
  await request(first,room+'exams/social/classList/students/extra/active',false);
  const reopened=(await read(await login('social-test'),'social')).social;
  assert.equal(reopened.notas.extra.q0,.75);
  assert.equal(reopened.classList.students.extra.active,false);
  assert.deepEqual(before.preguntas,reopened.preguntas);
  assert.equal((await read(second,'math')).math.notas.s1.q0,0);
  console.log('PASS Auth + RTDB emulators: verified Google users, roster, exam selection, concurrent grades, new session, removal, access isolation and group scopes');
}
test().catch(error=>{console.error(error);process.exitCode=1;});
