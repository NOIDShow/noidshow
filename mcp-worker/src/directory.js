export const directoryUrl="https://askmyclanker.com/.well-known/mcp.json";
export function directoryContainsNoId(doc){
 if(!doc||!Array.isArray(doc.servers))throw Error("Invalid directory document");
 return doc.servers.some(s=>typeof s?.url==="string"&&s.url.replace(/\/$/,"")==="https://mcp.noidshow.com/mcp");
}
export async function checkDirectory(fetcher=(...args)=>fetch(...args)){
 const r=await fetcher(directoryUrl,{redirect:"manual",headers:{Accept:"application/json"},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Directory HTTP "+r.status);
 return directoryContainsNoId(await r.json());
}

export function directoryFailure(error){
 const m=/^Directory HTTP (\d{3})$/.exec(String(error?.message||""));
 if(m)return "http_"+m[1];
 if(error?.name==="SyntaxError")return "invalid_json";
 if(error?.message==="Invalid directory document")return "invalid_document";
 if(error?.name==="TimeoutError"||error?.name==="AbortError")return "timeout";
 const msg=String(error?.message||"");
 if(/illegal invocation/i.test(msg))return "illegal_invocation";
 if(/redirect/i.test(msg))return "redirect_error";
 if(/abortsignal|timeout is not a function/i.test(msg))return "timeout_api_unavailable";
 if(/dns|resolve/i.test(msg))return "dns_error";
 if(/network|fetch failed|connection/i.test(msg))return "network_error";
 return "fetch_failed";
}
