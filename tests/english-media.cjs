const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const src=html.split('<script>').at(-1).split('</script>')[0];
vm.runInNewContext(src.slice(src.indexOf('const CURSOS='),src.indexOf('const sortStudents='))+'\n('+check.toString()+')()', {assert});
function check(){
  buildCatalog();
  const year='2026-2027',band=englishBands.eg57;
  for(const sid of band.levels){
    const curso=groupCourse('eg57',sid);
    S.asg.push({modalidad:'multinivel',materia:sid,curso,anio:year,cursos:Object.fromEntries(band.courses.map(c=>[c,true]))});
    for(const c of [...band.courses,curso]){
      const items=destFor(sid,c,year);
      assert.equal(items.length,46);
      assert.equal(new Set(items.map(d=>d.code)).size,46);
      assert.ok(items.every(d=>d.code.startsWith('EFL.3.')&&d.text.trim()&&d.level===3));
      assert.deepEqual([1,2,3,4,5].map(n=>items.filter(d=>d.code.startsWith('EFL.3.'+n+'.')).length),[10,13,8,8,7]);
    }
    for(const c of ['4to EGB','8vo EGB','1ro BGU'])assert.ok(!destFor(sid,c,year).some(d=>d.level===3));
  }
  assert.ok(!destFor('math','5to EGB',year).some(d=>d.area==='EFL'));
  assert.equal(MAP['EFL.3.1.10'].versions[0].id,'3:74:1083');
}