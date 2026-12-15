const CLANKERS=Object.freeze({adam:"https://askmyclanker.com/adam",robert:"https://roberts-clanker.robvc1975.workers.dev/robert"});
const PROTOCOL="2025-03-26",MAX_RESPONSE_BYTES=1_000_000;
function endpointFor(name){if(!Object.prototype.hasOwnProperty.call(CLANKERS,name))throw new Error("Unknown Clanker target");return CLANKERS[name]}
async function parseRpcResponse(response,expectedId){
 if(response.status===202)return null;
 const type=response.headers.get("content-type")||"",text=await response.text();
 if(text.length>MAX_RESPONSE_BYTES)throw new Error("Remote MCP response too large");
 if(!response.ok)throw new Error("Remote MCP HTTP "+response.status);
 let message;
 if(type.includes("text/event-stream")){
  for(const line of text.split(/\r?\n/).filter(x=>x.startsWith("data:")).map(x=>x.slice(5).trim()).filter(Boolean)){try{const p=JSON.parse(line);if(p&&p.id===expectedId){message=p;break}}catch{}}
 }else if(text.trim()){try{message=JSON.parse(text)}catch{throw new Error("Remote MCP returned invalid JSON")}}
 if(!message)throw new Error("Remote MCP response did not contain the expected JSON-RPC message");
 if(message.error)throw new Error("Remote MCP error "+String(message.error.code??"unknown")+": "+String(message.error.message??"request failed").slice(0,200));
 if(message.id!==expectedId||!message.result)throw new Error("Remote MCP response did not match the request");
 return message.result;
}
export async function connectClanker(name,fetchImpl=fetch){
 const endpoint=endpointFor(name),controller=new AbortController(),timeout=setTimeout(()=>controller.abort("Remote MCP timeout"),12000);
 let sessionId=null,protocolVersion=PROTOCOL,nextId=1;
 const request=async(method,params={},notification=false)=>{
  const id=notification?undefined:nextId++,headers={accept:"application/json, text/event-stream","content-type":"application/json","mcp-protocol-version":protocolVersion};
  if(sessionId)headers["mcp-session-id"]=sessionId;
  let response;
  try{response=await fetchImpl(endpoint,{method:"POST",headers,body:JSON.stringify(notification?{jsonrpc:"2.0",method,params}:{jsonrpc:"2.0",id,method,params}),redirect:"manual",signal:controller.signal})}
  catch(error){throw new Error(error?.name==="AbortError"?"Remote MCP request timed out":"Remote MCP connection failed")}
  if(response.status>=300&&response.status<400)throw new Error("Remote MCP endpoint redirected; redirect refused");
  const nextSession=response.headers.get("mcp-session-id");if(nextSession)sessionId=nextSession;
  if(notification){if(response.status!==202&&!response.ok)throw new Error("Remote MCP notification HTTP "+response.status);if(response.status!==202&&response.status!==200)throw new Error("Remote MCP notification was not accepted");return null}
  return parseRpcResponse(response,id);
 };
 try{
  const initialized=await request("initialize",{protocolVersion:PROTOCOL,capabilities:{},clientInfo:{name:"noid-clanker-console",version:"1.0.0"}});
  if(typeof initialized.protocolVersion!=="string"||!initialized.serverInfo?.name)throw new Error("Remote MCP initialize response is missing protocol or server identity");
  protocolVersion=initialized.protocolVersion;
  await request("notifications/initialized",{},true);
  const tools=[];let cursor;
  for(let page=0;page<10;page++){const result=await request("tools/list",cursor?{cursor}:{});if(!Array.isArray(result.tools))throw new Error("Remote MCP tools/list response is invalid");tools.push(...result.tools);if(tools.length>200)throw new Error("Remote MCP tool list exceeds the safety limit");cursor=result.nextCursor;if(!cursor)break;if(page===9)throw new Error("Remote MCP tool list has too many pages")}
  return{target:name,endpoint,protocolVersion,sessionId,serverInfo:initialized.serverInfo,capabilities:initialized.capabilities||{},tools,async callTool(toolName,args){if(!tools.some(t=>t.name===toolName))throw new Error("Remote MCP tool was not discovered");return request("tools/call",{name:toolName,arguments:args})},close(){clearTimeout(timeout)}}
 }catch(error){clearTimeout(timeout);throw error}
}
