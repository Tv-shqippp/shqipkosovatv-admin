'use strict';
const $=id=>document.getElementById(id);
const db='https://shqipkosovatv-415db-default-rtdb.europe-west1.firebasedatabase.app/devices';
let token='',stats=location.hash==='#stats';
const results=$('results');
function node(parent,tag,text){const n=document.createElement(tag);parent.append(n);if(text!=null)n.textContent=text;return n}
function status(text){$('message').textContent=text}
function title(){
 $('heading').textContent=stats?'Statistiche':'Dispositivi';
 $('stats').classList.toggle('active',stats);$('devices').classList.toggle('active',!stats)
}
async function request(url,options={}){
 const r=await fetch(url,{...options,cache:'no-store',credentials:'omit',redirect:'error',
  headers:{Authorization:'Bearer '+token,...options.headers}});
 if(!r.ok)throw Error(r.status===412?'Dati cambiati nel frattempo. Ricarica prima di riprovare.':'Google HTTP '+r.status+' · Verifica accesso, progetto, API e autorizzazioni.');
 return {data:await r.json(),etag:r.headers.get('ETag')}
}
function field(parent,name,value,type='text'){
 const l=node(parent,'label',name),f=node(l,'input');f.type=type;f.value=value;return f
}
function deviceList(all){
 const search=field(results,'Cerca per nome, modello o codice','');
 const list=node(results,'div');
 function draw(){
  list.replaceChildren();
  for(const [id,d] of Object.entries(all)){
   if(!/^[a-zA-Z0-9_-]+$/.test(id)||![id,d.model,d.note].join(' ').toLowerCase().includes(search.value.toLowerCase()))continue;
   const box=node(list,'article'),details=node(box,'details');
   const expired=d.expiresAt>0&&d.expiresAt<=Date.now();
   node(details,'summary',(d.note||d.model||id)+' · '+(d.blocked?'Bloccata':expired?'Scaduta':d.activated?'Attiva':'In attesa'));
   node(details,'p',id+' · '+(d.model||'')+' · Ultimo accesso '+(d.lastSeen||'—'));
   const note=field(details,'Nome o nota',d.note||'');note.maxLength=100;
   const date=field(details,'Scadenza inclusa (UTC)',d.expiresAt?new Date(d.expiresAt-1).toISOString().slice(0,10):'','date');
   const mode=node(details,'select');mode.add(new Option('In attesa','pending'));mode.add(new Option('Autorizzata','active'));mode.add(new Option('Bloccata','blocked'));
   mode.value=d.blocked?'blocked':d.activated?'active':'pending';
   const save=node(details,'button','Salva dispositivo'),msg=node(details,'p');
   save.onclick=async()=>{
    if(!confirm('Salvare su Firebase le modifiche a '+id+'?'))return;
    save.disabled=true;
    try{
     const path=db+'/'+id+'.json',current=await request(path,{headers:{'X-Firebase-ETag':'true'}});
     if(!current.etag||!current.data||['activated','blocked','expiresAt','note'].some(k=>d[k]!==current.data[k]))throw Error('Dispositivo cambiato. Ricarica.');
     const data={...current.data,activated:mode.value==='active',blocked:mode.value==='blocked',note:note.value.trim(),
      expiresAt:date.value?Date.parse(date.value+'T00:00:00Z')+86400000:0};
     await request(path,{method:'PUT',headers:{'If-Match':current.etag,'Content-Type':'application/json'},body:JSON.stringify(data)});
     all[id]=data;draw();status('Salvato · '+id)
    }catch(e){msg.textContent=e.message}finally{save.disabled=false}
   }
  }
 }
 search.oninput=draw;draw()
}
async function reports(){
 const property=$('property').value.trim();
 if(!/^\d+$/.test(property)){status('Per i report inserisci l’ID numerico della proprietà GA4.');return}
 for(const [title,dimensions,metric,live] of [
  ['Utenti attivi negli ultimi 30 minuti',[],'activeUsers',true],
  ['Utenti attivi per versione',['appVersion'],'activeUsers'],
  ['Canali e titoli aperti',['itemCategory','itemName'],'itemsViewed'],
  ['Errori di riproduzione',['eventName'],'eventCount']
 ]){
  const box=node(results,'article');node(box,'h3',title);
  try{
   const body={dimensions:dimensions.map(name=>({name})),metrics:[{name:metric}],limit:'30',orderBys:[{metric:{metricName:metric},desc:true}]};
   if(!live)body.dateRanges=[{startDate:'6daysAgo',endDate:'today'}];
   if(metric==='eventCount')body.dimensionFilter={filter:{fieldName:'eventName',stringFilter:{matchType:'EXACT',value:'playback_error'}}};
   const url='https://analyticsdata.googleapis.com/v1beta/properties/'+property+':'+(live?'runRealtimeReport':'runReport');
   const {data}=await request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   for(const r of data.rows||[])node(box,'p',(r.dimensionValues||[]).map(x=>x.value).concat(r.metricValues[0].value).join(' · '));
   if(!data.rows?.length)node(box,'p','Nessun dato nel periodo')
  }catch(e){node(box,'p',e.message)}
 }
}
async function refresh(){
 title();results.replaceChildren();if(!token)return;
 status('Caricamento…');
 try{
  const {data}=await request(db+'.json'),records=Object.values(data||{});
  status(records.length+' TV registrate · '+records.filter(x=>x.activated&&!x.blocked&&(!x.expiresAt||x.expiresAt>Date.now())).length+' autorizzate');
  if(!stats)deviceList(data||{})
 }catch(e){status(e.message)}
 if(stats){node(results,'p','Report sugli ultimi 7 giorni per utenti che hanno aderito. Utenti attivi è una stima, non una conferma della connessione.');await reports()}
}
$('client').value=localStorage.getItem('webID')||'';$('property').value=localStorage.getItem('gaID')||'';
$('connect').onclick=()=>{
 const id=$('client').value.trim();
 if(!/^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/.test(id)||!window.google){status('Controlla ID client web e accesso a Google.');return}
 localStorage.setItem('webID',id);localStorage.setItem('gaID',$('property').value.trim());
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/analytics.readonly',
  callback:r=>{if(!r.access_token)return status('Accesso non riuscito');token=r.access_token;refresh()}
 }).requestAccessToken()
};
$('devices').onclick=()=>{stats=false;refresh()};$('stats').onclick=()=>{stats=true;refresh()};
$('exit').onclick=()=>{token='';results.replaceChildren();location.replace('./')};
if(window.top!==window.self)document.body.replaceChildren();else title()

