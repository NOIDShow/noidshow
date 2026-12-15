import assert from 'node:assert/strict';
const headers={Authorization:'Bearer '+process.env.ADMIN,'Content-Type':'application/json'};
for(const target of ['adam','robert']){
 const r=await fetch('https://mcp.noidshow.com/admin/remote-test',{method:'POST',headers,body:JSON.stringify({target})});
 assert.equal(r.status,200,'Remote probe failed');
 const data=await r.json();
 const names=['pair','whoami','send','status','replies','catalog','collections','get','get_item'];
 const schemas=data.tools.filter(t=>names.includes(t.name)).map(t=>({name:t.name,fields:Object.keys(t.inputSchema?.properties||{}),required:t.inputSchema?.required||[]}));
 console.log('REMOTE_SCHEMA_FIELDS',JSON.stringify({target,schemas}));
 if(target==='adam'){
  for(const [name,fields] of Object.entries({pair:['code','name'],whoami:['key'],send:['key','sender_token'],status:['message_id','key'],replies:['message_ids','key']})){
   const s=schemas.find(t=>t.name===name);assert(s,'Missing '+name);
   for(const f of fields)assert(s.fields.includes(f),'Missing '+name+'.'+f);
  }
 }
}
