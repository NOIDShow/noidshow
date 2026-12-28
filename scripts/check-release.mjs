import {readFile} from 'node:fs/promises';
const {revision}=JSON.parse(await readFile('data/episode-release.json','utf8'));
const {episodes}=JSON.parse(await readFile('data/feed-cache.json','utf8'));
const base='https://noidshow.com';
async function get(path){
  const response=await fetch(base+path+'?release='+revision.slice(0,12)+'&check='+Date.now(),{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error(path+' HTTP '+response.status);
  return response.text();
}
for(let attempt=0;attempt<6;attempt++){
  try{
    if((await get('/episode-release.txt')).trim()!==revision)throw Error('Waiting for current release');
    const sitemap=await get('/sitemap.xml');
    if(!episodes.every(e=>sitemap.includes('<loc>'+base+'/episodes/'+e.number+'/</loc>')))throw Error('Missing sitemap entry');
    const path='/episodes/'+episodes[0].number+'/';
    if(!(await get(path)).includes('rel="canonical" href="'+base+path+'"'))throw Error('Latest page unavailable');
    console.log('Verified production episode release',revision);
    process.exit(0);
  }catch(err){console.warn(err.message)}
  await new Promise(resolve=>setTimeout(resolve,20000));
}
process.exitCode=1;
