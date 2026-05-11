const modules=[
  ['dashboard','Overview','grid'],['quotes','Quotes','quote'],['jobs','Jobs','briefcase'],['schedules','Calendar','calendar'],
  ['assets','Assets','truck'],['staff','Staff','users'],['crews','Crews','crew'],
  ['timesheets','Timesheets','clock'],['actions','Field Records','check'],['client-updates','Crew Daily','send'],
  ['reports','Supervisor Control','chart'],['risks','PM Control','risk'],['alerts','Alerts','bell'],
  ['materials','BOQ / Materials','box'],['suppliers','Suppliers','store'],
  ['purchase-orders','Purchase Orders','file'],['variations','Variations','shuffle'],['claims','Claims','claim'],
  ['diaries','Site Diaries','book'],['documents','Documents','doc'],['photos','Photos','photo'],
  ['rfis','RFIs','question'],
  ['permits','Permits','permit'],['risks','Risks','risk']
];
const topTabs=['dashboard','quotes','jobs','materials','schedules','assets','staff','reports','settings'];
const sideNavKeys=['dashboard','quotes','jobs','schedules','assets','staff','crews','timesheets','actions','client-updates','reports','risks','alerts','materials'];
const sideNavGroups=[{label:'',keys:['dashboard','quotes','jobs','schedules','assets','staff','crews','timesheets','risks','alerts','materials']},{label:'Site',keys:['actions','client-updates','reports']}];
const fields={quotes:['quote_number','client','site','status','scope'],jobs:['job_number','client','site','status','current_phase','manager'],schedules:['site','task','day','status'],staff:['full_name','short_name','role','trade','status'],assets:['asset_code','display_name','asset_type','status','location'],crews:['name','type','members'],materials:['job_id','item','qty','unit','status'],suppliers:['name','contact','phone'],'purchase-orders':['supplier','job_id','description','value','status'],variations:['job_id','description','value','status'],timesheets:['staff','job_id','site','day','date','hours','status'],claims:['job_id','description','value','status'],diaries:['job_id','day','summary','status'],documents:['job_id','title','type','status'],photos:['job_id','title','category','url','status'],actions:['owner','title','priority','status'],'client-updates':['client','subject','status'],rfis:['job_id','question','status'],permits:['job_id','permit','type','status'],risks:['job_id','risk','severity','status'],reports:['title','type','status']};
let active='dashboard', user=JSON.parse(localStorage.getItem('amtek_session')||'null')?.user||null;
const app=document.getElementById('app');
const $=s=>document.querySelector(s);
const api=async(p,o={})=>{const r=await fetch('/api/'+p,{headers:{'Content-Type':'application/json'},...o}); if(!r.ok) throw Error(await r.text()); return r.json()};
let equipmentCache=null;
let selectedResource=null;
let selectedAssetCode=null;
let selectedAssetProfileCode=null;
let selectedStaffId=null;
const demoDataVersion='demo-data-2026-05-07-a';
if(localStorage.getItem('amtek_demo_data_version')!==demoDataVersion){
  ['amtek_schedule_assets','amtek_schedule_roles','amtek_schedule_clean','amtek_selected_job','amtek_job_scope'].forEach(k=>localStorage.removeItem(k));
  localStorage.setItem('amtek_demo_data_version',demoDataVersion);
}
let scheduleAssignments=normalizeAssignments(JSON.parse(localStorage.getItem('amtek_schedule_assets')||'{}'));
let scheduleMode=localStorage.getItem('amtek_schedule_mode')||'2 Weeks';
let crewDirectory=[];
let liveScheduleRows=[];
let navStack=JSON.parse(sessionStorage.getItem('amtek_nav_stack')||'[]');
const accessGroups=['Civil','Electrical','Projects','Management','Director','Administrator'];
function pad2(n){return String(n).padStart(2,'0')}
function isoDate(d){return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`}
function localDateFromIso(value=''){
  const [y,m,d]=String(value).slice(0,10).split('-').map(Number);
  return y&&m&&d?new Date(y,m-1,d):new Date();
}
function addDays(date,days){
  const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  d.setDate(d.getDate()+days);
  return d;
}
function startOfWorkWeek(date=new Date()){
  const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const offset=(d.getDay()+6)%7;
  d.setDate(d.getDate()-offset);
  return d;
}
function businessDatesFrom(start,count){
  const dates=[], d=new Date(start.getFullYear(),start.getMonth(),start.getDate());
  while(dates.length<count){
    if(d.getDay()!==0&&d.getDay()!==6) dates.push(isoDate(d));
    d.setDate(d.getDate()+1);
  }
  return dates;
}
function scheduleHeaderLabel(dateKey,ix=0){
  const d=localDateFromIso(dateKey);
  const today=isoDate(new Date());
  const dow=d.toLocaleDateString('en-AU',{weekday:'short'}).toUpperCase();
  const label=`${dow} ${d.getDate()}`;
  return dateKey===today?`${label}|TODAY`:label;
}
const scheduleAnchorDate=startOfWorkWeek(new Date());
const rosterDates=businessDatesFrom(scheduleAnchorDate,10);
const extraRosterDates=businessDatesFrom(addDays(scheduleAnchorDate,14),10);
let staffDirectory=[
  {code:'JK',name:'Jack Kelly',role:'Leading Hand',trade:'Civil',status:'On Site'},
  {code:'MT',name:'Mia Turner',role:'Operator',trade:'Civil',status:'On Site'},
  {code:'LC',name:'Luca Costa',role:'Labourer',trade:'Civil',status:'Sick'},
  {code:'CH',name:'Chloe Hart',role:'Electrician',trade:'Electrical',status:'Scheduled'},
  {code:'AB',name:'Alex Brown',role:'Electrician',trade:'Electrical',status:'Available'},
  {code:'DS',name:'Daniel Russo',role:'Electrician',trade:'Electrical',status:'No Show'},
  {code:'NW',name:'Noah Wilson',role:'Pipe Layer',trade:'Drainage',status:'On Site'},
  {code:'SB',name:'Sam Brown',role:'Roller Operator',trade:'Roadworks',status:'Available'},
  {code:'JG',name:'Jason Green',role:'Supervisor',trade:'Roadworks',status:'On Site'},
  {code:'RH',name:'Riley Hart',role:'Concreter',trade:'Civil',status:'Available'}
];
function normaliseAssetForUi(a={}){
  const code=a.code||a.asset_code||'';
  const name=a.name||a.display_name||code;
  const type=a.type||a.asset_type||'Other';
  const site=a.site||a.location||'Depot';
  return {...a,code,asset_code:code,name,display_name:name,type,asset_type:type,site,location:site,status:a.status||'Available',image:a.image||'/brand/amtek-symbol.png',registration:a.registration||code,service:a.service||'Pre-start current. Next service pending entry.',profile:a.profile||{}};
}
async function getEquipment(){if(equipmentCache)return equipmentCache; equipmentCache=(await api('assets')).map(normaliseAssetForUi); return equipmentCache}
function assetByCode(code){return (equipmentCache||[]).find(a=>a.code===code)||null}
function staffFromRows(rows=[]){
  return rows.map((s,i)=>({code:s.short_name||initials(s.full_name)||`S${i+1}`,name:s.full_name||s.name||'Staff member',role:s.role||s.group||'Crew',trade:s.trade||s.group||'Civil',status:s.status||'Available',email:s.email||'',id:s.id,raw:s}));
}
function refreshStaffDirectory(rows=[]){if(rows.length) staffDirectory=staffFromRows(rows)}
function tradeKey(trade=''){const t=String(trade).toLowerCase(); if(t.includes('civil'))return'civil'; if(t.includes('elect'))return'electrical'; if(t.includes('project'))return'projects'; if(t.includes('admin'))return'administrator'; if(t.includes('director'))return'director'; if(t.includes('manage'))return'management'; return'other'}
function optionList(options,value=''){return options.map(o=>`<option ${String(o)===String(value)?'selected':''}>${o}</option>`).join('')}
function staffByCode(code){return staffDirectory.find(s=>s.code===code)||null}
function readLocalJson(key,fallback={}){
  try{return JSON.parse(localStorage.getItem(key)||'')||fallback}catch{return fallback}
}
function writeLocalJson(key,value){localStorage.setItem(key,JSON.stringify(value))}
function saveScheduleAssignments(){localStorage.setItem('amtek_schedule_assets',JSON.stringify(scheduleAssignments))}
function normalizeAssignments(raw){
  const normalized={};
  Object.entries(raw||{}).forEach(([slot,value])=>{
    if(typeof value==='string') normalized[slot]={assets:[value],staff:[]};
    else normalized[slot]={assets:[...new Set(value.assets||[])],staff:[...new Set(value.staff||[])],crews:[...new Set(value.crews||[])]};
  });
  return normalized;
}
function slotResource(slot,row,col){
  if(localStorage.getItem('amtek_schedule_clean')==='1'&&!Object.prototype.hasOwnProperty.call(scheduleAssignments,slot)) return {assets:[],staff:[],crews:[]};
  const fallbackAssets=[['PL016','HCV011'],['HCV011'],['PL017','LCV010'],['PL010'],['LCV010'],['HCV013','PL021'],['PL021'],['LCV013'],['HCV013'],['PL020']][(row+col)%10]||['PL016'];
  if(Object.prototype.hasOwnProperty.call(scheduleAssignments,slot)){
    const saved=scheduleAssignments[slot]||{};
    return {assets:[...new Set(saved.assets||[])],staff:[...new Set(saved.staff||[])],crews:[...new Set(saved.crews||[])]};
  }
  return {assets:[...new Set(fallbackAssets)],staff:[...new Set(schedulePeopleForRow(row).slice(0,(col%3)+1))],crews:[]};
}
function scheduleRoleStore(){return readLocalJson('amtek_schedule_roles',{})}
function saveScheduleRole(slot,field,value){
  const roles=scheduleRoleStore();
  roles[slot]={...(roles[slot]||{}),[field]:value};
  writeLocalJson('amtek_schedule_roles',roles);
}
function scheduleRoleOptions(value='',kind='pm'){
  const filtered=staffDirectory.filter(s=>{
    const haystack=`${s.role||''} ${s.trade||''}`.toLowerCase();
    return kind==='pm'?/(project|manager|management|director|admin)/.test(haystack):/(supervisor|leading|civil|electrical|roadworks|drainage|project|manager)/.test(haystack);
  });
  const rows=filtered.length?filtered:staffDirectory;
  const label=kind==='pm'?'Project manager':'Site supervisor';
  return `<option value="">${label}</option>${rows.map(s=>`<option value="${safe(s.code)}" ${String(s.code)===String(value)?'selected':''}>${safe(s.code)} - ${safe(s.name)}</option>`).join('')}`;
}
function money(n){return '$'+Number(n||0).toLocaleString()}
function safe(v=''){return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function lineTotal(i){return Number(i.total ?? (Number(i.qty||0)*Number(i.rate||0)))}
function qtotal(q){return (q.items||[]).reduce((s,i)=>s+lineTotal(i),0)}
function initials(name=''){return name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()}
function labelFor(key){if(key==='dashboard')return'Dashboard'; if(key==='settings')return'Settings'; return (modules.find(m=>m[0]===key)||[key,key])[1]}
function currentView(){return {active,jobScope:localStorage.getItem('amtek_job_scope')||'',selectedJob:localStorage.getItem('amtek_selected_job')||''}}
function sameView(a,b){return a&&b&&a.active===b.active&&a.jobScope===b.jobScope&&a.selectedJob===b.selectedJob}
function saveNavStack(){sessionStorage.setItem('amtek_nav_stack',JSON.stringify(navStack.slice(-20)))}
function pushCurrentView(){const cur=currentView(); if(!sameView(navStack[navStack.length-1],cur)){navStack.push(cur); saveNavStack()}}
function navigateTo(key,{clearJobScope=false,resetHistory=false}={}){
  if(resetHistory){
    navStack=[];
    saveNavStack();
  }else{
    pushCurrentView();
  }
  if(clearJobScope)localStorage.removeItem('amtek_job_scope');
  active=key;
  render();
}
function go(key){navigateTo(key)}
function goBack(){
  const scopedJob=localStorage.getItem('amtek_job_scope');
  const prev=navStack.pop();
  saveNavStack();
  if(prev){
    active=prev.active;
    if(prev.jobScope)localStorage.setItem('amtek_job_scope',prev.jobScope); else localStorage.removeItem('amtek_job_scope');
    if(prev.selectedJob)localStorage.setItem('amtek_selected_job',prev.selectedJob);
  }else if(scopedJob){
    localStorage.removeItem('amtek_job_scope');
    active='jobs';
  }else{
    active='dashboard';
  }
  render();
}
function backButtonHtml(label='Back'){
  return `<button class="backBtn" onclick="goBack()">${icon('back')}<span>${label}</span></button>`;
}
function toast(message){
  let t=document.getElementById('toast');
  if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t)}
  t.textContent=message;
  t.className='show';
  clearTimeout(t.timer);
  t.timer=setTimeout(()=>t.className='',2200);
}
function wireButtonFallbacks(scope=document){
  scope.querySelectorAll('button').forEach(btn=>{
    if(btn.dataset.wiredFallback||btn.onclick||btn.type==='submit'||btn.closest('form'))return;
    if([...btn.attributes].some(a=>a.name.startsWith('data-'))||btn.getAttribute('onclick'))return;
    btn.dataset.wiredFallback='1';
    btn.onclick=()=>toast(`${btn.textContent.trim()||'Action'} is ready for the next data connection.`);
  });
}
function revealForm(message=''){
  const host=$('#form');
  if(!host)return;
  requestAnimationFrame(()=>host.scrollIntoView({behavior:'smooth',block:'start'}));
  if(message)toast(message);
}
function icon(name){
  const paths={
    grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',briefcase:'M9 6V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1h4v14H5V6h4zm2 0h2V5h-2v1zm-6 5h14',calendar:'M7 3v4M17 3v4M4 8h16M5 5h14v16H5z',truck:'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',users:'M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0M19 8a3 3 0 0 1 0 6M22 21a6 6 0 0 0-4-5.5',crew:'M7 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 21a6 6 0 0 1 10 0M12 21a6 6 0 0 1 10 0',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6l4 2',chart:'M4 20V6M9 20V10M14 20V4M19 20v-8M3 20h18',bell:'M6 16h12l-1-2v-4a5 5 0 0 0-10 0v4l-1 2zM10 19a2 2 0 0 0 4 0',quote:'M7 7h5v5H9v5H5v-5a5 5 0 0 1 5-5M17 7h5v5h-3v5h-4v-5a5 5 0 0 1 5-5',box:'M4 7l8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10',store:'M4 9l2-5h12l2 5M5 9v12h14V9M8 13h8',file:'M6 3h9l3 3v15H6zM14 3v5h4',shuffle:'M4 7h4l8 10h4M4 17h4l2-3M16 7h4M18 5l2 2-2 2M18 15l2 2-2 2',claim:'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',book:'M5 4h11a3 3 0 0 1 3 3v14H8a3 3 0 0 1-3-3zM5 18a3 3 0 0 1 3-3h11',doc:'M6 3h9l3 3v15H6zM9 12h6M9 16h6',photo:'M4 5h16v14H4zM8 15l3-3 3 3 2-2 3 3M8 9h.01',check:'M4 12l5 5L20 6',send:'M3 11l18-8-8 18-2-8z',question:'M9 9a3 3 0 1 1 5 2c-1 1-2 1.5-2 3M12 19h.01',permit:'M6 4h12v16H6zM9 8h6M9 12h6M9 16h3',risk:'M12 3l10 18H2zM12 9v5M12 17h.01',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 12h2M18 12h2M12 4v2M12 18v2M6 6l1.5 1.5M16.5 16.5L18 18M18 6l-1.5 1.5M7.5 16.5L6 18',back:'M19 12H5M12 19l-7-7 7-7'
  };
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]||paths.grid}"/></svg>`;
}
function greetingForNow(now=new Date()){
  const h=now.getHours();
  if(h<12) return 'Good morning';
  if(h<18) return 'Good afternoon';
  return 'Good evening';
}
function bestTopModules(){
  // "best-of" top bar matches target screenshot intent
  const want=['dashboard','quotes','jobs','materials','schedules','assets','staff','reports','settings'];
  const labels={
    dashboard:'Dashboard',
    quotes:'Quotes',
    jobs:'Jobs',
    materials:'BOQ / Materials',
    schedules:'Calendar',
    assets:'Assets',
    staff:'Staff',
    reports:'Supervisor Control',
    settings:'Settings'
  };
  return want.map(k=>[k,labels[k]||labelFor(k)]);
}
function bestSideModules(){
  // grouped left rail (pulls the nicer IA from previous build)
  return [
    {title:'Overview', items:[['dashboard','Overview'],['quotes','Quotes'],['jobs','Jobs'],['schedules','Calendar'],['assets','Assets'],['staff','Staff'],['crews','Crews'],['timesheets','Timesheets']]},
    {title:'PM Control', items:[['risks','PM Control'],['alerts','Alerts'],['materials','BOQ / Materials'],['actions','Field Records'],['photos','Photos']]},
    {title:'Supervisor Control', items:[['reports','Supervisor Control'],['client-updates','Crew Daily'],['documents','Documents'],['diaries','Site Diaries']]}
  ];
}
function render(){
  if(!user) return login();
  const accountEmail=user.email||'';
  const greeting=`${greetingForNow()}, ${safe((user.name||'').split(' ')[0]||user.name||'')}`.trim().replace(/,\s*$/, '');
  const avatarLabel=initials(user.name||user.email||'AH');
  const roleLabel=safe(user.role||'');
  const subtitle=accountEmail?safe(accountEmail):roleLabel;
  const top=bestTopModules();
  const side=bestSideModules();
  app.innerHTML=`<div class="shell">
    <header class="topbar">
      <div class="topbarLeft">
        <div class="brandBest"><img src="/brand/amtek-wordmark-black.png" alt="AMTEK"/><span>AMTEK</span></div>
        <nav class="topnav">
          ${top.map(([k,l])=>`<button class="topnavBtn ${active===k?'active':''}" data-top="${k}">${safe(l)}</button>`).join('')}
        </nav>
      </div>
      <div class="topbarRight">
        <div class="pill">🌤️ 20°C</div>
        <div class="topUser">
          <span class="avatar">${avatarLabel}</span>
          <div class="topUserMeta">
            <b>${safe(greeting||safe(greetingForNow()))}</b>
            ${subtitle?`<small>${subtitle}</small>`:''}
          </div>
          <button class="linkBtn" id="logoutBtn">Log out</button>
        </div>
      </div>
    </header>

    <div class="appBest">
      <aside class="siderail">
        ${side.map(g=>`
          <div class="railGroup">
            <div class="railTitle">${safe(g.title)}</div>
            ${g.items.map(([k,l])=>{
              const iconName=(modules.find(m=>m[0]===k)||['','','grid'])[2]||'grid';
              return `<button class="railBtn ${active===k?'active':''}" data-nav="${k}">${icon(iconName)}<span>${safe(l)}</span></button>`;
            }).join('')}
          </div>
        `).join('')}
        <div class="railFoot">
          <button class="railBtn railLogout" data-logout="1">${icon('back')}<span>Logout</span></button>
        </div>
      </aside>

      <main class="mainBest">
        <div id="content"></div>
      </main>
    </div>
  </div>`;
  document.querySelectorAll('[data-nav],[data-top]').forEach(b=>b.onclick=()=>navigateTo(b.dataset.nav||b.dataset.top,{clearJobScope:true,resetHistory:true}));
  $('#logoutBtn').onclick=()=>{localStorage.removeItem('amtek_session'); user=null; render()};
  document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=()=>{localStorage.removeItem('amtek_session'); user=null; render()});
  active==='dashboard'?dashboard():active==='schedules'?calendarWhiteboardPage():active==='jobs'?jobsWorkspacePage():active==='quotes'?quoteRegisterPage():active==='materials'?boqPage():active==='assets'?assetLibraryPage():active==='staff'?staffPage():active==='crews'?crewsPage():active==='timesheets'?timesheetsPage():active==='actions'?fieldRecordsPage():active==='client-updates'?crewDailyPage():active==='reports'?supervisorControlPage():active==='risks'?projectManagementControlPage():active==='alerts'?alertsPage():active==='settings'?settingsPage():modulePage(active);
}
function login(){
  app.innerHTML=`<div class="loginPage"><div class="loginBrand"><img src="/brand/amtek-wordmark-white.png" alt="AMTEK Solutions"><p>Traffic operations, quoting, scheduling and delivery control.</p></div><form class="loginCard" id="login"><h2>Sign in</h2><label>Email<input id="email" value="admin@amtek.local"></label><label>Password<input id="password" type="password" value="admin123"></label><div id="err"></div><button>Login</button><small>Demo: admin@amtek.local / admin123</small></form></div>`;
  $('#login').onsubmit=async(e)=>{e.preventDefault(); try{const res=await api('auth/login',{method:'POST',body:JSON.stringify({email:$('#email').value,password:$('#password').value})}); localStorage.setItem('amtek_session',JSON.stringify(res)); user=res.user; render()}catch{$('#err').innerHTML='<div class="error">Invalid login. Use admin@amtek.local / admin123</div>'}};
}

const sites=[
  {name:'SMITH ST',type:'CIVIL WORKS',job:'J-1001',color:'#2f80ed'},
  {name:'VICTORIA RD',type:'ELECTRICAL',job:'J-1002',color:'#8b6bd9'},
  {name:'NORTH LINK',type:'DRAINAGE',job:'J-1003',color:'#15b8a6'},
  {name:'AIRPORT RD',type:'ROADWORKS',job:'J-1004',color:'#f28c28'}
];
function monthKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`}
function whiteboardMonth(){
  const saved=localStorage.getItem('amtek_whiteboard_month');
  const d=saved?new Date(saved+'T00:00:00'):new Date();
  return new Date(d.getFullYear(),d.getMonth(),1);
}
function setWhiteboardMonth(delta){
  const d=whiteboardMonth();
  d.setMonth(d.getMonth()+delta);
  localStorage.setItem('amtek_whiteboard_month',monthKey(d));
  calendarWhiteboardPage();
}
function whiteboardCells(month){
  const first=new Date(month.getFullYear(),month.getMonth(),1);
  const offset=(first.getDay()+6)%7;
  const start=new Date(first);
  start.setDate(first.getDate()-offset);
  return Array.from({length:42},(_,i)=>{const d=new Date(start); d.setDate(start.getDate()+i); return d});
}
function addWhiteboardItem(dateKey){
  const title=prompt('Tentative work / placeholder for this date:','');
  if(!title)return;
  const site=prompt('Site / note (optional):','')||'Preliminary';
  const items=readLocalJson('amtek_whiteboard_items',{});
  items[dateKey]=[...(items[dateKey]||[]),{id:Date.now(),title,site,status:'Tentative'}];
  writeLocalJson('amtek_whiteboard_items',items);
  calendarWhiteboardPage();
}
function removeWhiteboardItem(dateKey,id){
  const items=readLocalJson('amtek_whiteboard_items',{});
  items[dateKey]=(items[dateKey]||[]).filter(item=>String(item.id)!==String(id));
  writeLocalJson('amtek_whiteboard_items',items);
  calendarWhiteboardPage();
}
function calendarWhiteboardPage(){
  const c=$('#content'), month=whiteboardMonth(), items=readLocalJson('amtek_whiteboard_items',{}), today=isoDate(new Date());
  const cells=whiteboardCells(month);
  c.innerHTML=`<div class="page calendarWhiteboard">
    <div class="whiteboardHead">
      <div><h2>${month.toLocaleString('en-AU',{month:'long',year:'numeric'})}</h2><p>Preliminary planning whiteboard. Tentative placeholders here stay separate from live schedule actuals.</p></div>
      <div class="whiteboardTools"><button id="prevMonth">${icon('back')} Previous</button><button id="thisMonth">This month</button><button id="nextMonth">Next ${icon('send')}</button></div>
    </div>
    <div class="monthGrid">
      ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="monthDow">${d}</div>`).join('')}
      ${cells.map(d=>{const key=isoDate(d), inMonth=d.getMonth()===month.getMonth(), dayItems=items[key]||[]; return `<div class="monthCell ${inMonth?'':'outside'} ${key===today?'today':''}" role="button" tabindex="0" data-cal-date="${key}">
        <strong>${d.getDate()}</strong>
        <span class="addHint">+ Placeholder</span>
        <div class="placeholderList">${dayItems.map(item=>`<span class="placeholder" title="${safe(item.site||'')}">${safe(item.title)}<small>${safe(item.site||'')}</small><i data-remove-placeholder="${item.id}" data-date="${key}">x</i></span>`).join('')}</div>
      </div>`}).join('')}
    </div>
  </div>`;
  $('#prevMonth').onclick=()=>setWhiteboardMonth(-1);
  $('#nextMonth').onclick=()=>setWhiteboardMonth(1);
  $('#thisMonth').onclick=()=>{localStorage.setItem('amtek_whiteboard_month',monthKey(new Date())); calendarWhiteboardPage()};
  document.querySelectorAll('[data-cal-date]').forEach(cell=>cell.onclick=e=>{if(e.target.dataset.removePlaceholder)return; addWhiteboardItem(cell.dataset.calDate)});
  document.querySelectorAll('[data-remove-placeholder]').forEach(btn=>btn.onclick=e=>{e.stopPropagation(); removeWhiteboardItem(btn.dataset.date,btn.dataset.removePlaceholder)});
}
const days=rosterDates.map(scheduleHeaderLabel);
const extraDays=extraRosterDates.map(scheduleHeaderLabel);
const scheduleRows=[
  ['C2 / 2B FTG','C2 / 2B FTG','C3 WALLS','C3 WALLS','BACKFILL','SERVICES','PAVEMENT PREP','FORM UP','POUR',''],
  ['TRENCHING','CONDUIT','PIT INSTALL','CABLE PULL','BACKFILL','TESTING','COMMISSION','','',''],
  ['PIPE LAYING','PIPE LAYING','PIT SET','JOIN & SEAL','BACKFILL','COMPACTION','PREP FOR BASE','','',''],
  ['EXCAVATION','SUB-BASE','BASE COURSE','KERB & CH','PAVING','LINE MARKING','','','','']
];
const palettes=[['#e9f4ff','#72aef6','#1d67c4'],['#f3edff','#a58be8','#6c4bc1'],['#e9f8f6','#37c7bc','#0a8a80'],['#fff1e6','#ffad6e','#d46a16']];
const people=[['JK','MT','LC'],['AB','DS'],['JK','NW','SB'],['JG','MT']];
function schedulePeopleForRow(row){
  const wanted=[['Civil','Management'],['Electrical'],['Civil','Projects'],['Civil','Electrical']][row]||[];
  const codes=staffDirectory.filter(s=>wanted.some(w=>String(s.trade).toLowerCase().includes(w.toLowerCase()))).map(s=>s.code);
  return codes.length?codes:people[row]||[];
}
const assetTypes=['excavator','truck','skid','excavator','skid','truck','excavator','truck'];
function machine(type){
  if(type==='truck') return `<svg class="machine truckArt" viewBox="0 0 130 72"><rect x="14" y="26" width="54" height="25" rx="3"/><path d="M68 22h28l18 17v12H68z"/><rect x="77" y="27" width="15" height="13"/><rect x="22" y="17" width="18" height="9"/><circle cx="34" cy="55" r="9"/><circle cx="88" cy="55" r="9"/><path d="M8 51h110"/></svg>`;
  if(type==='skid') return `<svg class="machine skidArt" viewBox="0 0 130 72"><path d="M24 45h56l-5-25H38z"/><path d="M80 43l28-12 5 8-30 17z"/><rect x="23" y="48" width="68" height="9" rx="4"/><circle cx="38" cy="52" r="8"/><circle cx="72" cy="52" r="8"/><path d="M48 20h19l7 25"/></svg>`;
  return `<svg class="machine excavatorArt" viewBox="0 0 130 72"><rect x="28" y="45" width="52" height="10" rx="5"/><circle cx="40" cy="50" r="9"/><circle cx="65" cy="50" r="9"/><path d="M45 42h29l10-15H58z"/><path d="M70 28l19-17 18 4M106 15l11 18-9 5"/><path d="M88 12l17 28"/></svg>`;
}
function statusMatches(value,words){
  const s=String(value||'').toLowerCase();
  return words.some(w=>s.includes(w));
}
function assetUnavailableStatus(value=''){
  const s=String(value||'').toLowerCase();
  return /\b(out of service|offline|retired|in service|maintenance|repair|defect|unavailable)\b/.test(s);
}
function assetUnavailableReason(asset={}){
  if(assetUnavailableStatus(asset.status)) return asset.status||'Unavailable';
  const profile=asset.profile||{};
  const openDefect=(profile.defects||[]).find(d=>!statusMatches(d.status,['closed','resolved','complete']));
  if(openDefect) return openDefect.title||openDefect.notes||'Open defect';
  const serviceHold=(profile.services||[]).find(s=>assetUnavailableStatus(s.status)||assetUnavailableStatus(s.title));
  if(serviceHold) return serviceHold.title||serviceHold.status||'Service hold';
  return '';
}
function isAssetUnavailable(asset={}){
  return Boolean(assetUnavailableReason(asset));
}
function schedulableAssets(rows=[]){
  return rows.filter(a=>!isAssetUnavailable(a));
}
function statCard(label,value,sub='',tone=''){
  return `<article class="record miniStat ${tone}"><small>${safe(label)}</small><b>${safe(value)}</b><span>${safe(sub)}</span></article>`;
}
function scheduleIsToday(s){
  const today=isoDate(new Date());
  if(String(s.date||'').slice(0,10)===today)return true;
  const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date().getDay()];
  return String(s.day||'')===day;
}
function actionFor(actions=[],scheduleId,type,ref=''){
  return actions.find(a=>String(a.schedule_id||'')===String(scheduleId)&&String(a.workflow_type||'')===type&&(!ref||String(a.asset_code||a.staff_code||'')===String(ref)));
}
function scheduleLiveState(s,actions=[]){
  const assets=s.assets||[];
  const prestarts=assets.filter(code=>actionFor(actions,s.id,'Pre-start',code));
  const commenced=actionFor(actions,s.id,'On Site Commencement');
  const completed=actionFor(actions,s.id,'Work Complete')||statusMatches(s.status,['complete','completed']);
  const overdue=scheduleIsToday(s)&&new Date().getHours()>=10&&assets.length>prestarts.length;
  return {assetsRequired:assets.length,prestartsDone:prestarts.length,commenced,completed,overdue};
}
function jobById(rows=[],id){return rows.find(j=>String(j.id)===String(id))||{}}
function assetByAnyCode(rows=[],code){return rows.find(a=>String(a.code||a.asset_code)===String(code))||{}}
function staffByAnyCode(rows=[],code){return rows.find(s=>String(s.short_name||s.code||s.id)===String(code))||{}}
function scheduleSnapshot({cols=[0],equipment=[],schedules=[]}={}){
  const filter=localStorage.getItem('amtek_schedule_site_filter')||'All Sites';
  const staffSet=new Set(), assetSet=new Set(), crewSet=new Set(), siteSet=new Set();
  const wantedDates=new Set(cols.map(dateForScheduleCol).filter(Boolean));
  schedules.filter(s=>{
    const date=scheduleDateKey(s);
    return (!wantedDates.size||wantedDates.has(date))&&(filter==='All Sites'||String(s.site||'')===filter);
  }).forEach(s=>{
    (s.staff||[]).forEach(x=>staffSet.add(String(x)));
    (s.assets||[]).forEach(x=>assetSet.add(String(x)));
    if(s.crew_id) crewSet.add(String(s.crew_id));
    if(s.site) siteSet.add(String(s.site));
  });
  const knownAssets=new Set(equipment.map(a=>a.code));
  return {
    staff:[...staffSet],
    assets:[...assetSet].filter(code=>!knownAssets.size||knownAssets.has(code)),
    crews:[...crewSet],
    sites:[...siteSet]
  };
}
function dashboardMetrics({jobs=[],staff=[],assets=[],schedules=[],crews=[],tasks=[]}){
  const totalStaff=staff.length;
  const activeStaff=staff.filter(s=>!statusMatches(s.status,['inactive','terminated']));
  const unavailableStaff=staff.filter(s=>statusMatches(s.status,['sick','leave','no show','unavailable','inactive']));
  const totalAssets=assets.length;
  const offlineAssets=assets.filter(isAssetUnavailable);
  const today=scheduleSnapshot({cols:[0],equipment:assets,schedules});
  const view=scheduleSnapshot({cols:visibleScheduleDays().map(d=>d.col),equipment:assets,schedules});
  const activeJobs=jobs.filter(j=>statusMatches(j.status,['active','in progress','progress']));
  const onHoldJobs=jobs.filter(j=>statusMatches(j.status,['hold','on hold']));
  const availableStaff=Math.max(0,activeStaff.length-today.staff.length-unavailableStaff.length);
  const availableAssets=Math.max(0,totalAssets-view.assets.length-offlineAssets.length);
  const overdueTasks=tasks.filter(t=>statusMatches(t.status,['overdue','delayed'])||statusMatches(t.due_status,['overdue','delayed']));
  const activeCrews=crews.filter(c=>!statusMatches(c.status,['standby','inactive']));
  const standbyCrews=crews.filter(c=>statusMatches(c.status,['standby']));
  return {activeJobs:activeJobs.length,onHoldJobs:onHoldJobs.length,totalStaff,onSiteStaff:today.staff.length,availableStaff,totalAssets,assetsInUse:view.assets.length,availableAssets,sitesToday:today.sites.length,locationsToday:today.sites.length,overdueTasks:overdueTasks.length,activeCrews:activeCrews.length,standbyCrews:standbyCrews.length,notScheduledStaff:availableStaff};
}
function jobLookup(jobs=[]){
  return Object.fromEntries(jobs.map(j=>[String(j.id),j]));
}
async function dashboard(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading dashboard...</div>';
  const [d,ex,equipment,actions]=await Promise.all([api('dashboard/board'),api('dashboard/exceptions'),getEquipment(),api('actions')]);
  const jobs=d.jobs||[], staff=d.staff||[], assets=equipment.length?equipment:(d.assets||[]), schedules=d.schedules||[], crews=d.crews||[], tasks=d.tasks||[];
  refreshStaffDirectory(staff);
  crewDirectory=crews;
  const metrics=dashboardMetrics({jobs,staff,assets,schedules,crews,tasks});
  c.innerHTML=`<div class="dashboard">
    <section class="kpis">
      ${kpi('JOBS IN PROGRESS',metrics.activeJobs,'Active Jobs',metrics.onHoldJobs,'On Hold','briefcase','blue')}
      ${kpi('STAFF ON SITE',metrics.onSiteStaff,`of ${metrics.totalStaff}`,metrics.availableStaff,'Available','users','green')}
      ${kpi('ASSETS IN USE',metrics.assetsInUse,`of ${metrics.totalAssets}`,metrics.availableAssets,'Available','truck','orange')}
      ${kpi('SITES ACTIVE TODAY',metrics.sitesToday,`Across ${metrics.locationsToday} Locations`,'','','pin','purple')}
      ${kpi('OVERDUE / DELAYED',metrics.overdueTasks,'Tasks','','','risk','red')}
    </section>
    <section class="workArea">
      <div class="schedulePanel">
        <div class="panelHead">
          <h2>MASTER SCHEDULE - ${scheduleMode.toUpperCase()} VIEW</h2>
          <div class="scheduleTools"><button class="square" id="prevRange">&lt;</button><button class="square" id="nextRange">&gt;</button><button id="todayRange">Today</button><strong>${scheduleRangeLabel()}</strong><select id="scheduleSpan"><option>Today</option><option>1 Week</option><option>2 Weeks</option><option>4 Weeks</option></select><select id="siteFilter"><option>All Sites</option>${[...new Set([...sites.map(s=>s.name),...schedules.map(s=>s.site).filter(Boolean)])].map(s=>`<option>${safe(s)}</option>`).join('')}</select><button id="clearSchedule" class="dangerSoft">Clear schedule</button><button class="primary" id="newActivity">+ New Activity</button></div>
        </div>
        <div id="scheduleActivityHost"></div>
        ${assetStickerTray(equipment,crews)}
        ${scheduleGrid(equipment,schedules,jobs)}
      </div>
      <aside class="rightRail">
        ${liveTrackingPanel({schedules,jobs,actions,assets,staff})}
        ${alertsPanel({ex,staff,assets,tasks,jobs,schedules,actions})}
        ${resourcePanel(metrics)}
        ${weatherPanel()}
      </aside>
    </section>
    <section class="lower">
      ${crewsPanel(crews,staff)}
      ${assetsPanel(equipment,{schedules,jobs})}
    </section>
  </div>`;
  $('#newActivity').onclick=()=>showMainScheduleActivityForm({jobs,tasks,quotes:d.quotes||[],crews,staff,assets});
  $('#clearSchedule').onclick=async()=>{if(confirm('Clear all actual scheduled activities plus local plant, vehicles, crews, staff, PM and SS assignments?')){await Promise.all((liveScheduleRows||[]).map(s=>api('schedules/'+s.id,{method:'DELETE'}))); scheduleAssignments={}; writeLocalJson('amtek_schedule_roles',{}); localStorage.setItem('amtek_schedule_clean','1'); saveScheduleAssignments(); dashboard()}};
  $('#prevRange').onclick=()=>toast('Showing previous schedule range is queued for calendar data.');
  $('#nextRange').onclick=()=>toast('Showing next schedule range is queued for calendar data.');
  $('#todayRange').onclick=()=>{scheduleMode='Today'; localStorage.setItem('amtek_schedule_mode',scheduleMode); dashboard()};
  $('#scheduleSpan').value=scheduleMode;
  $('#scheduleSpan').onchange=e=>{scheduleMode=e.target.value; localStorage.setItem('amtek_schedule_mode',scheduleMode); dashboard()};
  $('#siteFilter').value=localStorage.getItem('amtek_schedule_site_filter')||'All Sites';
  $('#siteFilter').onchange=e=>{localStorage.setItem('amtek_schedule_site_filter',e.target.value); dashboard()};
  wireScheduleDnD();
  wireButtonFallbacks(c);
}
function visibleScheduleDays(){
  if(scheduleMode==='Today'){
    const today=isoDate(new Date());
    const allDates=[...rosterDates,...extraRosterDates];
    const ix=Math.max(0,allDates.indexOf(today));
    return [{label:scheduleHeaderLabel(today,ix),col:ix,date:today}];
  }
  if(scheduleMode==='1 Week') return days.slice(0,5).map((label,col)=>({label,col,date:dateForScheduleCol(col)}));
  if(scheduleMode==='4 Weeks') return [...days,...extraDays].map((label,col)=>({label,col,date:dateForScheduleCol(col)}));
  return days.map((label,col)=>({label,col,date:dateForScheduleCol(col)}));
}
function dateForScheduleCol(col){
  if(rosterDates[col])return rosterDates[col];
  if(extraRosterDates[col-10])return extraRosterDates[col-10];
  return isoDate(addDays(scheduleAnchorDate,col));
}
function scheduleRangeLabel(){
  const fmt=d=>localDateFromIso(d).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'});
  if(scheduleMode==='Today') return fmt(isoDate(new Date()));
  if(scheduleMode==='1 Week') return `${fmt(rosterDates[0])} - ${fmt(rosterDates[4])}`;
  if(scheduleMode==='4 Weeks') return `${fmt(rosterDates[0])} - ${fmt(extraRosterDates[9])}`;
  return `${fmt(rosterDates[0])} - ${fmt(rosterDates[9])}`;
}
function showMainScheduleActivityForm({jobs=[],tasks=[],quotes=[],crews=[],staff=[],assets=[]}={}){
  const host=$('#scheduleActivityHost');
  if(!host)return;
  const selectedJobId=localStorage.getItem('amtek_selected_job')||jobs[0]?.id||'';
  const job=jobs.find(j=>String(j.id)===String(selectedJobId))||jobs[0]||{};
  const jobTasks=tasks.filter(t=>relatedToJob(t,job));
  const quote=quotes.find(q=>relatedToJob(q,job))||null;
  const options=jobActivityOptions(job,jobTasks,[],quote);
  const daysForPicker=visibleScheduleDays();
  const selectedDate=daysForPicker[0]?.date||rosterDates[0]||isoDate(new Date());
  host.innerHTML=`<div class="scheduleQuickAdd">
    <div class="railHead"><h3>Add activity to actual schedule</h3><button id="closeScheduleQuickAdd">Close</button></div>
    <div class="scheduleQuickGrid">
      <label>Job / site<select id="mainActivityJob">${jobs.map(j=>`<option value="${safe(j.id)}" ${String(j.id)===String(job.id)?'selected':''}>${safe(j.job_number||j.id)} - ${safe(j.site||'')}</option>`).join('')}</select></label>
      <label>Activity<select id="mainActivitySelect">${options.map(o=>`<option value="${safe(o.value)}" data-label="${safe(o.label)}">${safe(o.label)}${o.meta?` - ${safe(o.meta)}`:''}</option>`).join('')||'<option value="">No quote/task items yet</option>'}</select></label>
      <label>Custom / note<input id="mainActivityCustom" placeholder="Optional custom activity"></label>
      <label>Status<select id="mainActivityStatus"><option>Planned</option><option>Confirmed</option><option>In Progress</option><option>Completed</option></select></label>
      <label>Crew<select id="mainActivityCrew"><option value="">No crew</option>${crewOptions(crews)}</select></label>
      <label>Plant / vehicle<select id="mainActivityAsset"><option value="">No asset</option>${assetOptions(schedulableAssets(assets))}</select></label>
      <label>Staff<select id="mainActivityStaff"><option value="">No individual staff</option>${staffOptions(staff)}</select></label>
      <label>PM<select id="mainActivityPm"><option value="">No PM</option>${staffOptions(staff)}</select></label>
      <label>SS<select id="mainActivitySs"><option value="">No SS</option>${staffOptions(staff)}</select></label>
    </div>
    <div class="scheduleDatePicker" id="mainActivityDates">${daysForPicker.map((d,i)=>`<button class="${i===0?'active':''}" data-main-date="${safe(d.date)}"><b>${safe(d.label.split('|')[0])}</b><small>${safe(d.date)}</small></button>`).join('')}</div>
    <input id="mainActivityDate" type="date" value="${safe(selectedDate)}">
    <div class="actions"><button id="addMainScheduleActivity" class="primary">Add activity</button><button id="cancelMainScheduleActivity">Cancel</button></div>
  </div>`;
  function redrawForJob(jobId){
    localStorage.setItem('amtek_selected_job',jobId);
    showMainScheduleActivityForm({jobs,tasks,quotes,crews,staff,assets});
  }
  $('#mainActivityJob').onchange=e=>redrawForJob(e.target.value);
  document.querySelectorAll('[data-main-date]').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('[data-main-date]').forEach(x=>x.classList.toggle('active',x===btn)); $('#mainActivityDate').value=btn.dataset.mainDate;});
  $('#closeScheduleQuickAdd').onclick=()=>host.innerHTML='';
  $('#cancelMainScheduleActivity').onclick=()=>host.innerHTML='';
  $('#addMainScheduleActivity').onclick=async()=>{
    const activeJob=jobs.find(j=>String(j.id)===String($('#mainActivityJob').value))||job;
    const selectedOption=$('#mainActivitySelect')?.selectedOptions?.[0];
    const task=$('#mainActivityCustom').value.trim()||selectedOption?.dataset.label||activeJob.current_phase||'Scheduled activity';
    const crew=crews.find(c=>String(c.id)===String($('#mainActivityCrew').value));
    const staffCode=$('#mainActivityStaff').value;
    const staffList=[...new Set([...(crew?.members||[]),...(staffCode?[staffCode]:[])])];
    const assetCode=$('#mainActivityAsset').value;
    const date=$('#mainActivityDate').value||selectedDate;
    await api('schedules',{method:'POST',body:JSON.stringify({job_id:activeJob.id,job_number:activeJob.job_number,site:activeJob.site,client:activeJob.client,task,activity_source:$('#mainActivitySelect').value,date,day:dayLabelForDate(date),status:$('#mainActivityStatus').value,staff:staffList,assets:assetCode?[assetCode]:[],crew_id:crew?.id||'',crew_name:crew?.name||'',pm:$('#mainActivityPm').value,ss:$('#mainActivitySs').value,created_at:new Date().toISOString()})});
    const activeJobTasks=tasks.filter(t=>relatedToJob(t,activeJob));
    if(!activeJobTasks.some(t=>String(t.name||t.title||t.task).toLowerCase()===task.toLowerCase())) await api('tasks',{method:'POST',body:JSON.stringify({job_id:activeJob.id,phase:activeJob.current_phase||'Scheduled works',name:task,status:$('#mainActivityStatus').value,source:'main-schedule'})});
    localStorage.setItem('amtek_schedule_site_filter',activeJob.site||'All Sites');
    toast('Activity added to the actual main schedule.');
    dashboard();
  };
}
function kpi(label,value,sub,extra,extraLabel,ic,tone){
  const iconSvg=ic==='pin'?'<svg class="kpiIcon" viewBox="0 0 24 24"><path d="M12 22s7-7 7-13a7 7 0 0 0-14 0c0 6 7 13 7 13zM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/></svg>':icon(ic).replace('class="ico"','class="kpiIcon"');
  return `<article class="kpi ${tone}"><div><h3>${label}</h3><div class="kpiNums"><b>${value}</b>${extra?`<span>${extra}</span>`:''}</div><p>${sub}${extraLabel?` <small>${extraLabel}</small>`:''}</p></div><div class="kpiBadge">${iconSvg}</div></article>`;
}
function assetStickerTray(equipment,crews=[]){
  const available=schedulableAssets(equipment);
  const trayAssets=[...available.filter(a=>a.type==='Plant'), ...available.filter(a=>a.type!=='Plant')];
  const blocked=Math.max(0,equipment.length-trayAssets.length);
  return `<div class="assetTray"><div><b>Resource stickers</b><span>Drag available plant, crews or staff onto schedule cards${blocked?` - ${blocked} unavailable asset${blocked===1?'':'s'} hidden`:''}</span></div><div class="resourceTrayScroll"><div class="assetStickerList">${trayAssets.map(a=>`<button class="assetSticker" draggable="true" data-drag-type="asset" data-drag-code="${a.code}" title="${a.code} - ${a.name}"><img src="${a.image}" alt=""><span>${a.code}</span></button>`).join('')}</div><div class="crewStickerList">${crews.map(c=>`<button class="crewSticker" draggable="true" data-drag-type="crew" data-drag-code="${c.id}" title="${safe(c.name)}"><span>${safe(c.name)}</span><small>${(c.members||[]).join(', ')}</small></button>`).join('')}</div><div class="staffStickerList">${staffDirectory.map(s=>`<button class="staffSticker ${tradeKey(s.trade)}" draggable="true" data-drag-type="staff" data-drag-code="${s.code}" title="${s.name} - ${s.role}"><span>${s.code}</span><small>${s.trade}</small></button>`).join('')}</div></div></div>`;
}
function scheduleGrid(equipment,schedules=[],jobs=[]){
  const filter=localStorage.getItem('amtek_schedule_site_filter')||'All Sites';
  const viewDays=visibleScheduleDays();
  const viewDates=new Set(viewDays.map(d=>d.date));
  const actuals=schedules.filter(s=>viewDates.has(scheduleDateKey(s))&&(filter==='All Sites'||String(s.site||'')===filter));
  liveScheduleRows=actuals;
  const jobsById=jobLookup(jobs);
  const actualSites=[...new Map(actuals.map(s=>[String(s.job_id||s.site),{name:s.site||jobLabel(jobsById[s.job_id]),type:jobsById[s.job_id]?.current_phase||s.status||'Scheduled works',job:jobsById[s.job_id]?.job_number||s.job_number||s.job_id||'',color:'#2f80ed',key:String(s.job_id||s.site)}])).values()];
  const visibleSites=actualSites.length?actualSites:(filter==='All Sites'?sites:sites.filter(s=>s.name===filter));
  return `<div class="scheduleGrid" style="--days:${viewDays.length}">
    <div class="gridLabel">SITE / JOB</div>${viewDays.map(d=>{const bits=d.label.split('|'); return `<div class="day ${d.col===0?'today':''}"><b>${bits[0]}</b>${bits[1]?`<small>${bits[1]}</small>`:''}<button class="clearDay" data-clear-day="${d.col}" title="Clear this day">Clear</button></div>`}).join('')}
    ${visibleSites.map((site,rowIx)=>{const row=Math.max(0,sites.findIndex(s=>s.name===site.name)); return `<div class="site" style="--site:${site.color||sites[rowIx%sites.length]?.color||'#2f80ed'}"><b>${safe(site.name)}</b><span>${safe(site.type)}</span><small>${safe(site.job)}</small></div>${viewDays.map(d=>{const rows=actuals.filter(s=>(String(s.job_id||s.site)===String(site.key||site.name))&&scheduleDateKey(s)===d.date); const fallbackTask=scheduleRows[row]?.[d.col%scheduleRows[row]?.length]; return `<div class="slot">${rows.length?rows.map(s=>workCard(s.task||s.activity||'Scheduled works',rowIx,d.col,equipment,s)).join(''):(actuals.length?'':(fallbackTask?workCard(fallbackTask,row,d.col,equipment):''))}</div>`}).join('')}`}).join('')}
  </div>`;
}
function workCard(task,row,col,equipment,record=null){
  const pal=palettes[row%palettes.length], slot=record?`sch:${record.id}`:`${row}-${col}`, resources=record?{assets:[...new Set(record.assets||[])],staff:[...new Set(record.staff||[])],crews:record.crew_id?[record.crew_id]:[]} : slotResource(slot,row,col);
  const roles=record?{pm:record.pm||'',ss:record.ss||''}:scheduleRoleStore()[slot]||{};
  const assetImgs=resources.assets.map(code=>equipment.find(a=>a.code===code)).filter(Boolean);
  const assetClashes=record?resources.assets.filter(code=>hasActualResourceClash('asset',code,record)):resources.assets.filter(code=>hasResourceClash('asset',code,col,slot));
  const staffClashes=record?resources.staff.filter(code=>hasActualResourceClash('staff',code,record)):resources.staff.filter(code=>hasResourceClash('staff',code,col,slot));
  const hasClash=assetClashes.length||staffClashes.length;
  const taskItems=String(task||'Scheduled works').split(/\s*;\s*|\n+/).map(x=>x.trim()).filter(Boolean);
  const cardLabel=record?.status||'Activity';
  return `<div class="workCard ${hasClash?'hasClash':''}" role="button" tabindex="0" style="--bg:${pal[0]};--line:${pal[1]};--ink:${pal[2]}" data-task="${safe(task)}" data-slot="${slot}" data-col="${col}" ${record?`data-schedule-id="${safe(record.id)}"`:''}>
    <strong class="activityLabel">${safe(cardLabel)}</strong>
    <div class="taskListWindow"><b>Tasks</b>${taskItems.map(item=>`<span>${safe(item)}</span>`).join('')}</div>
    <div class="scheduleAssets">${assetImgs.map(a=>`<span class="${assetClashes.includes(a.code)?'clash':''}"><img src="${a.image}" alt="${a.code}"><em>${a.code}</em><button data-remove-resource="asset" data-remove-code="${a.code}" title="Remove ${a.code}">x</button></span>`).join('')}</div>
    <div class="crewBadges">${resources.crews.map(id=>{const crew=crewDirectory.find(c=>String(c.id)===String(id)); return crew?`<span>${safe(crew.name)}<button data-remove-resource="crew" data-remove-code="${id}" title="Remove crew">x</button></span>`:''}).join('')}</div>
    <div class="chips">${resources.staff.map(code=>{const person=staffByCode(code); return `<span class="${tradeKey(person?.trade)} ${staffClashes.includes(code)?'clash':''}" title="${person?.name||code}">${code}<button data-remove-resource="staff" data-remove-code="${code}" title="Remove ${code}">x</button></span>`}).join('')}</div>
    <div class="scheduleRoles">
      <label>PM<select data-role-slot="${slot}" data-role-field="pm" ${record?`data-role-schedule-id="${safe(record.id)}"`:''}>${scheduleRoleOptions(roles.pm,'pm')}</select></label>
      <label>SS<select data-role-slot="${slot}" data-role-field="ss" ${record?`data-role-schedule-id="${safe(record.id)}"`:''}>${scheduleRoleOptions(roles.ss,'ss')}</select></label>
    </div>
    <div class="cardTools"><button data-clear-card="assets">Clear plant</button><button data-clear-card="all">Clear card</button></div>
    ${hasClash?`<small class="clashNote">Clash</small>`:''}
  </div>`;
}
function hasActualResourceClash(type,code,record){
  const date=scheduleDateKey(record);
  return (liveScheduleRows||[]).filter(s=>String(s.id)!==String(record.id)&&scheduleDateKey(s)===date&&(type==='asset'?(s.assets||[]).includes(code):(s.staff||[]).includes(code))).length>0;
}
function hasResourceClash(type,code,col,currentSlot){
  let count=0;
  scheduleRows.forEach((row,rowIx)=>row.forEach((task,slotCol)=>{if(!task||slotCol!==col)return; const slot=`${rowIx}-${slotCol}`; const res=slotResource(slot,rowIx,slotCol); if((type==='asset'?res.assets:res.staff).includes(code)) count++;}));
  return count>1;
}
function wireScheduleDnD(){
  document.querySelectorAll('[data-drag-code]').forEach(btn=>{
    btn.ondragstart=e=>{e.dataTransfer.setData('application/json',JSON.stringify({type:btn.dataset.dragType,code:btn.dataset.dragCode})); e.dataTransfer.effectAllowed='copy'};
    btn.onclick=()=>{selectedResource={type:btn.dataset.dragType,code:btn.dataset.dragCode}; document.querySelectorAll('.assetSticker,.staffSticker,.crewSticker').forEach(x=>x.classList.toggle('selected',x===btn))};
  });
  document.querySelectorAll('[data-clear-day]').forEach(btn=>btn.onclick=e=>{e.stopPropagation(); clearScheduleDay(Number(btn.dataset.clearDay))});
  document.querySelectorAll('[data-role-field]').forEach(sel=>sel.onchange=async e=>{e.stopPropagation(); if(sel.dataset.roleScheduleId){await api('schedules/'+sel.dataset.roleScheduleId,{method:'PUT',body:JSON.stringify({[sel.dataset.roleField]:sel.value})}); toast(`${sel.dataset.roleField.toUpperCase()} assigned to actual schedule.`); dashboard(); return;} saveScheduleRole(sel.dataset.roleSlot,sel.dataset.roleField,sel.value); toast(`${sel.dataset.roleField.toUpperCase()} assigned.`)});
  document.querySelectorAll('[data-dash-go]').forEach(btn=>btn.onclick=e=>{e.stopPropagation(); go(btn.dataset.dashGo)});
  document.querySelectorAll('.workCard').forEach(card=>{
    card.ondragover=e=>{e.preventDefault(); card.classList.add('dropReady')};
    card.ondragleave=()=>card.classList.remove('dropReady');
    card.ondrop=e=>{e.preventDefault(); card.classList.remove('dropReady'); try{assignResourceToCard(card,JSON.parse(e.dataTransfer.getData('application/json')))}catch{}};
    card.onclick=()=>{if(selectedResource) assignResourceToCard(card,selectedResource)};
  });
  document.querySelectorAll('[data-remove-resource]').forEach(btn=>btn.onclick=e=>{e.stopPropagation(); removeResourceFromCard(btn.closest('.workCard'),btn.dataset.removeResource,btn.dataset.removeCode)});
  document.querySelectorAll('[data-clear-card]').forEach(btn=>btn.onclick=e=>{e.stopPropagation(); clearScheduleCard(btn.closest('.workCard'),btn.dataset.clearCard)});
}
async function assignResourceToCard(card,resource){
  if(!resource?.code||!['asset','staff','crew'].includes(resource.type))return;
  if(card.dataset.scheduleId){
    const current=liveScheduleRows.find(s=>String(s.id)===String(card.dataset.scheduleId));
    if(!current)return;
    const patch={};
    if(resource.type==='crew'){
      const crew=crewDirectory.find(c=>String(c.id)===String(resource.code));
      patch.crew_id=resource.code;
      patch.crew_name=crew?.name||'';
      patch.staff=[...new Set([...(current.staff||[]),...(crew?.members||[])])];
    }else{
      const key=resource.type==='asset'?'assets':'staff';
      patch[key]=[...new Set([...(current[key]||[]),resource.code])];
    }
    await api('schedules/'+current.id,{method:'PUT',body:JSON.stringify(patch)});
    dashboard();
    return;
  }
  const slot=card.dataset.slot;
  const row=Number(slot.split('-')[0]), col=Number(card.dataset.col);
  const current=slotResource(slot,row,col);
  if(resource.type==='crew'){
    const crew=crewDirectory.find(c=>String(c.id)===String(resource.code));
    current.crews=[...new Set([...(current.crews||[]),resource.code])];
    current.staff=[...new Set([...(current.staff||[]),...(crew?.members||[])])];
  }else{
    const key=resource.type==='asset'?'assets':'staff';
    current[key]=[...new Set([...current[key],resource.code])];
  }
  scheduleAssignments[slot]=current;
  localStorage.setItem('amtek_schedule_clean','1');
  saveScheduleAssignments();
  dashboard();
}
async function clearScheduleDay(col){
  const date=dateForScheduleCol(col);
  await Promise.all((liveScheduleRows||[]).filter(s=>scheduleDateKey(s)===date).map(s=>api('schedules/'+s.id,{method:'DELETE'})));
  Object.keys(scheduleAssignments).forEach(slot=>{if(Number(slot.split('-')[1])===col) scheduleAssignments[slot]={assets:[],staff:[],crews:[]}});
  const roles=scheduleRoleStore();
  Object.keys(roles).forEach(slot=>{if(Number(slot.split('-')[1])===col) delete roles[slot]});
  writeLocalJson('amtek_schedule_roles',roles);
  saveScheduleAssignments();
  dashboard();
}
async function clearScheduleCard(card,mode='all'){
  if(card?.dataset.scheduleId){
    if(mode==='assets') await api('schedules/'+card.dataset.scheduleId,{method:'PUT',body:JSON.stringify({assets:[]})});
    else await api('schedules/'+card.dataset.scheduleId,{method:'DELETE'});
    dashboard();
    return;
  }
  const slot=card?.dataset.slot; if(!slot)return;
  const row=Number(slot.split('-')[0]), col=Number(card.dataset.col);
  const current=slotResource(slot,row,col);
  if(mode==='assets') current.assets=[];
  else{
    scheduleAssignments[slot]={assets:[],staff:[],crews:[]};
    const roles=scheduleRoleStore();
    delete roles[slot];
    writeLocalJson('amtek_schedule_roles',roles);
  }
  if(mode==='assets') scheduleAssignments[slot]=current;
  saveScheduleAssignments();
  dashboard();
}
async function removeResourceFromCard(card,type,code){
  if(card?.dataset.scheduleId){
    const current=liveScheduleRows.find(s=>String(s.id)===String(card.dataset.scheduleId));
    if(!current)return;
    const patch={};
    if(type==='crew'){
      const crew=crewDirectory.find(c=>String(c.id)===String(code));
      patch.crew_id=''; patch.crew_name='';
      patch.staff=(current.staff||[]).filter(x=>!(crew?.members||[]).map(String).includes(String(x)));
    }else{
      const key=type==='asset'?'assets':'staff';
      patch[key]=(current[key]||[]).filter(x=>String(x)!==String(code));
    }
    await api('schedules/'+current.id,{method:'PUT',body:JSON.stringify(patch)});
    dashboard();
    return;
  }
  const slot=card?.dataset.slot; if(!slot)return;
  const row=Number(slot.split('-')[0]), col=Number(card.dataset.col);
  const current=slotResource(slot,row,col);
  const key=type==='asset'?'assets':type==='crew'?'crews':'staff';
  current[key]=(current[key]||[]).filter(x=>String(x)!==String(code));
  if(type==='crew'){
    const crew=crewDirectory.find(c=>String(c.id)===String(code));
    (crew?.members||[]).forEach(member=>{current.staff=current.staff.filter(x=>String(x)!==String(member))});
  }
  scheduleAssignments[slot]=current;
  saveScheduleAssignments();
  dashboard();
}
function staffNameFor(code){
  const person=staffByCode(code);
  return person?.name||code;
}
function jobLabel(job){return [job?.job_number,job?.site].filter(Boolean).join(' - ')||'Job pending'}
function alertRows(rows,empty){
  return rows.length?rows.slice(0,3).map(r=>`<p><b>${safe(r.title)}</b><span>${safe(r.side||'')}</span>${r.note?`<small>${safe(r.note)}</small>`:''}</p>`).join(''):`<div class="emptySmall">${safe(empty)}</div>`;
}
function liveTrackingPanel({schedules=[],jobs=[],actions=[],assets=[],staff=[]}={}){
  const todayRows=schedules.filter(scheduleIsToday);
  const states=todayRows.map(s=>({s,state:scheduleLiveState(s,actions),job:jobById(jobs,s.job_id)}));
  const onsite=states.filter(x=>x.state.commenced).length;
  const completed=states.filter(x=>x.state.completed).length;
  const prestartsDone=states.reduce((n,x)=>n+x.state.prestartsDone,0);
  const prestartsRequired=states.reduce((n,x)=>n+x.state.assetsRequired,0);
  const overdue=states.filter(x=>x.state.overdue);
  return `<section class="railCard livePanel"><div class="railHead"><h3>LIVE TRACKING</h3><button data-dash-go="client-updates">Run sheets</button></div>
    <div class="resourceGrid"><div><small>Works</small><b>${todayRows.length}</b><strong>${onsite}</strong><span>Today</span><span>On site</span></div><div><small>Pre-starts</small><b>${prestartsDone}</b><strong>${prestartsRequired}</strong><span>Done</span><span>Required</span></div><div><small>Complete</small><b>${completed}</b><strong>${overdue.length}</strong><span>Tasks</span><span>Alerts</span></div></div>
    ${overdue.length?`<div class="alertGroup red"><h4>${icon('risk')} PRE-START MISSED AFTER 10:00 (${overdue.length})</h4>${alertRows(overdue.map(x=>({title:x.s.site||x.job.site||x.s.task,side:x.s.day||x.s.date,note:`${x.state.prestartsDone}/${x.state.assetsRequired} plant pre-starts done`})),'')}</div>`:'<div class="emptySmall">No live pre-start exceptions.</div>'}
  </section>`;
}
function alertsPanel({ex=[],staff=[],assets=[],tasks=[],jobs=[],schedules=[],actions=[]}={}){
  const jobsById=jobLookup(jobs);
  const staffAbsent=staff.filter(s=>statusMatches(s.status,['sick','leave','no show','unavailable'])).map(s=>({title:s.full_name||s.name||s.short_name,side:s.trade||s.role,note:s.status}));
  const assetOffline=assets.filter(isAssetUnavailable).map(a=>({title:`${a.code||a.asset_code} - ${a.name||a.display_name}`,side:a.site||a.location||'Depot',note:assetUnavailableReason(a)||a.status}));
  const licenceAlerts=staff.flatMap(s=>(s.tickets||[]).filter(t=>t.expiry).map(t=>({title:s.full_name||s.name,side:`Expires ${t.expiry}`,note:t.name||t.title||'Ticket / licence'})));
  const taskAlerts=tasks.filter(t=>statusMatches(t.status,['overdue','delayed'])||statusMatches(t.due_status,['overdue','delayed'])).map(t=>({title:`${jobLabel(jobsById[t.job_id])}`,side:t.due_date||t.status,note:t.name||t.task||t.phase||'Task'}));
  const bookingAlerts=ex.filter(e=>/double booked|clash/i.test(e.message||'')).map(e=>({title:e.message,side:'Schedule',note:'Resource clash'}));
  const scheduleIssues=schedules.filter(s=>statusMatches(s.status,['blocked','delayed','overdue'])).map(s=>({title:s.site||jobLabel(jobsById[s.job_id]),side:s.status,note:s.task||s.day||''}));
  const prestartAlerts=schedules.filter(s=>scheduleLiveState(s,actions).overdue).map(s=>{const state=scheduleLiveState(s,actions); return {title:s.site||jobLabel(jobsById[s.job_id]),side:'After 10:00',note:`Plant pre-start incomplete ${state.prestartsDone}/${state.assetsRequired}`};});
  return `<section class="railCard alertsPanel"><div class="railHead"><h3>EXCEPTIONS & ALERTS</h3><button data-dash-go="alerts">View all</button></div>
    <div class="alertGroup red"><h4>${icon('risk')} STAFF ABSENT (${staffAbsent.length})</h4>${alertRows(staffAbsent,'No staff absences recorded.')}</div>
    <div class="alertGroup amber"><h4>${icon('truck')} ASSET OFFLINE (${assetOffline.length})</h4>${alertRows(assetOffline,'No offline assets recorded.')}</div>
    <div class="alertGroup gold"><h4>${icon('permit')} LICENCES EXPIRING (${licenceAlerts.length})</h4>${alertRows(licenceAlerts,'No ticket expiries entered yet.')}</div>
    <div class="alertGroup red"><h4>${icon('risk')} TASKS OVERDUE / DELAYED (${taskAlerts.length+scheduleIssues.length})</h4>${alertRows([...taskAlerts,...scheduleIssues],'No delayed tasks recorded.')}</div>
    <div class="alertGroup red"><h4>${icon('truck')} PRE-START OVERDUE (${prestartAlerts.length})</h4>${alertRows(prestartAlerts,'No missed pre-starts after 10:00.')}</div>
    ${bookingAlerts.length?`<div class="alertGroup amber"><h4>${icon('crew')} RESOURCE CLASHES (${bookingAlerts.length})</h4>${alertRows(bookingAlerts,'')}</div>`:''}
  </section>`;
}
function resourcePanel(metrics){
  return `<section class="railCard resource"><div class="railHead"><h3>RESOURCE AT A GLANCE</h3><button data-dash-go="staff">View all</button></div>
    <div class="resourceGrid"><div><small>Staff</small><b>${metrics.totalStaff}</b><strong>${metrics.notScheduledStaff}</strong><span>Total</span><span>Available</span></div><div><small>Assets</small><b>${metrics.totalAssets}</b><strong>${metrics.availableAssets}</strong><span>Total</span><span>Available</span></div><div><small>Crews</small><b>${metrics.activeCrews}</b><strong>${metrics.standbyCrews}</strong><span>Active</span><span>Standby</span></div></div>
  </section>`;
}
function weatherPanel(){
  const rows=['Melbourne|20','Laverton|19','Geelong|18','Frankston|19'];
  return `<section class="railCard weather"><h3>WEATHER & SITES</h3><small>Melbourne Metro & Greater Geelong</small><div class="weatherMain"><span class="sun big"></span><b>20&deg;C</b><p>Mostly sunny</p><em>Min 13&deg;<br>Max 22&deg;</em></div>${rows.map(r=>{const [s,t]=r.split('|'); return `<div class="weatherRow"><span>${s}</span><b>${t}&deg;</b><span class="sun tiny"></span></div>`}).join('')}</section>`;
}
function crewsPanel(crews=[],staff=[]){
  refreshStaffDirectory(staff);
  const rows=crews.filter(c=>!statusMatches(c.status,['inactive']));
  return `<section class="panel crews"><div class="railHead"><h3>TODAY'S CREWS</h3><button onclick="active='crews';render()">View all</button></div>${rows.length?rows.slice(0,5).map((r,i)=>`<div class="crewRow"><i></i><div><b>${safe(r.name||'Crew')}</b><small>${safe(r.site||r.period||r.type||'Ready for scheduling')}</small></div><div class="faces">${(r.members||[]).slice(0,4).map(code=>`<span title="${safe(staffNameFor(code))}">${safe(code)}</span>`).join('')}${(r.members||[]).length>4?`<em>${(r.members||[]).length-4}</em>`:''}</div></div>`).join(''):'<div class="emptySmall">No crews have been created yet.</div>'}</section>`;
}
function assetsPanel(equipment,{schedules=[],jobs=[]}={}){
  const shown=equipment.filter(isAssetUnavailable).slice(0,6);
  return `<section class="panel assetsToday"><div class="railHead"><h3>ASSETS OUT OF SERVICE</h3><button onclick="active='assets';render()">View all</button></div><div class="assetTiles">${shown.length?shown.map((a,i)=>assetTile(a,i,true)).join(''):'<div class="emptySmall">No plant, vehicles or trailers are currently out of service.</div>'}</div></section>`;
}

function assetTile(a,i,compact=false){
  const reason=assetUnavailableReason(a);
  return `<article class="realAssetTile" data-asset-open="${a.code}"><div class="assetPic"><img src="${a.image}" alt="${safe(a.name)}"></div><h4>${safe(a.code)} <i class="${assetStatusClass(a)}" title="${safe(reason||a.status||'Available')}"></i></h4><p>${safe(a.name)}</p><small>${safe(compact?(reason||a.site||a.location||a.type):a.type)}</small></article>`;
}
function assetStatusClass(a={}){
  const state=`${a.status||''} ${assetUnavailableReason(a)||''} ${a.site||''}`.toLowerCase();
  if(/out of service|offline|retired|defect|repair|unavailable|critical/.test(state))return 'danger';
  if(/service|maintenance|hold|allocated|in use|deployed|site/.test(state))return 'warn';
  return 'online';
}
async function assetLibraryPage(){
  const c=$('#content'), equipment=await getEquipment();
  const current=selectedAssetCode ? equipment.find(a=>a.code===selectedAssetCode) : null;
  c.innerHTML=`<div class="assetPage">
    <div class="pageHead">${pageTitle('Assets')}<div><button id="newAsset">+ Add Asset</button><select id="assetFilter"><option>All assets</option><option>Available / schedulable</option><option>Unavailable / defects</option><option>Plant</option><option>Heavy Commercial Vehicle</option><option>Light Commercial Vehicle</option><option>Trailer</option></select></div></div>
    <div id="assetForm"></div>
    <div class="assetLibraryLayout">
      <section class="assetLibrary"><div id="assetCards" class="assetCards"></div></section>
      <aside id="assetDetail" class="assetDetail">${current?assetQuickHtml(current):'<div class="empty">Select an asset to open scheduling options and its detailed profile.</div>'}</aside>
    </div>
  </div>`;
  function renderCards(filter='All assets'){
    const rows=filter==='All assets'?equipment:filter==='Available / schedulable'?schedulableAssets(equipment):filter==='Unavailable / defects'?equipment.filter(isAssetUnavailable):equipment.filter(a=>a.type===filter);
    $('#assetCards').innerHTML=rows.map((a,i)=>assetTile(a,i)).join('');
    document.querySelectorAll('[data-asset-open]').forEach(card=>card.onclick=()=>showAssetDetail(card.dataset.assetOpen));
  }
  $('#assetFilter').onchange=e=>renderCards(e.target.value);
  $('#newAsset').onclick=()=>assetForm();
  renderCards();
  wireButtonFallbacks(c);
}
function defaultAssetProfile(a){
  return {
    photos:[{title:'Profile photo',date:new Date().toISOString().slice(0,10),url:a.image||'',notes:'Primary asset image loaded.'}],
    audits:[{title:'Pre-start checklist',date:new Date().toISOString().slice(0,10),status:'Current',notes:'Daily pre-start and inspection records attach here.'}],
    services:[{title:'Service status',date:new Date().toISOString().slice(0,10),status:a.service||'Pending entry',notes:'Repairs, defects and scheduled service records.'}],
    rego:[{title:a.registration||a.code,date:'',status:'Active',notes:'Registration, insurance and expiry details.'}],
    documents:a.documents?[{title:'Documents',date:'',url:'',notes:a.documents}]:[],
    defects:[]
  };
}
function assetProfileFor(a){
  return {...defaultAssetProfile(a),...(a.profile||{})};
}
function assetProfileRows(items=[],empty='No records entered yet.',section=selectedAssetTab){
  if(!items.length) return `<div class="emptySmall">${empty}</div>`;
  return `<div class="profileRows">${items.map((item,i)=>`<article><div><b>${safe(item.title||'Record')}</b><span>${safe([item.date,item.status].filter(Boolean).join(' / '))}</span><small>${safe(item.notes||item.url||'')}</small></div>${item.url?`<a href="${safe(item.url)}" target="_blank" rel="noreferrer">Open</a>`:''}<button class="dangerBtn miniBtn" onclick="deleteAssetProfileItem('${selectedAssetProfileCode}','${section}',${i})">Delete</button></article>`).join('')}</div>`;
}
function assetProfilePane(a,tab){
  const p=assetProfileFor(a);
  if(tab==='photos') return `<div class="profilePane"><div class="paneHead"><h4>Photos</h4><button onclick="addAssetProfileItem('${a.code}','photos')">+ Add photo</button></div>${assetProfileRows(p.photos,'No photos linked yet.','photos')}</div>`;
  if(tab==='audits') return `<div class="profilePane"><div class="paneHead"><h4>Audits / Inspections</h4><button onclick="addAssetProfileItem('${a.code}','audits')">+ Add audit</button></div>${assetProfileRows(p.audits,'No audits recorded yet.','audits')}</div>`;
  if(tab==='services') return `<div class="profilePane"><div class="paneHead"><h4>Services / Defects</h4><button onclick="addAssetProfileItem('${a.code}','services')">+ Add service</button><button onclick="addAssetProfileItem('${a.code}','defects')">+ Add defect</button></div>${assetProfileRows(p.services,'No service records entered yet.','services')}${assetProfileRows(p.defects,'No active defects recorded.','defects')}</div>`;
  if(tab==='rego') return `<div class="profilePane"><div class="paneHead"><h4>Rego / Insurance</h4><button onclick="addAssetProfileItem('${a.code}','rego')">+ Add rego item</button></div>${assetProfileRows(p.rego,'No rego records entered yet.','rego')}</div>`;
  if(tab==='documents') return `<div class="profilePane"><div class="paneHead"><h4>Documents</h4><button onclick="addAssetProfileItem('${a.code}','documents')">+ Add document</button></div>${assetProfileRows(p.documents,'No documents linked yet.','documents')}</div>`;
  return `<div class="profilePane"><dl><dt>Type</dt><dd>${safe(a.type)}</dd><dt>Current site</dt><dd>${safe(a.site||'Depot')}</dd><dt>Status</dt><dd>${safe(a.status||'Available')}</dd><dt>Registration / plant no.</dt><dd>${safe(a.registration||a.code)}</dd><dt>Service status</dt><dd>${safe(a.service||'Pre-start current. Next service pending entry.')}</dd><dt>Documents</dt><dd>${safe(a.documents||'Registration, insurance, service history and inspection sheets can be linked here.')}</dd></dl></div>`;
}
let selectedAssetTab='info';
function assetDetailHtml(a,tab='info'){
  selectedAssetProfileCode=a.code; selectedAssetTab=tab;
  const tabs=[['info','Information'],['photos','Photos'],['audits','Audits'],['services','Services'],['rego','Rego'],['documents','Documents']];
  return `<div class="assetDetailCard assetProfile"><img src="${a.image}" alt="${safe(a.name)}"><div class="assetDetailBody"><button class="closeDetail" onclick="selectedAssetProfileCode=null;showAssetDetail('${a.code}')">Back</button><h2>${safe(a.code)}</h2><h3>${safe(a.name)}</h3><div class="profileTabs">${tabs.map(([id,label])=>`<button class="${tab===id?'active':''}" onclick="showAssetProfile('${a.code}','${id}')">${label}</button>`).join('')}</div>${assetProfilePane(a,tab)}<div class="detailActions"><button class="primary" onclick="selectAssetForSchedule('${a.code}')">Use on schedule</button><button onclick="assetForm('${a.code}')">Edit asset</button></div></div></div>`;
}
function assetQuickHtml(a){
  return `<div class="assetDetailCard"><img src="${a.image}" alt="${a.name}"><div class="assetDetailBody"><button class="closeDetail" onclick="selectedAssetCode=null;active='assets';render()">Close</button><h2>${a.code}</h2><h3>${a.name}</h3><dl><dt>Type</dt><dd>${a.type}</dd><dt>Current site</dt><dd>${a.site||'Depot'}</dd><dt>Status</dt><dd>${a.status||'Available'}</dd></dl><div class="detailActions"><button class="primary" onclick="selectAssetForSchedule('${a.code}')">Use on schedule</button><button onclick="showAssetProfile('${a.code}')">Click for details</button></div></div></div>`;
}
function selectAssetForSchedule(code){
  selectedResource={type:'asset',code};
  go('dashboard');
  toast(`${code} selected. Click a schedule card to place it.`);
}
function showAssetDetail(code){
  selectedAssetCode=code;
  const asset=assetByCode(code);
  if(!asset)return;
  const host=$('#assetDetail');
  if(host) host.innerHTML=assetQuickHtml(asset);
}
function showAssetProfile(code,tab='info'){
  selectedAssetProfileCode=code;
  const asset=assetByCode(code);
  const host=$('#assetDetail');
  if(host&&asset) host.innerHTML=assetDetailHtml(asset,tab);
}
async function saveAssetToApi(asset){
  const saved=await api('assets/'+encodeURIComponent(asset.id||asset.code),{method:'PUT',body:JSON.stringify(asset)});
  equipmentCache=(equipmentCache||[]).map(a=>a.code===saved.asset_code?normaliseAssetForUi(saved):a);
  if(!equipmentCache.some(a=>a.code===saved.asset_code)) equipmentCache.unshift(normaliseAssetForUi(saved));
  return normaliseAssetForUi(saved);
}
async function addAssetProfileItem(code,section){
  const asset=assetByCode(code)||{code};
  const title=prompt(`Add ${section} title`);
  if(!title)return;
  const date=prompt('Date or expiry (YYYY-MM-DD, optional)','')||'';
  const status=prompt('Status (optional)','')||'';
  const url=prompt('Photo/document URL or file path (optional)','')||'';
  const notes=prompt('Notes (optional)','')||'';
  const profile=assetProfileFor(asset);
  profile[section]=profile[section]||[];
  profile[section].push({title,date,status,url,notes});
  await saveAssetToApi({...asset,profile});
  showAssetProfile(code,section==='defects'?'services':section);
}
async function deleteAssetProfileItem(code,section,index){
  if(!confirm('Delete this profile record?'))return;
  const asset=assetByCode(code);
  if(!asset)return;
  const profile=assetProfileFor(asset);
  if(Array.isArray(profile[section])) profile[section].splice(index,1);
  await saveAssetToApi({...asset,profile});
  showAssetProfile(code,section==='defects'?'services':section);
}
function assetForm(code=''){
  const asset=code?assetByCode(code):{};
  const host=$('#assetForm');
  if(!host)return;
  host.innerHTML=`<div class="form"><h3>${code?'Edit':'Add'} Asset</h3><div class="formGrid">
    <input id="assetCode" placeholder="Asset code" value="${asset.code||''}">
    <input id="assetName" placeholder="Display name" value="${asset.name||''}">
    <select id="assetType"><option>Plant</option><option>Heavy Commercial Vehicle</option><option>Light Commercial Vehicle</option><option>Trailer</option><option>Other</option></select>
    <input id="assetSite" placeholder="Current site / location" value="${asset.site||''}">
    <input id="assetStatus" placeholder="Status" value="${asset.status||'Available'}">
    <input id="assetImage" placeholder="Image URL or /equipment/file.jpg" value="${asset.image||''}">
    <input id="assetRego" placeholder="Registration / plant no." value="${asset.registration||''}">
    <input id="assetService" placeholder="Service status" value="${asset.service||''}">
  </div><textarea id="assetDocs" placeholder="Photos, audits, rego, service notes and documents">${asset.documents||''}</textarea><div class="actions"><button id="saveAsset">Save Asset</button><button id="cancelAsset">Cancel</button></div></div>`;
  $('#assetType').value=asset.type||'Plant';
  $('#cancelAsset').onclick=()=>host.innerHTML='';
  $('#saveAsset').onclick=async()=>{
    const rec={...asset,asset_code:$('#assetCode').value.trim()||`NEW${Date.now()}`,code:$('#assetCode').value.trim()||`NEW${Date.now()}`,display_name:$('#assetName').value.trim()||'New asset',name:$('#assetName').value.trim()||'New asset',asset_type:$('#assetType').value,type:$('#assetType').value,location:$('#assetSite').value,site:$('#assetSite').value,status:$('#assetStatus').value,image:$('#assetImage').value||'/brand/amtek-symbol.png',registration:$('#assetRego').value,service:$('#assetService').value,documents:$('#assetDocs').value,profile:asset.profile||defaultAssetProfile(asset)};
    const saved=await api(code?'assets/'+encodeURIComponent(asset.id||asset.code):'assets',{method:code?'PUT':'POST',body:JSON.stringify(rec)});
    equipmentCache=null; selectedAssetCode=saved.asset_code||saved.code; assetLibraryPage();
  };
}

async function staffPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading staff...</div>';
  const rows=await api('staff'); refreshStaffDirectory(rows);
  const current=selectedStaffId?rows.find(s=>s.id===selectedStaffId):rows[0];
  if(current) selectedStaffId=current.id;
  c.innerHTML=`<div class="staffPage">
    <div class="pageHead">${pageTitle('Staff')}<div><button id="newStaff">+ Add Staff</button><button onclick="location.href='/api/exports/staff'">Export CSV</button></div></div>
    <div id="staffForm"></div>
    <div class="staffLayout">
      <section class="staffCards">${rows.map(s=>staffCard(s)).join('')}</section>
      <aside class="staffDetail" id="staffDetail">${current?staffDetailHtml(current):'<div class="empty">No staff records yet. Add the first team member.</div>'}</aside>
    </div>
  </div>`;
  document.querySelectorAll('[data-staff-open]').forEach(btn=>btn.onclick=()=>{selectedStaffId=btn.dataset.staffOpen; staffPage()});
  $('#newStaff').onclick=()=>staffForm();
  wireButtonFallbacks(c);
}
function staffCard(s){
  const code=s.short_name||initials(s.full_name), group=s.trade||s.group||'Civil';
  return `<button class="staffCard ${selectedStaffId===s.id?'active':''}" data-staff-open="${s.id}"><span class="staffAvatar ${tradeKey(group)}">${code}</span><b>${s.full_name}</b><small>${group}</small><em>${s.status||'Active'}</em></button>`;
}
let selectedStaffTab='overview';
function listRows(items=[],empty='No records entered yet.'){
  if(!items.length) return `<div class="emptySmall">${empty}</div>`;
  return `<div class="profileRows">${items.map(item=>{
    if(typeof item==='string') return `<article><div><b>${safe(item)}</b><span></span><small></small></div></article>`;
    return `<article><div><b>${safe(item.name||item.title||'Record')}</b><span>${safe([item.expiry,item.date,item.status].filter(Boolean).join(' / '))}</span><small>${safe(item.photo||item.url||item.notes||'')}</small></div>${(item.photo||item.url)?`<a href="${safe(item.photo||item.url)}" target="_blank" rel="noreferrer">Open</a>`:''}</article>`;
  }).join('')}</div>`;
}
function staffProfilePane(s,tab){
  const group=s.trade||s.group||'Civil';
  const training=Array.isArray(s.training)?s.training:[s.training].filter(Boolean);
  const licences=Array.isArray(s.licences)?s.licences:[s.licences].filter(Boolean);
  const tickets=Array.isArray(s.tickets)?s.tickets:[];
  const documents=Array.isArray(s.documents)?s.documents:[];
  if(tab==='training') return `<div class="profilePane"><div class="paneHead"><h4>Training</h4><button onclick="addStaffTraining('${s.id}')">+ Add training</button></div>${listRows(training,'No training entered yet.')}</div>`;
  if(tab==='licences') return `<div class="profilePane"><div class="paneHead"><h4>Licences / Tickets</h4><button onclick="addStaffTicket('${s.id}')">+ Add licence/ticket</button></div>${listRows(tickets,'No ticket records entered yet.')}${listRows(licences,'No licence summary entered yet.')}</div>`;
  if(tab==='documents') return `<div class="profilePane"><div class="paneHead"><h4>Documents / Photos</h4><button onclick="addStaffDocument('${s.id}')">+ Add document</button></div>${listRows(documents,'No document or photo links entered yet.')}</div>`;
  if(tab==='schedule') return `<div class="profilePane"><dl><dt>Schedule colour</dt><dd><span class="legendDot ${tradeKey(group)}"></span>${safe(group)}</dd><dt>Status</dt><dd>${safe(s.status||'Active')}</dd><dt>Availability</dt><dd>${safe(s.availability||'Available for scheduling')}</dd><dt>Notes</dt><dd>${safe(s.notes||'Training, licences, expiry dates and compliance notes ready for entry.')}</dd></dl><div class="detailActions"><button onclick="addStaffNote('${s.id}')">Add note</button></div></div>`;
  return `<div class="profilePane"><dl><dt>Status</dt><dd>${safe(s.status||'Active')}</dd><dt>Role</dt><dd>${safe(s.role||group)}</dd><dt>Trade / group</dt><dd>${safe(group)}</dd><dt>Email</dt><dd>${safe(s.email||'No email recorded')}</dd><dt>Permission group</dt><dd>${safe(s.permission_group||s.role||group)}</dd></dl></div>`;
}
function staffDetailHtml(s){
  const group=s.trade||s.group||'Civil', code=s.short_name||initials(s.full_name);
  const tabs=[['overview','Overview'],['training','Training'],['licences','Licences'],['documents','Documents'],['schedule','Schedule']];
  return `<div class="staffDetailCard"><div class="staffProfileHead"><span class="staffAvatar big ${tradeKey(group)}">${code}</span><div><h2>${safe(s.full_name)}</h2><p>${safe(s.role||group)} / ${safe(group)}</p><small>${safe(s.email||'No email recorded')}</small></div></div><div class="profileTabs">${tabs.map(([id,label])=>`<button class="${selectedStaffTab===id?'active':''}" onclick="showStaffDetail('${s.id}','${id}')">${label}</button>`).join('')}</div>${staffProfilePane(s,selectedStaffTab)}<div class="detailActions"><button class="primary" onclick="selectStaffForSchedule('${code}')">Use on schedule</button><button onclick="staffForm('${s.id}')">Edit staff</button></div></div>`;
}
async function showStaffDetail(id,tab='overview'){
  selectedStaffId=id; selectedStaffTab=tab;
  const rows=await api('staff');
  const s=rows.find(x=>String(x.id)===String(id));
  const host=$('#staffDetail');
  if(host&&s) host.innerHTML=staffDetailHtml(s);
}
async function updateStaffRecord(id,mutate){
  const rows=await api('staff');
  const s=rows.find(x=>String(x.id)===String(id));
  if(!s)return;
  mutate(s);
  await api('staff/'+id,{method:'PUT',body:JSON.stringify(s)});
  showStaffDetail(id,selectedStaffTab);
}
async function addStaffTraining(id){
  const item=prompt('Training item or course name');
  if(!item)return;
  await updateStaffRecord(id,s=>{s.training=[...(Array.isArray(s.training)?s.training:[]),item]});
}
async function addStaffTicket(id){
  const name=prompt('Licence / ticket name');
  if(!name)return;
  const expiry=prompt('Expiry date (YYYY-MM-DD, optional)','')||'';
  const photo=prompt('Photo/document URL or file path (optional)','')||'';
  selectedStaffTab='licences';
  await updateStaffRecord(id,s=>{s.tickets=[...(Array.isArray(s.tickets)?s.tickets:[]),{name,expiry,photo}]});
}
async function addStaffDocument(id){
  const title=prompt('Document/photo title');
  if(!title)return;
  const url=prompt('URL or file path','')||'';
  const notes=prompt('Notes (optional)','')||'';
  selectedStaffTab='documents';
  await updateStaffRecord(id,s=>{s.documents=[...(Array.isArray(s.documents)?s.documents:[]),{title,url,notes,date:new Date().toISOString().slice(0,10)}]});
}
async function addStaffNote(id){
  const note=prompt('Add note');
  if(!note)return;
  selectedStaffTab='schedule';
  await updateStaffRecord(id,s=>{s.notes=[s.notes,note].filter(Boolean).join('\n')});
}
function selectStaffForSchedule(code){
  selectedResource={type:'staff',code};
  go('dashboard');
  toast(`${code} selected. Click a schedule card to place them.`);
}
async function staffForm(id=''){
  const rows=await api('staff'), s=id?rows.find(x=>x.id===id):{};
  const host=$('#staffForm'); if(!host)return;
  const tickets=Array.isArray(s.tickets)?s.tickets:[];
  while(tickets.length<4) tickets.push({name:'',expiry:'',photo:''});
  host.innerHTML=`<div class="form"><h3>${id?'Edit':'Add'} Staff</h3><div class="formGrid">
    <input id="staffName" placeholder="Full name" value="${s.full_name||''}">
    <input id="staffInitials" placeholder="Initials" value="${s.short_name||''}">
    <select id="staffTrade">${optionList(accessGroups,s.trade||s.group||'Civil')}</select>
    <select id="staffRole">${optionList(accessGroups,s.role||s.permission_group||s.trade||s.group||'Civil')}</select>
    <input id="staffEmail" placeholder="Email" value="${s.email||''}">
    <input id="staffStatus" placeholder="Status" value="${s.status||'Active'}">
  </div><textarea id="staffTraining" placeholder="Training">${Array.isArray(s.training)?s.training.join(', '):(s.training||'')}</textarea><textarea id="staffLicences" placeholder="Licences summary">${Array.isArray(s.licences)?s.licences.join(', '):(s.licences||'')}</textarea><div class="ticketEditor"><h4>Tickets / licences with expiry and photo</h4>${tickets.map((t,i)=>`<div class="ticketLine"><input data-ticket-name="${i}" placeholder="Ticket / licence" value="${t.name||''}"><input data-ticket-expiry="${i}" type="date" value="${t.expiry||''}"><input data-ticket-photo="${i}" placeholder="Photo/document URL or file path" value="${t.photo||''}"></div>`).join('')}</div><textarea id="staffNotes" placeholder="Notes">${s.notes||''}</textarea><div class="actions"><button id="saveStaff">Save Staff</button><button id="cancelStaff">Cancel</button></div></div>`;
  $('#cancelStaff').onclick=()=>host.innerHTML='';
  $('#saveStaff').onclick=async()=>{
    const full=$('#staffName').value.trim();
    const ticketRows=[0,1,2,3].map(i=>({name:document.querySelector(`[data-ticket-name="${i}"]`)?.value.trim(),expiry:document.querySelector(`[data-ticket-expiry="${i}"]`)?.value,photo:document.querySelector(`[data-ticket-photo="${i}"]`)?.value.trim()})).filter(t=>t.name||t.expiry||t.photo);
    const body={...s,full_name:full,short_name:($('#staffInitials').value.trim()||initials(full)),trade:$('#staffTrade').value,group:$('#staffTrade').value,role:$('#staffRole').value,permission_group:$('#staffRole').value,email:$('#staffEmail').value,status:$('#staffStatus').value,training:$('#staffTraining').value.split(',').map(x=>x.trim()).filter(Boolean),licences:$('#staffLicences').value.split(',').map(x=>x.trim()).filter(Boolean),tickets:ticketRows,notes:$('#staffNotes').value};
    const saved=await api(id?'staff/'+id:'staff',{method:id?'PUT':'POST',body:JSON.stringify(body)});
    selectedStaffId=saved.id; staffPage();
  };
}

async function crewsPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading crews...</div>';
  const [crews,staff,jobs]=await Promise.all([api('crews'),api('staff'),api('jobs')]);
  refreshStaffDirectory(staff);
  c.innerHTML=`<div class="page crewPage"><div class="pageHead">${pageTitle('Crews')}<div><button id="newCrew">+ New Crew</button><button onclick="location.href='/api/exports/crews'">Export CSV</button></div></div><div id="crewForm"></div><div class="crewCards">${crews.map(crew=>crewCard(crew)).join('')}</div>${!crews.length?'<div class="empty">No crews yet. Build one with + New Crew.</div>':''}</div>`;
  $('#newCrew').onclick=()=>crewForm({},staff,jobs);
  document.querySelectorAll('[data-crew-edit]').forEach(btn=>btn.onclick=()=>crewForm(crews.find(c=>c.id===btn.dataset.crewEdit),staff,jobs));
  document.querySelectorAll('[data-crew-del]').forEach(btn=>btn.onclick=async()=>{if(confirm('Delete crew?')){await api('crews/'+btn.dataset.crewDel,{method:'DELETE'}); crewsPage()}});
  wireButtonFallbacks(c);
}
function crewCard(crew){
  const members=(crew.members||[]).map(code=>staffByCode(code)).filter(Boolean);
  return `<article class="crewCard"><div><h3>${crew.name}</h3><p>${crew.type||'Mixed'} / ${crew.period||'Day crew'}${crew.site?` / ${crew.site}`:''}</p></div><div class="crewMembers">${members.map(m=>`<span class="staffAvatar ${tradeKey(m.trade)}" title="${m.name}">${m.code}</span>`).join('')||'<small>No members selected</small>'}</div><div class="crewMemberNames">${members.map(m=>m.name).join(', ')}</div><div class="actions"><button data-crew-edit="${crew.id}">Edit</button><button class="dangerBtn" data-crew-del="${crew.id}">Delete</button></div></article>`;
}
function memberSelect(member='',idx=0){
  return `<select class="crewMemberSelect" data-member="${idx}"><option value="">Select staff member</option>${staffDirectory.map(s=>`<option value="${s.code}" ${s.code===member?'selected':''}>${s.name} - ${s.trade} (${s.code})</option>`).join('')}</select>`;
}
function crewForm(crew={},staff=[],jobs=[]){
  refreshStaffDirectory(staff);
  const host=$('#crewForm'), members=[...(crew.members||[])];
  while(members.length<8) members.push('');
  const today=new Date().toISOString().slice(0,10);
  host.innerHTML=`<div class="form"><h3>${crew.id?'Edit':'New'} Crew</h3><div class="formGrid">
    <input id="crewName" placeholder="Crew name" value="${crew.name||''}">
    <select id="crewType">${optionList(accessGroups,crew.type||'Civil')}</select>
    <div class="miniCal"><label>Start date<input id="crewStart" type="date" value="${crew.start_date||today}"></label><label>End date<input id="crewEnd" type="date" value="${crew.end_date||crew.start_date||today}"></label></div>
    <select id="crewJob"><option value="">Select job / site</option>${jobs.map(j=>`<option value="${j.id}" ${crew.job_id===j.id?'selected':''}>${j.job_number||j.id} - ${j.site}</option>`).join('')}</select>
  </div><div class="memberBuilder">${members.map((m,i)=>memberSelect(m,i)).join('')}</div><div class="actions"><button id="saveCrew">Save Crew</button><button id="cancelCrew">Cancel</button></div></div>`;
  $('#cancelCrew').onclick=()=>host.innerHTML='';
  $('#saveCrew').onclick=async()=>{
    const selected=[...document.querySelectorAll('.crewMemberSelect')].map(s=>s.value).filter(Boolean);
    const job=jobs.find(j=>j.id===$('#crewJob').value);
    const body={...crew,name:$('#crewName').value.trim()||'New Crew',type:$('#crewType').value,period:`${$('#crewStart').value} to ${$('#crewEnd').value}`,start_date:$('#crewStart').value,end_date:$('#crewEnd').value,job_id:$('#crewJob').value,site:job?.site||'',members:[...new Set(selected)]};
    await api(crew.id?'crews/'+crew.id:'crews',{method:crew.id?'PUT':'POST',body:JSON.stringify(body)});
    crewsPage();
  };
}

function generatedTimesheets(schedules=[],staff=[]){
  const confirmed=schedules.filter(s=>/confirmed|complete|completed|progress/i.test(s.status||''));
  return confirmed.flatMap((s,ix)=>(s.staff||[]).map(code=>{
    const person=staffFromRows(staff).find(p=>p.code===code)||staffByCode(code)||{code,name:code};
    return {id:`AUTO-${s.id}-${code}`,staff:person.name,staff_code:code,job_id:s.job_id||'',site:s.site||'',day:s.day||'',date:s.date||rosterDates[ix%rosterDates.length],hours:s.hours||8,status:'Auto generated from confirmed schedule'};
  }));
}
async function timesheetsPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Building timesheets from schedule...</div>';
  const [manual,schedules,staff,jobs]=await Promise.all([api('timesheets'),api('schedules'),api('staff'),api('jobs')]);
  const scopedJobId=localStorage.getItem('amtek_job_scope');
  const scopedJob=jobs.find(j=>String(j.id)===String(scopedJobId));
  refreshStaffDirectory(staff);
  const scopedSchedules=scopedJob?schedules.filter(s=>relatedToJob(s,scopedJob)):schedules;
  const generated=generatedTimesheets(scopedSchedules,staff);
  const rows=[...generated,...(scopedJob?manual.filter(r=>relatedToJob(r,scopedJob)):manual)];
  c.innerHTML=`<div class="page"><div class="pageHead">${scopedJob?scopedTitle('Timesheets',scopedJob):pageTitle('Timesheets')}<div><button id="refreshTimesheets">Generate from schedule</button><button id="newRec">+ New</button><button onclick="location.href='/api/exports/timesheets'">Export CSV</button></div></div><div id="form"></div><table><thead><tr><th>Staff</th><th>Site</th><th>Job</th><th>Day/date</th><th>Hours</th><th>Status</th><th>Source</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.staff||r.staff_code||''}</td><td>${r.site||''}</td><td>${r.job_id||''}</td><td>${[r.day,r.date].filter(Boolean).join(' / ')}</td><td>${r.hours||''}</td><td>${r.status||''}</td><td>${String(r.id||'').startsWith('AUTO-')?'Schedule':'Manual'}</td></tr>`).join('')}</tbody></table>${!rows.length?'<div class="empty">No confirmed schedule items yet. Confirm scheduled work and timesheets will populate staff, site, hours and date.</div>':''}</div>`;
  $('#newRec').onclick=()=>genericForm('timesheets',{staff:'',job_id:scopedJob?.id||'',site:scopedJob?.site||'',day:'',date:'',hours:8,status:'Draft'},fields.timesheets);
  $('#refreshTimesheets').onclick=()=>timesheetsPage();
  wireButtonFallbacks(c);
}

async function quotes(){const c=$('#content'); const rows=await api('quotes'); c.innerHTML=`<div class="page"><div class="pageHead"><h2>Quotes</h2><button id="newQuote">+ New Quote</button></div><div id="form"></div><div class="cards">${rows.map(q=>`<div class="record"><h3>${q.quote_number||q.id}</h3><p>${q.client} - ${q.site}</p><p>${q.scope||''}</p><b>${money(q.total ?? qtotal(q))}</b><br><span class="tag">${q.status}</span><div class="actions"><button data-edit="${q.id}">Edit</button><button data-convert="${q.id}">Convert to Job</button><button onclick="location.href='/api/exports/quotes'">Export</button><button class="dangerBtn" data-del="${q.id}">Delete</button></div></div>`).join('')}</div></div>`; $('#newQuote').onclick=()=>quoteForm({quote_number:'',client:'',site:'',status:'Draft',scope:'',items:[{description:'',qty:1,rate:0}]}); document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>quoteForm(rows.find(r=>r.id===b.dataset.edit))); document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(confirm('Delete quote?')){await api('quotes/'+b.dataset.del,{method:'DELETE'});quotes()}}); document.querySelectorAll('[data-convert]').forEach(b=>b.onclick=async()=>{await api('quotes/'+b.dataset.convert+'/convert-to-job',{method:'POST'});alert('Converted to job');quotes()})}
function relatedToJob(row,job){
  if(!row||!job)return false;
  if(row.job_id&&String(row.job_id)===String(job.id))return true;
  if(row.job_id&&String(row.job_id)===String(job.job_number))return true;
  if(row.job_number&&String(row.job_number)===String(job.job_number))return true;
  if(row.quote_id&&job.quote_id&&String(row.quote_id)===String(job.quote_id))return true;
  if(row.id&&job.quote_id&&String(row.id)===String(job.quote_id))return true;
  const site=String(job.site||'').toLowerCase(), client=String(job.client||'').toLowerCase();
  return Boolean(site&&String(row.site||'').toLowerCase()===site)||Boolean(client&&String(row.client||'').toLowerCase()===client&&site&&String(row.site||'').toLowerCase()===site);
}
function taskProgressForJob(tasks=[],job){
  const rows=tasks.filter(t=>relatedToJob(t,job));
  if(!rows.length) return Number(job?.progress||0);
  const score=rows.reduce((sum,t)=>{
    const s=String(t.status||'').toLowerCase();
    if(/done|complete|completed|closed/.test(s)) return sum+1;
    if(/progress|active|started/.test(s)) return sum+0.5;
    return sum;
  },0);
  return Math.round((score/rows.length)*100);
}
function setJobScopedModule(target,jobId){
  pushCurrentView();
  localStorage.setItem('amtek_job_scope',jobId);
  active=target;
  render();
}
function openJobMainSchedule(jobId,site=''){
  localStorage.setItem('amtek_schedule_site_filter',site||'All Sites');
  scheduleMode='1 Week';
  localStorage.setItem('amtek_schedule_mode',scheduleMode);
  active='dashboard';
  render();
}
function scopedTitle(title,job){
  return `<div class="titleWithBack">${backButtonHtml('Back to job')}<h2>${title}${job?` - ${safe(job.job_number||job.site)}`:''}</h2></div>`;
}
function pageTitle(title,label='Back'){
  return `<div class="titleWithBack">${backButtonHtml(label)}<h2>${safe(title)}</h2></div>`;
}
async function jobsWorkspacePage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading jobs...</div>';
  const [jobs,quotes,materials,pos,claims,permits,schedules,photos,timesheets,staff,suppliers,tasks,assets,crews]=await Promise.all([
    api('jobs'),api('quotes'),api('materials'),api('purchase-orders'),api('claims'),api('permits'),api('schedules'),api('photos'),api('timesheets'),api('staff'),api('suppliers'),api('tasks'),getEquipment(),api('crews')
  ]);
  refreshStaffDirectory(staff);
  crewDirectory=crews;
  if(!jobs.length){
    c.innerHTML=`<div class="page"><div class="pageHead">${pageTitle('Jobs')}<div><button onclick="go('quotes')">Open Quotes</button></div></div><div class="empty">No jobs yet. Create and send a quote first, then convert it to a job with a main purchase order number.</div></div>`;
    wireButtonFallbacks(c);
    return;
  }
  const selectedId=localStorage.getItem('amtek_selected_job')||jobs[0]?.id;
  const job=jobs.find(j=>j.id===selectedId)||jobs[0];
  localStorage.setItem('amtek_selected_job',job.id);
  const jobQuotes=quotes.filter(q=>relatedToJob(q,job));
  const q=jobQuotes[0]||null;
  const jobMaterials=materials.filter(m=>relatedToJob(m,job));
  const jobSchedules=schedules.filter(s=>relatedToJob(s,job));
  const jobTasks=tasks.filter(t=>relatedToJob(t,job));
  const jobProgress=taskProgressForJob(tasks,job);
  const jobPos=pos.filter(p=>relatedToJob(p,job));
  const jobClaims=claims.filter(cl=>relatedToJob(cl,job));
  const jobPermits=permits.filter(p=>relatedToJob(p,job));
  const jobPhotos=photos.filter(p=>relatedToJob(p,job));
  const generated=generatedTimesheets(jobSchedules,staff);
  const jobTimesheets=[...generated,...timesheets.filter(t=>relatedToJob(t,job))];
  const jobsRailCollapsed=localStorage.getItem('amtek_jobs_rail_collapsed')==='1';
  c.innerHTML=`<div class="jobsWorkspace ${jobsRailCollapsed?'menuCollapsed':''}">
    <div class="jobsList panel"><div class="railHead"><h3>Jobs</h3><div><button id="toggleJobsRail">Hide</button><button onclick="go('quotes')">Quotes</button></div></div>${jobs.map(j=>`<button class="${j.id===job.id?'active':''}" data-job-select="${j.id}"><b>${j.job_number||j.id}</b><span>${j.site}</span><small>${j.status}${j.main_po_number?` / PO ${j.main_po_number}`:''}</small></button>`).join('')}</div>
    <section class="jobMain">
      <div id="form"></div>
      <div class="jobHero panel"><div><button id="toggleJobsRailWide" class="backBtn">${jobsRailCollapsed?'Show jobs':'Hide jobs'}</button><h2>${job.site}</h2><p>${job.client||'Client'} / ${job.current_phase||'Delivery'}</p></div><div class="jobMeta"><span>${job.status||'Active'}</span><b>${jobProgress}%</b><small>${jobTasks.length} task${jobTasks.length===1?'':'s'} tracked / Manager: ${job.manager||'Unassigned'}</small></div></div>
      <div class="jobSections">
        ${jobMiniSchedule(job,jobSchedules,jobTasks,jobMaterials,q,assets,staff,crews)}
        ${jobCostPanel(job,q,jobPos,jobClaims)}
        ${jobPurchaseOrdersPanel(job,jobPos,jobMaterials,suppliers)}
        ${jobClaimsPanel(job,jobClaims,jobSchedules,jobTasks,q)}
        ${jobSimplePanel('Quotes',jobQuotes.map(q=>[q.quote_number||q.id,q.client||job.client,money(q.total ?? qtotal(q)),q.status||'Draft']),'quotes',job.id,'+ New quote')}
        ${jobPhotoPanel(job,jobPhotos)}
        ${jobSimplePanel('Permits',jobPermits.map(p=>[p.permit||p.title||'Permit',p.status||'Required',p.expiry||p.date||'',p.type||'']),'permits',job.id,'+ Add permit')}
        ${jobMaterialsPanel(job,jobMaterials,q,suppliers)}
        ${jobTimesheetsPanel(job,jobTimesheets)}
      </div>
    </section>
  </div>`;
  c.querySelectorAll('[data-job-select]').forEach(btn=>btn.onclick=()=>{localStorage.setItem('amtek_selected_job',btn.dataset.jobSelect); jobsWorkspacePage()});
  c.querySelectorAll('#toggleJobsRail,#toggleJobsRailWide').forEach(btn=>btn.onclick=()=>{localStorage.setItem('amtek_jobs_rail_collapsed',localStorage.getItem('amtek_jobs_rail_collapsed')==='1'?'0':'1'); jobsWorkspacePage()});
  wireJobWorkspaceActions(c,job,{jobMaterials,suppliers,jobTimesheets});
  wireJobMiniScheduler(job,{tasks:jobTasks,materials:jobMaterials,quote:q,assets,staff,crews});
  wireJobProcurement(job,jobMaterials,suppliers,q);
  wireJobClaims(job,jobClaims,jobSchedules,jobTasks,q);
  wireButtonFallbacks(c);
}
function wireJobWorkspaceActions(container,job,{jobMaterials=[],suppliers=[],jobTimesheets=[]}={}){
  const host=container.querySelector('.jobsWorkspace');
  if(!host)return;
  host.addEventListener('click',e=>{
    const add=e.target.closest('[data-job-add]');
    if(add){
      e.preventDefault();
      e.stopPropagation();
      jobScopedForm(add.dataset.jobAdd,job);
      return;
    }
    const initPo=e.target.closest('[data-init-po]');
    if(initPo){
      e.preventDefault();
      e.stopPropagation();
      initiateJobPo(job,jobMaterials,suppliers);
      return;
    }
    const staffTime=e.target.closest('[data-job-staff-time]');
    if(staffTime){
      e.preventDefault();
      e.stopPropagation();
      showStaffJobTimesheet(job,staffTime.dataset.jobStaffTime,jobTimesheets);
    }
  });
}
function jobActivityOptions(job,tasks=[],materials=[],quote=null){
  const fromTasks=tasks.map(t=>({value:`task:${t.id}`,label:t.name||t.title||t.task||'Task',meta:t.phase||t.status||'Task'}));
  const fromMaterials=materials.map(m=>({value:`material:${m.id||m.code||m.item}`,label:m.item||m.description||'BOQ item',meta:[m.qty,m.unit,m.code].filter(Boolean).join(' ')}));
  const fromQuote=(quote?.items||[]).map((i,ix)=>({value:`quote:${ix}`,label:i.description||i.code||`Quote item ${ix+1}`,meta:[i.qty,i.unit,i.code].filter(Boolean).join(' ')}));
  const all=[...fromTasks,...fromMaterials,...fromQuote];
  const seen=new Set();
  return all.filter(item=>{const key=item.label.toLowerCase(); if(seen.has(key))return false; seen.add(key); return true;});
}
function jobMiniDates(){
  return rosterDates.slice(0,5).map(localDateFromIso);
}
function scheduleDateKey(s){
  if(s.date)return String(s.date).slice(0,10);
  const dayMap={Mon:rosterDates[0],Tue:rosterDates[1],Wed:rosterDates[2],Thu:rosterDates[3],Fri:rosterDates[4],'Mon+':rosterDates[5],'Tue+':rosterDates[6],'Wed+':rosterDates[7],'Thu+':rosterDates[8],'Fri+':rosterDates[9]};
  return dayMap[s.day]||'';
}
function staffOptions(rows=[],value=''){return rows.map(s=>`<option value="${safe(s.short_name||s.code||s.id)}" ${String(s.short_name||s.code||s.id)===String(value)?'selected':''}>${safe(s.short_name||s.code||initials(s.full_name||s.name))} - ${safe(s.full_name||s.name||s.role||'Staff')}</option>`).join('')}
function assetOptions(rows=[],value=''){return rows.map(a=>`<option value="${safe(a.code||a.asset_code)}" ${String(a.code||a.asset_code)===String(value)?'selected':''}>${safe(a.code||a.asset_code)} - ${safe(a.name||a.display_name||'Asset')}</option>`).join('')}
function crewOptions(rows=[],value=''){return rows.map(c=>`<option value="${safe(c.id)}" ${String(c.id)===String(value)?'selected':''}>${safe(c.name||'Crew')} (${safe((c.members||[]).join(', '))})</option>`).join('')}
function jobMiniSchedule(job,jobSchedules,tasks=[],materials=[],quote=null,assets=[],staff=[],crews=[]){
  const activityOptions=jobActivityOptions(job,tasks,materials,quote);
  const dateCells=jobMiniDates();
  return `<article class="jobSection wide jobMiniScheduler"><div class="railHead"><h3>Mini Schedule / Daily Activities</h3><button onclick="openJobMainSchedule('${safe(job.id)}','${safe(job.site||'')}')">Open main schedule</button></div>
    <div class="miniSchedulerForm">
      <label>Work activity<select id="jobActivitySelect">${activityOptions.map(a=>`<option value="${safe(a.value)}" data-label="${safe(a.label)}">${safe(a.label)}${a.meta?` - ${safe(a.meta)}`:''}</option>`).join('')}</select></label>
      <label>Custom / task name<input id="jobActivityCustom" placeholder="Optional custom activity"></label>
      <label>Schedule date<input id="jobActivityDate" type="date" value="${dateCells[0]?isoDate(dateCells[0]):isoDate(new Date())}"></label>
      <label>Status<select id="jobActivityStatus"><option>Planned</option><option>Confirmed</option><option>In Progress</option><option>Completed</option></select></label>
      <label>Crew<select id="jobActivityCrew"><option value="">No crew</option>${crewOptions(crews)}</select></label>
      <label>Staff<select id="jobActivityStaff"><option value="">No individual staff</option>${staffOptions(staff)}</select></label>
      <label>Asset / plant<select id="jobActivityAsset"><option value="">No asset</option>${assetOptions(schedulableAssets(assets))}</select></label>
      <label>Project manager<select id="jobActivityPm"><option value="">No PM</option>${staffOptions(staff)}</select></label>
      <label>Site supervisor<select id="jobActivitySs"><option value="">No SS</option>${staffOptions(staff)}</select></label>
      <button id="addJobActivityToMini" class="primary">Add to mini calendar</button>
    </div>
    <div class="jobMiniCalendar">${dateCells.map(d=>{const key=isoDate(d), rows=jobSchedules.filter(s=>scheduleDateKey(s)===key); return `<section class="jobMiniDay"><b>${d.toLocaleDateString('en-AU',{weekday:'short',day:'2-digit',month:'short'})}</b>${rows.length?rows.map(s=>`<div class="jobActivityChip"><strong>${safe(s.task||s.activity||'Activity')}</strong><small>${safe([s.status,(s.assets||[]).join(', '),(s.staff||[]).join(', '),s.crew_name,s.pm?`PM ${s.pm}`:'',s.ss?`SS ${s.ss}`:''].filter(Boolean).join(' / '))}</small><button data-delete-schedule="${safe(s.id)}">x</button></div>`).join(''):'<span class="emptyDay">No activity</span>'}</section>`}).join('')}</div>
  </article>`;
}
function selectedActivityLabel(){
  const sel=$('#jobActivitySelect');
  if(!sel)return '';
  if(sel.value==='custom')return '';
  return sel.selectedOptions[0]?.dataset.label||sel.selectedOptions[0]?.textContent||'';
}
function dayLabelForDate(date){
  const d=localDateFromIso(date);
  const base=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];
  const isSecondWeek=d>=localDateFromIso(rosterDates[5]||rosterDates[0]);
  return isSecondWeek&&['Mon','Tue','Wed','Thu','Fri'].includes(base)?`${base}+`:base;
}
function wireJobMiniScheduler(job,{tasks=[],materials=[],quote=null,assets=[],staff=[],crews=[]}={}){
  const add=$('#addJobActivityToMini');
  if(add) add.onclick=async()=>{
    const date=$('#jobActivityDate').value;
    const custom=$('#jobActivityCustom').value.trim();
    const task=custom||selectedActivityLabel()||job.current_phase||'Job Activity';
    const crewId=$('#jobActivityCrew').value;
    const crew=crews.find(c=>String(c.id)===String(crewId));
    const staffCode=$('#jobActivityStaff').value;
    const staffList=[...new Set([...(crew?.members||[]),...(staffCode?[staffCode]:[])])];
    const assetCode=$('#jobActivityAsset').value;
    const payload={job_id:job.id,job_number:job.job_number,site:job.site,client:job.client,task,activity_source:$('#jobActivitySelect').value,date,day:dayLabelForDate(date),status:$('#jobActivityStatus').value,staff:staffList,assets:assetCode?[assetCode]:[],crew_id:crewId,crew_name:crew?.name||'',pm:$('#jobActivityPm').value,ss:$('#jobActivitySs').value,created_at:new Date().toISOString()};
    await api('schedules',{method:'POST',body:JSON.stringify(payload)});
    const exists=tasks.some(t=>String(t.name||t.title||t.task).toLowerCase()===task.toLowerCase());
    if(!exists) await api('tasks',{method:'POST',body:JSON.stringify({job_id:job.id,phase:job.current_phase||'Pre Install',name:task,status:'Planned',source:payload.activity_source})});
    toast('Job activity added to the mini schedule.');
    jobsWorkspacePage();
  };
  document.querySelectorAll('[data-delete-schedule]').forEach(btn=>btn.onclick=async()=>{if(confirm('Remove this scheduled activity?')){await api('schedules/'+btn.dataset.deleteSchedule,{method:'DELETE'}); jobsWorkspacePage()}});
}
function materialRowsForPo(materials=[],quote=null,job=null){
  if(materials.length) return materials.map(m=>({...m,po_key:m.id||m.code||m.item,value:Number(m.value||m.total||0)}));
  return (quote?.items||[]).map((i,ix)=>({po_key:`quote-${ix}`,job_id:job?.id,quote_id:quote.id,code:i.code||'',item:i.description||`Quote item ${ix+1}`,qty:i.qty||1,unit:i.unit||'ea',rate:i.rate||0,value:Number(i.total ?? (Number(i.qty||1)*Number(i.rate||0)))||0,status:'From quote'}));
}
function wireJobProcurement(job,materials=[],suppliers=[],quote=null){
  const raise=$('#raisePoFromBom');
  if(!raise)return;
  raise.onclick=async()=>{
    const rows=materialRowsForPo(materials,quote,job);
    const selectedKeys=[...document.querySelectorAll('[data-po-material]:checked')].map(input=>input.dataset.poMaterial);
    const selected=rows.filter(m=>selectedKeys.includes(String(m.po_key||m.id)));
    if(!selected.length){toast('Select at least one BOM item for the PO.');return;}
    const description=selected.map(m=>`${m.qty||1} ${m.unit||'ea'} ${m.item||m.description||'Material'}`).join('; ');
    const value=selected.reduce((sum,m)=>sum+Number(m.value||m.total||0),0);
    const supplier=$('#poFromBomSupplier')?.value||suppliers[0]?.name||'Supplier pending';
    const status=$('#poFromBomStatus')?.value||'Draft';
    const notes=$('#poFromBomNotes')?.value||'';
    await api('purchase-orders',{method:'POST',body:JSON.stringify({supplier,job_id:job.id,job_number:job.job_number,site:job.site,description,value,status,notes,material_ids:selected.map(m=>m.id).filter(Boolean),created_at:new Date().toISOString()})});
    await Promise.all(selected.filter(m=>m.id).map(m=>api('materials/'+m.id,{method:'PUT',body:JSON.stringify({status:status==='Draft'?'PO Drafted':'PO Raised',po_supplier:supplier})}).catch(()=>null)));
    toast('Purchase order created from selected BOM items.');
    jobsWorkspacePage();
  };
}
function wireJobClaims(job,claims=[],schedules=[],tasks=[],quote=null){
  const draft=$('#draftClaimFromCompleted');
  if(!draft)return;
  draft.onclick=async()=>{
    const candidates=claimableItems(job,schedules,tasks,quote);
    const selectedIds=[...document.querySelectorAll('[data-claim-item]:checked')].map(input=>input.dataset.claimItem);
    const selected=candidates.filter(c=>selectedIds.includes(c.id));
    if(!selected.length){toast('Completed schedule items will appear here once work is marked complete.');return;}
    const value=selected.reduce((sum,c)=>sum+Number(c.value||0),0);
    const note=$('#claimNotes')?.value.trim();
    await api('claims',{method:'POST',body:JSON.stringify({job_id:job.id,job_number:job.job_number,site:job.site,description:note||`Progress claim - ${new Date().toLocaleDateString('en-AU',{month:'long',year:'numeric'})}`,value,status:'Draft',date:new Date().toISOString().slice(0,10),items:selected,created_at:new Date().toISOString()})});
    toast('Draft progress claim created from completed work.');
    jobsWorkspacePage();
  };
}
function monthDatesForRows(rows=[]){
  const firstDate=rows.map(r=>r.date).filter(Boolean).sort()[0]||'2025-05-01';
  const base=new Date(firstDate+'T00:00:00');
  const month=new Date(base.getFullYear(),base.getMonth(),1);
  const start=new Date(month);
  start.setDate(month.getDate()-((month.getDay()+6)%7));
  return Array.from({length:42},(_,i)=>{const d=new Date(start); d.setDate(start.getDate()+i); return d});
}
function showStaffJobTimesheet(job,code,rows=[]){
  const host=$('#form'); if(!host)return;
  const person=staffByCode(code)||{code,name:code};
  const staffRows=rows.filter(r=>String(r.staff_code||r.staff)===String(code)||String(r.staff)===String(person.name));
  const byDate=new Map();
  staffRows.forEach(r=>{const key=r.date||scheduleDateKey(r)||''; if(!key)return; byDate.set(key,[...(byDate.get(key)||[]),r]);});
  const monthCells=monthDatesForRows(staffRows);
  const currentMonth=new Date((staffRows[0]?.date||'2025-05-01')+'T00:00:00').getMonth();
  const total=staffRows.reduce((sum,r)=>sum+Number(r.hours||8),0);
  host.innerHTML=`<div class="form staffTimesheetDrill"><div class="railHead"><h3>${safe(person.name)} - ${safe(job.job_number||job.site)} timesheet calendar</h3><button id="closeStaffTimesheet">Back to job</button></div><div class="timesheetSummary"><b>${total} hrs</b><span>${staffRows.length} scheduled/recorded shift${staffRows.length===1?'':'s'} on ${safe(job.site)}</span></div><div class="staffMonthCalendar">${monthCells.map(d=>{const key=isoDate(d), dayRows=byDate.get(key)||[]; return `<div class="staffMonthDay ${d.getMonth()!==currentMonth?'muted':''}"><strong>${d.getDate()}</strong>${dayRows.map(r=>`<span>${Number(r.hours||8)}h</span><small>${safe(r.status||'Scheduled')}</small>`).join('')}</div>`}).join('')}</div></div>`;
  $('#closeStaffTimesheet').onclick=()=>host.innerHTML='';
  revealForm('Timesheet calendar opened.');
}
function wireJobTimesheets(job,rows=[]){
  document.querySelectorAll('[data-job-staff-time]').forEach(btn=>btn.onclick=()=>showStaffJobTimesheet(job,btn.dataset.jobStaffTime,rows));
}
function jobCostPanel(job,q,pos,claims){
  const quote=q?(q.total ?? qtotal(q)):68000, poTotal=pos.reduce((s,p)=>s+Number(p.value||0),0)||12400, claimTotal=claims.reduce((s,p)=>s+Number(p.value||0),0)||18500;
  return `<article class="jobSection"><div class="railHead"><h3>Costs</h3><button onclick="go('reports')">View ledger</button></div><div class="costGrid"><span>Quote value</span><b>${money(quote)}</b><span>Committed POs</span><b>${money(poTotal)}</b><span>Claimed</span><b>${money(claimTotal)}</b><span>Forecast margin</span><b>${Math.max(18,Math.round((quote-poTotal)/Math.max(quote,1)*100))}%</b></div></article>`;
}
function jobSimplePanel(title,rows,target='jobs',jobId='',addLabel='Add'){
  const content=rows.length?rows.map(r=>`<p><b>${r[0]}</b><span>${r[1]||''}</span><small>${r[2]||''}</small><em>${r[3]||''}</em></p>`).join(''):`<div class="emptySmall">No ${title.toLowerCase()} recorded for this job yet.</div>`;
  return `<article class="jobSection"><div class="railHead"><h3>${title}</h3><div><button data-job-add="${target}">${addLabel}</button><button onclick="setJobScopedModule('${target}','${jobId}')">Open</button></div></div><div class="jobRows">${content}</div></article>`;
}
function quoteValueForActivity(q,label){
  const needle=String(label||'').toLowerCase();
  const item=(q?.items||[]).find(i=>needle&&String(i.description||i.code||'').toLowerCase().includes(needle.split(' - ')[0].slice(0,18)));
  const value=item?.total ?? ((item?.qty||0)*(item?.rate||0));
  return Number(value||0);
}
function claimableItems(job,schedules=[],tasks=[],q=null){
  const completedSchedules=schedules.filter(s=>/complete|completed/i.test(s.status||'')).map(s=>({id:`schedule:${s.id}`,label:s.task||'Completed schedule item',source:'Schedule',value:quoteValueForActivity(q,s.task)}));
  const completedTasks=tasks.filter(t=>/done|complete|completed/i.test(t.status||'')).map(t=>({id:`task:${t.id}`,label:t.name||t.task||'Completed task',source:'Task',value:quoteValueForActivity(q,t.name||t.task)}));
  const rows=[...completedSchedules,...completedTasks], seen=new Set();
  return rows.filter(r=>{const key=r.label.toLowerCase(); if(seen.has(key))return false; seen.add(key); return true;});
}
function jobClaimsPanel(job,claims=[],schedules=[],tasks=[],q=null){
  const candidates=claimableItems(job,schedules,tasks,q);
  const claimRows=claims.length?claims.map(cl=>`<p><b>${safe(cl.description||'Progress claim')}</b><span>${money(cl.value||0)}</span><small>${safe(cl.status||'Draft')}</small><em>${safe(cl.date||'')}</em></p>`).join(''):'<div class="emptySmall">No claims raised for this job yet.</div>';
  const picks=candidates.length?`<div class="claimPickList">${candidates.map(c=>`<label><input type="checkbox" data-claim-item="${safe(c.id)}" checked><span><b>${safe(c.label)}</b><small>${safe(c.source)}</small></span><strong>${money(c.value)}</strong></label>`).join('')}</div>`:'<div class="emptySmall">Completed schedule items will appear here ready for a progress claim.</div>';
  return `<article class="jobSection"><div class="railHead"><h3>Claims</h3><button onclick="setJobScopedModule('claims','${job.id}')">Open</button></div><div class="jobRows">${claimRows}</div><div class="claimBuilder"><h4>Ready for progress claim</h4>${picks}<input id="claimNotes" placeholder="Claim note / month"><button id="draftClaimFromCompleted" class="primary">Draft claim from selected</button></div></article>`;
}
function jobPurchaseOrdersPanel(job,pos,materials,suppliers){
  const rows=pos.length?pos.map(p=>`<p><b>${p.supplier||'Supplier pending'}</b><span>${p.description||'Materials order'}</span><small>${money(p.value||0)}</small><em>${p.status||'Draft'}</em></p>`).join(''):'<div class="emptySmall">No purchase orders raised for this job yet.</div>';
  return `<article class="jobSection"><div class="railHead"><h3>Purchase Orders</h3><div><button data-init-po="1">Initiate PO</button><button onclick="setJobScopedModule('purchase-orders','${job.id}')">Open</button></div></div><div class="poStatusGrid"><span>Draft</span><b>${pos.filter(p=>/draft/i.test(p.status||'')).length}</b><span>Issued</span><b>${pos.filter(p=>/issued|approved/i.test(p.status||'')).length}</b><span>Awaiting delivery</span><b>${pos.filter(p=>/await|ordered/i.test(p.status||'')).length}</b><span>Received</span><b>${pos.filter(p=>/received|closed/i.test(p.status||'')).length}</b></div><div class="jobRows">${rows}</div><div class="poHint">${materials.length} BOQ item${materials.length===1?'':'s'} ready to select from Bill of Materials and raise into a PO.</div></article>`;
}
function jobMaterialsPanel(job,materials,q,suppliers=[]){
  const quoteItems=(q?.items||[]).map(i=>({job_id:job.id,quote_id:q.id,code:i.code,item:i.description,qty:i.qty,unit:i.unit,rate:i.rate,value:i.total,status:'From quote'}));
  const rows=materials.length?materials:quoteItems;
  const content=rows.length?`<div class="materialPickList">${rows.map((m,i)=>`<label><input type="checkbox" data-po-material="${safe(m.id||`quote-${i}`)}" checked><span><b>${safe(m.item||m.description||'Material')}</b><small>${safe(`${m.qty||1} ${m.unit||'ea'} / ${m.code||m.category||'BOQ'}`)}</small></span><strong>${money(m.value||m.total||0)}</strong></label>`).join('')}</div>`:'<div class="emptySmall">No BOQ materials for this job yet. Add items or convert a quote to populate this list.</div>';
  return `<article class="jobSection wide"><div class="railHead"><h3>Bill of Materials / Procurement</h3><div><button data-job-add="materials">+ Add item</button><button onclick="setJobScopedModule('materials','${job.id}')">Open</button></div></div>${content}<div class="poBuilder"><select id="poFromBomSupplier">${suppliers.map(s=>`<option>${safe(s.name)}</option>`).join('')||'<option>Supplier pending</option>'}</select><select id="poFromBomStatus"><option>Draft</option><option>Issued</option><option>Awaiting delivery</option><option>Received</option></select><input id="poFromBomNotes" placeholder="PO notes / amendments"><button id="raisePoFromBom" class="primary">Raise PO from selected</button></div></article>`;
}
function jobTimesheetsPanel(job,rows){
  const byStaff=new Map();
  rows.forEach(r=>{const code=r.staff_code||r.staff||'Staff'; const rec=byStaff.get(code)||{code,name:r.staff||code,hours:0,days:new Set(),rows:[]}; rec.hours+=Number(r.hours||8); if(r.date||r.day)rec.days.add(r.date||r.day); rec.rows.push(r); byStaff.set(code,rec);});
  const content=byStaff.size?[...byStaff.values()].map(s=>`<button class="staffTimeCard" data-job-staff-time="${safe(s.code)}"><b>${safe(s.name)}</b><span>${s.hours} hrs</span><small>${s.days.size} day${s.days.size===1?'':'s'} on this job</small></button>`).join(''):'<div class="emptySmall">No staff hours recorded or generated for this job yet.</div>';
  return `<article class="jobSection"><div class="railHead"><h3>Timesheets</h3><div><button data-job-add="timesheets">+ Add time</button><button onclick="setJobScopedModule('timesheets','${job.id}')">Open all</button></div></div><div class="staffTimeGrid">${content}</div></article>`;
}
function jobPhotoPanel(job,photos){
  const cats=['Pre works','Construction works','Completion'];
  return `<article class="jobSection wide"><div class="railHead"><h3>Photos</h3><div><button data-job-add="photos">Upload / Take photo</button><button onclick="setJobScopedModule('photos','${job.id}')">Open</button></div></div><div class="photoCats">${cats.map(cat=>{const rows=photos.filter(p=>String(p.category||'Pre works')===cat); return `<section><h4>${cat}</h4><div class="photoGrid">${rows.length?rows.map((p,i)=>`<div>${p.url?`<img src="${safe(p.url)}" alt="${safe(p.title||cat)}">`:`<span>${icon('photo')}</span>`}<small>${safe(p.title||cat+' '+(i+1))}</small></div>`).join(''):`<div><span>${icon('photo')}</span><small>No ${cat.toLowerCase()} photos yet</small></div>`}</div></section>`}).join('')}</div></article>`;
}
function jobScopedForm(name,job){
  const defaults={claims:{job_id:job.id,description:'',value:0,status:'Draft'},permits:{job_id:job.id,permit:'',type:'',status:'Required'},photos:{job_id:job.id,title:'',category:'Pre works',url:'',status:'Draft'},materials:{job_id:job.id,item:'',qty:1,unit:'ea',status:'Required'},timesheets:{staff:'',job_id:job.id,site:job.site,day:'',date:'',hours:8,status:'Draft'},quotes:{quote_number:'',client:job.client,site:job.site,status:'Draft',scope:'',items:[]}};
  if(name==='quotes') return quoteForm(defaults.quotes);
  if(name==='photos') return photoUploadForm(job);
  genericForm(name,defaults[name]||{job_id:job.id,title:'',status:'Draft'},fields[name]||['job_id','title','status'],jobsWorkspacePage);
}
function photoUploadForm(job){
  const host=$('#form'); if(!host)return;
  let selectedData='';
  host.innerHTML=`<div class="form photoUploadForm"><h3>Upload / Take Photo - ${safe(job.job_number||job.site)}</h3>
    <div class="formGrid">
      <input id="photoTitle" placeholder="Photo title">
      <select id="photoCategory"><option>Pre works</option><option>Construction works</option><option>Completion</option></select>
      <select id="photoStatus"><option>Draft</option><option>Filed</option><option>Reviewed</option></select>
      <input id="photoUrl" placeholder="Or paste photo / folder link">
    </div>
    <div class="photoActions">
      <label class="photoButton">${icon('photo')} Take photo<input id="photoCamera" type="file" accept="image/*" capture="environment"></label>
      <label class="photoButton">${icon('file')} Upload photo<input id="photoFile" type="file" accept="image/*"></label>
    </div>
    <div id="photoPreview" class="photoPreview emptySmall">No photo selected yet.</div>
    <textarea id="photoNotes" placeholder="Notes / location / chainage"></textarea>
    <div class="actions"><button id="savePhoto">Save photo record</button><button id="cancelPhoto">Cancel</button></div>
  </div>`;
  function preview(file){
    if(!file)return;
    const reader=new FileReader();
    reader.onload=()=>{selectedData=reader.result; $('#photoPreview').innerHTML=`<img src="${selectedData}" alt="Selected photo"><span>${safe(file.name)}</span>`};
    reader.readAsDataURL(file);
  }
  $('#photoCamera').onchange=e=>preview(e.target.files?.[0]);
  $('#photoFile').onchange=e=>preview(e.target.files?.[0]);
  $('#cancelPhoto').onclick=()=>host.innerHTML='';
  $('#savePhoto').onclick=async()=>{
    await api('photos',{method:'POST',body:JSON.stringify({job_id:job.id,title:$('#photoTitle').value||`${$('#photoCategory').value} photo`,category:$('#photoCategory').value,url:selectedData||$('#photoUrl').value,status:$('#photoStatus').value,notes:$('#photoNotes').value,site:job.site,client:job.client})});
    jobsWorkspacePage();
  };
  revealForm('Photo upload form opened.');
}
function initiateJobPo(job,materials,suppliers){
  const description=materials.length?materials.map(m=>`${m.qty||1} ${m.unit||'ea'} ${m.item||m.description||'Material'}`).join('; '):'Materials from BOQ';
  const value=materials.reduce((s,m)=>s+Number(m.value||m.total||0),0);
  const host=$('#form'); if(!host)return;
  host.innerHTML=`<div class="form"><h3>Initiate Purchase Order - ${safe(job.job_number||job.site)}</h3><div class="formGrid">
    <select id="poSupplier">${suppliers.map(s=>`<option>${safe(s.name)}</option>`).join('')||'<option>Supplier pending</option>'}</select>
    <input id="poValue" type="number" step="0.01" placeholder="Value" value="${value}">
    <select id="poStatus"><option>Draft</option><option>Issued</option><option>Approved</option><option>Received</option></select>
  </div><textarea id="poDescription" placeholder="PO materials">${safe(description)}</textarea><div class="profileRows">${materials.map(m=>`<article><div><b>${safe(m.item||m.description||'Material')}</b><span>${safe(`${m.qty||1} ${m.unit||'ea'}`)}</span><small>${money(m.value||m.total||0)}</small></div></article>`).join('')||'<div class="emptySmall">No BOQ materials on this job yet.</div>'}</div><div class="actions"><button id="saveJobPo">Save PO</button><button id="cancelJobPo">Cancel</button></div></div>`;
  $('#cancelJobPo').onclick=()=>host.innerHTML='';
  $('#saveJobPo').onclick=async()=>{
    await api('purchase-orders',{method:'POST',body:JSON.stringify({supplier:$('#poSupplier').value,job_id:job.id,description:$('#poDescription').value,value:Number($('#poValue').value||0),status:$('#poStatus').value})});
    jobsWorkspacePage();
  };
  revealForm('Purchase order form opened.');
}
async function fieldRecordsPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading field records...</div>';
  let [jobs,assets,staff,actions,photos]=await Promise.all([api('jobs'),getEquipment(),api('staff'),api('actions'),api('photos')]);
  c.innerHTML=`<div class="page fieldRecordsPage"><div class="pageHead">${pageTitle('Field Records')}<div><button onclick="location.href='/api/exports/actions'">Export CSV</button></div></div>
    <section class="stats" id="fieldStats"></section>
    <div class="form fieldWorkflowForm"><h3>New Field Record</h3><div class="formGrid">
      <label>Record type<select id="fwType"><option>Pre-start</option><option>Defect</option><option>Site Photo</option><option>Safety Observation</option><option>On Site Commencement</option><option>Work Complete</option></select></label>
      <label>Job<select id="fwJob"><option value="">Depot / no job</option>${jobs.map(j=>`<option value="${safe(j.id)}">${safe(j.job_number||j.id)} - ${safe(j.site||'')}</option>`).join('')}</select></label>
      <label>Schedule<select id="fwSchedule"><option value="">No schedule link</option></select></label>
      <label>Plant / vehicle<select id="fwAsset"><option value="">No asset</option>${assets.map(a=>`<option value="${safe(a.code)}">${safe(a.code)} - ${safe(a.name)}</option>`).join('')}</select></label>
      <label>Completed by<select id="fwStaff"><option value="">Select staff</option>${staff.map(s=>`<option value="${safe(s.short_name||s.id)}">${safe(s.short_name||initials(s.full_name))} - ${safe(s.full_name||'')}</option>`).join('')}</select></label>
      <label>Severity<select id="fwPriority"><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
      <label>Status<select id="fwStatus"><option>Open</option><option>Complete</option><option>Action Required</option><option>Closed</option></select></label>
    </div><div class="checkGrid"><label><input type="checkbox" id="chkVisual"> Visual condition checked</label><label><input type="checkbox" id="chkFluid"> Fluids / leaks checked</label><label><input type="checkbox" id="chkLights"> Lights / beacons checked</label><label><input type="checkbox" id="chkSafety"> Safety equipment checked</label></div>
    <textarea id="fwNotes" placeholder="Notes, defect details, site update or inspection comments"></textarea><input id="fwPhoto" placeholder="Photo URL / file reference"><div class="actions"><button id="saveFieldRecord">Save Field Record</button></div></div>
    <div class="quoteToolbar"><input id="fieldSearch" placeholder="Search records..."><select id="fieldFilter"><option value="">All Types</option><option>Pre-start</option><option>Defect</option><option>Site Photo</option><option>Safety Observation</option><option>On Site Commencement</option><option>Work Complete</option></select></div><div id="fieldLog"></div></div>`;
  async function reload(){[jobs,assets,staff,actions,photos]=await Promise.all([api('jobs'),getEquipment(),api('staff'),api('actions'),api('photos')]);}
  async function refreshScheduleOptions(){
    const schedules=await api('schedules');
    const jobId=$('#fwJob').value;
    const rows=schedules.filter(s=>!jobId||String(s.job_id)===String(jobId));
    $('#fwSchedule').innerHTML='<option value="">No schedule link</option>'+rows.map(s=>`<option value="${safe(s.id)}">${safe([s.date||s.day,s.site,s.task].filter(Boolean).join(' - '))}</option>`).join('');
  }
  function draw(){
    const q=($('#fieldSearch')?.value||'').toLowerCase(), type=$('#fieldFilter')?.value||'';
    const list=actions.filter(a=>(!type||String(a.workflow_type)===type)&&[a.workflow_type,a.title,a.owner,a.status,a.priority,a.asset_code,a.job_number,a.site,a.notes].join(' ').toLowerCase().includes(q));
    $('#fieldStats').innerHTML=`${statCard('Field Records',actions.length,'total')}${statCard('Pre-starts',actions.filter(a=>a.workflow_type==='Pre-start').length,'completed')}${statCard('Defects',actions.filter(a=>a.workflow_type==='Defect'&&!statusMatches(a.status,['closed','resolved'])).length,'open','danger')}${statCard('Photos',photos.length,'filed')}`;
    $('#fieldLog').innerHTML=list.map(a=>`<article class="record fieldRecord"><div class="railHead"><h3>${safe(a.workflow_type||'Field Record')} - ${safe(a.title||'')}</h3><span class="tag ${a.priority==='Critical'?'danger':''}">${safe(a.status||'Open')}</span></div><p><b>Job:</b> ${safe(a.job_number||a.job_id||'Depot')} &nbsp; <b>Site:</b> ${safe(a.site||'')}<br><b>Asset:</b> ${safe(a.asset_code||'None')} &nbsp; <b>By:</b> ${safe(a.owner||a.staff_code||'')}</p><p>${safe(a.notes||'')}</p>${a.photo_url?`<img class="fieldThumb" src="${safe(a.photo_url)}" alt="">`:''}<div class="actions"><button data-close-action="${safe(a.id)}">Close</button><button class="dangerBtn" data-delete-action="${safe(a.id)}">Delete</button></div></article>`).join('')||'<div class="empty">No field records yet.</div>';
    document.querySelectorAll('[data-close-action]').forEach(b=>b.onclick=async()=>{await api('actions/'+b.dataset.closeAction,{method:'PUT',body:JSON.stringify({status:'Closed'})}); await reload(); draw();});
    document.querySelectorAll('[data-delete-action]').forEach(b=>b.onclick=async()=>{if(confirm('Delete field record?')){await api('actions/'+b.dataset.deleteAction,{method:'DELETE'}); await reload(); draw();}});
  }
  $('#fwJob').onchange=refreshScheduleOptions;
  $('#saveFieldRecord').onclick=async()=>{
    const job=jobById(jobs,$('#fwJob').value), asset=assetByAnyCode(assets,$('#fwAsset').value), photo=$('#fwPhoto').value.trim(), type=$('#fwType').value, notes=$('#fwNotes').value.trim();
    const payload={workflow_type:type,title:`${type}${asset.code?` - ${asset.code}`:''}`,owner:$('#fwStaff').value,staff_code:$('#fwStaff').value,priority:$('#fwPriority').value,status:$('#fwStatus').value,job_id:job.id||'',job_number:job.job_number||'',site:job.site||asset.site||'',schedule_id:$('#fwSchedule').value,asset_code:asset.code||'',notes,checks:{visual:$('#chkVisual').checked,fluids:$('#chkFluid').checked,lights:$('#chkLights').checked,safety:$('#chkSafety').checked},photo_url:photo,created_at:new Date().toISOString(),live_feed:true};
    await api('actions',{method:'POST',body:JSON.stringify(payload)});
    if(photo) await api('photos',{method:'POST',body:JSON.stringify({job_id:job.id||'',title:payload.title,category:type==='Site Photo'?'Construction works':'Pre works',url:photo,status:'Filed',asset_code:asset.code||'',site:payload.site})});
    if(asset.id&&type==='Defect'){const profile={...(asset.profile||{}),defects:[{title:payload.title,date:isoDate(new Date()),status:payload.status,severity:payload.priority,notes},...((asset.profile||{}).defects||[])]}; await api('assets/'+asset.id,{method:'PUT',body:JSON.stringify({profile,status:payload.priority==='Critical'?'Out of Service':asset.status})}); equipmentCache=null;}
    $('#fwNotes').value=''; $('#fwPhoto').value=''; await reload(); await refreshScheduleOptions(); draw(); toast('Field record saved.');
  };
  $('#fieldSearch').oninput=draw; $('#fieldFilter').onchange=draw; await refreshScheduleOptions(); draw(); wireButtonFallbacks(c);
}
async function crewDailyPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading crew daily run sheet...</div>';
  let [jobs,schedules,staff,assets,tasks,actions]=await Promise.all([api('jobs'),api('schedules'),api('staff'),getEquipment(),api('tasks'),api('actions')]);
  const dateRows=visibleScheduleDays();
  c.innerHTML=`<div class="page crewDailyPage"><div class="pageHead">${pageTitle('Crew Daily Run Sheet')}<div><button id="refreshCrewDaily">Refresh</button><button onclick="go('actions')">Field Records</button></div></div><section class="stats" id="crewStats"></section><div class="quoteToolbar"><select id="crewDate">${dateRows.map(d=>`<option value="${safe(d.date)}">${safe(d.label.replace('|',' '))}</option>`).join('')}</select><select id="crewPerson"><option value="">All Staff</option>${staff.map(s=>`<option value="${safe(s.short_name||s.id)}">${safe(s.short_name||initials(s.full_name))} - ${safe(s.full_name||'')}</option>`).join('')}</select><input id="crewSearch" placeholder="Search site, task, staff, asset..."></div><div id="crewBoard"></div></div>`;
  async function reload(){[jobs,schedules,staff,assets,tasks,actions]=await Promise.all([api('jobs'),api('schedules'),api('staff'),getEquipment(),api('tasks'),api('actions')]);}
  async function log(s,type,extra={}){const j=jobById(jobs,s.job_id); await api('actions',{method:'POST',body:JSON.stringify({workflow_type:type,title:extra.title||type,schedule_id:s.id,job_id:s.job_id||'',job_number:j.job_number||'',site:s.site||j.site||'',asset_code:extra.asset_code||'',staff_code:extra.staff_code||'',owner:extra.owner||'',status:extra.status||'Complete',priority:extra.priority||'Normal',notes:extra.notes||'',created_at:new Date().toISOString(),live_feed:true})});}
  function draw(){
    const date=$('#crewDate').value, person=$('#crewPerson').value, q=($('#crewSearch').value||'').toLowerCase();
    const rows=schedules.filter(s=>(scheduleDateKey(s)===date)&&(!person||(s.staff||[]).map(String).includes(String(person)))&&[s.site,s.task,s.status,(s.staff||[]).join(' '),(s.assets||[]).join(' ')].join(' ').toLowerCase().includes(q));
    $('#crewStats').innerHTML=`${statCard('Activities',rows.length,date)}${statCard('Staff',new Set(rows.flatMap(s=>s.staff||[])).size,'scheduled')}${statCard('Assets',new Set(rows.flatMap(s=>s.assets||[])).size,'allocated')}${statCard('Pre-starts',rows.reduce((n,s)=>n+scheduleLiveState(s,actions).prestartsDone,0),'actualised')}`;
    $('#crewBoard').innerHTML=rows.map(s=>{const j=jobById(jobs,s.job_id), state=scheduleLiveState(s,actions), linkedTasks=tasks.filter(t=>relatedToJob(t,j)); return `<article class="record runSheetCard"><div class="railHead"><div><h3>${safe(s.task||'Scheduled Activity')}</h3><p>${safe(j.job_number||s.job_id||'')} / ${safe(s.site||j.site||'')}</p></div><span class="tag ${state.overdue?'danger':''}">${state.commenced?'On site':state.overdue?'Pre-start overdue':s.status||'Planned'}</span></div><h4>Staff actualisation</h4><div class="chipRows">${(s.staff||[]).map(code=>{const p=staffByAnyCode(staff,code), ok=actionFor(actions,s.id,'Staff Onsite',code); return `<button class="${ok?'done':''}" data-staff-on="${safe(s.id)}" data-staff="${safe(code)}">${safe(code)}${p.full_name?` - ${safe(p.full_name)}`:''}</button>`}).join('')||'<span class="emptySmall">No staff assigned.</span>'}</div><h4>Plant pre-starts</h4><div class="profileRows">${(s.assets||[]).map(code=>{const a=assetByAnyCode(assets,code), ok=actionFor(actions,s.id,'Pre-start',code); return `<article><img src="${safe(a.image||'/brand/amtek-symbol.png')}" alt=""><div><b>${safe(code)}</b><span>${safe(a.name||a.display_name||'')}</span><small>${ok?'Pre-start complete':'Pre-start required'}</small></div><button data-prestart="${safe(s.id)}" data-asset="${safe(code)}">${ok?'Done':'Complete pre-start'}</button></article>`}).join('')||'<div class="emptySmall">No plant allocated.</div>'}</div><h4>Job tasks</h4><div class="profileRows">${linkedTasks.map(t=>`<article><div><b>${safe(t.name||t.title||t.task||'Task')}</b><span>${safe(t.phase||'')}</span></div><select data-task-status="${safe(t.id)}"><option ${t.status==='Planned'?'selected':''}>Planned</option><option ${t.status==='In Progress'?'selected':''}>In Progress</option><option ${/done|complete/i.test(t.status||'')?'selected':''}>Complete</option></select><button data-save-task="${safe(t.id)}">Save</button></article>`).join('')||'<div class="emptySmall">No linked tasks.</div>'}</div><div class="actions"><button data-onsite="${safe(s.id)}">Commence works</button><button data-workdone="${safe(s.id)}">Complete works</button></div></article>`}).join('')||'<div class="empty">No scheduled work for this view.</div>';
    document.querySelectorAll('[data-prestart]').forEach(b=>b.onclick=async()=>{const s=schedules.find(x=>String(x.id)===String(b.dataset.prestart)); await log(s,'Pre-start',{asset_code:b.dataset.asset,title:`Pre-start complete - ${b.dataset.asset}`}); await reload(); draw();});
    document.querySelectorAll('[data-staff-on]').forEach(b=>b.onclick=async()=>{const s=schedules.find(x=>String(x.id)===String(b.dataset.staffOn)); await log(s,'Staff Onsite',{staff_code:b.dataset.staff,title:`${b.dataset.staff} actualised onsite`}); await reload(); draw();});
    document.querySelectorAll('[data-onsite]').forEach(b=>b.onclick=async()=>{const s=schedules.find(x=>String(x.id)===String(b.dataset.onsite)); await log(s,'On Site Commencement',{title:'Crew commenced work on site',status:'In Progress'}); await api('schedules/'+s.id,{method:'PUT',body:JSON.stringify({status:'In Progress',commenced_at:new Date().toISOString()})}); await reload(); draw();});
    document.querySelectorAll('[data-workdone]').forEach(b=>b.onclick=async()=>{const s=schedules.find(x=>String(x.id)===String(b.dataset.workdone)); await log(s,'Work Complete',{title:'Scheduled works completed'}); await api('schedules/'+s.id,{method:'PUT',body:JSON.stringify({status:'Complete',completed_at:new Date().toISOString()})}); await reload(); draw();});
    document.querySelectorAll('[data-save-task]').forEach(b=>b.onclick=async()=>{const id=b.dataset.saveTask,status=document.querySelector(`[data-task-status="${CSS.escape(id)}"]`).value; await api('tasks/'+id,{method:'PUT',body:JSON.stringify({status})}); await reload(); draw();});
  }
  $('#crewDate').value=isoDate(new Date()); if(!$('#crewDate').value) $('#crewDate').selectedIndex=0;
  $('#crewDate').onchange=draw; $('#crewPerson').onchange=draw; $('#crewSearch').oninput=draw; $('#refreshCrewDaily').onclick=async()=>{await reload(); draw();}; draw(); wireButtonFallbacks(c);
}
async function supervisorControlPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading supervisor control...</div>';
  let [jobs,schedules,staff,assets,tasks,actions,risks]=await Promise.all([api('jobs'),api('schedules'),api('staff'),getEquipment(),api('tasks'),api('actions'),api('risks')]);
  c.innerHTML=`<div class="page supervisorPage"><div class="pageHead">${pageTitle('Supervisor Control')}<button id="refreshSupervisor">Refresh</button></div><section class="stats" id="supervisorStats"></section><div class="quoteToolbar"><select id="supDate">${visibleScheduleDays().map(d=>`<option value="${safe(d.date)}">${safe(d.label.replace('|',' '))}</option>`).join('')}</select><select id="supFilter"><option value="">All Issues</option><option>Asset</option><option>Staff</option><option>Pre-start</option><option>Defect</option><option>Task</option><option>Risk</option></select><input id="supSearch" placeholder="Search job, asset, staff, risk..."></div><div id="supervisorBoard"></div></div>`;
  async function reload(){[jobs,schedules,staff,assets,tasks,actions,risks]=await Promise.all([api('jobs'),api('schedules'),api('staff'),getEquipment(),api('tasks'),api('actions'),api('risks')]);}
  function buildIssues(date){const rows=schedules.filter(s=>scheduleDateKey(s)===date), issues=[], assetBookings={}, staffBookings={}; rows.forEach(s=>{(s.assets||[]).forEach(a=>assetBookings[a]=[...(assetBookings[a]||[]),s]);(s.staff||[]).forEach(x=>staffBookings[x]=[...(staffBookings[x]||[]),s]); const st=scheduleLiveState(s,actions); if(st.overdue) issues.push({type:'Pre-start',severity:'High',title:`Pre-start overdue: ${s.site||s.task}`,detail:`${st.prestartsDone}/${st.assetsRequired} plant actualised`,schedule:s});}); Object.entries(assetBookings).filter(([,v])=>v.length>1).forEach(([code,v])=>issues.push({type:'Asset',severity:'High',title:`Asset double booked: ${code}`,detail:v.map(r=>r.site||r.task).join(' / '),asset:assetByAnyCode(assets,code)})); Object.entries(staffBookings).filter(([,v])=>v.length>1).forEach(([code,v])=>issues.push({type:'Staff',severity:'High',title:`Staff double booked: ${code}`,detail:v.map(r=>r.site||r.task).join(' / ')})); assets.filter(isAssetUnavailable).forEach(a=>issues.push({type:'Asset',severity:'Critical',title:`Asset unavailable: ${a.code}`,detail:assetUnavailableReason(a)||a.name,asset:a})); actions.filter(a=>a.workflow_type==='Defect'&&!statusMatches(a.status,['closed','resolved'])).forEach(a=>issues.push({type:'Defect',severity:a.priority||'Medium',title:a.title||'Open defect',detail:a.notes||a.asset_code,action:a})); tasks.filter(t=>!statusMatches(t.status,['done','complete','completed'])).forEach(t=>issues.push({type:'Task',severity:'Medium',title:t.name||t.task||'Open task',detail:t.job_id||t.status,task:t})); risks.filter(r=>!statusMatches(r.status,['closed'])).forEach(r=>issues.push({type:'Risk',severity:r.severity||'Medium',title:r.risk||r.title||'Open risk',detail:r.job_id||r.status,risk:r})); return issues;}
  function draw(){const date=$('#supDate').value, filter=$('#supFilter').value, q=($('#supSearch').value||'').toLowerCase(); let issues=buildIssues(date); if(filter)issues=issues.filter(i=>i.type===filter); issues=issues.filter(i=>[i.type,i.severity,i.title,i.detail,i.asset?.code].join(' ').toLowerCase().includes(q)); $('#supervisorStats').innerHTML=`${statCard('Issues',issues.length,date,issues.length?'danger':'')}${statCard('Critical',issues.filter(i=>i.severity==='Critical').length,'urgent','danger')}${statCard('Pre-start',issues.filter(i=>i.type==='Pre-start').length,'alerts')}${statCard('Defects',issues.filter(i=>i.type==='Defect').length,'open')}`; $('#supervisorBoard').innerHTML=issues.map(i=>`<article class="record controlIssue"><div>${i.asset?`<img src="${safe(i.asset.image||'/brand/amtek-symbol.png')}" alt="">`:''}</div><div><h3>${safe(i.title)}</h3><p><b>${safe(i.type)}</b> <span class="tag ${i.severity==='Critical'?'danger':''}">${safe(i.severity)}</span></p><p>${safe(i.detail||'')}</p></div></article>`).join('')||'<div class="empty">No supervisor issues for this view.</div>';}
  $('#supDate').value=isoDate(new Date()); $('#supDate').onchange=draw; $('#supFilter').onchange=draw; $('#supSearch').oninput=draw; $('#refreshSupervisor').onclick=async()=>{await reload(); draw();}; draw(); wireButtonFallbacks(c);
}
async function projectManagementControlPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading PM control...</div>';
  let [jobs,schedules,tasks,claims,pos,actions]=await Promise.all([api('jobs'),api('schedules'),api('tasks'),api('claims'),api('purchase-orders'),api('actions')]);
  c.innerHTML=`<div class="page pmControlPage"><div class="pageHead">${pageTitle('Project Management Control')}<button id="refreshPmControl">Refresh</button></div><section class="stats" id="pmStats"></section><div class="quoteToolbar"><select id="pmPerson"><option value="">All PM / SS</option>${[...new Set(schedules.flatMap(s=>[s.pm,s.ss]).filter(Boolean))].map(x=>`<option>${safe(x)}</option>`).join('')}</select><select id="pmFilter"><option value="">All Tasks</option><option>Planned</option><option>In Progress</option><option>Complete</option></select><input id="pmSearch" placeholder="Search jobs, sites, tasks..."></div><div id="pmBoard"></div></div>`;
  async function reload(){[jobs,schedules,tasks,claims,pos,actions]=await Promise.all([api('jobs'),api('schedules'),api('tasks'),api('claims'),api('purchase-orders'),api('actions')]);}
  function draw(){const person=$('#pmPerson').value, filter=$('#pmFilter').value, q=($('#pmSearch').value||'').toLowerCase(); const rows=schedules.filter(s=>(!person||s.pm===person||s.ss===person)&&(!filter||String(s.status||'')===filter)&&[s.site,s.task,s.status,s.pm,s.ss,s.job_number].join(' ').toLowerCase().includes(q)); $('#pmStats').innerHTML=`${statCard('Scheduled tasks',rows.length,'visible')}${statCard('In progress',rows.filter(s=>statusMatches(s.status,['progress'])).length,'live')}${statCard('Completed',rows.filter(s=>statusMatches(s.status,['complete'])).length,'done')}${statCard('POs / Claims',`${pos.length}/${claims.length}`,'commercial')}`; $('#pmBoard').innerHTML=rows.map(s=>{const j=jobById(jobs,s.job_id), linkedTasks=tasks.filter(t=>relatedToJob(t,j)); return `<article class="record pmTodo"><div class="railHead"><div><h3>${safe(s.task||'Scheduled works')}</h3><p>${safe(j.job_number||s.job_number||'')} / ${safe(s.site||j.site||'')}</p></div><span class="tag">${safe(s.status||'Planned')}</span></div><div class="pmMeta"><span>PM: <b>${safe(s.pm||'Unassigned')}</b></span><span>SS: <b>${safe(s.ss||'Unassigned')}</b></span><span>Date: <b>${safe(s.date||s.day||'')}</b></span></div><h4>Linked job tasks</h4><div class="profileRows">${linkedTasks.map(t=>`<article><div><b>${safe(t.name||t.task||'Task')}</b><span>${safe(t.phase||'')}</span></div><small>${safe(t.status||'Planned')}</small></article>`).join('')||'<div class="emptySmall">No linked quote/job tasks.</div>'}</div><h4>Field feed</h4>${actions.filter(a=>String(a.schedule_id)===String(s.id)).slice(0,4).map(a=>`<div class="miniRow"><span>${safe(a.workflow_type)} - ${safe(a.title||'')}</span><small>${safe(new Date(a.created_at||Date.now()).toLocaleString())}</small></div>`).join('')||'<div class="emptySmall">No field updates yet.</div>'}</article>`}).join('')||'<div class="empty">No PM control tasks for this view.</div>';}
  $('#pmPerson').onchange=draw; $('#pmFilter').onchange=draw; $('#pmSearch').oninput=draw; $('#refreshPmControl').onclick=async()=>{await reload(); draw();}; draw(); wireButtonFallbacks(c);
}
async function loadRateLibrary(){try{return await api('rate-library')}catch{return[]}}
async function alertsPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading alerts...</div>';
  const [ex,staff,assets]=await Promise.all([api('dashboard/exceptions'),api('staff'),api('assets')]);
  const licenceAlerts=staff.flatMap(s=>(s.tickets||[]).filter(t=>t.expiry).map(t=>({type:'Licence / ticket',owner:s.full_name,item:t.name,date:t.expiry,status:'Expiry tracked'})));
  const assetAlerts=assets.filter(a=>/out|service|retired|offline/i.test(a.status||'')).map(a=>({type:'Asset',owner:a.asset_code||a.display_name,item:a.status,date:'',status:a.location||'Depot'}));
  const rows=[...ex.map(e=>({type:'Schedule / availability',owner:e.message,item:'',date:'',status:'Open'})),...licenceAlerts,...assetAlerts];
  c.innerHTML=`<div class="page"><div class="pageHead">${pageTitle('Alerts')}<div><button id="refreshAlerts">Refresh</button><button onclick="go('staff')">Staff licences</button><button onclick="go('assets')">Asset register</button></div></div><table><thead><tr><th>Type</th><th>Owner</th><th>Item</th><th>Date</th><th>Status</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${safe(r.type)}</td><td>${safe(r.owner)}</td><td>${safe(r.item)}</td><td>${safe(r.date)}</td><td>${safe(r.status)}</td></tr>`).join('')}</tbody></table>${!rows.length?'<div class="empty">No active alerts.</div>':''}</div>`;
  $('#refreshAlerts').onclick=alertsPage;
  wireButtonFallbacks(c);
}
async function settingsPage(){
  const c=$('#content');
  c.innerHTML=`<div class="page"><div class="pageHead">${pageTitle('Settings')}<div><button id="clearLocalSchedule">Clear local schedule</button><button id="refreshAssets">Refresh asset register</button></div></div><div class="cards"><article class="record"><h3>Access groups</h3><p>Civil, Electrical, Projects, Management, Director and Administrator are available for staff roles and scheduling colours.</p><div class="actions">${accessGroups.map(g=>`<button data-role="${g}">${g}</button>`).join('')}</div></article><article class="record"><h3>Data exports</h3><p>Download the JSON-backed registers while this prototype is local.</p><div class="actions"><button onclick="location.href='/api/exports/jobs'">Jobs CSV</button><button onclick="location.href='/api/exports/quotes'">Quotes CSV</button><button onclick="location.href='/api/exports/materials'">Materials CSV</button><button onclick="location.href='/api/exports/staff'">Staff CSV</button></div></article><article class="record"><h3>Cloud path</h3><p>Next technical step: move these JSON registers into Supabase tables, Supabase Storage, and Microsoft Entra/Auth roles.</p><div class="actions"><button onclick="go('reports')">Open reports</button><button onclick="go('materials')">Review BOQ data</button></div></article></div></div>`;
  $('#clearLocalSchedule').onclick=()=>{if(confirm('Clear local schedule assignments?')){scheduleAssignments={}; saveScheduleAssignments(); toast('Schedule cleared.')}};
  $('#refreshAssets').onclick=()=>{equipmentCache=null; toast('Asset register refreshed from backend.')};
  document.querySelectorAll('[data-role]').forEach(btn=>btn.onclick=()=>toast(`${btn.dataset.role} access group selected.`));
  wireButtonFallbacks(c);
}
async function quoteRegisterPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading quote register...</div>';
  const scopedJobId=localStorage.getItem('amtek_job_scope');
  const jobs=await api('jobs');
  const scopedJob=jobs.find(j=>String(j.id)===String(scopedJobId));
  let rows=(await api('quotes')).filter(q=>!scopedJob||relatedToJob(q,scopedJob));
  c.innerHTML=`<div class="page quoteRegisterPage"><div class="pageHead">${scopedJob?scopedTitle('Quote Register',scopedJob):pageTitle('Quote Register')}<div><button id="newQuote">+ New Quote</button><button onclick="location.href='/api/exports/quotes'">Export Register CSV</button></div></div><section class="stats quoteStats" id="quoteStats"></section><div class="quoteToolbar"><input id="quoteSearch" placeholder="Search quote number, client, site, scope..."><select id="quoteFilter"><option value="">All Statuses</option><option>Draft</option><option>Open</option><option>Sent</option><option>Awarded</option><option>Rejected</option></select></div><div id="form"></div><div id="quoteRegister"></div></div>`;
  const totalValue=list=>list.reduce((sum,q)=>sum+Number(q.total ?? qtotal(q)),0);
  const statusCount=status=>rows.filter(q=>String(q.status||'Draft')===status).length;
  function stat(label,value,sub,tone=''){return `<article class="record miniStat ${tone}"><small>${label}</small><b>${value}</b><span>${sub}</span></article>`}
  function drawStats(){ $('#quoteStats').innerHTML=`${stat('Total Quotes',rows.length,money(totalValue(rows)))}${stat('Open',statusCount('Open')+statusCount('Draft'),'being prepared')}${stat('Sent',statusCount('Sent'),'awaiting response')}${stat('Awarded',statusCount('Awarded')+statusCount('Accepted'),'ready / converted')}${stat('Rejected',statusCount('Rejected'),'closed','danger')}`; }
  function filteredRows(){const qstr=($('#quoteSearch')?.value||'').toLowerCase(), st=$('#quoteFilter')?.value||''; return rows.filter(q=>(!st||String(q.status||'Draft')===st)&&[q.quote_number,q.client,q.site,q.scope,q.status,q.id].join(' ').toLowerCase().includes(qstr));}
  function draw(){
    drawStats();
    const list=filteredRows();
    $('#quoteRegister').innerHTML=`<table class="quoteRegisterTable"><thead><tr><th>Quote</th><th>Client / Site</th><th>Status</th><th>Value</th><th>Updated</th><th>Actions</th></tr></thead><tbody>${list.map(q=>`<tr><td><b>${safe(q.quote_number||q.id)}</b><br><small>${safe(q.id||'')}</small></td><td><b>${safe(q.client||'')}</b><br>${safe(q.site||'')}<br><small>${safe(q.scope||'')}</small></td><td><span class="tag">${safe(q.status||'Draft')}</span></td><td><b>${money(q.total ?? qtotal(q))}</b></td><td><small>${q.updated_at?new Date(q.updated_at).toLocaleString():''}</small></td><td><div class="actions stackedActions"><button data-edit="${q.id}">Open / Edit</button><button data-status="Sent" data-id="${q.id}">Mark Sent</button><button data-status="Awarded" data-id="${q.id}">Award</button><button data-status="Rejected" data-id="${q.id}">Reject</button>${q.converted_job_id?`<button data-open-job="${q.converted_job_id}">Open Job</button>`:`<button data-convert="${q.id}">Convert to Job + BOQ</button>`}<button class="dangerBtn" data-del="${q.id}">Delete</button></div></td></tr>`).join('')}</tbody></table>${!list.length?'<div class="empty">No quotes match this register view.</div>':''}`;
    document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>quoteForm(rows.find(r=>String(r.id)===String(b.dataset.edit))));
    document.querySelectorAll('[data-status]').forEach(b=>b.onclick=async()=>{await api('quotes/'+b.dataset.id,{method:'PUT',body:JSON.stringify({status:b.dataset.status})}); rows=await api('quotes'); draw();});
    document.querySelectorAll('[data-convert]').forEach(b=>b.onclick=()=>convertQuoteToJob(b.dataset.convert));
    document.querySelectorAll('[data-open-job]').forEach(b=>b.onclick=()=>{localStorage.setItem('amtek_selected_job',b.dataset.openJob); go('jobs')});
    document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(confirm('Delete quote?')){await api('quotes/'+b.dataset.del,{method:'DELETE'}); rows=await api('quotes'); draw();}});
  }
  $('#newQuote').onclick=()=>quoteForm({quote_number:'',client:scopedJob?.client||'',site:scopedJob?.site||'',status:'Draft',scope:'',items:[]});
  $('#quoteSearch').oninput=draw; $('#quoteFilter').onchange=draw; draw(); wireButtonFallbacks(c);
}
async function convertQuoteToJob(id){
  const mainPo=prompt('Enter the main purchase order number before converting this quote to a job:','');
  if(!mainPo||!mainPo.trim()) return alert('A main purchase order number is required to create a job.');
  const job=await api('quotes/'+id+'/convert-to-job',{method:'POST',body:JSON.stringify({main_po_number:mainPo.trim()})});
  localStorage.setItem('amtek_selected_job',job.id);
  localStorage.removeItem('amtek_job_scope');
  alert(`Quote converted to ${job.job_number} with main PO ${job.main_po_number}.`);
  go('jobs');
}
async function boqPage(){
  const c=$('#content'); c.innerHTML='<div class="loading">Loading BOQ and materials...</div>';
  let [library,materials,jobs,quotes]=await Promise.all([api('rate-library'),api('materials'),api('jobs'),api('quotes')]);
  const scopedJobId=localStorage.getItem('amtek_job_scope');
  const scopedJob=jobs.find(j=>String(j.id)===String(scopedJobId));
  c.innerHTML=`<div class="page boqPage"><div class="pageHead">${scopedJob?scopedTitle('BOQ / Materials',scopedJob):pageTitle('BOQ / Materials')}<div><button id="addJobMaterial">+ Add Job Material</button><button id="addLibItem">+ Add Library Item</button><button onclick="location.href='/api/exports/rate-library'">Export Rate Library</button><button onclick="location.href='/api/exports/materials'">Export Job Materials</button></div></div><div class="quoteToolbar"><input id="boqSearch" placeholder="Search code, material, job or quote..."><select id="boqJob"><option value="">All jobs</option>${jobs.map(j=>`<option value="${j.id}" ${scopedJob?.id===j.id?'selected':''}>${j.job_number||j.id} - ${j.site}</option>`).join('')}</select></div><section class="jobSection wide"><div class="railHead"><h3>${scopedJob?'Selected Job Bill of Materials':'Job Bill of Materials'}</h3><button id="refreshBoq">Refresh</button></div><div id="jobMaterials"></div></section><section class="jobSection wide"><div class="railHead"><h3>Rate / Data Library</h3><small>Used by quotes, then converted into job BOQ materials.</small></div><div id="libraryRows"></div></section></div>`;
  function quoteFor(id){return quotes.find(q=>q.id===id)}
  function jobFor(id){return jobs.find(j=>j.id===id)}
  function filterText(){return ($('#boqSearch')?.value||'').toLowerCase()}
  function drawMaterials(){
    const q=filterText(), job=scopedJob?.id||$('#boqJob').value;
    const rows=materials.filter(m=>(!job||m.job_id===job)&&[m.code,m.item,m.category,m.status,jobFor(m.job_id)?.site,quoteFor(m.quote_id)?.quote_number].join(' ').toLowerCase().includes(q));
    $('#jobMaterials').innerHTML=`<table><thead><tr><th>Job</th><th>Quote</th><th>Code</th><th>Item</th><th>Qty</th><th>Unit</th><th>Value</th><th>Status</th></tr></thead><tbody>${rows.map(m=>`<tr><td>${safe(jobFor(m.job_id)?.job_number||m.job_id||'')}</td><td>${safe(quoteFor(m.quote_id)?.quote_number||m.quote_id||'')}</td><td>${safe(m.code||'')}</td><td>${safe(m.item||'')}</td><td>${safe(m.qty||'')}</td><td>${safe(m.unit||'')}</td><td>${money(m.value||0)}</td><td>${safe(m.status||'')}</td></tr>`).join('')}</tbody></table>${!rows.length?'<div class="empty">No BOQ materials yet. Convert an accepted quote to a job to populate this automatically.</div>':''}`;
  }
  function drawLibrary(){
    const q=filterText();
    const rows=library.filter(i=>[i.code,i.description,i.category,i.unit].join(' ').toLowerCase().includes(q)).slice(0,160);
    $('#libraryRows').innerHTML=`<table><thead><tr><th>Code</th><th>Description</th><th>Category</th><th>Unit</th><th>Labour hrs</th><th>Material/direct</th><th>Sell rate</th><th>Actions</th></tr></thead><tbody>${rows.map(i=>`<tr><td><b>${safe(i.code)}</b></td><td><input data-lib-id="${i.code}" data-k="description" value="${safe(i.description||'')}"></td><td><input data-lib-id="${i.code}" data-k="category" value="${safe(i.category||'')}"></td><td><input data-lib-id="${i.code}" data-k="unit" value="${safe(i.unit||'')}"></td><td><input type="number" step="0.01" data-lib-id="${i.code}" data-k="labourHoursPerUnit" value="${i.labourHoursPerUnit||0}"></td><td><input type="number" step="0.01" data-lib-id="${i.code}" data-k="benchmarkDirectCostPerUnit" value="${i.benchmarkDirectCostPerUnit ?? i.directCost ?? 0}"></td><td><b>${money(i.rate||0)}</b></td><td><button data-save-lib="${i.code}">Save</button><button class="dangerBtn" data-del-lib="${i.code}">Delete</button></td></tr>`).join('')}</tbody></table>`;
    document.querySelectorAll('[data-save-lib]').forEach(b=>b.onclick=async()=>{const code=b.dataset.saveLib, body={}; document.querySelectorAll(`[data-lib-id="${CSS.escape(code)}"]`).forEach(inp=>body[inp.dataset.k]=inp.type==='number'?Number(inp.value):inp.value); await api('rate-library/'+encodeURIComponent(code),{method:'PUT',body:JSON.stringify(body)}); library=await api('rate-library'); drawLibrary();});
    document.querySelectorAll('[data-del-lib]').forEach(b=>b.onclick=async()=>{if(confirm('Delete library item?')){await api('rate-library/'+encodeURIComponent(b.dataset.delLib),{method:'DELETE'}); library=await api('rate-library'); drawLibrary();}});
  }
  $('#boqSearch').oninput=()=>{drawMaterials();drawLibrary()}; $('#boqJob').onchange=drawMaterials; $('#refreshBoq').onclick=async()=>{[library,materials,jobs,quotes]=await Promise.all([api('rate-library'),api('materials'),api('jobs'),api('quotes')]); drawMaterials(); drawLibrary();};
  $('#addJobMaterial').onclick=()=>genericForm('materials',{job_id:scopedJob?.id||$('#boqJob').value||'',item:'',qty:1,unit:'ea',status:'Required'},fields.materials,boqPage);
  $('#addLibItem').onclick=async()=>{const code=prompt('New library code?'); if(!code)return; await api('rate-library',{method:'POST',body:JSON.stringify({code,description:'',category:'Other',unit:'ea',labourHoursPerUnit:0,benchmarkDirectCostPerUnit:0})}); library=await api('rate-library'); drawLibrary();};
  drawMaterials(); drawLibrary(); wireButtonFallbacks(c);
}
function libraryPanel(){return `<div class="library"><div class="libraryHead"><h4>Rate / Data Library</h4><input id="libSearch" placeholder="Search labour, plant, materials, traffic..." /></div><div id="libRows" class="libRows"></div></div>`}
function quoteForm(q){
  const f=$('#form');
  f.innerHTML=`<div class="form quoteBuilder"><h3>${q.id?'Edit':'New'} Quote</h3><div class="formGrid"><input id="qn" placeholder="Quote Number" value="${q.quote_number||''}"><input id="qc" placeholder="Client" value="${q.client||''}"><input id="qs" placeholder="Site" value="${q.site||''}"><select id="qstatus"><option>Draft</option><option>Open</option><option>Sent</option><option>Awarded</option><option>Rejected</option></select></div><textarea id="qscope" placeholder="Scope">${q.scope||''}</textarea><div id="libraryHost"></div><h4>Quote Line Items</h4><div id="lines"></div><button id="addLine">+ Blank Line</button><div class="total" id="total"></div><div class="actions"><button id="saveQuote">Save Quote</button><button id="printQuote">Print View</button><button id="cancel">Cancel</button></div></div>`;
  revealForm('Quote form opened.');
  $('#qstatus').value=q.status||'Draft'; let items=JSON.parse(JSON.stringify(q.items||[])); let library=[];
  function calc(){return items.reduce((s,it)=>s+lineTotal(it),0)}
  function lines(){ $('#lines').innerHTML=items.map((it,i)=>`<div class="line"><input data-i="${i}" data-k="description" value="${it.description||''}" placeholder="Description"><input type="number" step="0.01" data-i="${i}" data-k="qty" value="${it.qty||0}"><input type="number" step="0.01" data-i="${i}" data-k="rate" value="${it.rate||0}"><b>${money(lineTotal(it))}</b><button class="dangerBtn miniBtn" data-remove="${i}">x</button></div>`).join(''); $('#total').textContent='Total: '+money(calc()); document.querySelectorAll('[data-i]').forEach(inp=>inp.oninput=()=>{items[inp.dataset.i][inp.dataset.k]=inp.value;if(['qty','rate'].includes(inp.dataset.k)) delete items[inp.dataset.i].total;lines()}); document.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{items.splice(Number(btn.dataset.remove),1);lines()});}
  function renderLibrary(filter=''){ const host=$('#libraryHost'); host.innerHTML=libraryPanel(); const search=$('#libSearch'); search.value=filter; const qstr=filter.toLowerCase(); const rows=library.filter(x=>[x.category,x.code,x.description,x.unit].join(' ').toLowerCase().includes(qstr)).slice(0,80); $('#libRows').innerHTML=rows.map(x=>`<button class="libItem" data-lib="${x.id}"><span><b>${x.code}</b><small>${x.category} / ${x.unit}</small>${x.description}</span><strong>${money(x.rate)}</strong></button>`).join('') || '<div class="emptySmall">No library items found</div>'; search.oninput=()=>renderLibrary(search.value); document.querySelectorAll('[data-lib]').forEach(b=>b.onclick=()=>{const x=library.find(r=>r.id===b.dataset.lib); if(x){items.push({code:x.code,description:`${x.code} - ${x.description}`,qty:1,rate:x.rate,unit:x.unit,category:x.category,labourHoursPerUnit:x.labourHoursPerUnit,materialPerUnit:x.materialPerUnit,total:x.rate});lines();}});}
  lines(); loadRateLibrary().then(data=>{library=data; renderLibrary('')}); $('#addLine').onclick=()=>{items.push({description:'',qty:1,rate:0});lines()}; $('#cancel').onclick=()=>{$('#form').innerHTML=''}; $('#printQuote').onclick=()=>{const w=window.open('','_blank'); w.document.write(`<html><head><title>Quote</title><style>body{font-family:Arial;padding:30px}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}.total{text-align:right;font-size:22px;font-weight:bold}</style></head><body><h1>AMTEK Quote ${$('#qn').value}</h1><p><b>Client:</b> ${$('#qc').value}</p><p><b>Site:</b> ${$('#qs').value}</p><p>${$('#qscope').value}</p><table><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Total</th></tr>${items.map(i=>`<tr><td>${i.description}</td><td>${i.qty}</td><td>${money(i.rate)}</td><td>${money(lineTotal(i))}</td></tr>`).join('')}</table><p class="total">Total: ${money(calc())}</p></body></html>`); w.document.close(); w.print();}; $('#saveQuote').onclick=async()=>{const body={...q,quote_number:$('#qn').value||('Q-'+Date.now()),client:$('#qc').value,site:$('#qs').value,status:$('#qstatus').value,scope:$('#qscope').value,items,total:calc()}; await api(q.id?'quotes/'+q.id:'quotes',{method:q.id?'PUT':'POST',body:JSON.stringify(body)}); quoteRegisterPage()};
}
async function modulePage(name){const c=$('#content'), label=labelFor(name), fs=fields[name]||['title','description','status']; const readonly=['alerts','settings'].includes(name); const scopedJobId=localStorage.getItem('amtek_job_scope'); const jobs=readonly?[]:await api('jobs'); const scopedJob=jobs.find(j=>String(j.id)===String(scopedJobId)); const allRows=readonly?[]:await api(name); const rows=scopedJob?allRows.filter(r=>relatedToJob(r,scopedJob)):allRows; c.innerHTML=`<div class="page"><div class="pageHead">${scopedJob?scopedTitle(label,scopedJob):pageTitle(label)}<div>${readonly?'':`<button id="newRec">+ New</button><button onclick="location.href='/api/exports/${name}'">Export CSV</button>`}</div></div><div id="form"></div><table><thead><tr>${fs.map(f=>`<th>${f.replaceAll('_',' ')}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr>${fs.map(f=>`<td>${Array.isArray(r[f])?r[f].join(', '):(r[f]??'')}</td>`).join('')}<td><button data-edit="${r.id}">Edit</button><button class="dangerBtn" data-del="${r.id}">Delete</button></td></tr>`).join('')}</tbody></table>${!rows.length?`<div class="empty">${readonly?'This section is ready for configuration in the next build.':scopedJob?'No records for this selected job yet.':'No records yet. Use + New to create one.'}</div>`:''}</div>`; if(!readonly){$('#newRec').onclick=()=>genericForm(name,{...Object.fromEntries(fs.map(f=>[f,''])),job_id:scopedJob?.id||''},fs)} document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>genericForm(name,rows.find(r=>r.id===b.dataset.edit),fs)); document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(confirm('Delete record?')){await api(name+'/'+b.dataset.del,{method:'DELETE'});modulePage(name)}}); wireButtonFallbacks(c)}
function genericForm(name,row,fs,afterSave){$('#form').innerHTML=`<div class="form"><div class="formGrid">${fs.map(f=>`<input data-field="${f}" placeholder="${f.replaceAll('_',' ')}" value="${Array.isArray(row[f])?row[f].join(', '):(row[f]??'')}">`).join('')}</div><div class="actions"><button id="saveRec">Save</button><button id="cancelRec">Cancel</button></div></div>`; $('#cancelRec').onclick=()=>{$('#form').innerHTML=''}; $('#saveRec').onclick=async()=>{const body={...row}; document.querySelectorAll('[data-field]').forEach(i=>body[i.dataset.field]=i.value); await api(row.id?name+'/'+row.id:name,{method:row.id?'PUT':'POST',body:JSON.stringify(body)}); afterSave?afterSave():modulePage(name)}; revealForm(`${labelFor(name)} form opened.`)}
render();
