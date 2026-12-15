export const directoryUrl="https://askmyclanker.com/.well-known/mcp.json";
export function directoryContainsNoId(doc){
 if(!doc||!Array.isArray(doc.servers))throw Error("Invalid directory document");
 return doc.servers.some(s=>typeof s?.url==="string"&&s.url.replace(/\/$/,"")==="https://mcp.noidshow.com/mcp");
}
export async function checkDirectory(fetcher=fetch){
 const r=await fetcher(directoryUrl,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Directory HTTP "+r.status);
 return directoryContainsNoId(await r.json());
}
