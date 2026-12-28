// Editorial headlines drawn from each episode's published chapters, in episode order.
const topics = [null, ...`Todd Banducci on North Idaho College
Post Falls City Council and property taxes
Dan Gookin and the Coeur d’Alene election
Shoshone County’s revolving door of sheriffs
How the media covers homelessness
Fentanyl overdoses at Kootenai County Jail
Waterfront loss and evacuation warnings
North Idaho windstorm and Clark Fork invoices
The Knoedler Gallery art scandal
Shoshone County shooting and flu coverage
Brad Little’s State of the State and Medicaid
HB 93 and Idaho’s parental choice tax credit
TSA at LAX and the Boise fireworks investigation
North Idaho midwives and Washington’s gold tax
Kootenai County home prices and licensing
How Idaho media frames immigrant labor
Panhandle Health, kratom and NPR
Bible readings in Idaho public schools
COVID mandates and institutional coercion
Idaho budget math and Senator Guthrie
Idaho cigar taxes and the kratom ban debate
Idaho’s firing squad and No Kings protests
The Alyssa Bradburn case and mental illness
Idaho budget cuts and Brad Little’s vetoes
Brad Little and Idaho LAUNCH
Dan Gookin and Coeur d’Alene’s city attorney
Rathdrum’s mayor and Idaho’s opioid settlement
Kyle Odom and Pastor Tim Remington
NPR, Idaho primaries and agricultural labor
NPR’s Gang of Eight coverage and voter turnout
Boise’s proposed property tax increase
Washington gas prices and carbon taxes
Raw milk and wastewater surveillance
COVID lockdowns and Idaho education funding
Sandpoint paid parking and Scott Herndon
America 250 and KTVB’s parade coverage
Measles statistics and pandemic messaging
Boise murder case and Lauren McLean on KTVB
Measles and record-breaking case counts
The fire timeline and arson theories
Emergency powers and political theater
Government schools and the Prussian model
Flock cameras and Post Falls policing
Northern Lakes Fire District’s $4.5M levy
The Spokane River rally and Post Falls Dam
Post Falls’ $165M budget and federal shutdowns
HJR 4 and Idaho voter initiatives
Public education and the price of speaking out
Prop 1, media bias and stolen campaign signs
Coeur d’Alene’s Door Kick Challenge
Idaho news deserts and watchdog journalism
Raúl Labrador’s OpenAI lawsuit
Idaho election results and Terry Pickens
Prop 1 fallout and NPR’s language
Fact-checking Brad Little’s campaign claims
Thanksgiving travel and TSA obedience school
AI cyberattacks and Whitney Webb
Eli Lilly, weight-loss drugs and flu coverage
Boston’s $21 pasta and Howe’s police resignations
Measles coverage and Blumenthal’s pharma funding`.split('\n')];

export function metadata(ep, transcript=''){
  const evidence=transcript.toLowerCase();
  const options=ep.timestamps.map(({label})=>label).filter(s=>s.length>=12&&s.length<=65&&!/intro|outro|value.for.value|drop deliberation|credits|housekeeping|cold open/i.test(s));
  const score=s=>[...new Set(s.match(/\b[A-Z][\w’-]{2,}/g)||[])].reduce((n,w)=>n+1+Number(evidence.includes(w.toLowerCase())),0);
  const subject=topics[ep.number]||options.sort((a,b)=>score(b)-score(a))[0]||ep.name;
  const title=subject+' | NO ID Ep. '+ep.number;
  const intro=ep.name+' — ';
  const text=(intro+(ep.summary||subject)).replace(/\s+/g,' ').trim();
  const description=text.length<=160?text:text.slice(0,157).replace(/\s+\S*$/,'').replace(/[,;:.]+$/,'')+'…';
  return {title,description,subject};
}
