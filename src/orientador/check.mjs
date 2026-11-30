import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readCsv} from './csv.ts';
import {loadCareers,loadSamples,subjects} from './model.ts';
import {chapters,chapterLead,profileFrom,questions} from './interview.ts';
import {mockRecommendations} from './recommend.ts';
import {missionRegistry} from './bridge.ts';

const read=name=>readFileSync(new URL('./data/manantial-'+name+'.csv',import.meta.url),'utf8');
const careers=loadCareers(read('carreras')),samples=loadSamples(read('perfiles'));
assert.equal(careers.length,40);
assert.equal(new Set(careers.map(c=>c.id)).size,40);
assert.equal(samples.length,10);
assert.equal(new Set(samples.map(p=>p.id)).size,10);
assert.equal(careers.find(c=>missionRegistry[c.id])?.nombre,'Derecho');
assert.equal(questions.length,16);
assert.equal(new Set(questions.map(q=>q.chapter)).size,6);
assert.equal(chapterLead.length,chapters.length);
assert.deepEqual(readCsv('\ufeffid,dato\r\n1,"título; uno, dos ""tres"""'),[{id:'1',dato:'título; uno, dos "tres"'}]);
const profile=profileFrom({avatar:'sol',alias:'Astral',step:0,answers:{
  age:'Otra edad','age-extra':'18',city:'Otra ciudad','city-extra':'Tacna',interests:['Debatir y defender ideas'],
  'grades-Comunicación':'AD',favorites:['Comunicación'],career:'Derecho'
}});
assert.equal(profile.apodo,'Astral');
assert.equal(profile.ciudad,'Tacna');
assert.equal(profile.edad,18);
assert.equal(profile['nota_Comunicación'],'AD');
assert.equal(profile['nota_Matemática'],null);
assert.equal(profile.presupuesto_mensual_soles,null);
assert.equal((await mockRecommendations.recommend(profile,careers))[0].careerId,'C21');
for(const sample of samples){
  assert.equal(subjects.filter(s=>Object.hasOwn(sample,'nota_'+s)).length,7);
  const recs=await mockRecommendations.recommend(sample,careers);
  assert.equal(new Set(recs.map(r=>r.careerId)).size,3);
  assert.ok(recs.every(r=>careers.some(c=>c.id===r.careerId)&&r.reason));
}
console.log('40 carreras, diez perfiles, entrevista, CSV y recomendaciones verificados.');
