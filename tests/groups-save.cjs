const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>').at(-1).split('</script>')[0];
const elements={},storage=new Map(),errors=[];
function el(id){return elements[id]??={value:'',innerHTML:'',dataset:{mode:'ex'},options:[],classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:el,addEventListener(){},appendChild(){},focus(){},scrollIntoView(){}}}
const env={confirm:()=>true,window:{addEventListener(){}},location:{hash:''},document:{head:el('head'),documentElement:el('doc'),body:el('body'),querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:el,getElementById:el},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},setTimeout(){},clearTimeout(){},addEventListener(){},console,assert,errors,storage};
vm.runInNewContext(code.split('initReg();initEval();')[0]+'\n'+'('+exercise.toString()+')()',env).catch(e=>{console.error(e);process.exitCode=1})

async function exercise(){
  const year="2026-2027",courses=["10mo EGB","1ro BGU","2do BGU"];
  const student={id:"s",anio:year,nombre:"Prueba",curso:courses[0]};
  const group=level=>({id:assignmentIdFor(groupCourse("eg10b12",level),level,year),curso:groupCourse("eg10b12",level),anio:year,modalidad:"multinivel",materia:level,band:"eg10b12",cursos:Object.fromEntries(courses.map(c=>[c,true])),docente:"Docente",email:"test@hopeacademy.edu.ec"});
  const target=group("engi"),other=group("enga");
  other.members={s:student};
  const existing={regular:{id:"regular"},[other.id]:other};
  const room={students:{s:student},asg:existing,exams:{e:{notas:{s:{q:1}}}},gradeHistory:{e:{s:{q:{v1:{version:1}}}}}};
  const initial=JSON.stringify(room);
  Object.assign(Cloud,{globalView:true,me:{role:"coordinacion"},room,F:{
    ref:(_,path)=>path,
    runTransaction:async(path,change,options)=>{
      assert.equal(path,base()+"/asg");
      assert.equal(options.applyLocally,false);
      const next=change(room.asg);
      if(next)assert.ok(!next.students&&!next.exams&&!next.gradeHistory&&!next.asg);
      return next;
    }
  }});
  assert.equal(await saveLearningGroup(target,["s"],false),undefined);
  assert.equal(await saveLearningGroup(target,["missing"],true),undefined);
  const next=await saveLearningGroup(target,["s"],true);
  assert.equal(next[target.id].members.s.curso,"10mo EGB");
  assert.equal(next[other.id].members.s,undefined);
  assert.equal(next.regular,existing.regular);
  assert.equal(JSON.stringify(room),initial);
  room.asg=next;
  assert.equal(await saveLearningGroup(target,[],false),undefined);
  const edit=await saveLearningGroup(target,[],false,next[target.id]);
  assert.equal(Object.keys(edit[target.id].members).length,0);
  Cloud.me.role="docente";
  assert.equal(await saveLearningGroup(target,[],true,next[target.id]),undefined);
  console.log("OK grupo nuevo, traslado confirmado, edición, permisos y aislamiento de historial");
}
