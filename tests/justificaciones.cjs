const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>').at(-1).split('</script>')[0];
const elements={},storage=new Map(),errors=[];
function el(id){return elements[id]??={value:'',innerHTML:'',dataset:{mode:'ex'},options:[],classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},setAttribute(){},querySelectorAll:()=>[],querySelector:el,addEventListener(){},appendChild(){},focus(){},scrollIntoView(){}}}
const env={confirm:()=>true,window:{addEventListener(){}},location:{hash:''},document:{head:el('head'),documentElement:el('doc'),body:el('body'),querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:el,getElementById:el},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},setTimeout(){},clearTimeout(){},addEventListener(){},console,assert,errors,storage};
vm.runInNewContext(code.split('initReg();initEval();')[0]+'\n'+'('+exercise.toString()+')()',env).catch(e=>{console.error(e);process.exitCode=1})

async function exercise(){
 const a={id:'a',anio:'2026-2027',materia:'math',curso:'3ro BGU',docente:'Docente'};
 const p={...a,id:'plan',assignmentId:'a',parcial:1,codes:['A','B','C','D']};
 const e={...blankE(),...a,id:'exam',assignmentId:'a',quimestre:1,tipo:'Examen Quimestral',parcial:3,
 classList:{enabled:true,students:{s:{id:'s',nombre:'Uno'},t:{id:'t',nombre:'Dos'}}},
 preguntas:[{id:'q',max:2,texto:'Pregunta',skills:[{code:'A',max:1},{code:'B',max:1}]},{id:'r',max:1,code:'C',texto:'Otra'}],notas:{s:{q:0}}};
 Object.assign(S,{asg:[a],plans:[p],rows:[],exams:[e],justs:[]});
 X.d=e;renderR();
 assert.equal(($('#rList').innerHTML.match(/data-res-just/g)||[]).length,1);
 assert.match($('#rList').innerHTML,/data-res-just="C"/);
 assert.equal(covGroups({})[0].st.pend,2);
 assert.equal(pendingCodes(a,1).join(','),'C,D');
 e.notas.s.q=.1;assert.equal(covGroups({})[0].st.pend,2);
 S.justs=[{key:justificationKey(p,'D'),estado:'just'}];
 assert.equal(pendingCodes(a,1).join(','),'C');
 assert.equal(pendingPlan(justificationKey(p,'A')),undefined);
 e.tipo='Prueba';assert.equal(covGroups({})[0].st.pend,3);
 e.parcial=1;assert.equal(covGroups({})[0].st.pend,1);
 e.assignmentId='other';assert.equal(covGroups({})[0].st.pend,3);
 e.assignmentId='a';e.notas.s.r=1;renderR();assert.doesNotMatch($('#rList').innerHTML,/data-res-just/);
 assert.equal(covGroups({})[0].st.pend,0);
 console.log('OK justificaciones');
}