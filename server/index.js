import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const PORT = 3001;
const ROOT = path.resolve('.');
const DATA_DIR = path.join(ROOT, 'server', 'data');
const PUBLIC_DIR = path.join(ROOT, 'public');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon' };
const modules = { quotes:'Q', jobs:'J', tasks:'T', staff:'S', assets:'A', schedules:'SCH', crews:'C', materials:'M', suppliers:'SUP', purchaseOrders:'PO', variations:'VAR', timesheets:'TS', claims:'CLM', diaries:'DIA', documents:'DOC', photos:'PHO', actions:'ACT', clientUpdates:'CU', rfis:'RFI', permits:'PER', risks:'RSK', reports:'REP' };
const apiToFile = Object.fromEntries(Object.keys(modules).map(k=>[k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), k]));
function ensure(name){ if(!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR,{recursive:true}); const f=path.join(DATA_DIR,`${name}.json`); if(!fs.existsSync(f)) fs.writeFileSync(f,'[]'); return f; }
function read(name){ try{return JSON.parse(fs.readFileSync(ensure(name),'utf8')||'[]')}catch{return[]} }
function write(name,data){ fs.writeFileSync(ensure(name),JSON.stringify(data,null,2)); }
function id(prefix){ return `${prefix}-${Date.now()}-${Math.floor(Math.random()*1000)}` }
function send(res, status, body, type='application/json'){ res.writeHead(status,{'Content-Type':type,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS'}); res.end(type==='application/json'?JSON.stringify(body):body); }
function body(req){ return new Promise(resolve=>{let data=''; req.on('data',c=>data+=c); req.on('end',()=>{try{resolve(data?JSON.parse(data):{})}catch{resolve({})}})}) }
function readAssetManifest(){
  try{return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR,'equipment','asset-manifest.json'),'utf8'))}catch{return[]}
}
function legacyAssetCode(code='',name=''){
  const raw=String(code||'').toUpperCase().replace(/\s+/g,'');
  const label=String(name||'').toLowerCase();
  if(raw==='PL10' && label.includes('vio80')) return 'PL016';
  if(raw==='PL17') return 'PL017';
  if(raw==='TR30') return 'LCV030';
  const padded=raw.replace(/^([A-Z]+)(\d{2})$/,'$10$2');
  return padded;
}
function defaultAssetProfile(asset){
  const today=new Date().toISOString().slice(0,10);
  return {
    photos:[{title:'Profile photo',date:today,url:asset.image||'',notes:'Primary asset image loaded.'}],
    audits:[{title:'Pre-start checklist',date:today,status:'Current',notes:'Daily pre-start and inspection records attach here.'}],
    services:[{title:'Service status',date:today,status:asset.service||'Pending entry',notes:'Repairs, defects and scheduled service records.'}],
    rego:[{title:asset.registration||asset.asset_code||asset.code,date:'',status:'Active',notes:'Registration, insurance and expiry details.'}],
    documents:asset.documents?[{title:'Documents',date:'',url:'',notes:asset.documents}]:[],
    defects:[]
  };
}
function normaliseAsset(asset={}){
  const originalCode=String(asset.asset_code||asset.code||asset.registration||`AST-${Date.now()}`).trim();
  const candidateName=String(asset.display_name||asset.name||originalCode).trim();
  const code=legacyAssetCode(originalCode,candidateName);
  const manifest=readAssetManifest().find(a=>String(a.code).toUpperCase()===String(code).toUpperCase())||{};
  const legacyMapped=String(originalCode).toUpperCase()!==String(code).toUpperCase();
  const name=String((legacyMapped&&manifest.name)||asset.display_name||asset.name||manifest.name||code).trim();
  const type=String((legacyMapped&&manifest.type)||asset.asset_type||asset.type||manifest.type||'Other').trim();
  const location=String(asset.location||asset.site||'Depot').trim();
  const status=String(asset.status||'Available').trim();
  const image=asset.image&&asset.image!=='/brand/amtek-symbol.png'?asset.image:(manifest.image||'/brand/amtek-symbol.png');
  const base={...asset,id:asset.id||`A-${code}`,asset_code:code,code,display_name:name,name,asset_type:type,type,location,site:location,status,image,registration:asset.registration&&asset.registration!=='PL10'&&asset.registration!=='PL17'&&asset.registration!=='TR30'?asset.registration:code,service:asset.service||'Pre-start current. Next service pending entry.',documents:asset.documents||''};
  const profile=asset.profile||{};
  const defaults=defaultAssetProfile(base);
  return {...base,profile:{photos:profile.photos||asset.photos||defaults.photos,audits:profile.audits||asset.audits||defaults.audits,services:profile.services||asset.services||defaults.services,rego:profile.rego||asset.rego||defaults.rego,documents:profile.documents||asset.asset_documents||defaults.documents,defects:profile.defects||asset.defects||defaults.defects}};
}
function assetRegister(){
  const saved=read('assets').map(normaliseAsset);
  const byCode=new Map(saved.map(a=>[String(a.asset_code),a]));
  const manifest=readAssetManifest().map(normaliseAsset);
  const merged=manifest.map(base=>normaliseAsset({...base,...(byCode.get(base.asset_code)||{})}));
  saved.forEach(a=>{if(!manifest.some(m=>m.asset_code===a.asset_code)) merged.unshift(a)});
  return merged;
}
function saveAssetRecord(recId,patch){
  const rows=read('assets').map(normaliseAsset);
  const code=String(patch.asset_code||patch.code||recId||'').trim();
  const current=assetRegister().find(a=>String(a.id)===String(recId)||String(a.asset_code)===String(recId)||String(a.code)===String(recId)||String(a.asset_code)===code);
  const rec=normaliseAsset({...current,...patch,id:patch.id||current?.id||`A-${code}`,updated_at:new Date().toISOString()});
  const ix=rows.findIndex(a=>String(a.id)===String(rec.id)||String(a.asset_code)===String(rec.asset_code));
  if(ix>=0) rows[ix]=rec; else rows.unshift(rec);
  write('assets',rows);
  return rec;
}
function quoteTotal(q){return (q.items||[]).reduce((s,i)=>s+Number(i.total ?? (Number(i.qty||0)*Number(i.rate||0))),0)}
function readEngine(){
  try{return JSON.parse(fs.readFileSync(path.join(DATA_DIR,'data.json'),'utf8'))}catch{return {controls:{defaultLabourRate:95,defaultMarginPct:0.15,defaultContingencyPct:0.05},rateLibrary:[]}}
}
function writeEngine(engine){ fs.writeFileSync(path.join(DATA_DIR,'data.json'),JSON.stringify(engine,null,2)); }
function normaliseRateItem(item={}){
  const code=String(item.code||item.id||`LIB-${Date.now()}`).trim();
  const labourHoursPerUnit=Number(item.labourHoursPerUnit||0);
  const materialPerUnit=Number(item.materialPerUnit||0);
  const benchmarkDirectCostPerUnit=Number(item.benchmarkDirectCostPerUnit ?? item.directCost ?? ((labourHoursPerUnit*95)+materialPerUnit) ?? 0);
  return {code,description:String(item.description||'').trim(),category:String(item.category||'Other').trim(),unit:String(item.unit||'ea').trim(),labourHoursPerUnit,materialPerUnit,benchmarkDirectCostPerUnit,notes:String(item.notes||'').trim()};
}
function pricedLibrary(){
  const engine=readEngine();
  const controls=engine.controls||{};
  const labourRate=Number(controls.defaultLabourRate ?? 95);
  const marginPct=Number(controls.defaultMarginPct ?? 0.15);
  const contingencyPct=Number(controls.defaultContingencyPct ?? 0.05);
  return (engine.rateLibrary||[]).map(x=>{
    const labourCost=Number(x.labourHoursPerUnit||0)*labourRate;
    const materialCost=Number(x.materialPerUnit||0);
    const directCost=Number(x.benchmarkDirectCostPerUnit ?? (labourCost+materialCost));
    const margin=directCost*marginPct;
    const contingency=directCost*contingencyPct;
    const rate=directCost+margin+contingency;
    return {...x,id:x.code,labourRate,marginPct,contingencyPct,labourCost,materialCost,directCost,margin,contingency,rate,unitSellRate:rate};
  });
}
function priceQuoteItems(items=[]){
  const lib=pricedLibrary();
  return (items||[]).map(item=>{
    const qty=Number(item.qty||1);
    const match=lib.find(x=>String(x.code)===String(item.code)) || lib.find(x=>String(item.description||'').includes(String(x.code)));
    if(!match){ const rate=Number(item.rate||0); return {...item,qty,rate,total:qty*rate}; }
    const labourCost=Number(match.labourCost||0)*qty;
    const materialCost=Number(match.materialCost||0)*qty;
    const directCost=Number(match.directCost||0)*qty;
    const margin=Number(match.margin||0)*qty;
    const contingency=Number(match.contingency||0)*qty;
    const rate=Number(match.rate||0);
    const total=rate*qty;
    return {...item,code:match.code,description:item.description||match.description,category:match.category,unit:match.unit,qty,rate,labourHoursPerUnit:match.labourHoursPerUnit,materialPerUnit:match.materialPerUnit,labourCost,materialCost,directCost,margin,contingency,total};
  });
}
function normaliseQuote(q){
  const items=priceQuoteItems(q.items||[]);
  return {...q,items,total:items.reduce((s,i)=>s+Number(i.total||0),0),updated_at:new Date().toISOString()};
}
function nextJobNumber(jobs=[]){
  const nums=jobs.map(j=>String(j.job_number||j.id||'').match(/^J-(\d+)$/)?.[1]).filter(Boolean).map(Number);
  const next=Math.max(1000,...nums)+1;
  return `J-${next}`;
}
function cleanJobRecord(job={},jobs=[]){
  const bad=!job.job_number || /^JOB-\d+-\d+$/.test(String(job.job_number)) || /^J-\d{10,}-\d+$/.test(String(job.job_number));
  return {...job,job_number:bad?nextJobNumber(jobs):job.job_number};
}
function cleanJobRows(jobs=[]){
  const used=new Set();
  jobs.forEach(j=>{if(/^J-\d+$/.test(String(j.job_number||''))) used.add(String(j.job_number));});
  let next=Math.max(1000,...[...used].map(n=>Number(n.slice(2))))+1;
  return jobs.map(j=>{
    const bad=!j.job_number || /^JOB-\d+-\d+$/.test(String(j.job_number)) || /^J-\d{10,}-\d+$/.test(String(j.job_number));
    if(!bad) return j;
    while(used.has(`J-${next}`)) next++;
    const job_number=`J-${next++}`;
    used.add(job_number);
    return {...j,job_number};
  }).sort((a,b)=>Number(String(a.job_number||'').match(/\d+/)?.[0]||999999)-Number(String(b.job_number||'').match(/\d+/)?.[0]||999999));
}
function convertedJobs(){
  const quotes=read('quotes');
  const converted=new Map(quotes.filter(q=>q.converted_job_id).map(q=>[String(q.converted_job_id),q]));
  return cleanJobRows(read('jobs').filter(j=>j.quote_id&&converted.has(String(j.id))).map(j=>({...j,quote:converted.get(String(j.id))})));
}

async function handleApi(req,res,parts){
  if(req.method==='OPTIONS') return send(res,200,{});
  if(parts[0]==='health') return send(res,200,{ok:true,version:'AMTEK-WORKING-STABLE-APP'});
  if(parts[0]==='auth' && parts[1]==='login' && req.method==='POST'){
    const b=await body(req); const users=read('users'); const u=users.find(x=>String(x.email).toLowerCase()===String(b.email||'').trim().toLowerCase() && String(x.password)===String(b.password||'').trim());
    if(!u) return send(res,401,{error:'Invalid login'}); return send(res,200,{token:'demo-token',user:{id:u.id,email:u.email,name:u.name,role:u.role}});
  }
  if(parts[0]==='dashboard' && parts[1]==='board') return send(res,200,{jobs:convertedJobs(),quotes:read('quotes'),tasks:read('tasks'),schedules:read('schedules'),staff:read('staff'),assets:assetRegister(),crews:read('crews')});
  if(parts[0]==='dashboard' && parts[1]==='exceptions'){
    const staff=read('staff'), assets=assetRegister(), schedules=read('schedules'), ex=[];
    staff.filter(s=>['Sick','Leave','No Show','Unavailable'].includes(s.status)).forEach(s=>ex.push({message:`${s.short_name||s.full_name} is ${s.status}`}));
    assets.filter(a=>['Out of Service','In Service','Retired'].includes(a.status)).forEach(a=>ex.push({message:`${a.asset_code||a.display_name} is ${a.status}`}));
    const sc={}, ac={}; schedules.forEach(s=>{(s.staff||[]).forEach(x=>{const k=s.day+':'+x;sc[k]=(sc[k]||0)+1});(s.assets||[]).forEach(x=>{const k=s.day+':'+x;ac[k]=(ac[k]||0)+1})});
    Object.entries(sc).filter(([,c])=>c>1).forEach(([k])=>ex.push({message:`Staff double booked: ${k.split(':')[1]} on ${k.split(':')[0]}`}));
    Object.entries(ac).filter(([,c])=>c>1).forEach(([k])=>ex.push({message:`Asset double booked: ${k.split(':')[1]} on ${k.split(':')[0]}`}));
    return send(res,200,ex);
  }
  if(parts[0]==='assets'){
    if(req.method==='GET') return send(res,200,assetRegister());
    if(req.method==='POST'){const b=await body(req); return send(res,200,saveAssetRecord('',{...b,id:b.id||id('A')}));}
    if(req.method==='PUT'){const b=await body(req); return send(res,200,saveAssetRecord(parts[1],b));}
    if(req.method==='DELETE'){const rows=read('assets').filter(a=>String(a.id)!==String(parts[1])&&String(a.asset_code)!==String(parts[1])&&String(a.code)!==String(parts[1])); write('assets',rows); return send(res,200,{ok:true});}
    return send(res,405,{error:'Method not allowed'});
  }
  if(parts[0]==='rate-library'){
    const engine=readEngine();
    const rows=Array.isArray(engine.rateLibrary)?engine.rateLibrary:[];
    if(req.method==='GET') return send(res,200,pricedLibrary());
    if(req.method==='POST'){
      const b=await body(req);
      const rec=normaliseRateItem(b);
      if(rows.some(r=>String(r.code)===String(rec.code))) return send(res,409,{error:'Code already exists'});
      engine.rateLibrary=[rec,...rows];
      writeEngine(engine);
      return send(res,200,pricedLibrary().find(r=>r.code===rec.code)||rec);
    }
    if(req.method==='PUT'){
      const code=decodeURIComponent(parts.slice(1).join('/'));
      const b=await body(req);
      const ix=rows.findIndex(r=>String(r.code)===String(code));
      if(ix<0) return send(res,404,{error:'Library item not found'});
      rows[ix]=normaliseRateItem({...rows[ix],...b,code:rows[ix].code});
      engine.rateLibrary=rows;
      writeEngine(engine);
      return send(res,200,pricedLibrary().find(r=>r.code===rows[ix].code)||rows[ix]);
    }
    if(req.method==='DELETE'){
      const code=decodeURIComponent(parts.slice(1).join('/'));
      engine.rateLibrary=rows.filter(r=>String(r.code)!==String(code));
      writeEngine(engine);
      return send(res,200,{ok:true});
    }
    return send(res,405,{error:'Method not allowed'});
  }
  if(parts[0]==='exports'){
    const name=apiToFile[parts[1]]||parts[1]; const rows=name==='rate-library'?pricedLibrary():read(name); const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
    const csv=[keys.join(','),...rows.map(r=>keys.map(k=>`"${String(r[k]??'').replace(/"/g,'""')}"`).join(','))].join('\n');
    res.writeHead(200,{'Content-Type':'text/csv','Content-Disposition':`attachment; filename="${name}.csv"`}); return res.end(csv);
  }
  if(parts[0]==='quotes' && parts[2]==='convert-to-job' && req.method==='POST'){
    const b=await body(req);
    const mainPo=String(b.main_po_number||b.main_po||'').trim();
    const quotes=read('quotes'), jobs=read('jobs'), tasks=read('tasks'); const q=quotes.find(x=>String(x.id)===String(parts[1])); if(!q) return send(res,404,{error:'Quote not found'});
    const existing=jobs.find(j=>j.quote_id===q.id); if(existing) return send(res,200,existing);
    if(!mainPo) return send(res,400,{error:'Main purchase order number is required'});
    const job={id:id('J'),job_number:nextJobNumber(jobs),quote_id:q.id,main_po_number:mainPo,client:q.client,site:q.site,status:'Planned',current_phase:'Pre Install',manager:'Unassigned',progress:0,quote_value:q.total ?? quoteTotal(q),created_at:new Date().toISOString()};
    jobs.unshift(job); write('jobs',jobs); (q.items||[]).forEach(item=>tasks.unshift({id:id('T'),job_id:job.id,phase:'Pre Install',name:String(item.description||'Task').slice(0,22).toUpperCase(),status:'Planned'})); write('tasks',tasks);
    const materials=read('materials');
    (q.items||[]).forEach(item=>materials.unshift({id:id('M'),job_id:job.id,quote_id:q.id,code:item.code||'',item:item.description||'Quote item',qty:item.qty||1,unit:item.unit||'ea',rate:item.rate||0,value:item.total ?? (Number(item.qty||1)*Number(item.rate||0)),category:item.category||'Quote',status:'Required',updated_at:new Date().toISOString()}));
    write('materials',materials);
    q.status='Awarded'; q.converted_job_id=job.id; write('quotes',quotes); return send(res,200,job);
  }
  const name=apiToFile[parts[0]]; if(!name) return send(res,404,{error:'Route not found'});
  const rows=read(name); const recId=parts[1];
  if(req.method==='GET') return send(res,200,name==='jobs'?convertedJobs():rows);
  if(req.method==='POST'){ if(name==='jobs') return send(res,400,{error:'Jobs are created by converting a quote'}); const b=await body(req); let rec={id:b.id||id(modules[name]),...b,updated_at:new Date().toISOString()}; if(name==='quotes') rec=normaliseQuote(rec); rows.unshift(rec); write(name,rows); return send(res,200,rec); }
  if(req.method==='PUT'){ const b=await body(req); const ix=rows.findIndex(r=>String(r.id)===String(recId)); if(ix<0) return send(res,404,{error:'Not found'}); rows[ix]={...rows[ix],...b,updated_at:new Date().toISOString()}; if(name==='quotes') rows[ix]=normaliseQuote(rows[ix]); write(name,rows); return send(res,200,rows[ix]); }
  if(req.method==='DELETE'){ write(name, rows.filter(r=>String(r.id)!==String(recId))); return send(res,200,{ok:true}); }
  send(res,405,{error:'Method not allowed'});
}
function serve(req,res){ let url=decodeURI(req.url.split('?')[0]); if(url==='/'||url==='') url='/index.html'; const f=path.normalize(path.join(PUBLIC_DIR,url)); if(!f.startsWith(PUBLIC_DIR)) return send(res,403,'Forbidden','text/plain'); if(fs.existsSync(f)&&fs.statSync(f).isFile()){ const ext=path.extname(f); res.writeHead(200,{'Content-Type':MIME[ext]||'application/octet-stream'}); fs.createReadStream(f).pipe(res); } else { const index=path.join(PUBLIC_DIR,'index.html'); res.writeHead(200,{'Content-Type':'text/html'}); fs.createReadStream(index).pipe(res); } }
const server=http.createServer((req,res)=>{ const u=new URL(req.url,`http://${req.headers.host}`); if(u.pathname.startsWith('/api/')) return handleApi(req,res,u.pathname.slice(5).split('/')).catch(e=>send(res,500,{error:e.message})); serve(req,res); });
server.listen(PORT,()=>console.log(`AMTEK app running at http://localhost:${PORT}`));
