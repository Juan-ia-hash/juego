import type { RecommendationService } from './service.ts';
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const words=(s:string)=>normalize(s).match(/[a-z]{4,}/g)??[];
export const mockRecommendations:RecommendationService={
  async recommend(profile,catalog){
    const topics=[...profile.intereses,...profile.materiasFavoritas,...Object.values(profile.respuestasAdicionales).flatMap(s=>s??[])];
    const tokens=new Set(topics.flatMap(words));
    const preference=normalize(profile.preferencia??'').replace('carrera ','');
    return catalog.map(career=>{
      const match=career.intereses_afines.filter(topic=>words(topic).some(word=>tokens.has(word)));
      const subjects=career.cursos_relacionados.filter(subject=>profile.materiasFavoritas.some(s=>normalize(s)===normalize(subject)));
      const named=typeof profile.respuestasAdicionales.profesionInicial==='string'&&normalize(profile.respuestasAdicionales.profesionInicial).includes(normalize(career.nombre));
      const type=preference&&normalize(career.tipo).includes(preference);
      const reason=named?'Es una carrera que mencionaste que te interesa explorar.':match.length?'Explora intereses que mencionaste, como '+match.join(', ')+'.':subjects.length?'Se relaciona con tus materias favoritas: '+subjects.join(', ')+'.':type?'Coincide con el tipo de formación que quieres explorar.':'Es una opción del catálogo para conocer otro camino profesional.';
      return {careerId:career.id,reason,order:Number(named)*20+match.length*3+subjects.length*2+Number(!!type),area:career.area};
    }).sort((a,b)=>b.order-a.order).slice(0,3);
  }
};
