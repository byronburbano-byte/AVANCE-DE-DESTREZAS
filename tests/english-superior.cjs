const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const src=html.split('<script>').at(-1).split('</script>')[0];
vm.runInNewContext(src.slice(src.indexOf('const CURSOS='),src.indexOf('const sortStudents='))+'\n('+check.toString()+')()', {assert});
function check(){
  buildCatalog();
  const year='2026-2027',band=englishBands.eg89;
  for(const sid of band.levels){
    const curso=groupCourse('eg89',sid);
    S.asg.push({modalidad:'multinivel',materia:sid,curso,anio:year,cursos:Object.fromEntries(band.courses.map(c=>[c,true]))});
    for(const c of [...band.courses,'10mo EGB',curso]){
      const items=destFor(sid,c,year);
      assert.equal(items.length,47);
      assert.equal(new Set(items.map(d=>d.code)).size,47);
      assert.ok(items.every(d=>d.code.startsWith('EFL.4.')&&d.text.trim()&&d.level===4));
      assert.deepEqual([1,2,3,4,5].map(n=>items.filter(d=>d.code.startsWith('EFL.4.'+n+'.')).length),[9,11,9,8,10]);
    }
    for(const c of ['4to EGB','7mo EGB','1ro BGU'])assert.ok(!destFor(sid,c,year).some(d=>d.level===4));
  }
  assert.ok(!destFor('math','8vo EGB',year).some(d=>d.area==='EFL'));
  for(const code of ['EFL.4.1.5','EFL.4.2.3','EFL.4.3.1','EFL.4.5.1'])assert.equal(MAP[code].versions[0].id,'ref:'+code);
  assert.ok(MAP['EFL.4.4.7'].text.length>0);
}
