const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>').at(-1).split('</script>')[0];
const elements={},storage=new Map(),errors=[];
function el(id){return elements[id]??={value:'',innerHTML:'',dataset:{mode:'ex'},options:[],classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:el,addEventListener(){},appendChild(){},focus(){},scrollIntoView(){}}}
const env={confirm:()=>true,window:{addEventListener(){}},location:{hash:''},document:{head:el('head'),documentElement:el('doc'),body:el('body'),querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:el,getElementById:el},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},setTimeout(){},clearTimeout(){},addEventListener(){},console,assert,errors,storage};
// Run with @firebase/rules-unit-testing 5 and firebase 12 against a local RTDB emulator.
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const F=require('firebase/database');
const rules=fs.readFileSync(require('node:path').join(__dirname,'../database.rules.json'),'utf8');
env.crypto=require('node:crypto').webcrypto;
const api=vm.runInNewContext(code.split('initReg();initEval();')[0]+
  '\n({Cloud,groupMutation,saveLearningGroup,groupUpdates,englishBands,assignmentIdFor,groupCourse,base,gradeChanges,sharedRosterProjection,readInstitutionalRole})',env);
const {Cloud,englishBands,saveLearningGroup,groupUpdates,gradeChanges}=api;
const year='2026-2027',email='test@hopeacademy.edu.ec',uid='coordinator';
const claims={email,email_verified:true,firebase:{sign_in_provider:'google.com'},hca_role:'coordinacion'};
const student=(id,curso)=>({id,curso,nombre:'Test '+id,anio:year});
function group(band,materia){
  const curso=api.groupCourse(band,materia);
  return {id:api.assignmentIdFor(curso,materia,year),curso,anio:year,modalidad:'multinivel',materia,band,
    cursos:Object.fromEntries(englishBands[band].courses.map(c=>[c,true])),docente:'Test',email:'teacher@hopeacademy.edu.ec',ownerUid:'teacher'};
}
async function run(){
  const suite=await initializeTestEnvironment({projectId:'demo-hca-groups',database:{host:'127.0.0.1',port:9125,rules}});
  try{
    const db=suite.authenticatedContext(uid,claims).database();
    Object.assign(Cloud,{F,db,ws:'test',uid,mode:'online',connected:true,me:{uid,email,role:'coordinacion'},globalView:true,
      verifyIdentity:async()=>({uid,email})});
    const path=api.base(),ref=F.ref(db,path);
    const read=async()=>Cloud.room=(await F.get(ref)).val();
    const seed=async room=>{await suite.withSecurityRulesDisabled(ctx=>ctx.database().ref(path).set(room));await read();};
    const save=async(g,ids,transfer=false)=>{
      const result=await saveLearningGroup(g,ids,transfer,Cloud.room.asg?.[g.id]);
      assert(result.committed);return read();
    };
    assert.equal(await api.readInstitutionalRole(F,db,uid),'coordinacion');
    const students={};
    for(const [band,block] of Object.entries(englishBands))for(const [i,course] of block.courses.entries()){
      const id=band+i;students[id]=student(id,course);
    }
    const target=group('eg10b12','engi'),source=group('eg89','enga'),dest=group('eg89','engi');
    const regular=group('eg57','engb'),sid='eg891',ninth=students[sid];
    // A legacy member has the old anio property, forbidden on fresh member writes.
    regular.members={eg570:students.eg570};
    source.members={[sid]:{id:sid,nombre:ninth.nombre,curso:ninth.curso}};
    const asg={[regular.id]:regular,[source.id]:source,[dest.id]:dest};
    const e={assignmentId:dest.id,curso:dest.curso,materia:dest.materia,anio:year,docente:dest.docente,id:'exam',
      group:true,roster:{eg890:students.eg890},preguntas:[{id:'q',max:2,code:'example'}],notas:{eg890:{q:1}},gradeVersions:{eg890:{q:1}}};
    const room={students,asg,plans:{existing:{codes:['example']}},exams:{exam:e},gradeHistory:{exam:{eg890:{q:{v1:{version:1}}}}}};
    room.courseRosters=api.sharedRosterProjection(room,year);
    await seed(room);
    // PR 24 rewrote all assignments. Keep a listener to populate the SDK transaction cache.
    const all=F.ref(db,path+'/asg'),stop=F.onValue(all,()=>{});
    await F.get(all);
    try{
      for(const [g,ids] of [[target,['eg10b120']],[dest,[sid]]]){
        await assertFails(F.runTransaction(all,current=>api.groupMutation({...room,asg:current||{}},g,ids,true)?.asg,{applyLocally:false}));
      }
    }finally{stop();}
    console.log('PASS reproduced both permission_denied errors for PR 24');
    await save(target,['eg10b120','eg10b121','eg10b122']);
    await assert.rejects(save(dest,[sid]),{reason:'transfer'});
    const changes=groupUpdates(Cloud.room,dest,[sid],true,dest);
    assert(Object.keys(changes).every(k=>k.startsWith('groupRevisions/')||k.startsWith('asg/'+source.id+'/members/')||k.startsWith('asg/'+dest.id+'/members/')));
    await assertFails(F.update(ref,{...changes,['groupRevisions/'+year+'/students/'+sid]:99}));
    assert((await read()).asg[source.id].members[sid]);assert(!Cloud.room.asg[dest.id].members);
    await save(dest,[sid],true);
    assert(!Cloud.room.asg[source.id].members);assert.equal(Cloud.room.asg[dest.id].members[sid].curso,'9no EGB');
    await save(dest,[sid,'eg890']);
    await save(regular,['eg570','eg571']);
    const revisions=Cloud.room.groupRevisions;
    await F.set(F.ref(db,path+'/groupRevisions'),revisions); // unchanged replay
    await assertFails(F.update(ref,{['asg/'+regular.id+'/members/eg572']:{id:'eg572',nombre:'Wrong',curso:'7mo EGB'}}));
    assert.deepEqual(Cloud.room.asg[regular.id].members.eg570,students.eg570);
    for(const k of ['plans','students','courseRosters','exams','gradeHistory'])assert.deepEqual(Cloud.room[k],structuredClone(room[k]));
    console.log('PASS atomic transfer, rollback, empty source, legacy member preserved, records unchanged');
    const teacher=suite.authenticatedContext('teacher',{...claims,email:dest.email,hca_role:'docente'}).database();
    await assertFails(F.update(F.ref(teacher,path),{['asg/'+dest.id+'/members/'+sid]:null}));
    await assertFails(F.update(F.ref(suite.unauthenticatedContext().database(),path),{['asg/'+target.id]:null}));
    await assertFails(F.update(ref,{['asg/'+dest.id+'/members/unknown']:{id:'unknown',nombre:'Test',curso:'9no EGB'}}));
    await F.update(F.ref(teacher,path),{'exams/exam/classList/enabled':true,
      ['exams/exam/classList/students/'+sid]:{...ninth,active:true}});
    const grade=gradeChanges(e,[{sid,qid:'q',before:{value:null,version:0},value:1.5}]);
    Object.assign(grade['gradeHistory/exam/'+sid+'/q/v1'],{uid:'teacher',email:dest.email});
    await F.update(F.ref(teacher,path),grade);
    await read();assert.equal(Cloud.room.exams.exam.notas[sid].q,1.5);assert.equal(Cloud.room.exams.exam.notas.eg890.q,1);
    assert.equal(Cloud.room.gradeHistory.exam[sid].q.v1.current,1.5);
    console.log('PASS unauthorized group writes denied, existing exam selector and grade history');
    await save(dest,[]);assert(!Cloud.room.asg[dest.id].members);
    await save(source,[sid]);await save(dest,[sid],true);
    assert.equal(Cloud.room.exams.exam.notas[sid].q,1.5);
    await assert.rejects(save(target,['missing']),{reason:'enrollment'});
    await assert.rejects(saveLearningGroup(target,[],false),{reason:'duplicate'});
    Cloud.connected=false;await assert.rejects(save(dest,[]),{reason:'offline'});Cloud.connected=true;
    for(const role of ['rector','vicerrector','admin']){
      const actor=suite.authenticatedContext(role,{...claims,hca_role:role}).database();
      const changes=groupUpdates(Cloud.room,target,Cloud.room.asg[target.id].members?[]:['eg10b120'],false,Cloud.room.asg[target.id]);
      await F.update(F.ref(actor,path),changes);await read();
    }
    await seed({students,courseRosters:room.courseRosters});
    for(const [band,block] of Object.entries(englishBands)){
      const ids=Array.from(block.courses).map((_,i)=>band+i);
      for(const level of block.levels){
        const g=group(band,level);
        await save(g,ids);
        assert.deepEqual(Object.keys(Cloud.room.asg[g.id].members).sort(),ids);
        await save(g,[]);
      }
    }
    const pendingGroup=group('eg57','engi');
    const oldRoom=Cloud.room;
    await save(pendingGroup,['eg571']);
    Cloud.room=oldRoom;
    await assert.rejects(saveLearningGroup(pendingGroup,['eg572'],false,oldRoom.asg[pendingGroup.id]),{reason:'conflict'});
    assert((await read()).asg[pendingGroup.id].members.eg571);
    const attempts=['engi','enga'].map(level=>{
      const g=group('eg89',level);
      return F.update(ref,groupUpdates(Cloud.room,g,[sid],false,Cloud.room.asg[g.id]));
    });
    const results=await Promise.allSettled(attempts);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(Object.values((await read()).asg).filter(g=>g.members?.[sid]).length,1);
    const legacyStudent=student("original","9no EGB");
    const legacyGroup=group('eg89','enga');
    const missingId={...legacyGroup};delete missingId.id;
    await seed({students:{oldKey:legacyStudent},courseRosters:api.sharedRosterProjection({students:{oldKey:legacyStudent}},year),asg:{[legacyGroup.id]:missingId}});
    await save(legacyGroup,['original']);
    assert.equal(Cloud.room.asg[legacyGroup.id].members.original.id,'original');
    assert.equal(Cloud.room.asg[legacyGroup.id].id,legacyGroup.id);
    Cloud.verifyIdentity=async()=>({uid:"other",email});
    await assert.rejects(save(legacyGroup,[]),{reason:'session'});
    console.log('PASS legacy key, missing group ID, changed UID, stale editor');
    console.log('PASS 7 combinations, removal, role checks, disconnected save, simultaneous destinations');
  }finally{await suite.cleanup();}
}
run().catch(err=>{console.error(err.stack?.slice(0,650));process.exitCode=1;});
