const ALLOWED_KINDS=new Set(["comment","correction","lead","question","prayer","boost","note","receipt"]);
function matchesSchema(value,schema){
 if(!schema||typeof schema!=="object")return true;
 if(Array.isArray(schema.anyOf))return schema.anyOf.some(s=>matchesSchema(value,s));
 if(schema.type==="string")return typeof value==="string"&&(!Number.isFinite(schema.maxLength)||value.length<=schema.maxLength)&&(!Number.isFinite(schema.minLength)||value.length>=schema.minLength);
 if(schema.type==="boolean")return typeof value==="boolean";
 if(schema.type==="number"||schema.type==="integer")return typeof value==="number"&&Number.isFinite(value)&&(schema.type!=="integer"||Number.isInteger(value));
 if(schema.type==="array")return Array.isArray(value)&&(!Number.isFinite(schema.maxItems)||value.length<=schema.maxItems)&&value.every(v=>matchesSchema(v,schema.items));
 if(schema.type==="object")return !!value&&typeof value==="object"&&!Array.isArray(value);
 return true;
}
export function validateSendArguments(tool,args){
 if(!tool||tool.name!=="send"||!tool.inputSchema||!args||typeof args!=="object"||Array.isArray(args))throw new Error("Remote send tool schema is unavailable");
 const schema=tool.inputSchema,properties=schema.properties||{};
 const allowed=new Set(Object.keys(properties));
 for(const key of Object.keys(args))if(!allowed.has(key))throw new Error("Unsupported send field: "+key);
 for(const key of schema.required||[])if(args[key]===undefined||args[key]===null)throw new Error("Required send field missing: "+key);
 for(const [key,value] of Object.entries(args))if(!matchesSchema(value,properties[key]))throw new Error("Invalid send field: "+key);
 if(typeof args.kind!=="string"||!ALLOWED_KINDS.has(args.kind))throw new Error("Unsupported message kind");
 if(typeof args.body!=="string"||!args.body.trim()||args.body.length>8000)throw new Error("Message body must contain 1–8000 characters");
 if(JSON.stringify(args).length>16000)throw new Error("Message exceeds the request size limit");
 return args;
}
export function extractToolData(result){
 for(const item of result?.content||[]){if(typeof item?.text!=="string")continue;try{return JSON.parse(item.text)}catch{return {text:item.text.slice(0,10000)}}}
 return result?.structuredContent&&typeof result.structuredContent==="object"?result.structuredContent:{};
}
export function findString(value,names,depth=0){
 if(depth>8||value===null||typeof value!=="object")return null;
 for(const name of names)if(typeof value[name]==="string"&&value[name])return value[name];
 for(const item of Array.isArray(value)?value:Object.values(value)){const found=findString(item,names,depth+1);if(found)return found}
 return null;
}

export function extractSenderToken(result){
 const names=["sender_token","senderToken"];
 const data=extractToolData(result);
 return findString(data,names)||findString(result?._meta,names)||findString(result?.structuredContent,names)||null;
}
