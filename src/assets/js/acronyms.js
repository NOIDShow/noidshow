const $=id=>document.getElementById(id);
const words={A:'Authority|Administrative|Accountability|Approved',B:'Bureau|Budgetary|Behavioral',C:'Commission|Compliance|Consensus|Control',D:'Department|Directive|Domestic',E:'Emergency|Enforcement|Equity',F:'Federal|Fiscal|Freedom',G:'Government|Guidance|General',H:'Homeland|Harmonization|Human',I:'Information|Integrity|Institutional',J:'Joint|Jurisdictional|Judicial',K:'Knowledge|Key|Kinetic',L:'Liberty|Licensing|Legislative',M:'Management|Mandatory|Monitoring',N:'National|Narrative|Necessary',O:'Office|Oversight|Operational',P:'Public|Protection|Permitting',Q:'Quality|Quota|Qualified',R:'Regulatory|Revenue|Review',S:'Security|Safety|Standards',T:'Taxation|Transparency|Theater',U:'Universal|Unified|Unnecessary',V:'Verification|Voluntary|Vigilance',W:'Welfare|Washington|Workforce',X:'Xenial|Xerographic|X-axis',Y:'Youth|Yearly|Yield',Z:'Zero|Zoning|Zealous'};
const themes={freedom:{words:{F:'Freedom|Federal',C:'Compliance|Consent',L:'Liberty|Licensing',P:'Permission|Permitting'},mandates:['Protect your freedom by requiring prior authorization to exercise it.','Ensure voluntary compliance through mandatory participation.','Streamline the application process for permission to be left alone.']},money:{words:{T:'Taxation|Treasury',R:'Revenue|Redistribution',B:'Budgetary|Borrowing',F:'Fiscal|Funding'},mandates:['Reduce waste by establishing a permanent committee to study waste.','Ensure every dollar saved is allocated to a new administrative expense.','Provide emergency funding for the office responsible for requesting emergency funding.']},media:{words:{N:'Narrative|News',C:'Consensus|Context',I:'Information|Integrity',T:'Truth|Transparency'},mandates:['Ensure independent thought remains consistent with approved conclusions.','Provide additional context until the original facts are no longer recognizable.','Coordinate spontaneous public consensus across all participating institutions.']},safety:{words:{E:'Emergency|Enforcement',S:'Safety|Security',P:'Protection|Preparedness',R:'Risk|Response'},mandates:['Maintain emergency readiness by extending the emergency indefinitely.','Eliminate unnecessary risk by requiring a permit for ordinary activity.','Protect the public from the unforeseen consequences of public protection.']}};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const reserveWords = {
  A: 'Advisory|Allocations|Auditing|Assessment',
  B: 'Branch|Benefits|Binding|Baseline|Benchmark',
  C: 'Council|Coordination|Credentialing|Certification',
  D: 'Division|Delegation|Development|Documentation|Disclosure',
  E: 'Executive|Evaluation|Eligibility|Emergency|Expenditure|Exemptions',
  F: 'Facilities|Funding|Forecasting|Facilitation|Fiduciary',
  G: 'Governance|Grants|Grievance|Goals|Geographic',
  H: 'Housing|Health|Hazard|Hearing|Hierarchy',
  I: 'Initiative|Inspection|Infrastructure|Implementation|Interagency',
  J: 'Justice|Justification|Jurisdiction|Judgment|Jobs',
  K: 'Keeper|Kiosk|Keynote|Knowledgebase|Keystone',
  L: 'Legal|Liaison|Logistics|Liability|Labor',
  M: 'Mandate|Metrics|Municipal|Mediation|Modernization',
  N: 'Notification|Nomination|Negotiation|Norms|Network',
  O: 'Operations|Outreach|Objectives|Organization|Obligations',
  P: 'Policy|Planning|Procurement|Personnel|Program',
  Q: 'Qualifications|Quantitative|Quarterly|Questionnaire|Quorum',
  R: 'Records|Reporting|Requirements|Reconciliation|Registration',
  S: 'Services|Sanctions|Secretariat|Statutory|Subcommittee',
  T: 'Taskforce|Technical|Training|Tracking|Treasury',
  U: 'Utilization|Urban|Units|Updates|Undersecretary',
  V: 'Validation|Vetting|Variance|Volunteers|Values',
  W: 'Workgroup|Waivers|Watchdog|Workflow|Workplace',
  X: 'X-coordinate|X-factor|X-dimension|X-variable|X-intercept',
  Y: 'Yearbook|Year-end|Year-round|Youthful|Yearlong',
  Z: 'Zones|Zonal|Zoning-board|Zero-based|Zero-tolerance',
};

const additionalWords = {
  A: 'Accreditation|Acquisitions|Adjudication|Affairs|Amnesty|Appropriations|Arbitration|Archives|Assurance|Authorization',
  B: 'Backlog|Bailout|Banking|Bargaining|Bidders|Bonds|Border|Briefing|Broadband|Burdens',
  C: 'Cabinet|Capacity|Censorship|Clearance|Coalition|Command|Communications|Compensation|Consolidation|Continuity',
  D: 'Debarment|Decentralization|Decorum|Defense|Deficit|Diagnostics|Disbursement|Discipline|Discretion|District',
  E: 'Economics|Education|Efficiency|Elections|Embargo|Employment|Entitlements|Environmental|Ethics|Exceptions',
  F: 'Factfinding|Fairness|Fines|Forecasts|Foreign|Formalization|Framework|Fraud|Franchising|Furlough',
  G: 'Generalization|Geospatial|Guidelines|Growth|Guarantees|Guardrails|Gatekeeping|Gazette|Gubernatorial|Grading',
  H: 'Handbook|Hearsay|Heritage|Highways|Holidays|Hotline|Headquarters|Humanitarian|Hygiene|Hearings',
  I: 'Identity|Immigration|Immunity|Inclusion|Incremental|Indicators|Intelligence|Intervention|Inventory|Investigation',
  J: 'Jargon|Jettison|Journals|Journalism|Jurors|Jury|Junction|Judiciary|Justiciability|Juvenile',
  K: 'Keycards|Keyholders|Keycodes|Keyframes|Keywords|Kickbacks|Kickoff|Kilowatts|Kindergarten|Kinetics',
  L: 'Land|Leadership|Leases|Legislation|Leverage|Levies|Limits|Lobbying|Localization|Lockdown',
  M: 'Mail|Maintenance|Measurement|Media|Memoranda|Merit|Messaging|Migration|Mitigation|Mobilization',
  N: 'Names|Navigation|Negligence|Neutrality|Nominations|Noncompliance|Normalization|Notices|Nuisance|Numbers',
  O: 'Objections|Observance|Obstruction|Occupancy|Offsets|Ombudsman|Opinions|Ordinances|Outcomes|Outlays',
  P: 'Paperwork|Parameters|Participation|Patrol|Penalties|Petitions|Personnel|Protocol|Publication|Purchasing',
  Q: 'Quantification|Quarantine|Quarters|Queries|Questioning|Queue|Quickstart|Quiet|Quinquennial|Quotations',
  R: 'Ratification|Readiness|Realignment|Receipts|Reform|Reimbursement|Relations|Relief|Renewal|Resilience',
  S: 'Screening|Secrecy|Seizure|Seminars|Service|Settlement|Simplification|Spending|Subsidies|Surveillance',
  T: 'Targets|Telecommunications|Tenure|Terminology|Thresholds|Ticketing|Timelines|Trade|Transactions|Transfers',
  U: 'Unification|Uniformity|Union|Unitary|University|Unlicensed|Unregistered|Unscheduled|Upgrades|Utility',
  V: 'Vaccination|Valuation|Variances|Vendors|Venue|Veto|Violations|Visibility|Vocational|Voting',
  W: 'Wages|Waiver|Warrants|Waste|Waterways|Weights|Whistleblowers|Withdrawals|Workload|Works',
  X: 'Xerography|X-ray|X-rays|X-band|X-linked|Xenobiology|Xenon|Xenografts|Xylology|Xylem',
  Y: 'Yards|Yardstick|Yearbooks|Yearly|Year-to-date|Yielding|Yield-based|Young|Youth-services|Youth-led',
  Z: 'Zero-emissions|Zero-rating|Zero-sum|Zero-hour|Zoning-code|Zoning-review|Zone-based|Zone-wide|Zoonotic|Zoological',
};

const themeVocabulary = {
  freedom: { A:'Autonomy|Assembly', C:'Choice|Civics', E:'Expression|Exemption', F:'Franchise|Freehold', I:'Independence|Individualism', L:'Liberties|Leave', P:'Privacy|Permissionless', R:'Rights|Recourse', S:'Speech|Sovereignty', V:'Volition|Voluntarism' },
  money: { A:'Assets|Accounts', B:'Budget|Bankruptcy', C:'Credit|Currency', D:'Debt|Dividends', E:'Exemptions|Escrow', F:'Finance|Forfeiture', I:'Inflation|Incentives', L:'Loans|Liquidity', M:'Monetary|Mint', R:'Refunds|Royalties', S:'Solvency|Savings', T:'Tariffs|Tithes' },
  media: { A:'Audience|Attribution', B:'Broadcast|Bylines', C:'Coverage|Commentary', E:'Editorial|Embargoes', F:'Framing|Fact-checking', I:'Influence|Interview', M:'Messaging|Manufactured', N:'Newsroom|Narration', O:'Optics|Op-eds', P:'Press|Punditry', R:'Reporting|Ratings', S:'Spin|Sources' },
  safety: { A:'Alerts|Alarms', B:'Biosecurity|Barriers', C:'Containment|Capacity', D:'Deterrence|Detection', E:'Evacuation|Exposure', H:'Hazards|Health', I:'Incident|Interdiction', P:'Prevention|Patrol', R:'Recovery|Rescue', S:'Safeguards|Shelter', T:'Threats|Triage', W:'Warnings|Watchlists' },
};

function expandAcronym(code, themeWords, extraThemeWords) {
  const used = new Set();
  return Array.from(code, letter => {
    const available = pool => pool.split('|').filter(word => word && !used.has(word.toLowerCase()));
    const preferred = available([themeWords[letter], extraThemeWords[letter]].filter(Boolean).join('|'));
    const general = available([words[letter], reserveWords[letter], additionalWords[letter]].join('|'));
    const pool = preferred.length && Math.random() < 0.6 ? preferred : [...new Set([...preferred, ...general])];
    const word = pick(pool);
    used.add(word.toLowerCase());
    return word;
  });
}
const codes=['FART','TAX','HELP','OOPS','GRIFT','NANNY','SCAM','BLOAT','FEAR','CASH','RULE','SPIN','WASTE','NOPE','PORK','BOSS'];
const curated={FART:'Federal Authority for Regulatory Theater',GRIFT:'Government Revenue and Institutional Funding Taskforce',TAX:'Taxation Authority for X-axis Oversight',HELP:'Homeland Enforcement of Liberty Permits',OOPS:'Office of Operational Protection Standards',BLOAT:'Bureau of Legislative Oversight and Administrative Theater',FEAR:'Federal Emergency Authority for Regulation',PORK:'Public Office of Revenue and Knowledge',SCAM:'Standards Commission for Administrative Management',NANNY:'National Authority for Necessary Narrative Yield',SPIN:'Security and Public Information Network',CASH:'Commission for Administrative Spending Harmonization'};
let current={code:'FART',name:curated.FART,mandate:'Expand oversight until oversight requires its own oversight.'};
function generate(random=false){const input=$('agency-code');const code=random||!input.value.trim()?pick(codes.filter(x=>x!==current.code)):input.value.trim().toUpperCase();if(!/^[A-Z]{2,8}$/.test(code))return;const key=$('agency-theme').value;const themeKey=key==='random'?pick(Object.keys(themes)):key;const t=themes[themeKey];const parts=expandAcronym(code,t.words,themeVocabulary[themeKey]);let name=key==='random'&&curated[code]&&Math.random()<.15?curated[code]:parts.join(' ');let mandate=pick(t.mandates.filter(x=>x!==current.mandate));current={code,name,mandate};$('out-code').textContent=code;$('out-name').textContent=name;$('out-mandate').textContent='Mandate: '+mandate;$('agency-status').textContent='';}
$('agency-form').addEventListener('submit',e=>{e.preventDefault();generate()});$('agency-random').addEventListener('click',()=>{$('agency-code').value='';generate(true)});
const text=()=>current.code+' — '+current.name+'\nMandate: '+current.mandate+'\nFictional agency / satire. Generate yours: https://noidshow.com/acronyms/';
async function copy(){try{await navigator.clipboard.writeText(text());$('agency-status').textContent='Agency copied.'}catch{$('agency-status').textContent='Clipboard unavailable. Select the agency text to copy.'}}
$('agency-copy').onclick=copy;$('agency-share').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'Government Acronym Generator',text:text()})}catch(e){if(e.name!=='AbortError')await copy()}}else await copy()};
$('agency-download').onclick=()=>{const c=document.createElement('canvas');c.width=1200;c.height=900;const x=c.getContext('2d');x.fillStyle='#eee5d0';x.fillRect(0,0,1200,900);x.strokeStyle='#625744';x.lineWidth=5;x.strokeRect(24,24,1152,852);x.strokeRect(36,36,1128,828);x.textAlign='center';x.fillStyle='#27251f';x.font='bold 28px Georgia';x.fillText('NO ID • OFFICE OF BUREAUCRATIC EXPANSION',600,105);x.font='bold 112px Georgia';x.fillText(current.code,600,250);function wrap(s,size,y){x.font='bold '+size+'px Georgia';let line='';for(const w of s.split(' ')){const n=line?line+' '+w:w;if(x.measureText(n).width>1000&&line){x.fillText(line,600,y);y+=size*1.25;line=w}else line=n}if(line)x.fillText(line,600,y);return y+size*1.25}const y=wrap(current.name,46,330);wrap('Mandate: '+current.mandate,34,Math.max(y+35,480));x.fillStyle='#9b2929';x.font='bold 34px Arial';x.fillText('FUNDING APPROVED',600,750);x.fillStyle='#27251f';x.font='bold 23px Arial';x.fillText('FICTIONAL AGENCY • SATIRE • NOIDSHOW.COM/ACRONYMS',600,830);const a=document.createElement('a');a.download='NO-ID-'+current.code+'.png';a.href=c.toDataURL('image/png');a.click();$('agency-status').textContent='Agency image downloaded.'};
