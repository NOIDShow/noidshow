import {esc} from '../src/assets/js/render.js';
import {metadata} from './metadata.mjs';
const subjects={
  'Public health':/\b(measles|vaccines?|covid|pharma|pandemic|cdc|mmr|flu|public health|health district|pcr)\b/i,
  'Policing':/\b(police|sheriff|policing|law enforcement|jail|deputies)\b/i,
  'Surveillance':/\b(flock|surveillance|license plate|facial recognition|motorola)\b/i,
  'Tax policy':/\b(taxes|tax|levy|levies|taxation)\b/i,
  'Government spending':/\b(budget|government spending|deficit|appropriations|subsidies)\b/i,
  'Education':/\b(education|schools?|nic|school board|college|hb.?93)\b/i,
  'Elections':/\b(elections?|voting|vote|ballot|primaries|voters?|prop 1|campaign)\b/i,
  'State legislation':/\b(legislature|legislative|veto|hb\s?\d+|lawmaker|legislators?)\b/i,
  'Housing and growth':/\b(housing|growth|zoning|rents?|developers?|real estate|apartments)\b/i,
  'Immigration':/\b(immigration|immigrants?|migrant|deportation|unauthorized workers)\b/i,
  'Artificial intelligence':/\b(AI|OpenAI|ChatGPT|artificial intelligence)\b/,
  'Cybersecurity':/\b(cyber\w+|ransomware|hacking|data breach)\b/i,
  'Drug policy':/\b(fentanyl|kratom|opioid|marijuana|cannabis)\b/i,
  'Energy':/\b(gas prices|carbon tax|electricity|power grid|energy|nuclear)\b/i,
  'Wildfires':/\b(wildfires?|forest fires?|arson|fire season)\b/i,
  'Transportation':/\b(highway|traffic|transportation|parking|roads?)\b/i,
  'Healthcare':/\b(medicaid|medicare|healthcare|health care|hospital|insurance)\b/i,
};
const names=['Brad Little','Raúl Labrador','Dan Gookin','Lauren McLean','Scott Herndon','North Idaho College','Kootenai County','Post Falls','Sandpoint','Spokane','Boise','Coeur d’Alene','KTVB','NPR','KREM','Measles','Flock','Kratom','Prop 1','COVID','HJR 4','TSA','In-N-Out','No Agenda','Big Pharma','FBI','Eagle','Rathdrum','Shoshone County'];
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/’/g,"'").toLowerCase();
function topics(e){
  const s=e.timestamps.map(t=>t.label).join(' · ')+' · '+e.summary;
  const plain=normalize(s);
  return [...names.filter(n=>new RegExp('\\b'+normalize(n)+'\\b').test(plain)),...Object.keys(subjects).filter(n=>subjects[n].test(s))];
}
export function navigation(episodes){
  const tags=episodes.map(topics);
  const weights=new Map(tags.flat().map(t=>[t,Math.log(1+episodes.length/tags.filter(a=>a.includes(t)).length)]));
  function link(e,label){
    return '<a href="/episodes/'+e.number+'/"><span class="meta">'+esc(label)+' · Ep. '+e.number+'</span><strong>'+esc(metadata(e).subject)+'</strong></a>';
  }
  return e=>{
    const i=episodes.indexOf(e);
    const others=episodes.map((ep,j)=>{
      const shared=tags[i].filter(t=>tags[j].includes(t)).sort((a,b)=>weights.get(b)-weights.get(a));
      return {ep,j,shared,score:shared.reduce((v,t)=>v+weights.get(t),0)};
    }).filter(x=>x.shared.length&&Math.abs(i-x.j)>1).sort((a,b)=>b.score-a.score).slice(0,4);
    return '<nav class="episode-links" aria-label="More episodes">'+
      (others.length?'<h2>Related episodes</h2><div>'+others.map(x=>link(x.ep,x.shared[0])).join('')+'</div>':'')+
      '<div>'+(episodes[i+1]?link(episodes[i+1],'Previous'):'')+(episodes[i-1]?link(episodes[i-1],'Next'):'')+'</div></nav>';
  };
}
