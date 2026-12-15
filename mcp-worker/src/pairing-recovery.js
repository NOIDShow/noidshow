// Extract only explicitly labelled codes from authenticated Adam replies.
export function pairingCandidates(replies){
 const found=new Set();
 for(const reply of replies){
  if(typeof reply!=="string")continue;
  const pattern=/\bpairing[ -]code\s*(?:is\s+|[:=]\s*)[`"']?([A-Za-z0-9][A-Za-z0-9-]{5,63})(?![A-Za-z0-9-])/gi;
  for(const m of reply.matchAll(pattern))if(/\d/.test(m[1]))found.add(m[1]);
 }
 return [...found];
}
