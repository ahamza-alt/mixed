const modules=[['dashboard','Dashboard'],['quotes','Quotes'],['jobs','Jobs'],['schedules','Schedule'],['staff','Staff'],['assets','Assets'],['crews','Crews'],['materials','BOQ / Materials'],['suppliers','Suppliers'],['purchase-orders','Purchase Orders'],['variations','Variations'],['timesheets','Timesheets'],['claims','Claims'],['diaries','Site Diaries'],['documents','Documents'],['photos','Photos'],['actions','Actions'],['client-updates','Client Updates'],['rfis','RFIs'],['permits','Permits'],['risks','Risks'],['reports','Reports']];
const fields={quotes:['quote_number','client','site','status','scope'],jobs:['job_number','client','site','status','current_phase','manager'],schedules:['site','task','day','status'],staff:['full_name','short_name','role','trade','status'],assets:['asset_code','display_name','asset_type','status','location'],crews:['name','type','members'],materials:['job_id','item','qty','unit','status'],suppliers:['name','contact','phone'],'purchase-orders':['supplier','job_id','description','value','status'],variations:['job_id','description','value','status'],timesheets:['staff','job_id','day','hours','status'],claims:['job_id','description','value','status'],diaries:['job_id','day','summary','status'],documents:['job_id','title','type','status'],photos:['job_id','title','url','status'],actions:['owner','title','priority','status'],'client-updates':['client','subject','status'],rfis:['job_id','question','status'],permits:['job_id','permit','status'],risks:['job_id','risk','severity','status'],reports:['title','type','status']};
let active='dashboard';
let user=JSON.parse(localStorage.getItem('amtek_session')||'null')?.user||null;
const app=document.getElementById('app');
const $=s=>document.querySelector(s);
const api=async(p,o={})=>{const r=await fetch('/api/'+p,{headers:{'Content-Type':'application/json'},...o});if(!r.ok)throw Error(await r.text());return r.json()};
function money(n){return '$'+Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}
function qtotal(q){return (q.items||[]).reduce((s,i)=>s+Number(i.total??(Number(i.qty||0)*Number(i.rate||0))),0)}
function short(s=''){return String(s).replace(/ Intersection Upgrade| Signal Upgrade| Stage 1/gi,'').toUpperCase()}
function safe(s=''){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function initials(name=''){const parts=String(name||'').trim().split(/\s+/).filter(Boolean); if(!parts.length) return 'U'; return (parts[0][0]+(parts[1]?.[0]||'')).toUpperCase()}
function groupCount(arr=[], keyFn){const m={}; arr.forEach(x=>{const k=keyFn(x); if(!k) return; m[k]=(m[k]||0)+1}); return m}
function fmtDate(d){try{const dt=new Date(d); return dt.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'})}catch{return ''}}
function clamp(n,min,max){return Math.max(min,Math.min(max,n))}
function calcItem(item,controls={}){const qty=Number(item.qty||0);const labourRate=Number(controls.defaultLabourRate??95);const marginPct=Number(controls.defaultMarginPct??0.15);const contingencyPct=Number(controls.defaultContingencyPct??0.05);const labourHours=Number(item.labourHoursPerUnit||0);const materialPerUnit=Number(item.materialPerUnit||0);const benchmark=Number(item.benchmarkDirectCostPerUnit||item.rate||0);let labourCost=Number(item.labourCost||0), materialCost=Number(item.materialCost||0), directCost=Number(item.directCost||0);if(item.code){labourCost=labourHours*qty*labourRate;materialCost=materialPerUnit*qty;directCost=labourCost+materialCost;if(!directCost&&benchmark)directCost=benchmark*qty;}else{directCost=Number(item.rate||0)*qty;materialCost=directCost;}const margin=directCost*marginPct;const contingency=directCost*contingencyPct;const total=directCost+margin+contingency;return {...item,qty,labourRate,marginPct,contingencyPct,labourCost,materialCost,directCost,margin,contingency,total,rate: qty? total/qty : Number(item.rate||0)}}
function quoteTotals(items){return items.reduce((a,it)=>{a.labour+=Number(it.labourCost||0);a.material+=Number(it.materialCost||0);a.direct+=Number(it.directCost||0);a.margin+=Number(it.margin||0);a.contingency+=Number(it.contingency||0);a.total+=Number(it.total??(Number(it.qty||0)*Number(it.rate||0)));return a},{labour:0,material:0,direct:0,margin:0,contingency:0,total:0})}
function topModules(){
  // curated top nav (matches target screenshot intent)
  const want=['dashboard','quotes','jobs','materials','calendar','assets','staff','supervisor-control','settings'];
  const labels={
    dashboard:'Dashboard',
    quotes:'Quotes',
    jobs:'Jobs',
    materials:'BOQ / Materials',
    calendar:'Calendar',
    assets:'Assets',
    staff:'Staff',
    'supervisor-control':'Supervisor Control',
    settings:'Settings'
  };
  return want.map(k=>[k,labels[k]||k]);
}

function sideModules(){
  // left rail (keeps legacy routes but with new visual grouping)
  const groups=[
    {title:'Overview', items:[['dashboard','Overview'],['quotes','Quotes'],['jobs','Jobs'],['calendar','Calendar'],['assets','Assets'],['staff','Staff'],['crews','Crews'],['timesheets','Timesheets']]},
    {title:'PM Control', items:[['actions','PM Control'],['alerts','Alerts'],['materials','BOQ / Materials'],['field-records','Field Records'],['photos','Photos']]},
    {title:'Supervisor Control', items:[['supervisor-control','Supervisor Control'],['schedules','Scheduling Board'],['diaries','Site Diaries'],['documents','Documents']]}
  ];
  return groups;
}

function resolveModuleKey(k){
  // some nav items are "virtual" (calendar/settings/etc) -> map to existing modules if possible
  if(k==='calendar') return 'schedules';
  if(k==='alerts') return 'dashboard';
  if(k==='field-records') return 'diaries';
  if(k==='supervisor-control') return 'actions';
  if(k==='settings') return 'reports';
  return k;
}

function render(){
  if(!user) return login();
  const top=topModules();
  const side=sideModules();
  app.innerHTML=`
  <div class="shell">
    <header class="topbar">
      <div class="topbarLeft">
        <div class="brand"><img src="/logo.png" alt="AMTEK"/><span>AMTEK</span></div>
        <nav class="topnav">
          ${top.map(([k,l])=>`<button class="topnavBtn ${resolveModuleKey(k)===active?'active':''}" data-topnav="${k}">${safe(l)}</button>`).join('')}
        </nav>
      </div>
      <div class="topbarRight">
        <div class="pill">🌤️ 20°C</div>
        <div class="topUser">
          <span class="avatar">${initials(user.name)}</span>
          <div class="topUserMeta">
            <b>${safe(user.email||'')}</b>
            <small>${safe(user.role||'')}</small>
          </div>
          <button class="linkBtn" id="logout">Log out</button>
        </div>
      </div>
    </header>

    <div class="app">
      <aside class="siderail">
        ${side.map(g=>`
          <div class="railGroup">
            <div class="railTitle">${safe(g.title)}</div>
            ${g.items.map(([k,l])=>`<button class="railBtn ${resolveModuleKey(k)===active?'active':''}" data-nav="${k}">${safe(l)}</button>`).join('')}
          </div>
        `).join('')}
        <div class="railFoot">
          <button class="railBtn railLogout" data-logout="1">Logout</button>
        </div>
      </aside>

      <main class="main">
        <div id="content"></div>
      </main>
    </div>
  </div>`;

  document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>{active=resolveModuleKey(b.dataset.nav);render()});
  document.querySelectorAll('[data-topnav]').forEach(b=>b.onclick=()=>{active=resolveModuleKey(b.dataset.topnav);render()});
  $('#logout').onclick=()=>{localStorage.removeItem('amtek_session');user=null;render()};
  document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=()=>{localStorage.removeItem('amtek_session');user=null;render()});

  active==='dashboard'?dashboard():active==='quotes'?quotes():modulePage(active);
}
function login(){app.innerHTML=`<div class="loginPage"><div class="loginBrand"><img src="/logo.png"><h1>AMTEK Solutions</h1><p>Traffic operations, quoting, scheduling and delivery control.</p></div><form class="loginCard" id="login"><h2>Sign in</h2><label>Email<input id="email" value="admin@amtek.local"></label><label>Password<input id="password" type="password" value="admin123"></label><div id="err"></div><button>Login</button><small>Demo: admin@amtek.local / admin123</small></form></div>`;$('#login').onsubmit=async(e)=>{e.preventDefault();try{const res=await api('auth/login',{method:'POST',body:JSON.stringify({email:$('#email').value,password:$('#password').value})});localStorage.setItem('amtek_session',JSON.stringify(res));user=res.user;render()}catch{$('#err').innerHTML='<div class="error">Invalid login. Use admin@amtek.local / admin123</div>'}}}
async function dashboard(){
  const c=$('#content');
  c.innerHTML='<div class="page">Loading...</div>';
  const [d,ex,crews]=await Promise.all([api('dashboard/board'),api('dashboard/exceptions'),api('crews').catch(()=>[])]);
  const jobs=d.jobs||[], staff=d.staff||[], assets=d.assets||[], schedules=d.schedules||[];

  // KPI approximations (data model is light)
  const jobsInProgress=jobs.filter(j=>!String(j.status||'').match(/complete|completed|closed/i)).length;
  const staffOnSite=staff.filter(s=>!String(s.status||'').match(/leave|sick|no show|unavailable/i)).length;
  const assetsInUse=assets.filter(a=>String(a.status||'').match(/in use|active|deployed|on site|in service/i)).length || clamp(Math.round(assets.length*0.15),0,assets.length);
  const sitesActiveToday=Object.keys(groupCount(jobs, j=>short(j.site))).length;
  const overdueDelayed=0;

  const start=new Date();
  const weekStart=new Date(start); weekStart.setDate(start.getDate()-((start.getDay()+6)%7)); // Monday
  const weekEnd=new Date(weekStart); weekEnd.setDate(weekStart.getDate()+4); // Fri
  const dayKeys=['Mon','Tue','Wed','Thu','Fri'];
  const dayLabels=['MON','TUE','WED','THU','FRI'];

  const crewBubbles=(crews||[]).slice(0,14).map((cr,ix)=>{
    const name=safe(cr.name||`Crew ${ix+1}`);
    const id=safe(cr.id||String(ix));
    return `<span class="crewBubble" title="${name}">${initials(name)}<small>${id.slice(0,3)}</small></span>`;
  }).join('');

  // pick a handful of "resource stickers" from assets (codes)
  const stickers=assets.slice(0,12).map((a,ix)=>{
    const code=safe(a.asset_code||a.display_name||`ASSET${ix+1}`);
    return `<span class="sticker" title="${code}">🚧 <b>${code}</b></span>`;
  }).join('');

  // use jobs as the left rail rows, like the screenshot (site/job)
  const jobRows=jobs.slice(0,6);
  const scheduleByJob=jobRows.map(j=>{
    const jobSched=schedules.filter(s=>String(s.job_id)===String(j.id));
    return {job:j, sched:jobSched};
  });

  function workV2(s){
    if(!s) return '';
    const status=String(s.status||'Planned');
    const statusClass=status.toLowerCase().includes('confirm')?'confirmed':status.toLowerCase().includes('complete')?'complete':'planned';
    const assetRow=(s.assets||[]).slice(0,3).map(a=>`<span class="miniTag">🚧 ${safe(a)}</span>`).join('');
    const staffRow=(s.staff||[]).slice(0,6).map(x=>`<span class="bubble">${safe(x)}</span>`).join('');
    return `
      <div class="wkCard ${statusClass}">
        <div class="wkCardTop">
          <span class="wkStatus">${safe(status)}</span>
        </div>
        <b class="wkTask">${safe(s.task||'TASK')}</b>
        <div class="wkSub">${assetRow}</div>
        <div class="wkBubbles">${staffRow}</div>
      </div>`;
  }

  c.innerHTML=`
  <div class="dashV2">
    <section class="kpis">
      ${kpi('JOBS IN PROGRESS',jobsInProgress,'Active Jobs · In field','📅')}
      ${kpi('STAFF ON SITE',staffOnSite,`${staff.length} of ${staff.length} Available`,'🧑‍🤝‍🧑')}
      ${kpi('ASSETS IN USE',assetsInUse,`${assets.length} of ${assets.length} Available`,'🚧')}
      ${kpi('SITES ACTIVE TODAY',sitesActiveToday,'Across 0 locations','📍')}
      ${kpi('OVERDUE / DELAYED',overdueDelayed,'Tasks','⚠️')}
    </section>

    <section class="dashGrid">
      <div class="dashMain">
        <div class="panel">
          <div class="panelHead">
            <div>
              <h2>MASTER SCHEDULE - 1 WEEK VIEW</h2>
              <p>${fmtDate(weekStart)} - ${fmtDate(weekEnd)}</p>
            </div>
            <div class="panelActions">
              <button class="ghostBtn" data-nav="dashboard">Prev</button>
              <button class="ghostBtn" data-nav="dashboard">Next</button>
              <button class="ghostBtn" data-nav="dashboard">Today</button>
              <button class="primaryBtn" data-go="schedules">+ New Activity</button>
            </div>
          </div>

          <div class="resourceRow">
            <div class="resourceNote">
              <b>Resource stickers</b>
              <small>Drag available plant, crews or staff into schedule cards</small>
            </div>
            <div class="stickers">${stickers||'<span class="muted">No assets loaded</span>'}</div>
          </div>

          <div class="crewRow">
            <div class="crewRowLabel"><b>Crews</b></div>
            <div class="crewRowBubbles">${crewBubbles||'<span class="muted">No crews loaded</span>'}</div>
          </div>

          <div class="weekGrid">
            <div class="wkHead wkSiteHead">SITE / JOB</div>
            ${dayLabels.map((d,ix)=>`<div class="wkHead">${d}<small>${ix===0?'TODAY':''}</small></div>`).join('')}

            ${scheduleByJob.map(({job,sched})=>{
              const site=short(job.site);
              const phase=safe(job.current_phase||job.status||'');
              const id=safe(job.id||'');
              return `
                <div class="wkSite">
                  <b>${safe(site)}</b>
                  <div class="wkMeta">${phase}</div>
                  <small>${id}</small>
                </div>
                ${dayKeys.map((dk)=>`<div class="wkCell">${workV2(sched.find(x=>String(x.day||'').toLowerCase().startsWith(dk.toLowerCase())))}</div>`).join('')}
              `;
            }).join('')}
          </div>
        </div>

        <div class="lowerGrid">
          <div class="panel">
            <div class="panelHead compact">
              <h3>TODAY'S CREWS</h3>
              <button class="linkBtn">View all</button>
            </div>
            <div class="list">
              ${(crews||[]).slice(0,6).map(cr=>`<div class="listRow"><b>${safe(cr.name||'Crew')}</b><span class="muted">${safe(cr.type||'')}</span></div>`).join('')||'<div class="emptySmall">No crews registered.</div>'}
            </div>
          </div>

          <div class="panel">
            <div class="panelHead compact">
              <h3>ASSETS OUT OF SERVICE</h3>
              <button class="linkBtn">View all</button>
            </div>
            <div class="assetStrip">
              ${assets.filter(a=>String(a.status||'').match(/out of service|retired/i)).slice(0,6).map(a=>`<div class="assetChip">${safe(a.asset_code||a.display_name)}</div>`).join('')||'<div class="emptySmall">No out-of-service assets.</div>'}
            </div>
          </div>
        </div>
      </div>

      <aside class="dashSide">
        <div class="panel">
          <div class="panelHead compact">
            <h3>LIVE TRACKING</h3>
            <div class="tabs"><button class="tab active">Field records</button><button class="tab">Run sheets</button></div>
          </div>
          <div class="miniStats">
            <div><b>Work orders</b><strong>0</strong><small>Today</small></div>
            <div><b>Pre-starts</b><strong>0</strong><small>Today</small></div>
            <div><b>Complete</b><strong>0</strong><small>Today</small></div>
          </div>
          <div class="muted pad">No live pre-start exceptions.</div>
        </div>

        <div class="panel">
          <div class="panelHead compact">
            <h3>EXCEPTIONS & ALERTS</h3>
            <button class="linkBtn">View all</button>
          </div>
          <div class="alertList">
            ${ex.length?ex.slice(0,10).map(e=>`<div class="alertRow"><span class="alertIcon">⚠️</span><div><b>${safe(String(e.message||'Alert'))}</b><small class="muted">Schedule</small></div></div>`).join(''):'<div class="emptySmall">No exceptions recorded.</div>'}
          </div>
        </div>

        <div class="panel">
          <div class="panelHead compact">
            <h3>RESOURCE AT A GLANCE</h3>
            <button class="linkBtn">View all</button>
          </div>
          <div class="glance">
            <div><b>Staff</b><strong>${staff.length}</strong></div>
            <div><b>Assets</b><strong>${assets.length}</strong></div>
            <div><b>Crews</b><strong>${(crews||[]).length}</strong></div>
          </div>
        </div>

        <div class="panel">
          <div class="panelHead compact">
            <h3>WEATHER & SITES</h3>
          </div>
          <div class="weather">
            <div class="weatherTop">
              <div><b>Melbourne</b><small class="muted">Mostly sunny</small></div>
              <strong>20°C</strong>
            </div>
            <div class="weatherBottom">
              <span>Min 13°</span><span>Max 22°</span>
            </div>
          </div>
        </div>
      </aside>
    </section>
  </div>`;

  const go=document.querySelector('[data-go]');
  if(go) go.onclick=()=>{active='schedules';render()};
}

function kpi(title,value,sub,icon){
  return `<div class="kpi"><div class="kpiIcon">${safe(icon||'')}</div><div class="kpiBody"><small>${safe(title)}</small><strong>${safe(value)}</strong><span>${safe(sub||'')}</span></div></div>`;
}
function stat(label,value,sub,danger=''){return `<div class="stat ${danger}"><small>${label}</small><strong>${value}</strong><span>${sub}</span></div>`}
function work(s){if(!s)return'';return `<div class="work"><b>${safe(s.task)}</b><div>${(s.assets||[]).map(a=>`<span class="asset">🚧 ${safe(a)}</span>`).join('')}</div><div>${(s.staff||[]).map(x=>`<span class="bubble">${safe(x)}</span>`).join('')}</div><small>${safe(s.status)}</small></div>`}
async function loadRateLibrary(){try{return await api('rate-library')}catch{return[]}}
async function loadRateControls(){try{return await api('rate-controls')}catch{return{defaultLabourRate:95,defaultMarginPct:0.15,defaultContingencyPct:0.05}}}
async function quotes(){const c=$('#content');const rows=await api('quotes');c.innerHTML=`<div class="page"><div class="pageHead"><h2>Quotes</h2><div><button id="newQuote">+ New Quote</button><button onclick="location.href='/api/exports/quotes'">Export Register CSV</button></div></div><div class="quoteToolbar"><input id="quoteSearch" placeholder="Search quotes, client, site..."><select id="quoteFilter"><option value="">All Statuses</option><option>Draft</option><option>Sent</option><option>Awarded</option><option>Rejected</option></select></div><div id="form"></div><div id="quoteCards" class="cards"></div></div>`;function draw(){const qstr=($('#quoteSearch')?.value||'').toLowerCase();const st=$('#quoteFilter')?.value||'';const filtered=rows.filter(q=>(!st||q.status===st)&&[q.quote_number,q.client,q.site,q.scope].join(' ').toLowerCase().includes(qstr));$('#quoteCards').innerHTML=filtered.map(q=>`<div class="record"><h3>${safe(q.quote_number||q.id)}</h3><p>${safe(q.client)} - ${safe(q.site)}</p><p>${safe(q.scope||'')}</p><b>${money(qtotal(q))}</b><br><span class="tag">${safe(q.status||'Draft')}</span><div class="actions"><button data-edit="${q.id}">Edit</button><button data-print="${q.id}">Print / PDF</button><button data-convert="${q.id}">Convert to Job</button><button class="dangerBtn" data-del="${q.id}">Delete</button></div></div>`).join('')||'<div class="empty">No quotes found.</div>';document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>quoteForm(rows.find(r=>r.id===b.dataset.edit)));document.querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>printQuote(rows.find(r=>r.id===b.dataset.print)));document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(confirm('Delete quote?')){await api('quotes/'+b.dataset.del,{method:'DELETE'});quotes()}});document.querySelectorAll('[data-convert]').forEach(b=>b.onclick=async()=>{await api('quotes/'+b.dataset.convert+'/convert-to-job',{method:'POST'});alert('Converted to job');quotes()})}$('#newQuote').onclick=()=>quoteForm({quote_number:'',client:'',site:'',status:'Draft',scope:'',items:[]});$('#quoteSearch').oninput=draw;$('#quoteFilter').onchange=draw;draw()}
function quoteForm(q){const f=$('#form');f.innerHTML=`<div class="form quoteBuilder"><h3>${q.id?'Edit':'New'} Quote</h3><div class="formGrid"><input id="qn" placeholder="Quote Number" value="${safe(q.quote_number||'')}"><input id="qc" placeholder="Client" value="${safe(q.client||'')}"><input id="qs" placeholder="Site" value="${safe(q.site||'')}"><select id="qstatus"><option>Draft</option><option>Sent</option><option>Awarded</option><option>Rejected</option></select></div><textarea id="qscope" placeholder="Scope">${safe(q.scope||'')}</textarea><div id="libraryHost"></div><h4>Quote Line Items</h4><div id="lines"></div><button id="addLine">+ Blank Line</button><div class="quoteTotals" id="total"></div><div class="actions"><button id="saveQuote">Save Quote</button><button id="printQuote">Print / PDF View</button><button id="cancel">Cancel</button></div></div>`;$('#qstatus').value=q.status||'Draft';let items=JSON.parse(JSON.stringify(q.items||[]));let library=[];let controls={defaultLabourRate:95,defaultMarginPct:0.15,defaultContingencyPct:0.05};function recalc(){items=items.map(it=>calcItem(it,controls));return quoteTotals(items)}function lines(){const t=recalc();$('#lines').innerHTML=items.map((it,i)=>`<div class="line quoteLine"><input class="lineDesc" data-i="${i}" data-k="description" value="${safe(it.description||'')}" placeholder="Description"><input type="number" step="0.01" data-i="${i}" data-k="qty" value="${it.qty||0}"><input type="number" step="0.01" data-i="${i}" data-k="rate" value="${Number(it.rate||0).toFixed(2)}"><span class="lineMeta">Lab ${money(it.labourCost)}<br>Mat ${money(it.materialCost)}<br>Margin ${money(it.margin)}</span><b>${money(it.total)}</b><button class="dangerBtn miniBtn" data-remove="${i}">x</button></div>`).join('')||'<div class="emptySmall">No line items yet. Search the library or add a blank line.</div>';$('#total').innerHTML=`<div><span>Labour</span><b>${money(t.labour)}</b></div><div><span>Materials</span><b>${money(t.material)}</b></div><div><span>Direct Cost</span><b>${money(t.direct)}</b></div><div><span>Margin</span><b>${money(t.margin)}</b></div><div><span>Contingency</span><b>${money(t.contingency)}</b></div><div class="grand"><span>Total</span><b>${money(t.total)}</b></div>`;document.querySelectorAll('[data-i]').forEach(inp=>inp.oninput=()=>{const ix=Number(inp.dataset.i);items[ix][inp.dataset.k]=inp.dataset.k==='description'?inp.value:Number(inp.value);if(inp.dataset.k==='rate'){items[ix].code='';items[ix].labourHoursPerUnit=0;items[ix].materialPerUnit=Number(inp.value)}lines()});document.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{items.splice(Number(btn.dataset.remove),1);lines()})}function renderLibrary(filter=''){const host=$('#libraryHost');host.innerHTML=`<div class="library"><div class="libraryHead"><h4>Rate / Data Library</h4><input id="libSearch" placeholder="Search labour, plant, materials, traffic..." value="${safe(filter)}"></div><div id="libRows" class="libRows"></div></div>`;const search=$('#libSearch');const qstr=filter.toLowerCase();const rows=library.filter(x=>[x.category,x.code,x.description,x.unit].join(' ').toLowerCase().includes(qstr)).slice(0,100);$('#libRows').innerHTML=rows.map(x=>`<button class="libItem" data-lib="${safe(x.id||x.code)}"><span><b>${safe(x.code)}</b><small>${safe(x.category)} / ${safe(x.unit)} / ${money(x.benchmarkDirectCostPerUnit||x.rate)}</small>${safe(x.description)}</span><strong>Add</strong></button>`).join('')||'<div class="emptySmall">No library items found</div>';search.oninput=()=>renderLibrary(search.value);document.querySelectorAll('[data-lib]').forEach(b=>b.onclick=()=>{const x=library.find(r=>String(r.id||r.code)===String(b.dataset.lib));if(x){items.push(calcItem({code:x.code,description:`${x.code} - ${x.description}`,qty:1,unit:x.unit,category:x.category,labourHoursPerUnit:x.labourHoursPerUnit,materialPerUnit:x.materialPerUnit,benchmarkDirectCostPerUnit:x.benchmarkDirectCostPerUnit,notes:x.notes},controls));lines();}})}lines();Promise.all([loadRateLibrary(),loadRateControls()]).then(([lib,ctrl])=>{library=lib;controls={...controls,...ctrl};lines();renderLibrary('')});$('#addLine').onclick=()=>{items.push({description:'',qty:1,rate:0});lines()};$('#cancel').onclick=()=>{$('#form').innerHTML=''};$('#printQuote').onclick=()=>printQuote({quote_number:$('#qn').value,client:$('#qc').value,site:$('#qs').value,status:$('#qstatus').value,scope:$('#qscope').value,items:items.map(it=>calcItem(it,controls))});$('#saveQuote').onclick=async()=>{const finalItems=items.map(it=>calcItem(it,controls));const totals=quoteTotals(finalItems);const body={...q,quote_number:$('#qn').value||('Q-'+Date.now()),client:$('#qc').value,site:$('#qs').value,status:$('#qstatus').value,scope:$('#qscope').value,items:finalItems,total:totals.total,totals};await api(q.id?'quotes/'+q.id:'quotes',{method:q.id?'PUT':'POST',body:JSON.stringify(body)});quotes()}}
function printQuote(q){const items=(q.items||[]).map(i=>calcItem(i,{}));const t=quoteTotals(items);const w=window.open('','_blank');w.document.write(`<!doctype html><html><head><title>${safe(q.quote_number||'Quote')}</title><style>body{font-family:Arial,sans-serif;color:#111827;margin:0;background:#f3f4f6}.page{max-width:960px;margin:24px auto;background:#fff;padding:42px;box-shadow:0 8px 28px #0002}.head{display:flex;justify-content:space-between;gap:24px;border-bottom:3px solid #111827;padding-bottom:24px}.brand{display:flex;align-items:center;gap:16px}.brand img{height:72px}.brand h1{margin:0;font-size:28px;letter-spacing:.08em}.quoteTitle{text-align:right}.quoteTitle h2{font-size:34px;margin:0}.meta{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:28px 0}.box{border:1px solid #e5e7eb;border-radius:12px;padding:16px;background:#fafafa}.box b{display:block;margin-bottom:8px;color:#374151}table{width:100%;border-collapse:collapse;margin-top:20px}th{background:#111827;color:#fff;text-align:left;padding:10px;font-size:12px;text-transform:uppercase}td{border-bottom:1px solid #e5e7eb;padding:10px;font-size:13px;vertical-align:top}.num{text-align:right;white-space:nowrap}.totals{margin-left:auto;margin-top:22px;width:360px}.totals div{display:flex;justify-content:space-between;border-bottom:1px solid #e5e7eb;padding:8px}.totals .grand{font-size:22px;font-weight:bold;border-top:3px solid #111827;border-bottom:0}.scope{white-space:pre-wrap}.foot{margin-top:38px;border-top:1px solid #e5e7eb;padding-top:14px;font-size:12px;color:#6b7280}@media print{body{background:#fff}.page{box-shadow:none;margin:0;max-width:none}}</style></head><body><div class="page"><div class="head"><div class="brand"><img src="/logo.png"><div><h1>AMTEK SOLUTIONS</h1><p>Traffic operations, civil, electrical and delivery works</p></div></div><div class="quoteTitle"><h2>QUOTE</h2><p><b>${safe(q.quote_number||'Draft')}</b></p><p>Status: ${safe(q.status||'Draft')}</p><p>Date: ${new Date().toLocaleDateString()}</p></div></div><div class="meta"><div class="box"><b>Client</b>${safe(q.client||'Client not entered')}</div><div class="box"><b>Site / Project</b>${safe(q.site||'Site not entered')}</div></div><div class="box"><b>Scope</b><div class="scope">${safe(q.scope||'')}</div></div><table><thead><tr><th>Code / Description</th><th>Unit</th><th class="num">Qty</th><th class="num">Direct</th><th class="num">Margin</th><th class="num">Cont.</th><th class="num">Total</th></tr></thead><tbody>${items.map(i=>`<tr><td><b>${safe(i.code||'')}</b><br>${safe(i.description||'')}</td><td>${safe(i.unit||'')}</td><td class="num">${Number(i.qty||0)}</td><td class="num">${money(i.directCost)}</td><td class="num">${money(i.margin)}</td><td class="num">${money(i.contingency)}</td><td class="num"><b>${money(i.total)}</b></td></tr>`).join('')}</tbody></table><div class="totals"><div><span>Labour</span><b>${money(t.labour)}</b></div><div><span>Materials</span><b>${money(t.material)}</b></div><div><span>Direct Cost</span><b>${money(t.direct)}</b></div><div><span>Margin</span><b>${money(t.margin)}</b></div><div><span>Contingency</span><b>${money(t.contingency)}</b></div><div class="grand"><span>Total</span><b>${money(t.total)}</b></div></div><div class="foot">Generated by AMTEK Operations Platform. Values are subject to final review, site conditions and formal acceptance.</div></div></body></html>`);w.document.close();w.focus();setTimeout(()=>w.print(),250)}
async function modulePage(name){const c=$('#content'),label=(modules.find(m=>m[0]===name)||[])[1]||name,fs=fields[name]||['title','description','status'];const rows=await api(name);c.innerHTML=`<div class="page"><div class="pageHead"><h2>${label}</h2><div><button id="newRec">+ New</button><button onclick="location.href='/api/exports/${name}'">Export CSV</button></div></div><div id="form"></div><table><thead><tr>${fs.map(f=>`<th>${f.replaceAll('_',' ')}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${rows.map(r=>`<tr>${fs.map(f=>`<td>${Array.isArray(r[f])?r[f].join(', '):(r[f]??'')}</td>`).join('')}<td><button data-edit="${r.id}">Edit</button><button class="dangerBtn" data-del="${r.id}">Delete</button></td></tr>`).join('')}</tbody></table>${!rows.length?'<div class="empty">No records yet. Use + New to create one.</div>':''}</div>`;$('#newRec').onclick=()=>genericForm(name,Object.fromEntries(fs.map(f=>[f,''])),fs);document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>genericForm(name,rows.find(r=>r.id===b.dataset.edit),fs));document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(confirm('Delete record?')){await api(name+'/'+b.dataset.del,{method:'DELETE'});modulePage(name)}})}
function genericForm(name,row,fs){$('#form').innerHTML=`<div class="form"><div class="formGrid">${fs.map(f=>`<input data-field="${f}" placeholder="${f.replaceAll('_',' ')}" value="${Array.isArray(row[f])?row[f].join(', '):(row[f]??'')}">`).join('')}</div><div class="actions"><button id="saveRec">Save</button><button id="cancelRec">Cancel</button></div></div>`;$('#cancelRec').onclick=()=>{$('#form').innerHTML=''};$('#saveRec').onclick=async()=>{const body={...row};document.querySelectorAll('[data-field]').forEach(i=>body[i.dataset.field]=i.value);await api(row.id?name+'/'+row.id:name,{method:row.id?'PUT':'POST',body:JSON.stringify(body)});modulePage(name)}}
render();
