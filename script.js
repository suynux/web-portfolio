
'use strict';
// 현장 단위 계획 + 날짜별 작업자 배정 + 현금 장부.
const KEY='dobae-mvp-v2', LEGACY='dobae-mvp-v1';
const DAYS=['일','월','화','수','목','금','토'], BUILDINGS=['아파트','빌라','사무실','주택','기타'];
const MATERIALS=['풀','실리콘','벽지','부직포','네바리','본드','핸디','운용지','3중지','백 시멘트','각대','사포(삐빠)','만능지','책받침','기타'];
const MATERIAL_OPTIONS={'실리콘':['수성 백색','바이오 실리콘 백색'],'벽지':['실크','천장지','특수'],'부직포':['120','110'],'본드':['205','705','505'],'사포(삐빠)':['80방']};
const WALL_LENGTHS=['1800','2000','1600','1200'];
const MATERIAL_HINTS={'백 시멘트':'벽 파인 곳에 사용','책받침':'구멍 난 곳 메우는 용도'};
const COSTS=['인건비','부자재비','식비','기타 비용'], STATES=['예정','작업 중','완료'], DAY_STATES=['작업 전','공사 중','완료'];
const $=id=>document.getElementById(id), pad=n=>String(n).padStart(2,'0');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const dateKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
function parseDate(s){const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d,12)}
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='1900-01-01'&&s<='2200-12-31'&&dateKey(parseDate(s))===s}
function addDays(s,n){const d=parseDate(s);d.setDate(d.getDate()+n);return dateKey(d)}
function datesBetween(a,b,max=367){let out=[];for(let d=a;d<=b&&out.length<max;d=addDays(d,1))out.push(d);return out}
function rangeOK(a,b){return validDate(a)&&validDate(b)&&a<=b&&datesBetween(a,b).length<=366&&datesBetween(a,b).at(-1)===b}
const monthKey=s=>s.slice(0,7);
const monthLabel=s=>parseDate(s).getFullYear()+'년 '+(parseDate(s).getMonth()+1)+'월';
const shortDate=s=>(parseDate(s).getMonth()+1)+'월 '+parseDate(s).getDate()+'일';
const dayLabel=s=>shortDate(s)+' '+DAYS[parseDate(s).getDay()]+'요일';
const dateRange=(a,b)=>a===b?shortDate(a):monthKey(a)===monthKey(b)?shortDate(a)+'~'+parseDate(b).getDate()+'일':shortDate(a)+'~'+shortDate(b);
const dayPeriod=(a,b)=>a===b?parseDate(a).getDate()+'일':monthKey(a)===monthKey(b)?parseDate(a).getDate()+'일~'+parseDate(b).getDate()+'일':dateRange(a,b);
const weekStart=s=>addDays(s,-parseDate(s).getDay());
const weekDates=s=>datesBetween(weekStart(s),addDays(weekStart(s),6),7);
function monthDates(s){const d=parseDate(s);return datesBetween(dateKey(new Date(d.getFullYear(),d.getMonth(),1,12)),dateKey(new Date(d.getFullYear(),d.getMonth()+1,0,12)),31)}
function shiftMonth(s,n){const d=parseDate(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return dateKey(d)}
const splitWorkers=s=>[...new Set(String(s??'').split(/[,，、\n]+/).map(v=>v.trim()).filter(Boolean))];
const won=n=>Number(n).toLocaleString('ko-KR')+'원';
const today=dateKey(new Date());
const moneyOK=v=>Number.isSafeInteger(v)&&v>0&&v<=100000000000;
const validReceipt=v=>typeof v==='string'&&v.length<=350000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);
const expectedOK=v=>v===null||(Number.isSafeInteger(v)&&v>=0&&v<=100000000000);
const blankSite=(date=today)=>({id:id(),name:'',start:date,end:date,building:'',area:'',address:'',contact:'',entryCode:'',elevator:'',parking:'',memo:'',status:'예정',assignments:{},dayStates:{},tasks:[],workMemo:'',expected:null,sample:false});
const blankData=()=>({version:2,sites:[],money:[],repairs:[],clients:[]});
function validate(x){
 if(!x||x.version!==2||!Array.isArray(x.sites)||!Array.isArray(x.money))return false;
 if(x.sites.length>10000||x.money.length>100000)return false;
 const ids=new Set(), mids=new Set();
 for(const s of x.sites){
  if(!s||typeof s.id!=='string'||ids.has(s.id)||!s.name?.trim||!s.name.trim()||!rangeOK(s.start,s.end)||!STATES.includes(s.status)||!expectedOK(s.expected)||!s.assignments||typeof s.assignments!=='object'||Array.isArray(s.assignments)||!Array.isArray(s.tasks))return false;
  if(!['name','building','area','address','contact','memo','workMemo'].every(k=>typeof s[k]==='string')||!(s.building===''||BUILDINGS.includes(s.building)))return false;
  if(s.entryCode!==undefined&&(typeof s.entryCode!=='string'||s.entryCode.length>100))return false;
  if(s.elevator!==undefined&&!['','있음','없음','확인 필요'].includes(s.elevator))return false;
  if(s.parking!==undefined&&(typeof s.parking!=='string'||s.parking.length>200))return false;
  if(!Object.entries(s.assignments).every(([d,n])=>validDate(d)&&d>=s.start&&d<=s.end&&Array.isArray(n)&&n.every(v=>typeof v==='string'&&v.trim())))return false;
  if(!s.tasks.every(t=>t&&typeof t.id==='string'&&typeof t.text==='string'&&typeof t.done==='boolean'))return false;
  if(s.dayStates!==undefined&&(!s.dayStates||typeof s.dayStates!=='object'||Array.isArray(s.dayStates)||!Object.entries(s.dayStates).every(([d,v])=>validDate(d)&&d>=s.start&&d<=s.end&&DAY_STATES.includes(v))))return false;
  if(!s.tasks.every(t=>(t.date===undefined||t.date===''||validDate(t.date))&&(t.time===undefined||t.time===''||/^\d{2}:\d{2}$/.test(t.time))&&(t.contact===undefined||typeof t.contact==='string')))return false;
  ids.add(s.id);
 }
 for(const m of x.money){
  if(!m||typeof m.id!=='string'||mids.has(m.id)||!validDate(m.date)||!moneyOK(m.amount)||!['income','expense'].includes(m.type)||!['siteId','siteName','memo','category'].every(k=>typeof m[k]==='string')||(m.siteId&&!ids.has(m.siteId))||(m.type==='expense'&&!COSTS.includes(m.category)))return false;
  if(m.allocations!==undefined&&(!Array.isArray(m.allocations)||m.type!=='expense'||m.category!=='인건비'||m.allocations.length>100||!m.allocations.length||!m.allocations.every(a=>a&&typeof a.name==='string'&&a.name.trim()&&a.name.length<=80&&moneyOK(a.amount))||new Set(m.allocations.map(a=>a.name)).size!==m.allocations.length||m.allocations.reduce((sum,a)=>sum+a.amount,0)!==m.amount))return false;
  if(m.material!==undefined&&(!MATERIALS.includes(m.material)||m.type!=='expense'||m.category!=='부자재비'))return false;
  if(m.materialOption!==undefined&&(!m.material||typeof m.materialOption!=='string'||m.materialOption&&!((MATERIAL_OPTIONS[m.material]||[]).includes(m.materialOption))))return false;
  if(m.materialLength!==undefined&&(m.material!=='벽지'||typeof m.materialLength!=='string'||m.materialLength&&!WALL_LENGTHS.includes(m.materialLength)))return false;
  if(m.receipt!==undefined&&(m.type!=='expense'||m.category!=='부자재비'||!validReceipt(m.receipt)))return false;
  mids.add(m.id);
 }
 if(x.repairs!==undefined&&(!Array.isArray(x.repairs)||x.repairs.length>10000||new Set(x.repairs.map(r=>r?.id)).size!==x.repairs.length||!x.repairs.every(r=>r&&['id','siteId','name','address','memo','time'].every(k=>typeof r[k]==='string')&&r.name.trim()&&validDate(r.date)&&(!r.time||/^\d{2}:\d{2}$/.test(r.time))&&DAY_STATES.includes(r.status)&&typeof r.free==='boolean'&&(!r.siteId||ids.has(r.siteId)))))return false;
 if(x.clients!==undefined&&(!Array.isArray(x.clients)||x.clients.length>10000||new Set(x.clients.map(c=>c?.id)).size!==x.clients.length||!x.clients.every(c=>c&&typeof c.id==='string'&&c.id.length>0&&['name','person','phone','memo'].every(k=>typeof c[k]==='string')&&c.name.trim()&&c.name.length<=150&&c.person.length<=150&&c.phone.length<=100&&c.memo.length<=1000)))return false;
 return true;
}
function normalize(x){
 x.repairs??=[];x.clients??=[];
 for(const s of x.sites){
  s.entryCode??='';s.elevator??='';s.parking??='';
  if(!s.dayStates){if(s.status==='작업 중')s.legacyStatus=true;s.dayStates={};for(const d of datesBetween(s.start,s.end)){if(s.status==='완료')s.dayStates[d]='완료';else if(s.status==='작업 중'&&d===today)s.dayStates[d]='공사 중';}}
  for(const t of s.tasks){t.date??='';t.time??='';t.contact??='';}
 }
 return x;
}
function seed(){
 const x=blankData(), start=today, end=addDays(start,2);
 const a={...blankSite(start),name:'수원시 ○○단지',building:'아파트',area:'34',end,address:'수원시 ○○로',status:'작업 중',expected:1200000,sample:true};
 a.assignments={[start]:['김○○','박○○','이○○'],[addDays(start,1)]:['김○○','박○○','최○○'],[end]:['김○○','박○○']};
 a.dayStates={[start]:'공사 중'}; a.tasks=[['타일',true,addDays(start,-2)],['인테리어 필름',true,addDays(start,-1)],['도배',false,start],['장판',false,addDays(end,1)],['싱크대 설치',false,addDays(end,2)],['변기 설치',false,addDays(end,2)]].map(([text,done,date])=>({id:id(),text,done,date,time:'',contact:''}));
 const b={...blankSite(addDays(start,3)),name:'화성시 ○○로',building:'빌라',area:'22',sample:true,expected:600000}; b.assignments[b.start]=['박○○','최○○'];
 const c={...blankSite(b.start),name:'화성시 ○○동',building:'사무실',area:'18',sample:true}; c.assignments[c.start]=['김○○','이○○'];
 x.sites=[a,b,c];
 x.money=[['income','수입',900000],['expense','인건비',400000],['expense','부자재비',120000],['expense','식비',30000]].map(([type,category,amount])=>({id:id(),siteId:a.id,siteName:'',date:start,type,category,amount,memo:'',sample:true}));
 return x;
}
// v1의 원본 저장소를 수정하지 않고 연속 날짜와 동일 현장만 묶어서 가져온다.
function migrate(old){
 if(!old||!Array.isArray(old.jobs)||!Array.isArray(old.money))throw Error('기존 데이터 형식 오류');
 const x=blankData(), grouped=new Map();
 for(const j of old.jobs){
  if(!validDate(j.date)||typeof j.site!=='string'||!j.site.trim()||!Array.isArray(j.workers)||!j.workers.every(v=>typeof v==='string'))throw Error('기존 일정 오류');
  const k=JSON.stringify([j.site,j.building??'',String(j.area??''),!!j.sample]);
  if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(j);
 }
 for(const jobs of grouped.values()){
  jobs.sort((a,b)=>a.date.localeCompare(b.date));let s=null;
  for(const j of jobs){
   if(!s||j.date>addDays(s.end,1)||!rangeOK(s.start,j.date)){
    s={...blankSite(j.date),name:j.site,building:BUILDINGS.includes(j.building)?j.building:'',area:String(j.area??''),sample:!!j.sample};x.sites.push(s);
   }
   s.end=j.date;s.assignments[j.date]=[...new Set([...(s.assignments[j.date]??[]),...j.workers.map(v=>v.trim()).filter(Boolean)])];
   if(j.memo)s.memo+=(s.memo?'\n':'')+shortDate(j.date)+': '+String(j.memo);
  }
 }
 for(const m of old.money){
  if(!validDate(m.date)||!moneyOK(m.amount)||!['income','expense'].includes(m.type))throw Error('기존 장부 오류');
  const match=x.sites.filter(s=>s.name===m.site&&s.sample===!!m.sample);
  x.money.push({id:id(),siteId:match.length===1?match[0].id:'',siteName:match.length===1?'':String(m.site??''),date:m.date,type:m.type,category:m.type==='income'?'수입':COSTS.includes(m.category)?m.category:'기타 비용',amount:m.amount,memo:String(m.memo??''),sample:!!m.sample});
 }
 return x;
}
let storageOK=true,storageReadBlocked=false,storageBaseline=null,storageNotice='',notice='';
function load(){
 try{
  const raw=localStorage.getItem(KEY);storageBaseline=raw;
  if(raw!==null){const x=JSON.parse(raw);if(!validate(x))throw Error('저장 형식 오류');return normalize(x)}
  const older=localStorage.getItem(LEGACY), x=older!==null?migrate(JSON.parse(older)):seed();
  if(!validate(x))throw Error('저장 형식 오류');
  normalize(x);
  try{const serialized=JSON.stringify(x);localStorage.setItem(KEY,serialized);storageBaseline=serialized;if(older!==null)notice='이전 MVP 기록을 가져왔어요.'}
  catch(err){storageOK=false;storageNotice='저장소에 기록하지 못했어요. 입력 후 저장을 다시 시도해 주세요.'}

  return x;
 }catch(err){storageOK=false;storageReadBlocked=true;storageNotice='기존 기록을 읽지 못했어요. 원본 보호를 위해 저장을 중단했어요. 저장소를 확인하고 다시 열어 주세요.';return blankData()}
}
let data=load(), committedData=JSON.stringify(data);
function persist(msg='저장했어요.'){
 // 모든 저장은 마지막으로 성공한 장부에서 출발한다. 실패 시 화면과 입력은 그대로 유지한다.
 let problem='';
 try{
  if(storageReadBlocked)throw Error('read-blocked');
  if(localStorage.getItem(KEY)!==storageBaseline)throw Error('changed-elsewhere');
  if(!validate(data))throw Error('invalid-data');
  const serialized=JSON.stringify(data);
  localStorage.setItem(KEY,serialized);
  committedData=serialized;storageBaseline=serialized;storageOK=true;storageNotice='';notice=msg;return true;
 }catch(error){
  data=JSON.parse(committedData);storageOK=false;notice='';
  problem=error.message==='read-blocked'?'기존 기록을 읽지 못해 저장할 수 없어요. 원본을 보호하려면 저장소를 확인하고 다시 열어 주세요.':error.message==='changed-elsewhere'?'다른 창의 기록이 변경되어 저장을 멈췄어요. 입력 내용을 별도로 보관한 후 최신 장부를 다시 열어 주세요.':'저장하지 못했어요. 기존 기록은 그대로예요. 저장 공간이나 브라우저 권한을 확인한 뒤 다시 저장해 주세요.';
  storageNotice=problem;
  if($('editor-form')||$('form-error')){dirty=true;err(problem);$('form-error')?.scrollIntoView?.({block:'nearest'})}
  else alert(problem);
  return false;
 }
}
const siteBy=sid=>data.sites.find(s=>s.id===sid);
const sitesOn=d=>data.sites.filter(s=>s.start<=d&&s.end>=d).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
const crewOn=(s,d)=>s.assignments[d]??[];
const stateOn=(s,d)=>s.dayStates?.[d]??'작업 전';
const repairsOn=d=>data.repairs.filter(r=>r.date===d).sort((a,b)=>a.time.localeCompare(b.time));
const repairBy=rid=>data.repairs.find(r=>r.id===rid);
const overall=s=>{const states=datesBetween(s.start,s.end).map(d=>stateOn(s,d));return states.every(x=>x==='완료')?'완료':states.some(x=>x!=='작업 전')?'공사 중':'작업 전'};
const syncStatus=s=>{s.status=({'작업 전':'예정','공사 중':'작업 중','완료':'완료'})[overall(s)]};
const integrations={map:{connected:false,provider:'네이버 지도',externalSearch:address=>'https://map.naver.com/p/search/'+encodeURIComponent(address)},floorplan:{connected:false,provider:null}};
const workersOn=d=>[...new Set(sitesOn(d).flatMap(s=>crewOn(s,d)))];
const allCrew=()=>[...new Set(data.sites.flatMap(s=>Object.values(s.assignments).flat()))];
function conflictWorkers(s,dates,names){
 return dates.flatMap(d=>{const others=sitesOn(d).filter(o=>o.id!==s.id).flatMap(o=>crewOn(o,d));const dup=names.filter(n=>others.includes(n));return dup.length?[shortDate(d)+' '+dup.join(', ')]:[]});
}
function siteMeta(s){return [s.building,s.area?s.area+'평':'',s.address&&s.address!==s.name?s.address:''].filter(Boolean).join(' · ')}
function rowsFor(sid){return data.money.filter(r=>r.siteId===sid)}
function totals(rows){
 const expenses=Object.fromEntries(COSTS.map(c=>[c,0]));let income=0;
 for(const r of rows){if(r.type==='income')income+=r.amount;else expenses[r.category]+=r.amount}
 const spent=Object.values(expenses).reduce((a,b)=>a+b,0);return {income,spent,balance:income-spent,expenses,rows};
}
const outstanding=s=>s.expected===null?null:Math.max(0,s.expected-totals(rowsFor(s.id)).income);
function monthModel(date){
 const key=monthKey(date), days=monthDates(date), a=days[0],b=days.at(-1);
 const rows=data.money.filter(r=>monthKey(r.date)===key), t=totals(rows);
 const sites=data.sites.filter(s=>s.start<=b&&s.end>=a||rows.some(r=>r.siteId===s.id));
 return {...t,sites,outstanding:sites.reduce((n,s)=>n+(outstanding(s)??0),0),unconfirmed:sites.filter(s=>s.expected===null).length};
}
function scheduleGroups(range){
 const a=range[0],b=range.at(-1);
 return data.sites.filter(s=>s.start<=b&&s.end>=a).map(s=>({site:s,days:datesBetween(s.start<a?a:s.start,s.end>b?b:s.end)})).sort((a,b)=>a.days[0].localeCompare(b.days[0])||a.site.name.localeCompare(b.site.name,'ko'));
}
// interaction.md: 조회 화면의 상태/집계는 현재 데이터에서 계산하고 저장하지 않는다.
function dayScheduleModel(date){
 const sites=sitesOn(date),workers=[...new Set(sites.flatMap(s=>crewOn(s,date)))],repairs=repairsOn(date);
 return {date,sites,workers,repairs,siteCount:sites.length,workerCount:workers.length,repairCount:repairs.length,
  result:sites.length?6:repairs.length?7:8};
}
function scheduleModel(date,mode){
 const days=mode?monthDates(date):weekDates(date),validDays=days.filter(validDate);
 const byDate=new Map(validDays.map(d=>[d,dayScheduleModel(d)])),current=byDate.get(date);
 const groups=scheduleGroups(validDays),periodRepairs=validDays.flatMap(d=>byDate.get(d).repairs);
 // 0~5: 주간/월간 × 선택 날짜에 현장 있음/선택 날짜만 비어 있음/기간 전체 비어 있음.
 const result=(mode?3:0)+(current.siteCount?0:groups.length?1:2);
 return {days,validDays,byDate,current,groups,periodRepairs,result,
  periodStart:validDays[0],periodEnd:validDays.at(-1),periodSiteCount:groups.length,periodRepairCount:periodRepairs.length};
}
const scheduleFeedback=m=>dayLabel(m.date)+' · 현장 '+m.siteCount+'곳 · 작업자 '+m.workerCount+'명 · 하자 보수 '+m.repairCount+'건';
const calendarDateAttrs=d=>' aria-pressed="'+(d===selected)+'"'+(d===today?' aria-current="date"':'');
const hasExamples=()=>data.sites.some(s=>s.sample)||data.money.some(m=>m.sample);
const sampleText=()=>hasExamples()?'<div class="demo-bar"><span>가상 예시 데이터가 포함돼 있어요.</span>'+btn('예시 지우기','clear-samples',{},'button--text')+'</div>':'';
const icon=(n,large=false)=>'<span class="icon icon--'+n+(large?' icon--large':'')+'" aria-hidden="true"><span></span></span>';
const attrs=o=>Object.entries(o??{}).map(([k,v])=>' data-'+k+'="'+esc(v)+'"').join('');
function btn(label,act,opt={},cls='button button--primary',extra=''){return '<button type="button" class="'+cls+'" data-action="'+act+'"'+attrs(opt)+extra+'>'+label+'</button>'}
function ibtn(name,label,act,opt={}){return btn(icon(name),act,opt,'icon-button',' aria-label="'+esc(label)+'"')}
const primary=(label,act,opt={})=>btn(label,act,opt), secondary=(label,act,opt={})=>btn(label,act,opt,'button button--secondary'), textBtn=(label,act,opt={})=>btn(label,act,opt,'button--text');
const submit=label=>'<button class="button button--primary" type="submit" form="editor-form">'+label+'</button>';
let selected=today, expanded=false, financeDate=today;
let stack=[{screen:'home'}], route=()=>stack.at(-1), draft=null;
function go(screen,ctx={}){stack.push({screen,...ctx});render()}
function reset(screen,ctx={}){stack=[{screen,...ctx}];draft=null;render()}
function back(){if(stack.length>1){stack.pop();render()}else reset('schedule')}
function replace(screen,ctx={}){stack[stack.length-1]={screen,...ctx};render()}
function goSite(sid){if(siteBy(sid))go('site',{sid})}
function header(title,backable=false,right=''){$('header').innerHTML='<div class="app-header__title">'+(backable?ibtn('left','뒤로 가기','back'):'')+'<h1>'+esc(title)+'</h1></div>'+right}
function nav(active,label="하단 메뉴"){return '<nav class="nav" aria-label="'+esc(label)+'">'+[['home','홈','home'],['schedule','일정','calendar'],['month','월별 정산','money']].map(([v,label,i])=>btn(icon(i)+'<span>'+label+'</span>','nav',{screen:v},'nav__tab',v===active?' aria-current="page"':'')).join('')+'</nav>'}
function footer(actions='',active='',stacked=false){$('footer').innerHTML=(actions?'<div class="footer-actions'+(stacked?' footer-actions--stack':'')+'">'+actions+'</div>':'')+(active?nav(active):'')}
function info(label,value,i){return '<div class="info-row">'+icon(i)+'<div><span>'+esc(label)+'</span><strong>'+esc(value||'미입력')+'</strong></div></div>'}
function badge(state){return '<span class="state'+((state==='작업 중'||state==='공사 중')?' state--working':state==='완료'?' state--done':'')+'">'+esc(state)+'</span>'}
function siteSummary(s,state=false){return '<section class="site-summary"><div><h2>'+esc(s.name)+'</h2><p>'+esc(dateRange(s.start,s.end))+(s.building?' · '+esc(s.building):'')+(s.area?' · '+esc(s.area)+'평':'')+'</p></div>'+(state?badge(overall(s)):'')+'</section>'}
function menu(items){return '<div class="feature-grid">'+items.map(([i,label,sub,act,opt])=>btn(icon(i,true)+'<strong>'+esc(label)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':''),act,opt,'feature')).join('')+'</div>'}
function siteRow(s,act='site',opt={},sub=''){return btn(icon('home')+'<div class="site-row__text"><strong>'+esc(s.name)+'</strong><small>'+esc(sub||[overall(s),dateRange(s.start,s.end),s.building,s.area?s.area+'평':''].filter(Boolean).join(' · '))+'</small></div>'+icon('right'),act,{sid:s.id,...opt},'site-row')}
function empty(msg,i='calendar'){return '<div class="empty-state">'+icon(i,true)+'<p>'+esc(msg)+'</p></div>'}
function form(content,cls=''){return '<form id="editor-form" class="form '+cls+'" autocomplete="off" novalidate>'+content+'<p id="form-error" class="form__error" role="alert"></p></form>'}
function err(msg){const e=$('form-error');if(e)e.textContent=msg;else alert(msg)}
function field(name,label,val='',type='text',required=false,extra=''){
 return '<label class="form__field"><span class="form__label">'+esc(label)+' <small>'+(required?'필수':'선택')+'</small></span><input class="input" name="'+name+'" id="'+name+'" type="'+type+'" value="'+esc(val??'')+'" '+(required?'required ':'')+extra+'></label>';
}
function textArea(name,label,val='',placeholder='내용을 적어 주세요'){return '<label class="form__field"><span class="form__label">'+esc(label)+' <small>선택</small></span><textarea class="input" name="'+name+'" id="'+name+'" maxlength="1000" placeholder="'+esc(placeholder)+'">'+esc(val)+'</textarea></label>'}
function selectField(name,label,opts,val,required=false){return '<label class="form__field"><span class="form__label">'+esc(label)+(required?' <small>필수</small>':'')+'</span><select class="input" id="'+name+'" name="'+name+'"'+(required?' required':'')+'>'+opts.map(([value,text])=>'<option value="'+esc(value)+'"'+(value===val?' selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>'}
function financeRow(label,amount,cls=''){return '<div class="finance-row '+cls+'"><dt>'+esc(label)+'</dt><dd>'+esc(typeof amount==='number'?won(amount):amount)+'</dd></div>'}
function balance(label,amount,note=''){return '<section class="finance-balance"><span>'+esc(label)+'</span><strong>'+esc(typeof amount==='number'?won(amount):amount)+'</strong>'+(note?'<small>'+esc(note)+'</small>':'')+'</section>'}
function expenseDescription(m){return m.allocations?.length?m.allocations.map(a=>a.name+' '+won(a.amount)).join(' · '):[m.material,m.materialOption,m.materialLength,m.receipt?'영수증 첨부':''].filter(Boolean).join(' · ')}
function moneyRecord(m){const s=siteBy(m.siteId);return btn('<span class="money-record__left"><span class="money-record__title">'+esc(m.type==='income'?'수입':m.category)+'</span><span class="money-record__sub">'+esc([shortDate(m.date),s?.name||m.siteName||'공통 장부',expenseDescription(m),m.memo].filter(Boolean).join(' · '))+'</span></span><span class="money-record__right"><span class="money-record__amount">'+(m.type==='income'?'+':'−')+won(m.amount)+'</span>'+icon('right')+'</span>','edit-money',{mid:m.id},'money-record')}
function recordList(rows){return rows.length?'<div class="finance-records__list">'+[...rows].sort((a,b)=>b.date.localeCompare(a.date)).map(moneyRecord).join('')+'</div>':empty('기록된 내역이 없어요.','money')}
function renderCalendar(model){
 const {days,byDate,periodStart,periodEnd}=model,period=dateRange(periodStart,periodEnd);
 if(!expanded){
  const controls='<div class="week-nav">'+ibtn('left','이전 주','shift-cal',{step:-1})+'<div class="calendar__top"><span class="calendar__label">'+esc(period)+'</span>'+btn('달력 펼치기'+icon('down'),'toggle-cal',{},'calendar__toggle',' aria-expanded="false"')+'</div>'+ibtn('right','다음 주','shift-cal',{step:1})+'</div>';
  return '<section class="calendar">'+controls+'<div class="week-calendar">'+days.map(d=>{
   // 지원 범위 밖 날짜는 빈 칸으로 두어 7열 배열을 유지한다.
   const m=byDate.get(d);if(!m)return '<div class="calendar__blank" aria-hidden="true"></div>';
   const rep=m.repairCount,count=m.workerCount?m.workerCount+'명':m.siteCount?'미배정':'';
   return btn('<span class="week-calendar__weekday">'+DAYS[parseDate(d).getDay()]+'</span><span class="week-calendar__date">'+parseDate(d).getDate()+'</span><span class="week-calendar__count">'+count+'</span>'+(rep?'<span class="repair-mark">보수 '+rep+'</span>':'') ,'select-date',{date:d},'week-calendar__day'+(d===today?' is-today':''),calendarDateAttrs(d)+' aria-label="'+esc(dayLabel(d)+' '+(count||(!rep?'일정 없음':''))+(rep?' 하자 보수 '+rep+'건':''))+'"')
  }).join('')+'</div></section>';
 }
 return '<section class="calendar month-calendar"><div class="calendar__top"><span class="calendar__label">월간 일정</span>'+btn('달력 접기'+icon('up'),'toggle-cal',{},'calendar__toggle',' aria-expanded="true"')+'</div><div class="calendar__period">'+ibtn('left','이전 달','shift-cal',{step:-1})+'<h2>'+monthLabel(selected)+'</h2>'+ibtn('right','다음 달','shift-cal',{step:1})+'</div><div class="calendar__weekdays">'+DAYS.map(d=>'<span>'+d+'</span>').join('')+'</div><div class="calendar__grid">'+('<div class="calendar__blank"></div>').repeat(parseDate(days[0]).getDay())+days.map(d=>{const m=byDate.get(d),n=m.siteCount,rep=m.repairCount;return btn('<span class="calendar__day-number">'+parseDate(d).getDate()+'</span><span class="calendar__day-count">'+(n?n+'건':'')+'</span>'+(rep?'<span class="repair-mark">보수 '+rep+'</span>':'') ,'select-date',{date:d},'calendar__day'+(d===today?' calendar__day--today':''),calendarDateAttrs(d)+' aria-label="'+esc(dayLabel(d)+(n?' 현장 '+n+'곳':!rep?' 일정 없음':'')+(rep?' 하자 보수 '+rep+'건':''))+'"')}).join('')+'</div></section>';
}
function groupHtml(g,model){const s=g.site,days=g.days;
 return '<li class="record--group" data-site-group="'+esc(s.id)+'"><div class="record__date">'+esc(dayPeriod(days[0],days.at(-1)))+(s.sample?' · 예시':'')+'</div><ul class="grouped-days">'+days.map(d=>{
  const crew=crewOn(s,d),on=d===selected;
  return '<li class="grouped-day" data-day="'+d+'">'+btn(parseDate(d).getDate()+'일 '+DAYS[parseDate(d).getDay()]+(on?'<span class="record__date-count">현장 '+model.byDate.get(d).siteCount+'곳</span>':''),'day',{date:d},'grouped-day__date'+(on?' grouped-day__date--selected':''))+btn('<span class="record__names'+(!crew.length?' record__names--empty':'')+'">'+esc(crew.length?crew.join(', '):'작업자 배정하기')+'</span><span class="record__crew-label">'+crew.length+'명</span>','assign',{sid:s.id,date:d},'record__crew',' aria-label="'+esc(dayLabel(d)+' '+s.name+' 작업자 배정')+'"')+btn(badge(stateOn(s,d)),'day-status',{sid:s.id,date:d},'day-state-button',' aria-label="'+esc(dayLabel(d)+' '+s.name+' 작업 상태 변경')+'"')+'</li>'
 }).join('')+'</ul>'+btn('<span class="record__site-text"><strong>'+esc(s.name)+'</strong><small>'+esc(siteMeta(s)||'현장 정보 보기')+'</small></span>'+icon('right'),'site',{sid:s.id},'record__site')+'</li>';
}
function dashboardActions(actions){return '<div class="dashboard-actions">'+actions+'</div>'}
function scheduleDashboard(model){
 const c=model.current;
 return '<div class="desktop-only"><div class="dashboard-toolbar"><h2 class="dashboard-day">'+esc(dayLabel(c.date))+'</h2>'+dashboardActions(primary(icon('plus')+'현장 추가','new-site',{date:selected})+secondary('하자 보수 추가','new-repair',{date:selected}))+'</div><div class="dashboard-schedule-kpis">'+[['현장',c.siteCount,'곳'],['작업자',c.workerCount,'명'],['하자 보수',c.repairCount,'건']].map(([label,count,unit])=>'<section><span>'+label+'</span><strong>'+count+unit+'</strong></section>').join('')+'</div></div>';
}
function renderSchedule(){
 header('현장 일정',false,textBtn('오늘','today'));
 const model=scheduleModel(selected,expanded),{validDays:days,groups:gs,current,periodRepairs,result}=model;
 const weeklyEmpty=!expanded&&[1,2].includes(result);
 const earlyNotice=weeklyEmpty?'<p class="notice schedule-empty-notice">'+esc(result===2?'이번 주에 등록된 일정이 없어요.':shortDate(selected)+'에는 등록된 일정이 없어요.')+'</p>':'';
 const h='<div class="schedule-layout"><div class="schedule-calendar">'+earlyNotice+renderCalendar(model)+'</div><div class="schedule-details"><section class="ledger"><div class="ledger__header"><h2 class="section-title">날짜별 배정 현황</h2>'+textBtn(shortDate(selected)+' '+current.siteCount+'곳','day',{date:selected})+'</div><ul class="ledger__records">'+gs.map(g=>groupHtml(g,model)).join('')+'</ul>'+(weeklyEmpty?'':[2,5].includes(result)?empty(expanded?'이 달의 일정이 없어요.':'이번 주에 등록된 일정이 없어요.'):[1,4].includes(result)?'<p class="notice">'+esc(shortDate(selected))+'에는 등록된 일정이 없어요.</p>':'')+'</section>'+repairSection(days,periodRepairs)+'</div></div>';
 const m=monthModel(selected);
 $('main').innerHTML=sampleText()+scheduleDashboard(model)+h+'<section class="month-summary"><h2 class="section-title">'+(parseDate(selected).getMonth()+1)+'월 월말 정산</h2><dl class="finance-list">'+financeRow('총 수입 (받은 돈)',m.income,'finance-row--major')+COSTS.map(c=>financeRow(c,m.expenses[c])).join('')+financeRow('총 지출',m.spent,'finance-row--total')+'</dl>'+balance('이번 달 남은 금액',m.balance,'받은 돈 − 실제 지출')+'<div class="inline-action">'+secondary('월별 정산 보기','open-month',{date:selected})+'</div></section>';
 footer(primary(icon('plus')+'현장 추가','new-site',{date:selected})+secondary('하자 보수 추가','new-repair',{date:selected}),'schedule');
 return scheduleFeedback(current);
}
function settingsHtml(){return '<details class="settings"><summary>데이터 관리</summary><p>기록은 이 브라우저에만 저장됩니다. 다른 기기와 자동으로 공유되지 않아요. 기록을 잃지 않도록 주기적으로 백업해 주세요.</p>'+textBtn('백업 파일 저장','export')+textBtn('백업 파일 불러오기','import')+'<input id="import-file" type="file" accept=".json,application/json" hidden></details>'}
function homeDashboardKpis(m){
 return '<div class="desktop-only"><div class="dashboard-schedule-kpis">'+[['오늘 현장',m.siteCount,'곳'],['오늘 작업자',m.workerCount,'명'],['오늘 하자 보수',m.repairCount,'건']].map(([label,value,unit])=>'<section><span>'+label+'</span><strong>'+value+unit+'</strong></section>').join('')+'</div></div>';
}
function homeDashboardMonth(m){
 return '<div class="desktop-only"><section class="dashboard-panel dashboard-home-month"><div class="table-heading"><h2 class="section-title">'+esc(monthLabel(today))+' 정산</h2>'+textBtn('월별 정산 보기','open-month',{date:today})+'</div><dl>'+[['받은 돈',m.income],['총 지출',m.spent],['남은 돈',m.balance]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+esc(won(value))+'</dd></div>').join('')+'</dl></section></div>';
}
function renderHome(){
 header('홈');
 const d=parseDate(today);
 $('main').innerHTML=sampleText()+'<div class="today-date"><h2>'+d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일</h2><p>'+DAYS[d.getDay()]+'요일</p></div>'+homeDashboardKpis(dayScheduleModel(today))+'<div class="home-layout"><div><h2 class="desktop-only section-title">빠른 작업</h2>'+menu([['home','현장 정보','일정·주소','nav',{screen:'schedule'}],['work','전체 시공 순서','','pick',{kind:'work'}],['coin','수입','','pick',{kind:'income'}],['money','지출','','pick',{kind:'expense'}]])+'</div><div><section class="ledger"><h2 class="section-title">오늘 현장</h2><div class="site-list">'+(sitesOn(today).length?sitesOn(today).map(s=>siteRow(s)).join(''):empty('오늘 등록된 현장이 없어요.'))+'</div>'+secondary('전체 일정 보기','nav',{screen:'schedule'})+'</section>'+repairSection([today])+'</div></div>'+homeDashboardMonth(monthModel(today))+settingsHtml();footer('','home');
}
function repairRow(r){return btn(icon('calendar')+'<div class="site-row__text"><strong>'+esc(r.name)+'</strong><small>'+esc([dayLabel(r.date),r.time,'하자 보수',r.free?'무상':'유상',r.memo].filter(Boolean).join(' · '))+'</small></div>'+badge(r.status)+icon('right'),'edit-repair',{rid:r.id},'site-row repair-row')}
function repairSection(days,rows=days.flatMap(repairsOn)){return '<section class="ledger"><div class="ledger__header"><h2 class="section-title">하자 보수 일정</h2>'+textBtn('+ 추가','new-repair',{date:days.includes(selected)?selected:days[0]})+'</div><div class="site-list">'+(rows.length?rows.map(repairRow).join(''):empty('등록된 하자 보수 일정이 없어요.'))+'</div></section>'}
function renderDay(r){
 header('현장 목록',true);const model=dayScheduleModel(r.date),ss=model.sites;
 $('main').innerHTML='<div class="date-heading"><h2>'+esc(dayLabel(r.date))+'</h2><p>현장 '+model.siteCount+'곳 · 보수 '+model.repairCount+'건</p></div><div class="site-list">'+(model.result===6?ss.map(s=>siteRow(s,'site',{},[crewOn(s,r.date).join(', ')||'작업자 미배정',stateOn(s,r.date),siteMeta(s)].filter(Boolean).join(' · '))).join(''):empty('등록된 시공 일정이 없어요.'))+'</div>'+repairSection([r.date],model.repairs);footer(primary('+ 현장 추가','new-site',{date:r.date})+secondary('하자 보수 추가','new-repair',{date:r.date}));
 return scheduleFeedback(model);
}
function detailMenu(s){return menu([['pin','현장 정보','주소·메모','route',{screen:'info',sid:s.id}],['work','전체 시공 순서','','route',{screen:'work',sid:s.id}],['calc','현장 정산','','route',{screen:'site-finance',sid:s.id}],['calendar','하자 보수','방문 일정 추가','new-repair',{sid:s.id,date:today}],['pin','현장 길찾기','지도 API 미연동','route',{screen:'map',sid:s.id}],['note','현장 평면도','자동 조회 미연동','route',{screen:'floorplan',sid:s.id}]])}
function assignmentRows(s){return '<div class="date-assignments">'+datesBetween(s.start,s.end).map(d=>{const n=crewOn(s,d);return '<div class="assignment-with-state">'+btn('<strong>'+esc(shortDate(d)+' '+DAYS[parseDate(d).getDay()])+'</strong><span'+(!n.length?' class="muted"':'')+'>'+esc(n.join(', ')||'미배정')+'</span>'+icon('right'),'assign',{sid:s.id,date:d},'assignment-row')+btn(badge(stateOn(s,d)),'day-status',{sid:s.id,date:d},'day-state-button',' aria-label="'+esc(dayLabel(d)+' 작업 상태 변경')+'"')+'</div>'}).join('')+'</div>'}

function renderSite(r){
 const s=siteBy(r.sid);if(!s)return reset('schedule');
 const saved=r.screen==='saved';header(saved?'저장 완료':'현장 상세',true);
 $('main').innerHTML=(saved?'<p class="success-message">'+icon('checked')+esc(notice||'현장 정보를 반영했어요.')+'</p>':'')+siteSummary(s,true)+(s.legacyStatus?'<p class="form__hint">기존 기록은 현장 전체 상태만 저장되어 있었어요. 날짜별 상태를 확인해 주세요.</p>':'')+'<div class="site-detail-layout"><section><h2 class="section-title">날짜별 배정 현황</h2>'+assignmentRows(s)+'</section>'+detailMenu(s)+'</div>';
 footer(saved?primary('작업자 배정','assign',{sid:s.id,date:s.start})+secondary('현장 목록으로','return-schedule',{date:s.start}):primary('현장 정보 수정','edit-site',{sid:s.id}),'',saved);
}
function renderInfo(r){const s=siteBy(r.sid);if(!s)return reset('schedule');header('현장 정보',true);
 $('main').innerHTML=siteSummary(s,true)+'<div class="info-list">'+info('주소',s.address,'pin')+info('건물 유형 / 평수',[s.building,s.area?s.area+'평':''].filter(Boolean).join(' · '),'home')+info('공동현관 비밀번호',s.entryCode,'note')+info('엘리베이터',s.elevator,'home')+info('주차 정보',s.parking,'pin')+info('연락 참고',s.contact,'phone')+info('현장 메모',s.memo,'note')+'</div><div class="inline-action">'+btn('현장 삭제','delete-site',{sid:s.id},'button--delete')+'</div>';footer(primary('정보 수정','edit-site',{sid:s.id}));}
function renderStatus(r){const s=siteBy(r.sid);header('날짜별 작업 상태',true);
 $('main').innerHTML=siteSummary(s)+form('<h2 class="section-title">'+esc(dayLabel(r.date))+'</h2><div class="check-list">'+DAY_STATES.map(v=>'<label class="check-row"><input type="radio" name="status" value="'+v+'"'+(stateOn(s,r.date)===v?' checked':'')+'><span>'+v+'</span></label>').join('')+'</div>');footer(submit('상태 저장'))}
function renderRepair(r){
 const m=r.row;header(r.edit?'하자 보수 일정 수정':'하자 보수 일정 추가',true);
 $('main').innerHTML=form(selectField('repair-site','기존 현장 연결',[['','직접 입력'],...data.sites.map(s=>[s.id,s.name])],m.siteId)+field('name','현장 이름',m.name,'text',true,'maxlength="150"')+field('address','현장 주소',m.address,'text',false,'maxlength="200"')+field('date','방문 날짜',m.date,'date',true)+field('time','방문 시간',m.time,'time')+selectField('free','비용 구분',[['yes','무상'],['no','유상']],m.free?'yes':'no')+selectField('status','작업 상태',DAY_STATES.map(x=>[x,x]),m.status)+textArea('memo','하자 내용',m.memo)+'<p class="form__hint">보수 일정은 달력에만 등록됩니다. 실제 수입·지출은 정산에서 따로 기록하세요.</p>');footer(submit('보수 일정 저장')+(r.edit?btn('삭제','delete-repair',{rid:m.id},'button--delete'):''),'',r.edit);
}
function renderIntegration(r){const s=siteBy(r.sid),map=r.screen==='map';header(map?'현장 길찾기':'현장 평면도',true);
 $('main').innerHTML=siteSummary(s)+info('현장 주소',s.address,'pin')+(map?'':info('건물 유형 / 평수',[s.building,s.area?s.area+'평':''].filter(Boolean).join(' · '),'home'))+'<div class="integration-notice"><strong>'+ (map?'지도 API 미연동':'평면도 자동 조회 미연동')+'</strong><p>'+ (map?'현재는 입력한 주소로 외부 네이버 지도에서 검색할 수 있어요. 앱 내 경로와 예상 시간은 추후 연동 예정입니다.':'현장 이름, 주소, 건물 유형과 평수로 평면도를 조회할 예정입니다. 제공 업체 및 도면 이용 권한이 확보되기 전에는 실제 도면이 표시되지 않습니다.')+'</p></div>';
 footer(map&&s.address?primary('네이버 지도에서 주소 검색','external-map',{sid:s.id}):'');
}

function siteEditorDashboard(r,s){
 const step=r.screen==='site-step1'?1:2;
 return '<aside class="desktop-only dashboard-panel dashboard-editor"><h2 class="section-title">'+(r.edit?'현장 정보 수정':'현장 등록')+'</h2><ol><li'+(step===1?' aria-current="step"':'')+'>1. 현장 이름 · 작업 기간</li><li'+(step===2?' aria-current="step"':'')+'>2. 주소 · 출입 · 현장 정보</li></ol>'+(step===2?'<div class="dashboard-editor__summary"><strong>'+esc(s.name)+'</strong><p>'+esc(dateRange(s.start,s.end))+'</p></div>':'')+'</aside>';
}
function renderSiteEditor(r){
 const s=draft;header(r.screen==='site-step1'?(r.edit?'현장 정보 수정':'현장 등록'):'추가 정보',true);
 if(r.screen==='site-step1'){
  $('main').innerHTML=siteEditorDashboard(r,s)+'<p class="step">1 / 2</p>'+form(field('name','현장 이름',s.name,'text',true,'maxlength="150" placeholder="예: 성남 ○○아파트"')+field('start','시작일',s.start,'date',true)+field('end','종료일',s.end,'date',false),'form--site');
  footer(submit('다음')+secondary('취소','cancel-edit'),'',true);
 }else{
  $('main').innerHTML=siteEditorDashboard(r,s)+'<p class="step">2 / 2 · 모두 선택 사항</p>'+form(selectField('building','건물 유형',[['','건물 유형 선택'],...BUILDINGS.map(x=>[x,x])],s.building)+field('area','평수',s.area,'number',false,'min="0.1" max="100000" step="any" inputmode="decimal" placeholder="예: 34"')+field('address','현장 주소',s.address,'text',false,'maxlength="200" placeholder="예: 수원시 ○○로"')+field('contact','연락 참고',s.contact,'text',false,'maxlength="150" placeholder="담당자 또는 연락처"')+field('entryCode','공동현관 비밀번호',s.entryCode,'text',false,'maxlength="100" placeholder="예: 출입 방법 또는 비밀번호" autocomplete="off"')+selectField('elevator','엘리베이터',[['','미입력'],['있음','있음'],['없음','없음'],['확인 필요','확인 필요']],s.elevator||'')+field('parking','주차 정보',s.parking,'text',false,'maxlength="200" placeholder="예: 지하 주차장, 방문 등록"')+textArea('memo','현장 메모',s.memo)+'<p class="form__hint access-privacy">출입 정보는 이 브라우저에 저장되며 백업 파일에 포함됩니다. 공유할 때 주의해 주세요.</p>','form--site');
  footer(submit('현장 저장'));
 }
}
function renderAssign(r){const s=siteBy(r.sid);if(!s)return reset('schedule');
 const d=r.date>=s.start&&r.date<=s.end?r.date:s.start,n=crewOn(s,d),names=allCrew().slice(0,24);
 header('작업자 배정',true);
 $('main').innerHTML=siteSummary(s)+form(selectField('assignment-date','작업 날짜',datesBetween(s.start,s.end).map(v=>[v,dayLabel(v)]),d,true)+'<div class="form__field"><label class="form__label" for="workers">배정 작업자</label>'+(names.length?'<div class="recent-workers" aria-label="최근 작업자">'+names.map(nm=>btn(esc(nm),'choose-worker',{name:nm},'worker-choice',' aria-pressed="'+n.includes(nm)+'"')).join('')+'</div>':'')+'<input class="input" name="workers" id="workers" value="'+esc(n.join(', '))+'" maxlength="600" placeholder="예: 김○○, 박○○"><p class="form__hint">이름을 쉼표로 구분하거나 최근 작업자를 눌러 선택하세요. 빈칸으로 저장하면 배정이 해제됩니다.</p></div>'+(s.start!==s.end?'<label class="check-row"><input name="apply-all" type="checkbox"><span>전체 작업일에 같은 작업자 배정</span></label>':''));
 footer(submit('배정 저장'));
}
function renderPick(r){const d=r.date||selected, ss=sitesOn(d);header('현장 선택',true);
 const q=r.kind==='work'?'어느 현장의 전체 시공 순서인가요?':r.kind==='income'?'어느 현장의 수입인가요?':'어느 현장의 지출인가요?', i=r.kind==='work'?'work':r.kind==='income'?'coin':'money';
 $('main').innerHTML='<div class="pick-heading">'+icon(i,true)+'<h2>'+q+'</h2></div><div class="form__field"><label class="form__label" for="pick-date">날짜</label><input class="input" id="pick-date" type="date" value="'+d+'"></div><div class="site-list">'+(ss.length?ss.map(s=>siteRow(s,'picked',{kind:r.kind,date:d})).join(''):empty('이 날짜에 등록된 현장이 없어요.'))+(r.kind!=='work'?btn(icon('money')+'<div class="site-row__text"><strong>공통 장부</strong><small>특정 현장에 속하지 않는 기록</small></div>'+icon('right'),'picked',{kind:r.kind,sid:'',date:d},'site-row'):'')+'</div><div class="inline-action">'+secondary('전체 현장 보기','pick-all',{kind:r.kind,date:d})+'</div>';
 footer();
}
function renderPickAll(r){header('현장 선택',true);$('main').innerHTML='<div class="site-list">'+(data.sites.length?[...data.sites].sort((a,b)=>b.start.localeCompare(a.start)).map(s=>siteRow(s,'picked',{kind:r.kind,date:r.date||selected})).join(''):empty('등록된 현장이 없어요.'))+'</div>';footer()}
function renderWork(r){const s=siteBy(r.sid);header('전체 시공 순서',true);
 const tasks=s.tasks;
 $('main').innerHTML=siteSummary(s)+'<p class="form__hint">다른 공정과 도배 일정을 확인하고 순서를 조정하세요. 같은 날짜에 공정이 겹치면 표시합니다.</p><div class="process-list">'+(tasks.length?tasks.map((t,i)=>{
 const overlap=t.date&&tasks.some(u=>u.id!==t.id&&u.date===t.date);
 return '<article class="process-row"><div class="process-main"><span class="process-number">'+(i+1)+'</span><div><strong>'+esc(t.text)+'</strong><p>'+esc([t.date?dayLabel(t.date):'날짜 미정',t.time,t.contact].filter(Boolean).join(' · '))+'</p>'+(overlap?'<p class="overlap">같은 날짜 다른 공정 있음</p>':'')+'</div>'+btn(badge(t.done?'완료':'작업 전'),'task-toggle',{tid:t.id},'day-state-button',' aria-label="'+esc(t.text+' 완료 상태 변경')+'"')+'</div><div class="process-actions">'+ibtn('up','위로 이동','task-move',{tid:t.id,step:-1})+ibtn('down','아래로 이동','task-move',{tid:t.id,step:1})+textBtn('수정','task-add',{sid:s.id,tid:t.id})+btn('삭제','task-remove',{tid:t.id},'button--delete')+'</div></article>'}).join(''):empty('등록된 시공 공정이 없어요.','work'))+'</div><div class="inline-action">'+secondary('작업 메모 보기','work-memo',{sid:s.id})+'</div>';
 footer(primary('+ 공정 추가','task-add',{sid:s.id}));
}
function renderTaskAdd(r){const s=siteBy(r.sid),t=s.tasks.find(t=>t.id===r.tid)||{};header(r.tid?'공정 수정':'공정 추가',true);$('main').innerHTML=siteSummary(s)+form(field('task','공정 이름',t.text||'','text',true,'maxlength="150" placeholder="예: 타일, 필름, 도배, 장판"')+field('date','예정 날짜',t.date||'','date')+field('time','예정 시간',t.time||'','time')+field('contact','기사님 / 연락 참고',t.contact||'','text',false,'maxlength="150"'));footer(submit('공정 저장'))}

function renderWorkMemo(r){const s=siteBy(r.sid);header('작업 메모',true);$('main').innerHTML=siteSummary(s)+form(textArea('workMemo','작업 메모',s.workMemo));footer(submit('메모 저장'))}
function renderSiteFinance(r){const s=siteBy(r.sid),t=totals(rowsFor(s.id)),due=outstanding(s);header('현장 정산',true);
 $('main').innerHTML=siteSummary(s)+balance('아직 받을 돈',due===null?'미확정':due)+ '<dl class="finance-list">'+financeRow('기록상 잔액',t.balance,'finance-row--major')+'</dl>'+menu([['coin','수입','받은 돈','route',{screen:'income-list',sid:s.id}],['money','지출','쓴 돈','route',{screen:'expense-list',sid:s.id}]])+'<p class="notice">잔액 = 실제 받은 돈 − 기록한 지출</p>';footer()}
function renderIncomeList(r){const s=siteBy(r.sid),t=totals(rowsFor(s.id)),due=outstanding(s);header('수입 내역',true);
 $('main').innerHTML=siteSummary(s)+balance('받은 돈',t.income)+'<dl class="finance-list">'+financeRow('받기로 한 돈',s.expected===null?'미입력':s.expected)+financeRow('아직 받을 돈',due===null?'미확정':due)+'</dl><div class="inline-action">'+secondary('받기로 한 돈 수정','expected-edit',{sid:s.id})+'</div><section class="finance-records"><h2 class="section-title">수입 기록</h2>'+recordList(t.rows.filter(m=>m.type==='income'))+'</section>';
 footer(primary('+ 수입 기록','income-new',{sid:s.id,date:today}))}
const categoryIcon=c=>({'인건비':'people','부자재비':'box','식비':'food','기타 비용':'dots'})[c];
function renderExpenseList(r){
 const s=siteBy(r.sid),sid=s?.id||'',date=validDate(r.date)?r.date:today,t=totals(rowsFor(sid));header('지출 내역',true);
 $('main').innerHTML=(s?siteSummary(s)+(s.address?'<p class="expense-context">'+esc(s.address)+'</p>':'<p class="expense-context">현장 주소 미입력</p>'):'<section class="site-summary"><div><h2>공통 장부</h2><p>특정 현장에 속하지 않는 지출</p></div></section>')+balance('총 지출',t.spent,s?'해당 현장의 전체 지출':'공통 장부의 전체 지출')+menu(COSTS.map(c=>[categoryIcon(c),c,won(t.expenses[c]),'route',{screen:'expense-category-list',sid,cat:c,date}]))+'<section class="finance-records"><h2 class="section-title">지출 기록</h2>'+recordList(t.rows.filter(m=>m.type==='expense'))+'</section>';footer(primary('+ 지출 기록','expense-kind',{sid,date}))
}
function renderExpenseCategory(r){
 const s=siteBy(r.sid),sid=s?.id||'',date=validDate(r.date)?r.date:today,rows=rowsFor(sid).filter(m=>m.type==='expense'&&m.category===r.cat);header(r.cat+' 내역',true);
 $('main').innerHTML=(s?siteSummary(s):'<section class="site-summary"><h2>공통 장부</h2></section>')+balance('총 '+r.cat,totals(rows).spent)+recordList(rows);footer(primary('+ '+r.cat+' 기록','expense-new',{sid,date,cat:r.cat}))
}
function renderExpenseKind(r){const s=siteBy(r.sid);header('지출 기록',true);$('main').innerHTML=(s?siteSummary(s):'<h2 class="section-title">공통 장부</h2>')+'<h2 class="section-title">어디에 돈을 쓰셨나요?</h2>'+menu(COSTS.map(c=>[categoryIcon(c),c,'','expense-new',{sid:r.sid??'',date:r.date??today,cat:c}]));footer()}
function choiceButton(value,action,pressed,extra={}){return btn(esc(value||'선택 안 함'),action,{value,...extra},'worker-choice',' aria-pressed="'+String(pressed)+'"')}
function expenseWorkers(m,s){return [...new Set([...(s?Object.values(s.assignments).flat():allCrew()),...(m.allocations||[]).map(a=>a.name)])]}
function laborEditor(m,s,edit){
 const names=expenseWorkers(m,s),alloc=m.allocations||[],isGeneral=!alloc.length&&(edit||!names.length);
 return '<fieldset class="expense-fieldset"><legend>작업자별 인건비</legend>'+ (names.length?'<div class="form__field"><span class="form__label">작업자 선택</span><div class="choices" id="pay-choices" aria-label="지급 작업자">'+names.map((n,i)=>choiceButton(n,'pay-worker',alloc.some(a=>a.name===n),{name:n,index:i})).join('')+'</div><p class="form__hint">지급한 작업자만 선택하고 각각의 금액을 입력하세요.</p></div>':'<p class="form__hint">배정된 작업자가 없어요. 총 인건비를 먼저 기록할 수 있어요.</p>')+'<div id="pay-fields" class="pay-fields">'+alloc.map(a=>payField(a.name,a.amount,names.indexOf(a.name))).join('')+'</div><div id="pay-general" '+(isGeneral?'':'hidden')+'>'+field('amount','인건비 총액 (원)',m.amount,'number',true,'inputmode="numeric" min="1" max="100000000000" step="1" placeholder="0"')+(edit&&!alloc.length&&names.length?'<p class="form__hint">기존 작업자 미지정 기록입니다. 작업자를 선택하면 개별 금액으로 변경할 수 있어요.</p>':'')+'</div><div class="pay-total" id="pay-total" aria-live="polite"><span>총 인건비</span><strong>'+won(m.amount||0)+'</strong></div></fieldset>';
}
function payField(name,amount='',index=0){
 return '<label class="form__field" data-pay-name="'+esc(name)+'"><span class="form__label">'+esc(name)+' 인건비 (원)</span><input class="input pay-amount" type="number" name="pay-'+index+'" inputmode="numeric" min="1" max="100000000000" step="1" placeholder="0" value="'+esc(amount)+'" required></label>'
}
function syncPayTotal(){
 const inputs=[...document.querySelectorAll('.pay-amount')];
 const total=inputs.length?inputs.reduce((sum,e)=>sum+(Number(e.value)||0),0):($('pay-general')?.hidden?0:Number($('amount')?.value)||0);
 const el=$('pay-total');if(el)el.querySelector('strong').textContent=won(total)
}
function selectPayWorker(b){
 const name=b.dataset.name,fields=$('pay-fields'),selected=b.getAttribute('aria-pressed')==='true';
 b.setAttribute('aria-pressed',String(!selected));
 const draft=route().payDraft??=Object.create(null);
 if(selected){const field=[...fields.children].find(el=>el.dataset.payName===name);if(field){draft[name]=field.querySelector('input').value;field.remove()}}
 else fields.insertAdjacentHTML('beforeend',payField(name,draft[name]??'',b.dataset.index));
 const general=$('pay-general');general.hidden=!!fields.children.length||!route().edit;
 if(!fields.children.length&&route().edit&&route().row.allocations?.length)general.hidden=true;
 syncPayTotal();dirty=true;
}
function materialDetails(material,option='',length=''){
 const options=MATERIAL_OPTIONS[material]||[];
 return (options.length?'<div class="form__field"><span class="form__label">'+esc(material==='벽지'?'벽지 종류':material+' 세부 옵션')+' <small>선택</small></span><div class="choices" id="material-options">'+['',...options].map(v=>choiceButton(v,'material-option',v===option)).join('')+'</div></div>':'')+(material==='벽지'?'<div class="form__field"><span class="form__label">길이 (규격) <small>선택</small></span><div class="choices" id="material-lengths">'+['',...WALL_LENGTHS].map(v=>choiceButton(v,'material-length',v===length)).join('')+'</div></div>':'')+(MATERIAL_HINTS[material]?'<p class="material-hint">'+esc(MATERIAL_HINTS[material])+'</p>':'');
}
function materialEditor(m,edit){
 return '<fieldset class="expense-fieldset"><legend>부자재 선택</legend><div class="form__field"><span class="form__label">부자재 종류 <small>필수</small></span><div class="choices" id="material-choices">'+(edit&&!m.material?choiceButton('기존 미분류','material-choice',true,{legacy:'true'}):'')+MATERIALS.map(v=>choiceButton(v,'material-choice',v===m.material)).join('')+'</div><input type="hidden" name="material" id="material" value="'+esc(m.material||'')+'"></div><div class="expense-detail" id="material-details">'+materialDetails(m.material,m.materialOption,m.materialLength)+'</div><input type="hidden" name="materialOption" id="materialOption" value="'+esc(m.materialOption||'')+'"><input type="hidden" name="materialLength" id="materialLength" value="'+esc(m.materialLength||'')+'"></fieldset>';
}
function selectMaterial(b,kind){
 const value=b.dataset.value||'';
 if(kind==='material-choice'){
  const next=b.dataset.legacy?'':value;
  if($('material').value===next)return;
  $('material').value=next;$('materialOption').value='';$('materialLength').value='';
  $('material-details').innerHTML=materialDetails(next);
 }else if(kind==='material-option')$('materialOption').value=value;
 else $('materialLength').value=value;
 [...b.parentElement.querySelectorAll('button')].forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
 dirty=true;
}
function receiptEditor(m){
 return '<div class="receipt-field"><span class="form__label">영수증 사진 <small>선택</small></span><button type="button" data-action="receipt-pick" class="button button--secondary">'+icon('note')+'영수증 사진 불러오기</button><input id="receipt-file" type="file" accept="image/*" hidden><input id="receipt-data" type="hidden" value="'+esc(m.receipt||'')+'"><img id="receipt-preview" class="receipt-preview" '+(m.receipt?'src="'+esc(m.receipt)+'"':'hidden')+' alt="첨부한 영수증 사진"><button type="button" id="receipt-remove" class="button--text" data-action="receipt-remove" '+(m.receipt?'':'hidden')+'>사진 삭제</button><p class="form__hint">사진만 첨부해요. 품목과 금액은 직접 입력해 주세요.</p><p id="receipt-status" class="receipt-status" role="status"></p></div>'
}
function setReceipt(value){
 $('receipt-data').value=value;const img=$('receipt-preview');if(value){img.src=value;img.hidden=false}else{img.removeAttribute('src');img.hidden=true}
 $('receipt-remove').hidden=!value;dirty=true;
}
async function importReceipt(file){
 if(!file)return;const r=route(),status=$('receipt-status'),token=id();r.receiptToken=token;
 if(!file.type.startsWith('image/')||file.size>15000000){status.textContent='15MB 이하의 이미지 파일을 선택해 주세요.';return}
 const url=URL.createObjectURL(file);
 status.textContent='사진을 불러오는 중…';const locks=[document.querySelector('[form="editor-form"][type="submit"]'),document.querySelector('[data-action="receipt-pick"]'),$('receipt-remove')].filter(Boolean);locks.forEach(b=>b.disabled=true);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas');const scale=Math.min(1,1200/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  let photo=canvas.toDataURL('image/jpeg',.72);if(photo.length>350000)photo=canvas.toDataURL('image/jpeg',.38);
  if(!validReceipt(photo))throw Error('size');
  if(route()!==r||r.receiptToken!==token||!$('receipt-data'))return;
  setReceipt(photo);status.textContent='사진을 첨부했어요.';
 }catch(e){if(route()===r&&r.receiptToken===token&&$('receipt-status'))status.textContent='사진을 불러오지 못했어요. JPG 또는 PNG로 다시 시도해 주세요.'}
 finally{URL.revokeObjectURL(url);if(route()===r&&r.receiptToken===token)locks.forEach(b=>b.disabled=false)}
}
function renderMoneyEditor(r){
 const m=r.row,s=siteBy(m.siteId),inc=m.type==='income',step2=r.screen==='income-step2';
 header(step2?'추가 정보':(inc?'수입 기록':m.category+' 기록')+(r.edit?' 수정':''),true);
 let body=s?siteSummary(s)+(!inc&&s.address?'<p class="expense-context">'+esc(s.address)+'</p>':''):'<div class="site-summary"><h2>공통 장부</h2></div>';
 if(inc&&!step2){body+=form(field('amount','받은 금액 (원)',m.amount,'number',true,'inputmode="numeric" min="1" max="100000000000" step="1" placeholder="0"')+field('date','받은 날짜',m.date,'date',true)+'<p class="form__hint">받기로 한 금액과 메모는 다음에서 입력할 수 있어요.</p>');footer(submit('다음'))}
 else if(inc){
  body+=form((s?field('expected','받기로 한 돈 (원)',s.expected??'','number',false,'inputmode="numeric" min="0" max="100000000000" step="1" placeholder="확정된 경우만 입력"'):'')+textArea('memo','메모',m.memo)+(r.edit?btn('수입 기록 삭제','delete-money',{mid:m.id},'button--delete'):''));
  footer(submit('수입 저장'));
 }else{
  const dateMemo=field('date','지출 날짜',m.date,'date',true)+textArea('memo','메모',m.memo),amount=field('amount','지출 금액 (원)',m.amount,'number',true,'inputmode="numeric" min="1" max="100000000000" step="1" placeholder="0"'),remove=r.edit?btn('지출 기록 삭제','delete-money',{mid:m.id},'button--delete'):'';
  if(m.category==='인건비')body+=form(laborEditor(m,s,r.edit)+'<div class="expense-detail">'+dateMemo+'</div>'+remove,'form--labor');
  else if(m.category==='부자재비')body+=form(materialEditor(m,r.edit)+'<div class="expense-detail">'+receiptEditor(m)+amount+dateMemo+'</div>'+remove,'form--material');
  else body+=form(amount+dateMemo+remove,'form--expense-general');
  footer(submit(m.category+' 저장'));
 }
 $('main').innerHTML=body;
}
function renderExpected(r){const s=siteBy(r.sid);header('받기로 한 돈 수정',true);$('main').innerHTML=siteSummary(s)+form(field('expected','받기로 한 돈 (원)',s.expected??'','number',false,'min="0" max="100000000000" step="1" inputmode="numeric"')+'<p class="form__hint">비워 두면 아직 확정되지 않은 것으로 표시해요.</p>');footer(submit('금액 저장'))}
function monthNav(){return '<div class="month-nav">'+ibtn('left','이전 달','shift-month',{step:-1})+'<h2>'+monthLabel(financeDate)+'</h2>'+ibtn('right','다음 달','shift-month',{step:1})+'</div>'}
function monthSiteTable(t){
 const groups=t.sites.map(s=>({sid:s.id,name:s.name,m:totals(t.rows.filter(r=>r.siteId===s.id))}));
 if(t.rows.some(m=>!m.siteId))groups.push({sid:'',name:'공통 장부',m:totals(t.rows.filter(r=>!r.siteId))});
 const cols=m=>[m.income,...COSTS.map(c=>m.expenses[c]),m.spent,m.balance].map(v=>'<td>'+esc(won(v))+'</td>').join('');
 return '<section class="month-table-section"><div class="table-heading"><h2 class="section-title">현장별 정산 내역</h2><span class="muted">'+groups.length+'개 장부 · 실제 거래일 기준</span></div><div class="table-scroll" tabindex="0" role="region" aria-label="현장별 정산 표"><table class="data-table"><thead><tr>'+['현장명','받은 돈','인건비','부자재비','식비','기타 비용','총 지출','남은 돈'].map((x,i)=>'<th scope="col"'+(i===0?' class="table-left"':'')+'>'+x+'</th>').join('')+'</tr></thead><tbody>'+(groups.length?groups.map(g=>'<tr><th scope="row">'+btn(esc(g.name),'route',{screen:'month-site',sid:g.sid},'table-link')+'</th>'+cols(g.m)+'</tr>').join(''):'<tr><td colspan="8" class="table-empty">이 달의 정산 기록이 없어요.</td></tr>')+'</tbody><tfoot><tr><th scope="row">합계</th>'+cols(t)+'</tr></tfoot></table></div></section>';
}
function transactionTable(rows){
 return '<div class="table-scroll" tabindex="0" role="region" aria-label="수입·지출 기록 표"><table class="data-table data-table--records"><thead><tr><th scope="col">거래일</th><th scope="col" class="table-left">현장</th><th scope="col" class="table-left">구분</th><th scope="col" class="table-left">세부 내역</th><th scope="col">금액</th><th scope="col">수정</th></tr></thead><tbody>'+(rows.length?[...rows].sort((a,b)=>b.date.localeCompare(a.date)).map(m=>'<tr><td>'+esc(shortDate(m.date))+'</td><td class="table-left">'+esc(siteBy(m.siteId)?.name||m.siteName||'공통 장부')+'</td><td class="table-left">'+esc(m.type==='income'?'수입':m.category)+'</td><td class="table-note">'+esc([expenseDescription(m),m.memo].filter(Boolean).join(' · ')||'—')+'</td><td>'+esc((m.type==='income'?'+':'−')+won(m.amount))+'</td><td>'+btn('수정','edit-money',{mid:m.id},'table-link',' aria-label="'+esc(shortDate(m.date)+' '+m.category+' 기록 수정')+'"')+'</td></tr>').join(''):'<tr><td colspan="6" class="table-empty">기록된 내역이 없어요.</td></tr>')+'</tbody></table></div>'
}
function dashboardSpending(t){
 const colors=['var(--color-primary)','#8AAFFF','#B7C5D9','var(--color-border)'];
 let offset=0;
 const values=COSTS.map((label,i)=>{
  const amount=t.expenses[label],percent=t.spent>0?amount/t.spent*100:0;
  const start=offset;offset+=percent;
  return {label,amount,percent,start,end:offset,color:colors[i]};
 });
 const segments=values.filter(v=>v.percent>0).map(v=>v.color+' '+v.start+'% '+v.end+'%');
 const gradient=t.spent>0?'conic-gradient('+segments.join(',')+')':'var(--color-surface)';
 return '<section class="dashboard-panel"><h2 class="section-title">지출 현황</h2><div class="dashboard-spend"><div class="dashboard-donut" style="background:'+gradient+'"><div class="dashboard-donut__center"><small>총 지출</small><strong>'+esc(won(t.spent))+'</strong></div></div><dl class="dashboard-costs">'+values.map(v=>'<div style="--cost-color:'+v.color+'"><div class="dashboard-cost__label"><dt><span class="dashboard-cost__dot" aria-hidden="true"></span>'+esc(v.label)+'</dt><dd><strong>'+esc(won(v.amount))+'</strong><small>'+v.percent.toFixed(1)+'%</small></dd></div><div class="dashboard-cost__track" aria-hidden="true"><div class="dashboard-cost__fill" style="width:'+v.percent+'%"></div></div></div>').join('')+'</dl></div></section>';
}
function desktopMonth(t){
 const kpis=[['받은 돈',t.income,'실제 수입','income'],['총 지출',t.spent,'인건비 · 부자재비 · 식비 · 기타','spent'],['이번 달 남은 돈',t.balance,'받은 돈 − 실제 지출','balance'],['아직 받을 돈',t.outstanding,'해당 월 관련 현장 미수금','outstanding']];
 return '<div class="desktop-only"><div class="month-kpis">'+kpis.map(([label,amount,note,key])=>'<section class="month-kpi month-kpi--'+key+'"><span>'+label+'</span><strong>'+esc(won(amount))+'</strong><small>'+note+'</small></section>').join('')+'</div>'+dashboardSpending(t)+monthSiteTable(t)+'</div>';
}
function renderMonth(){const t=monthModel(financeDate);header('월별 정산',false,textBtn('이번 달','this-month'));
 $('main').innerHTML='<div class="month-workspace">'+sampleText()+'<div class="month-dashboard-toolbar">'+monthNav()+'<div class="desktop-only">'+dashboardActions(primary('+ 수입','pick',{kind:'income',date:financeDate})+secondary('+ 지출','pick',{kind:'expense',date:financeDate}))+'</div></div><div class="mobile-only">'+balance('이번 달 남은 돈',t.balance,'받은 돈 − 실제 지출')+'<dl class="finance-list">'+financeRow('받은 돈',t.income,'finance-row--major')+COSTS.map(c=>financeRow(c,t.expenses[c])).join('')+financeRow('쓴 돈 (합계)',t.spent,'finance-row--total finance-row--major')+financeRow('아직 받을 돈 (별도)',t.outstanding)+'</dl>'+(t.rows.length||t.sites.length?'<div class="inline-action">'+secondary('현장별 내역 보기','route',{screen:'month-sites'})+'</div>':empty('이 달의 정산 기록이 없어요.','money'))+'</div>'+desktopMonth(t)+(t.unconfirmed?'<p class="notice">받기로 한 돈이 미확정인 현장 '+t.unconfirmed+'곳은 미수금에서 제외했어요.</p>':'')+'<p class="notice">월별 수입·지출은 실제 거래 날짜 기준, 아직 받을 돈은 해당 월 관련 현장의 현재 미수금이에요.</p><section class="finance-records"><h2 class="section-title">수입·지출 기록</h2><div class="mobile-only">'+recordList(t.rows)+'</div><div class="desktop-only">'+transactionTable(t.rows)+'</div></section>'+settingsHtml()+'</div>';
 footer(primary('+ 수입','pick',{kind:'income',date:financeDate})+secondary('+ 지출','pick',{kind:'expense',date:financeDate}),'month');
}
function renderMonthSites(){const t=monthModel(financeDate);header('현장별 내역',true);
 $('main').innerHTML='<div class="date-heading"><h2>'+monthLabel(financeDate)+'</h2></div><div class="site-list">'+t.sites.map(s=>{const m=totals(t.rows.filter(r=>r.siteId===s.id));return siteRow(s,'route',{screen:'month-site',sid:s.id},'받은 돈 '+won(m.income)+' · '+(s.expected===null?'미확정':outstanding(s)>0?'미정산':'정산 완료'))}).join('')+(t.rows.some(m=>!m.siteId)?btn(icon('money')+'<div class="site-row__text"><strong>공통 장부</strong><small>받은 돈 '+won(totals(t.rows.filter(m=>!m.siteId)).income)+'</small></div>'+icon('right'),'route',{screen:'month-site',sid:''},'site-row'):'')+'</div>';footer()}
function renderMonthSite(r){const t=monthModel(financeDate),s=siteBy(r.sid),m=totals(t.rows.filter(x=>x.siteId===r.sid));header('현장 정산',true);
 $('main').innerHTML=(s?siteSummary(s):'<div class="site-summary"><h2>공통 장부</h2></div>')+'<p class="muted">'+monthLabel(financeDate)+'</p>'+balance('기록상 잔액',m.balance)+'<dl class="finance-list">'+financeRow('받은 돈',m.income)+financeRow('쓴 돈',m.spent)+(s?financeRow('상태',s.expected===null?'미확정':outstanding(s)>0?'미정산':'정산 완료'):'')+'</dl>'+recordList(m.rows);footer(s?secondary('전체 현장 정산 보기','route',{screen:'site-finance',sid:s.id}):'')}
let dirty=false,flashTimer;
function render({keepScroll=false}={}){
 const main=$('main'),scroll=main.scrollTop,r=route();main.dataset.screen=r.screen;const root=stack[0].screen; $('desktop-sidebar').innerHTML='<div class="sidebar-brand">'+icon('home')+'<span>도배리어</span></div>'+nav(root,'PC 메뉴')+'<p class="sidebar-note">이 브라우저에 기록이 저장됩니다.<br>기기 간 자동 공유 미연동</p>';let feedback='';dirty=false;const flash=$('flash');if(flash)flash.hidden=true;
 switch(r.screen){
  case 'home':renderHome();break;
  case 'clients':renderClients();break;
  case 'schedule':feedback=renderSchedule();break;
  case 'day':feedback=renderDay(r);break;
  case 'site':case 'saved':renderSite(r);break;
  case 'info':renderInfo(r);break;
  case 'status':renderStatus(r);break;
  case 'repair':renderRepair(r);break;
  case 'map':case 'floorplan':renderIntegration(r);break;
  case 'site-step1':case 'site-step2':case 'site-step3':renderSiteEditor(r);break;
  case 'assign':renderAssign(r);break;
  case 'pick':renderPick(r);break;
  case 'pick-all':renderPickAll(r);break;
  case 'work':renderWork(r);break;
  case 'task-add':renderTaskAdd(r);break;
  case 'work-memo':renderWorkMemo(r);break;
  case 'site-finance':renderSiteFinance(r);break;
  case 'income-list':renderIncomeList(r);break;
  case 'expense-list':renderExpenseList(r);break;
  case 'expense-category-list':renderExpenseCategory(r);break;
  case 'expense-kind':renderExpenseKind(r);break;
  case 'income-step1':case 'income-step2':case 'expense-edit':renderMoneyEditor(r);break;
  case 'expected-edit':renderExpected(r);break;
  case 'month':renderMonth();break;
  case 'month-sites':renderMonthSites();break;
  case 'month-site':renderMonthSite(r);break;
  default:reset('schedule');return;
 }
 if(!storageOK)main.insertAdjacentHTML('afterbegin','<p class="storage-message" role="alert">'+esc(storageNotice)+'</p>');
 main.scrollTop=keepScroll?scroll:0;
 $('live').textContent=notice||feedback;
 if(notice&&r.screen!=='saved'){const flash=$('flash');if(flash){flash.textContent=notice;flash.hidden=false;clearTimeout(flashTimer);flashTimer=setTimeout(()=>{flash.hidden=true},3200)}}
 notice='';
}
function values(f){return Object.fromEntries(new FormData(f))}
function popEditor(){while(['site-step1','site-step2','site-step3','income-step1','income-step2','expense-edit'].includes(route().screen)&&stack.length>1)stack.pop()}
function validSiteStep(v){return v.name?.trim()&&rangeOK(v.start,v.end||v.start)}
function checkMoney(v){return validDate(v.date)&&moneyOK(Number(v.amount))}
function openSite(date,sid=null){const s=sid?siteBy(sid):null;if(sid&&!s)return;draft=s?JSON.parse(JSON.stringify(s)):blankSite(validDate(date)?date:selected);go('site-step1',{edit:!!s})}
function openMoney(type,sid,date,cat='',mid=null){
 const old=mid?data.money.find(m=>m.id===mid):null;if(mid&&!old)return;
 const m=old?{...old}:{id:id(),siteId:sid||'',siteName:'',date:validDate(date)?date:today,type,category:type==='income'?'수입':cat,amount:'',memo:'',sample:!!siteBy(sid)?.sample};
 go(m.type==='income'?'income-step1':'expense-edit',{row:m,edit:!!old});
}
function upsert(list,row){const i=list.findIndex(x=>x.id===row.id);if(i<0)list.push(row);else list[i]=row}
function finishMoney(m,edited){
 popEditor();
 if(route().screen==='month'||route().screen==='month-sites'||route().screen==='month-site')financeDate=m.date;
 if(edited){render();return}
 if(m.type==='expense'){
  if(route().screen==='expense-kind'&&stack.length>1)stack.pop();
  if(['expense-list','expense-category-list'].includes(route().screen)&&String(route().sid||'')===m.siteId){render();return}
  go('expense-list',{sid:m.siteId,date:m.date});return;
 }
 if(m.siteId){if(route().screen!=='income-list')go('income-list',{sid:m.siteId});else render()}
 else{financeDate=m.date;reset('month')}
}
function commitMoney(m,edited){
 upsert(data.money,m);
 if(!persist())return;
 finishMoney(m,edited)
}
function save(e){
 e.preventDefault();const f=e.target,r=route(),v=values(f);
 if(r.screen==='site-step1'){
  if(!v.name?.trim()){err('현장 이름을 입력해 주세요.');return}
  if(!validSiteStep(v)){err('시작일과 종료일을 확인해 주세요. 최대 366일까지 등록할 수 있어요.');return}
  Object.assign(draft,{name:v.name.trim(),start:v.start,end:v.end||v.start});go('site-step2',{edit:r.edit});return;
 }
 if(r.screen==='site-step2'){
  const area=String(v.area||'');if(area&&(!Number.isFinite(Number(area))||Number(area)<=0||Number(area)>100000)){err('평수를 확인해 주세요.');return}
  const removed=Object.keys(draft.assignments).filter(d=>d<draft.start||d>draft.end);
  if(removed.some(d=>draft.assignments[d].length)&&!confirm('변경된 기간 밖에 있는 작업자 배정이 삭제됩니다. 계속할까요?'))return;
  const removedStates=Object.keys(draft.dayStates||{}).filter(d=>d<draft.start||d>draft.end);if(removedStates.length&&!confirm('변경된 기간 밖의 날짜별 작업 상태도 삭제할까요?'))return;removedStates.forEach(d=>delete draft.dayStates[d]);removed.forEach(d=>delete draft.assignments[d]);syncStatus(draft);const entryCode=String(v.entryCode??'').trim(),parking=String(v.parking??'').trim(),elevator=v.elevator||'';
  if(entryCode.length>100||parking.length>200||!['','있음','없음','확인 필요'].includes(elevator)){err('출입 및 주차 정보를 확인해 주세요.');return}
  Object.assign(draft,{building:BUILDINGS.includes(v.building)?v.building:'',area,address:v.address.trim(),contact:v.contact.trim(),entryCode,elevator,parking,memo:v.memo.trim()});
  const sid=draft.id,start=draft.start;upsert(data.sites,draft);if(!persist())return;draft=null;selected=start;popEditor();go('saved',{sid});return;
 }
 if(r.screen==='assign'){
  const s=siteBy(r.sid),date=v['assignment-date'],names=splitWorkers(v.workers||'');
  if(!validDate(date)||date<s.start||date>s.end||names.some(n=>n.length>80)){err('날짜와 작업자 이름을 확인해 주세요.');return}
  const dates=v['apply-all']?datesBetween(s.start,s.end):[date],dups=conflictWorkers(s,dates,names);
  if(v['apply-all']&&dates.some(d=>crewOn(s,d).length&&crewOn(s,d).join(',')!==names.join(','))&&!confirm('전체 작업일의 기존 배정을 같은 작업자로 변경할까요?'))return;
  if(dups.length&&!confirm(dups.slice(0,8).join('\n')+'\n다른 현장에도 배정되어 있어요. 그래도 저장할까요?'))return;
  for(const d of dates)s.assignments[d]=[...names];if(!persist())return;selected=date;
  // 등록 완료에서 배정했다면 현장 상세로 이동. 일정에서 바로 배정한 경우 기존 화면 복귀.
  back();return;
 }
 if(r.screen==='status'){if(!DAY_STATES.includes(v.status)){err('작업 상태를 선택해 주세요.');return}const s=siteBy(r.sid);s.dayStates[r.date]=v.status;syncStatus(s);if(datesBetween(s.start,s.end).every(d=>Object.hasOwn(s.dayStates,d)))delete s.legacyStatus;if(!persist())return;back();return}
 if(r.screen==='task-add'){
  const name=v.task.trim();if(!name||v.date&&!validDate(v.date)){err('공정 이름과 날짜를 확인해 주세요.');return}
  const s=siteBy(r.sid),old=s.tasks.find(t=>t.id===r.tid),t={id:old?.id||id(),text:name,done:old?.done||false,date:v.date||'',time:v.time||'',contact:v.contact.trim()};
  upsert(s.tasks,t);if(!persist())return;back();return;
 }
 if(r.screen==='repair'){
  if(!v.name.trim()||!validDate(v.date)||!DAY_STATES.includes(v.status)){err('현장 이름과 방문 날짜, 상태를 확인해 주세요.');return}
  const m={...r.row,siteId:siteBy(v['repair-site'])?.id||'',name:v.name.trim(),address:v.address.trim(),date:v.date,time:v.time||'',free:v.free==='yes',status:v.status,memo:v.memo.trim()};
  upsert(data.repairs,m);if(!persist())return;selected=m.date;back();return;
 }

 if(r.screen==='work-memo'){siteBy(r.sid).workMemo=v.workMemo.trim();if(!persist())return;back();return}
 if(r.screen==='income-step1'){
  if(!checkMoney(v)){err('받은 금액은 1원 이상, 날짜는 올바르게 입력해 주세요.');return}
  Object.assign(r.row,{amount:Number(v.amount),date:v.date});go('income-step2',{row:r.row,edit:r.edit});return;
 }
 if(r.screen==='income-step2'){
  const s=siteBy(r.row.siteId),expected=v.expected===''||v.expected===undefined?null:Number(v.expected);
  if(s&&!expectedOK(expected)){err('받기로 한 금액을 확인해 주세요.');return}
  if(s)s.expected=expected;
  commitMoney({...r.row,memo:v.memo.trim()},r.edit);return;
 }
 if(r.screen==='expense-edit'){
  const m={...r.row,date:v.date,memo:v.memo.trim()};
  if(!validDate(v.date)){err('지출 날짜를 확인해 주세요.');return}
  if(m.category==='인건비'){
   const fields=[...document.querySelectorAll('[data-pay-name]')];
   if(fields.length){
    const allocations=fields.map(el=>({name:el.dataset.payName,amount:Number(el.querySelector('input').value)})),sum=allocations.reduce((n,a)=>n+a.amount,0);
    if(allocations.length>100||!allocations.every(a=>a.name.length<=80&&moneyOK(a.amount))||!moneyOK(sum)){err('선택한 작업자의 인건비를 모두 1원 이상으로 입력해 주세요.');return}
    m.allocations=allocations;m.amount=sum;
   }else if($('pay-general')&&!$('pay-general').hidden&&moneyOK(Number(v.amount))){delete m.allocations;m.amount=Number(v.amount)}
   else{err('지급할 작업자를 선택하고 금액을 입력해 주세요.');return}
  }else{
   if(!checkMoney(v)){err('지출 금액은 1원 이상, 날짜는 올바르게 입력해 주세요.');return}
   m.amount=Number(v.amount);
   if(m.category==='부자재비'){
    if(!MATERIALS.includes(v.material)&&!(r.edit&&!r.row.material&&!v.material)){err('부자재 종류를 선택해 주세요.');return}
    if(v.material){m.material=v.material;m.materialOption=(MATERIAL_OPTIONS[v.material]||[]).includes(v.materialOption)?v.materialOption:'';if(v.material==='벽지')m.materialLength=WALL_LENGTHS.includes(v.materialLength)?v.materialLength:'';else delete m.materialLength}
    else{delete m.material;delete m.materialOption;delete m.materialLength}
    const photo=$('receipt-data')?.value;if(photo&&validReceipt(photo))m.receipt=photo;else delete m.receipt;
   }
  }
  commitMoney(m,r.edit);return;
 }
 if(r.screen==='expected-edit'){
  const a=v.expected===''?null:Number(v.expected);
  if(!expectedOK(a)){err('받기로 한 금액을 확인해 주세요.');return}siteBy(r.sid).expected=a;if(!persist())return;back();
 }
}
function clearSamples(){
 if(!confirm('가상 예시 현장과 예시 장부를 지울까요? 직접 추가한 일반 현장과 기록은 남아요. 예시 현장에 추가한 정보도 삭제될 수 있어요.'))return;
 const samples=new Map(data.sites.filter(s=>s.sample).map(s=>[s.id,s.name]));
 data.money=data.money.filter(m=>!m.sample).map(m=>samples.has(m.siteId)?{...m,siteName:samples.get(m.siteId),siteId:''}:m);
 data.repairs=data.repairs.map(r=>samples.has(r.siteId)?{...r,siteId:''}:r);data.sites=data.sites.filter(s=>!s.sample);if(!persist('예시 데이터를 삭제했어요.'))return;reset('schedule');
}
function exportBackup(){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dobae-backup-'+today+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
async function importBackup(file){
 if(!file)return;
 try{
  if(file.size>20*1024*1024)throw Error('파일 크기가 너무 큽니다.');
  let x=JSON.parse(await file.text());if(x.version!==2)x=migrate(x);if(!validate(x))throw Error('파일 형식을 확인해 주세요.');
  if(!confirm('현재 장부를 백업 파일의 기록으로 교체할까요? 현재 기록은 먼저 백업해 주세요.'))return;
  data=normalize(x);if(!persist('백업 데이터를 불러왔어요.'))return;reset('schedule');
 }catch(err){alert('백업을 불러오지 못했어요. '+err.message)}
}
function chooseWorker(name){const f=$('workers');if(!f)return;const n=splitWorkers(f.value),i=n.indexOf(name);if(i<0)n.push(name);else n.splice(i,1);f.value=n.join(', ');dirty=true;syncWorkers()}
function syncWorkers(){const f=$('workers');if(!f)return;const names=splitWorkers(f.value);document.querySelectorAll('.worker-choice').forEach(b=>b.setAttribute('aria-pressed',String(names.includes(b.dataset.name))))}
function allowLeave(){return !dirty||confirm('저장하지 않고 돌아갈까요?')}
function pickAction(kind,sid,date){if(kind==='work'){if(sid)go('work',{sid})}else if(kind==='income')openMoney('income',sid,date);else if(kind==='expense')go('expense-list',{sid,date})}
// 날짜 조회 이벤트는 유효성 검사 후 상태를 바꾸고 한 번만 다시 그린다.
function handleScheduleAction(b){
 if(route().screen!=='schedule')return;
 const {action,date,step}=b.dataset;
 let next=selected,mode=expanded;
 if(action==='today')next=today;
 else if(action==='shift-cal'){
  const n=Number(step);if(n!==-1&&n!==1)return;
  next=mode?shiftMonth(selected,n):addDays(selected,7*n);
 }else if(action==='toggle-cal')mode=!mode;
 else if(action==='select-date'||action==='day')next=date;
 else return;
 if(!validDate(next))return;
 const keyboard=document.activeElement===b&&b.matches(':focus-visible');
 if(action==='day'){
  selected=next;go('day',{date:next});return;
 }
 const changed=next!==selected||mode!==expanded;
 selected=next;expanded=mode;
 if(changed||action==='today'){
  render();
  // 키보드로 조작 중이면 다시 그려진 동일 컨트롤로 포커스를 복원한다.
  if(keyboard){
   const buttons=[...document.querySelectorAll('[data-action]')];
   const replacement=buttons.find(el=>el.dataset.action===action&&(action==='select-date'?el.dataset.date===next:action==='shift-cal'?el.dataset.step===step:true));
   replacement?.focus({preventScroll:true});
  }
 }
 // 월간 날짜 선택 후 해당 날짜 행을 보여준다. 빠르게 다른 날짜/화면으로 이동하면 이전 예약은 무시한다.
 if(action==='select-date'&&mode)requestAnimationFrame(()=>{
  if(route().screen!=='schedule'||!expanded||selected!==next)return;
  const target=[...document.querySelectorAll('[data-day]')].find(el=>el.dataset.day===next);
  if(target){
   if(keyboard)target.querySelector('.grouped-day__date')?.focus({preventScroll:true});
   target.scrollIntoView({block:'nearest'});
  }
 });
}
function handleAction(b){
 const a=b.dataset.action,r=route(),{sid,date,kind,cat,mid,screen}=b.dataset;
 switch(a){
  case 'nav':if(allowLeave()){if(screen==='schedule')expanded=false;reset(screen)}break;
  case 'back':if(allowLeave())back();break;
  case 'today':case 'shift-cal':case 'toggle-cal':case 'select-date':case 'day':handleScheduleAction(b);break;
  case 'site':goSite(sid);break;
  case 'route':go(screen,{sid,cat,date});break;
  case 'new-site':openSite(date);break;
  case 'edit-site':openSite(null,sid);break;
  case 'cancel-edit':if(allowLeave()){popEditor();draft=null;render()}break;
  case 'return-schedule':if(validDate(date))selected=date;reset('schedule');break;
  case 'assign':if(siteBy(sid))go('assign',{sid,date:date||siteBy(sid).start});break;
  case 'choose-worker':chooseWorker(b.dataset.name);break;
  case 'pay-worker':selectPayWorker(b);break;
  case 'material-choice':case 'material-option':case 'material-length':selectMaterial(b,a);break;
  case 'receipt-pick':$('receipt-file')?.click();break;
  case 'receipt-remove':setReceipt('');$('receipt-status').textContent='';break;
  case 'pick':go('pick',{kind,date:date||today});break;
  case 'pick-all':go('pick-all',{kind,date});break;
  case 'picked':pickAction(kind,sid,date);break;
  case 'task-add':go('task-add',{sid,tid:b.dataset.tid});break;
  case 'task-remove':if(confirm('이 시공 공정을 삭제할까요?')){const s=siteBy(r.sid);s.tasks=s.tasks.filter(t=>t.id!==b.dataset.tid);if(persist())render({keepScroll:true})}break;
  case 'task-toggle':{const t=siteBy(r.sid).tasks.find(t=>t.id===b.dataset.tid);if(t){t.done=!t.done;if(persist())render({keepScroll:true})}}break;
  case 'task-move':{const tasks=siteBy(r.sid).tasks,i=tasks.findIndex(t=>t.id===b.dataset.tid),j=i+Number(b.dataset.step);if(i>=0&&j>=0&&j<tasks.length){[tasks[i],tasks[j]]=[tasks[j],tasks[i]];if(persist())render({keepScroll:true})}}break;
  case 'day-status':{const s=siteBy(sid);if(s&&date>=s.start&&date<=s.end)go('status',{sid,date})}break;
  case 'new-repair':{const s=siteBy(sid);go('repair',{row:{id:id(),siteId:s?.id||'',name:s?.name||'',address:s?.address||'',date:validDate(date)?date:selected,time:'',status:'작업 전',free:true,memo:''},edit:false})}break;
  case 'edit-repair':{const m=repairBy(b.dataset.rid);if(m)go('repair',{row:{...m},edit:true})}break;
  case 'delete-repair':if(confirm('이 하자 보수 일정을 삭제할까요?')){data.repairs=data.repairs.filter(m=>m.id!==b.dataset.rid);if(persist())back()}break;
  case 'external-map':{const a=siteBy(sid)?.address;if(a)window.open(integrations.map.externalSearch(a),'_blank','noopener,noreferrer')}break;
  case 'work-memo':go('work-memo',{sid});break;
  case 'income-new':openMoney('income',sid,date);break;
  case 'expense-kind':go('expense-kind',{sid,date});break;
  case 'expense-new':openMoney('expense',sid,date,cat);break;
  case 'edit-money':openMoney('',null,null,'',mid);break;
  case 'expected-edit':go('expected-edit',{sid});break;
  case 'delete-money':if(confirm('이 수입·지출 기록을 삭제할까요?')){data.money=data.money.filter(m=>m.id!==mid);if(persist('기록을 삭제했어요.')){popEditor();render()}}break;
  case 'delete-site':{const s=siteBy(sid);if(s&&confirm('현장과 작업자 배정을 삭제할까요? 기존 수입·지출은 공통 장부로 남깁니다.')){data.money=data.money.map(m=>m.siteId===sid?{...m,siteId:'',siteName:s.name}:m);data.repairs=data.repairs.map(r=>r.siteId===sid?{...r,siteId:''}:r);data.sites=data.sites.filter(s=>s.id!==sid);if(persist('현장을 삭제했어요.'))reset('schedule')}}break;
  case 'open-month':financeDate=date;reset('month');break;
  case 'shift-month':{const next=shiftMonth(financeDate,Number(b.dataset.step));if(validDate(next)){financeDate=next;render()}}break;
  case 'this-month':financeDate=today;render();break;
  case 'clear-samples':clearSamples();break;
  case 'export':exportBackup();break;
  case 'import':$('import-file')?.click();break;
 }
}
globalThis.addEventListener?.('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)handleAction(b)});
document.addEventListener('submit',e=>{if(e.target.id==='editor-form')save(e)});
document.addEventListener('input',e=>{if(e.target.closest('#editor-form'))dirty=true;if(e.target.id==='workers')syncWorkers();if(e.target.classList.contains('pay-amount')||e.target.id==='amount'&&$('pay-total'))syncPayTotal()});
document.addEventListener('change',e=>{
 const t=e.target,r=route();
 if(t.id==='pick-date'&&validDate(t.value)){r.date=t.value;render()}
 if(t.id==='assignment-date'&&validDate(t.value)){
  const s=siteBy(r.sid),previous=r.date,cur=splitWorkers($('workers').value);
  if(cur.join(',')!==crewOn(s,previous).join(',')&&!confirm('저장하지 않은 배정을 버리고 다른 날짜로 이동할까요?')){t.value=previous;return}
  r.date=t.value;render();
 }
 if(t.id==='repair-site'){const s=siteBy(t.value);if(s){$('name').value=s.name;$('address').value=s.address;}dirty=true}
 if(t.id==='receipt-file'){importReceipt(t.files?.[0]);t.value=''}
 if(t.id==='import-file'){importBackup(t.files?.[0]);t.value=''}
});
const FIG_ICONS={"home": "<div style=\"position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;display:contents;left:2.5px;top:1.5px\">\n        <div style=\"position:absolute;height:20px;left:2.5px;top:1.5px;width:19px\">\n          <div style=\"position:absolute;inset:1.73% -3.95% -3.75% -3.95%\">\n            <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjIwLjUiIGhlaWdodD0iMjAuNDAzNyIgdmlld0JveD0iMCAwIDIwLjUgMjAuNDAzNyIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlJlY3RhbmdsZSA3NCIgZD0iTTEzLjI1IDE1LjY1MzdWMTguNjUzN0MxMy4yNSAxOS4yMDYgMTMuNjk3NyAxOS42NTM3IDE0LjI1IDE5LjY1MzdIMTUuNzVDMTcuOTU5MSAxOS42NTM3IDE5Ljc1IDE3Ljg2MjggMTkuNzUgMTUuNjUzN1Y5LjA5MjExQzE5Ljc1IDcuODY3OTIgMTkuMTg5NCA2LjcxMTE0IDE4LjIyODYgNS45NTI1OEwxMi43Mjg2IDEuNjEwNDdDMTEuMjc1MyAwLjQ2MzE3OCA5LjIyNDY2IDAuNDYzMTc2IDcuNzcxNDIgMS42MTA0N0wyLjI3MTQyIDUuOTUyNThDMS4zMTA1OCA2LjcxMTE0IDAuNzUgNy44Njc5MiAwLjc1IDkuMDkyMTFMMC43NSAxNS42NTM3QzAuNzUgMTcuODYyOCAyLjU0MDg2IDE5LjY1MzcgNC43NSAxOS42NTM3SDYuMjVDNi44MDIyOCAxOS42NTM3IDcuMjUgMTkuMjA2IDcuMjUgMTguNjUzN1YxNS42NTM3QzcuMjUgMTQuNTQ5MSA4LjE0NTQzIDEzLjY1MzcgOS4yNSAxMy42NTM3SDExLjI1QzEyLjM1NDYgMTMuNjUzNyAxMy4yNSAxNC41NDkxIDEzLjI1IDE1LjY1MzdaIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n          </div>\n        </div>\n      </div>\n    </div>", "calendar": "<div style=\"position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;display:contents;left:3px;top:2px\">\n        <div style=\"position:absolute;border-color:#2b3f6c;border-width:1.5px;border-style:solid;left:3px;border-radius:5px;width:18px;height:18px;top:3.5px\" ></div>\n        <div style=\"position:absolute;inset:33.33% 12.5% 62.5% 12.5%\">\n          <div style=\"position:absolute;inset:-25% 0\">\n            <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE4IiBoZWlnaHQ9IjEuNSIgdmlld0JveD0iMCAwIDE4IDEuNSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IkxpbmUiIGQ9Ik0wIDAuNzVIMTgiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n          </div>\n        </div>\n        <div style=\"position:absolute;display:flex;inset:8.33% 29.17% 79.17% 66.67%;align-items:center;justify-content:center;container-type:size\">\n          <div style=\"flex:none;height:100cqw;width:100cqh;transform:rotate(-90deg) scaleX(-1)\">\n            <div style=\"position:relative;width:100%;height:100%\">\n              <div style=\"position:absolute;inset:-25%\">\n                <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjQuNSIgaGVpZ2h0PSIxLjUiIHZpZXdCb3g9IjAgMCA0LjUgMS41IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBpZD0iTGluZSIgZD0iTTAuNzUgMC43NUgzLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n              </div>\n            </div>\n          </div>\n        </div>\n        <div style=\"position:absolute;display:flex;inset:8.33% 66.67% 79.17% 29.17%;align-items:center;justify-content:center;container-type:size\">\n          <div style=\"flex:none;height:100cqw;width:100cqh;transform:rotate(-90deg) scaleX(-1)\">\n            <div style=\"position:relative;width:100%;height:100%\">\n              <div style=\"position:absolute;inset:-25%\">\n                <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjQuNSIgaGVpZ2h0PSIxLjUiIHZpZXdCb3g9IjAgMCA0LjUgMS41IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBpZD0iTGluZSIgZD0iTTAuNzUgMC43NUgzLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n              </div>\n            </div>\n          </div>\n        </div>\n        <div style=\"position:absolute;bottom:29.17%;display:contents;left:27.08%;right:27.08%;top:50%\">\n          <div style=\"position:absolute;bottom:45.83%;left:27.08%;right:27.08%;top:50%\">\n            <div style=\"position:absolute;inset:-25% -6.82%\">\n              <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEyLjUiIGhlaWdodD0iMS41IiB2aWV3Qm94PSIwIDAgMTIuNSAxLjUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJHcm91cCAyMTgiPgo8cGF0aCBpZD0iTGluZSIgZD0iTTAuNzUgMC43NUgxLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IkxpbmVfMiIgZD0iTTUuNzUgMC43NUg2Ljc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IkxpbmVfMyIgZD0iTTEwLjc1IDAuNzVIMTEuNzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L2c+Cjwvc3ZnPgo=\">\n            </div>\n          </div>\n          <div style=\"position:absolute;inset:66.67% 27.08% 29.17% 27.08%\">\n            <div style=\"position:absolute;inset:-25% -6.82%\">\n              <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEyLjUiIGhlaWdodD0iMS41IiB2aWV3Qm94PSIwIDAgMTIuNSAxLjUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJHcm91cCAyMTgiPgo8cGF0aCBpZD0iTGluZSIgZD0iTTAuNzUgMC43NUgxLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IkxpbmVfMiIgZD0iTTUuNzUgMC43NUg2Ljc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IkxpbmVfMyIgZD0iTTEwLjc1IDAuNzVIMTEuNzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L2c+Cjwvc3ZnPgo=\">\n            </div>\n          </div>\n        </div>\n      </div>\n    </div>", "download": "<div style=\"position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;display:contents;height:18px;left:3px;top:3px;width:20px\">\n        <div style=\"position:absolute;display:flex;height:13px;align-items:center;justify-content:center;left:3px;top:8px;width:20px\">\n          <div style=\"flex:none;transform:rotate(90deg)\">\n            <div style=\"height:20px;position:relative;width:13px\">\n              <div style=\"position:absolute;inset:-3.75% -5.77%\">\n                <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE0LjUiIGhlaWdodD0iMjEuNSIgdmlld0JveD0iMCAwIDE0LjUgMjEuNSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlJlY3RhbmdsZSA3NCIgZD0iTTAuNzUgMTQuNzVWMTYuNzVDMC43NSAxOC45NTkxIDIuNTQwODYgMjAuNzUgNC43NSAyMC43NUg5Ljc1QzExLjk1OTEgMjAuNzUgMTMuNzUgMTguOTU5MSAxMy43NSAxNi43NVY0Ljc1QzEzLjc1IDIuNTQwODYgMTEuOTU5MSAwLjc1IDkuNzUgMC43NUg0Ljc1QzIuNTQwODYgMC43NSAwLjc1IDIuNTQwODYgMC43NSA0Ljc1VjYuNzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L3N2Zz4K\">\n              </div>\n            </div>\n          </div>\n        </div>\n        <div style=\"position:absolute;display:contents;height:13px;left:10px;top:3px;width:6px\">\n          <div style=\"position:absolute;display:flex;height:3px;align-items:center;justify-content:center;left:10px;top:13px;width:6px\">\n            <div style=\"flex:none;transform:scaleY(-1)\">\n              <div style=\"height:3px;position:relative;width:6px\">\n                <div style=\"position:absolute;inset:-11.19% -12.5% -25% -12.5%\">\n                  <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI0LjA4NTc5IiB2aWV3Qm94PSIwIDAgNy41IDQuMDg1NzkiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGlkPSJWZWN0b3IgMTQwIiBkPSJNMC43NSAzLjMzNTc5TDMuMDQyODkgMS4wNDI4OUMzLjQzMzQyIDAuNjUyMzY5IDQuMDY2NTggMC42NTIzNjkgNC40NTcxMSAxLjA0Mjg5TDYuNzUgMy4zMzU3OSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n                </div>\n              </div>\n            </div>\n          </div>\n          <div style=\"position:absolute;display:flex;height:12px;align-items:center;justify-content:center;left:13px;top:3px;width:0\">\n            <div style=\"flex:none;transform:scaleY(-1) rotate(180deg)\">\n              <div style=\"height:12px;position:relative;width:0\">\n                <div style=\"position:absolute;inset:-6.25% -0.75px\">\n                  <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEuNSIgaGVpZ2h0PSIxMy41IiB2aWV3Qm94PSIwIDAgMS41IDEzLjUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGlkPSJWZWN0b3IgMTQxIiBkPSJNMC43NSAxMi43NVYwLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n                </div>\n              </div>\n            </div>\n          </div>\n        </div>\n      </div>\n    </div>", "users": "<div style=\"position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;display:contents;left:2px;top:5px\">\n        <div style=\"position:absolute;display:contents;left:6.26px;top:5px\">\n          <div style=\"position:absolute;display:flex;align-items:center;justify-content:center;left:8.81px;width:6.809px;height:6.809px;top:5px\">\n            <div style=\"flex:none;transform:scaleY(-1) rotate(180deg)\">\n              <div style=\"position:relative;width:6.809px;height:6.809px\">\n                <div style=\"position:absolute;inset:-11.02%\">\n                  <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjguMzA4NTEiIGhlaWdodD0iOC4zMDg1MSIgdmlld0JveD0iMCAwIDguMzA4NTEgOC4zMDg1MSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBpZD0iRWxsaXBzZSAzMyIgY3g9IjQuMTU0MjYiIGN5PSI0LjE1NDI2IiByPSIzLjQwNDI2IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n                </div>\n              </div>\n            </div>\n          </div>\n          <div style=\"position:absolute;height:6.383px;left:6.26px;top:13.51px;width:11.915px\">\n            <div style=\"position:absolute;inset:2.1% -6.29% -7.78% -6.29%\">\n              <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEzLjQxNDkiIGhlaWdodD0iNi43NDUwOCIgdmlld0JveD0iMCAwIDEzLjQxNDkgNi43NDUwOCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlJlY3RhbmdsZSAyIiBkPSJNMTAuNDM1OCA1LjkzMDI5TDEwLjc2OTQgNS45Nzc5NEMxMS43Njk4IDYuMTIwODYgMTIuNjY0OSA1LjM0NDU3IDEyLjY2NDkgNC4zMzM5OFYzLjIxNDRDMTIuNjY0OSAyLjQ4MjE4IDEyLjIwNDYgMS44MjkwMSAxMS41MTUgMS41ODI3NEM4LjQwNjEzIDAuNDcyNDIgNS4wMDg3NiAwLjQ3MjQyIDEuODk5ODYgMS41ODI3NEMxLjIxMDMgMS44MjkwMSAwLjc1IDIuNDgyMTggMC43NSAzLjIxNDRWNC4zMzM5OEMwLjc1IDUuMzQ0NTcgMS42NDUwNyA2LjEyMDg2IDIuNjQ1NSA1Ljk3Nzk0TDIuOTc5MDUgNS45MzAyOUM1LjQ1MjA5IDUuNTc3IDcuOTYyOCA1LjU3NyAxMC40MzU4IDUuOTMwMjlaIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n            </div>\n          </div>\n        </div>\n        <div style=\"position:absolute;display:contents;left:17.32px;top:6.55px\">\n          <div style=\"position:absolute;display:flex;height:5.35px;align-items:center;justify-content:center;left:17.32px;top:6.55px;width:2.675px\">\n            <div style=\"flex:none;transform:scaleY(-1) rotate(180deg)\">\n              <div style=\"height:5.35px;position:relative;width:2.675px\">\n                <div style=\"position:absolute;inset:-14.02% -28.04%\">\n                  <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjQuMTc0NzciIGhlaWdodD0iNi44NDk1NCIgdmlld0JveD0iMCAwIDQuMTc0NzcgNi44NDk1NCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IkVsbGlwc2UgMzMiIGQ9Ik0zLjQyNDc3IDYuMDk5NTRDMS45NDc1NCA2LjA5OTU0IDAuNzUgNC45MDIwMSAwLjc1IDMuNDI0NzdDMC43NSAxLjk0NzU0IDEuOTQ3NTQgMC43NSAzLjQyNDc3IDAuNzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L3N2Zz4K\">\n                </div>\n              </div>\n            </div>\n          </div>\n          <div style=\"position:absolute;height:3.918px;left:19.45px;top:14.14px;width:2.553px\">\n            <div style=\"position:absolute;inset:-19.15% -29.37% -19.15% -29.38%\">\n              <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjQuMDUzMzMiIGhlaWdodD0iNS40MTc5NSIgdmlld0JveD0iMCAwIDQuMDUzMzMgNS40MTc5NSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlJlY3RhbmdsZSAyIiBkPSJNMS41NTE5NCA0LjYxNzAxTDEuODE0MDEgNC42NTQ0NUMyLjYwMDA2IDQuNzY2NzQgMy4zMDMzMyA0LjE1NjggMy4zMDMzMyAzLjM2Mjc3VjIuNDgzMUMzLjMwMzMzIDEuOTA3NzggMi45NDE2NiAxLjM5NDU4IDIuMzk5ODYgMS4yMDEwOEMxLjg1OTQyIDEuMDA4MDYgMS4zMDc4NyAwLjg1Nzc0NiAwLjc1MDEzOSAwLjc1MDEzOSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n            </div>\n          </div>\n        </div>\n        <div style=\"position:absolute;display:contents;left:2px;top:6.55px\">\n          <div style=\"position:absolute;height:5.35px;left:4.01px;top:6.55px;width:2.675px\">\n            <div style=\"position:absolute;inset:-14.02% -28.04%\">\n              <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjQuMTc0NzciIGhlaWdodD0iNi44NDk1NCIgdmlld0JveD0iMCAwIDQuMTc0NzcgNi44NDk1NCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IkVsbGlwc2UgMzMiIGQ9Ik0zLjQyNDc3IDYuMDk5NTRDMS45NDc1NCA2LjA5OTU0IDAuNzUgNC45MDIwMSAwLjc1IDMuNDI0NzdDMC43NSAxLjk0NzU0IDEuOTQ3NTQgMC43NSAzLjQyNDc3IDAuNzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L3N2Zz4K\">\n            </div>\n          </div>\n          <div style=\"position:absolute;display:flex;height:3.918px;align-items:center;justify-content:center;left:2px;top:14.14px;width:2.553px\">\n            <div style=\"flex:none;transform:scaleY(-1) rotate(180deg)\">\n              <div style=\"height:3.918px;position:relative;width:2.553px\">\n                <div style=\"position:absolute;inset:-19.15% -29.37% -19.15% -29.38%\">\n                  <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjQuMDUzMzMiIGhlaWdodD0iNS40MTc5NSIgdmlld0JveD0iMCAwIDQuMDUzMzMgNS40MTc5NSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlJlY3RhbmdsZSAyIiBkPSJNMS41NTE5NCA0LjYxNzAxTDEuODE0MDEgNC42NTQ0NUMyLjYwMDA2IDQuNzY2NzQgMy4zMDMzMyA0LjE1NjggMy4zMDMzMyAzLjM2Mjc3VjIuNDgzMUMzLjMwMzMzIDEuOTA3NzggMi45NDE2NiAxLjM5NDU4IDIuMzk5ODYgMS4yMDEwOEMxLjg1OTQyIDEuMDA4MDYgMS4zMDc4NyAwLjg1Nzc0NiAwLjc1MDEzOSAwLjc1MDEzOSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n                </div>\n              </div>\n            </div>\n          </div>\n        </div>\n      </div>\n    </div>", "card": "<div style=\"position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;display:contents;left:2px;top:4px\">\n        <div style=\"position:absolute;border-color:#2b3f6c;border-width:1.5px;border-style:solid;height:16px;left:2px;border-radius:5px;top:4px;width:20px\" ></div>\n        <div style=\"position:absolute;inset:37.5% 8.33% 58.33% 8.33%\">\n          <div style=\"position:absolute;inset:-25% -3.75%\">\n            <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjIxLjUiIGhlaWdodD0iMS41IiB2aWV3Qm94PSIwIDAgMjEuNSAxLjUiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGlkPSJMaW5lIiBkPSJNMC43NSAwLjc1SDIwLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n          </div>\n        </div>\n        <div style=\"position:absolute;bottom:33.33%;left:25%;right:54.17%;top:62.5%\">\n          <div style=\"position:absolute;inset:-25% -15%\">\n            <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjYuNSIgaGVpZ2h0PSIxLjUiIHZpZXdCb3g9IjAgMCA2LjUgMS41IiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cGF0aCBpZD0iTGluZSIgZD0iTTAuNzUgMC43NUg1Ljc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n          </div>\n        </div>\n      </div>\n    </div>", "person": "<div style=\"overflow:clip;position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;left:7.75px;width:8.5px;height:8.5px;top:3px\">\n        <div style=\"position:absolute;inset:-8.82%\">\n          <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIiB2aWV3Qm94PSIwIDAgMTAgMTAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxjaXJjbGUgaWQ9IkhlYWQiIGN4PSI1IiBjeT0iNSIgcj0iNC4yNSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+Cjwvc3ZnPgo=\">\n        </div>\n      </div>\n      <div style=\"position:absolute;height:7.5px;left:3.9px;top:14px;width:16.2px\">\n        <div style=\"position:absolute;inset:-10% -4.63%\">\n          <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE3LjciIGhlaWdodD0iOSIgdmlld0JveD0iMCAwIDE3LjcgOSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlNob3VsZGVycyIgZD0iTTE2Ljk1IDguMjVDMTYuOTUgNC4xMDc4NiAxMy4zMjM1IDAuNzUgOC44NSAwLjc1QzQuMzc2NDkgMC43NSAwLjc1IDQuMTA3ODYgMC43NSA4LjI1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPC9zdmc+Cg==\">\n        </div>\n      </div>\n    </div>", "spanner": "<div style=\"position:relative;width:24px;height:24px\">\n      <img alt=\"\" style=\"position:absolute;display:block;inset:0;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjI0IiBoZWlnaHQ9IjI0IiB2aWV3Qm94PSIwIDAgMjQgMjQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJTcGFubmVyIC8gTGlnaHQiPgo8cGF0aCBpZD0iU3Bhbm5lciBvdXRsaW5lIiBkPSJNMy43NjEyIDE3Ljg2OTlMMTAuOTAxMiAxMC43Mjk5QzExLjI1MTIgMTAuMzc5OSAxMS4zMDEyIDEwLjA1OTkgMTEuMTUxMiA5LjUxOTg2QzEwLjIyMTIgNi4wOTk4NiAxMi44MjEyIDIuODc5ODYgMTYuNDYxMiAzLjIwOTg2TDEzLjUxMTIgNi40OTk4NkwxNi43MjEyIDkuMzc5ODZMMjAuMzAxMiA1LjM4OTg2QzIxLjMxMTIgNy40Mjk4NiAyMC42NzEyIDEwLjE2OTkgMTguODkxMiAxMS43MDk5QzE3LjQ3MTIgMTIuOTM5OSAxNS44MzEyIDEzLjI4OTkgMTQuMjUxMiAxMi44Nzk5QzEzLjcxMTIgMTIuNzM5OSAxMy40MTEyIDEyLjgxOTkgMTMuMDUxMiAxMy4xNzk5TDYuMTYxMiAyMC4yNjk5QzQuNTQxMiAyMS44OTk5IDIuMTMxMiAxOS40OTk5IDMuNzYxMiAxNy44Njk5WiIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+CjwvZz4KPC9zdmc+Cg==\">\n    </div>", "right": "<div style=\"position:relative;width:24px;height:24px\">\n      <div style=\"position:absolute;display:contents;left:9px;top:5px\">\n        <div style=\"position:absolute;display:flex;height:14px;align-items:center;justify-content:center;left:9px;top:5px;width:6px\">\n          <div style=\"flex:none;transform:rotate(90deg)\">\n            <div style=\"height:6px;position:relative;width:14px\">\n              <div style=\"position:absolute;inset:-6.16% -5.36% -12.5% -5.36%\">\n                <img alt=\"\" style=\"display:block;max-width:none;width:100%;height:100%\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE1LjUiIGhlaWdodD0iNy4xMTk1MiIgdmlld0JveD0iMCAwIDE1LjUgNy4xMTk1MiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlZlY3RvciAxNDAiIGQ9Ik0wLjc1MDAxNCA2LjM2OTUxTDYuOTY5MDYgMS4wMzg4OUM3LjQxODQ1IDAuNjUzNzAzIDguMDgxNTggMC42NTM3MDMgOC41MzA5NiAxLjAzODg5TDE0Ljc1IDYuMzY5NTEiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L3N2Zz4K\">\n              </div>\n            </div>\n          </div>\n        </div>\n      </div>\n    </div>", "location": "<img width=\"24\" height=\"24\" alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE3LjUiIGhlaWdodD0iMjAuNSIgdmlld0JveD0iMCAwIDE3LjUgMjAuNSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGcgaWQ9IkxvY2F0aW9uIj4KPHBhdGggaWQ9IkVsbGlwc2UgNDEiIGQ9Ik0xNi43NSA4LjY2NjY3QzE2Ljc1IDE0LjA5NDUgMTAuMzUgMTkuNzUgOC43NSAxOS43NUM3LjE1IDE5Ljc1IDAuNzUgMTQuMDk0NSAwLjc1IDguNjY2NjdDMC43NSA0LjI5NDQxIDQuMzMxNzIgMC43NSA4Ljc1IDAuNzVDMTMuMTY4MyAwLjc1IDE2Ljc1IDQuMjk0NDEgMTYuNzUgOC42NjY2N1oiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2U9IiMyQjNGNkMiLz4KPGNpcmNsZSBpZD0iRWxsaXBzZSAzMyIgY3g9IjguNzUiIGN5PSI4LjI1IiByPSIzIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlPSIjMkIzRjZDIi8+CjwvZz4KPC9zdmc+Cg==\">", "document": "<img width=\"24\" height=\"24\" alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjIwLjUiIGhlaWdodD0iMjEuNSIgdmlld0JveD0iMCAwIDIwLjUgMjEuNSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGcgaWQ9IkRvY3VtZW50IGFkZCI+CjxwYXRoIGlkPSJSZWN0YW5nbGUgNzQiIGQ9Ik0xNi43NSAxMC43NVY3LjQ3NDFDMTYuNzUgNy4wMDYyMyAxNi41ODYgNi41NTMxNiAxNi4yODY0IDYuMTkzNzNMMTIuMzQ5NyAxLjQ2OTYzQzExLjk2OTcgMS4wMTM2NSAxMS40MDY4IDAuNzUgMTAuODEzMyAwLjc1SDguNzVINC43NUMyLjU0MDg2IDAuNzUgMC43NSAyLjU0MDg2IDAuNzUgNC43NVYxNi43NUMwLjc1IDE4Ljk1OTEgMi41NDA4NiAyMC43NSA0Ljc1IDIwLjc1SDkuNzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8cGF0aCBpZD0iTGluZSIgZD0iTTEzLjc1IDE3Ljc1SDE5Ljc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IkxpbmVfMiIgZD0iTTE2Ljc1IDE0Ljc1TDE2Ljc1IDIwLjc1IiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IlZlY3RvciAxMzkiIGQ9Ik0xMS43NSAxLjI1VjQuNzVDMTEuNzUgNS44NTQ1NyAxMi42NDU0IDYuNzUgMTMuNzUgNi43NUgxNi4yNSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+CjwvZz4KPC9zdmc+Cg==\">", "mute": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE4IiBoZWlnaHQ9IjE4IiB2aWV3Qm94PSIwIDAgMTggMTgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJiYXNlbGluZV9vdWlfc291bmRfbXV0ZV8yXzI0Ij4KPHBhdGggaWQ9IlZlY3RvciIgZD0iTTQuMjMzMTUgMy44MjQ1NUM0LjQwMTE1IDMuNjU2NTUgNC42NDg2NSAzLjYxNzU1IDQuODU0MTUgMy43MDYwNUM0Ljg3MjkgMy43MzMwNSA0Ljg5MzE1IDMuNzYwMDUgNC45MTcxNSAzLjc4MzNMMTQuNTA0NCAxMy4zNzEzQzE0LjU4MDIgMTMuNTcxNSAxNC41MzgyIDEzLjgwNjMgMTQuMzc3NyAxMy45Njc1QzE0LjI2NzQgMTQuMDc3OCAxNC4xMjM0IDE0LjEzMjUgMTMuOTc5NCAxNC4xMzI1QzEzLjgzNTQgMTQuMTMyNSAxMy42OTE0IDE0LjA3NzggMTMuNTgxOSAxMy45Njc1TDExLjc3ODIgMTIuMTYzOFYxNC4xMTA4QzExLjc3ODIgMTQuODA5IDExLjM1MzcgMTQuOTk4IDEwLjgzMzkgMTQuNTMxNUw2Ljk4NTY1IDExLjA2MDVDNi45NDk2NSAxMS4wNjM1IDYuOTE0NCAxMS4wNjY1IDYuODc4NCAxMS4wNjY1SDQuNzcxNjVDNC4wNTAxNSAxMS4wNjY1IDMuNDU5MTUgMTAuNDc2MyAzLjQ1OTE1IDkuNzU0MDVWOC4wNTQ1NUMzLjQ1OTE1IDcuMzMyMyA0LjA1MDE1IDYuNzQyMDUgNC43NzE2NSA2Ljc0MjA1SDYuMzU1NjVMNC4yMzMxNSA0LjYxOTU1QzQuMDEzNCA0LjM5OTggNC4wMTM0IDQuMDQzNTUgNC4yMzMxNSAzLjgyNDU1Wk0xMC44MzQ0IDMuNDY4MjNDMTEuMzUzNCAzLjAwMTczIDExLjc3NzkgMy4xOTE0OCAxMS43Nzc5IDMuODg4OThWOS4wNTM0N0w4LjE0MzQzIDUuNDE5NzJMMTAuODM0NCAzLjQ2ODIzWiIgZmlsbD0iYmxhY2siLz4KPC9nPgo8L3N2Zz4K\">", "wifi": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE4IiBoZWlnaHQ9IjE4IiB2aWV3Qm94PSIwIDAgMTggMTgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJiYXNlbGluZV9vdWlfc2VjdXJlX3dpZmlfMjQiPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNOS44Njc0NSAxMy4zNjA3QzkuODY3NDUgMTIuODg3NSA5LjQ3OTcgMTIuNTAzNSA4Ljk5OTcgMTIuNTAzNUM4LjUyMTIgMTIuNTAzNSA4LjEzMzQ1IDEyLjg4NzUgOC4xMzM0NSAxMy4zNjA3QzguMTMzNDUgMTMuODM0IDguNTIxMiAxNC4yMTggOC45OTk3IDE0LjIxOEM5LjQ3OTcgMTQuMjE4IDkuODY3NDUgMTMuODM0IDkuODY3NDUgMTMuMzYwN1oiIGZpbGw9ImJsYWNrIi8+CjxwYXRoIGlkPSJWZWN0b3JfMiIgZD0iTTE1LjkzNzUgNi41ODk1QzEyLjEwNjUgMi44MDM1IDUuODk0MjUgMi44MDM1IDIuMDYyNSA2LjU4OTVNMTIuNDI2NCA3LjY4ODFDOS44MzU5NSA2LjE3OTg1IDYuNDQ2NyA2LjUyNTYgNC4yMjIyIDguNzIzODVNMTAuMzIyOCAxMC4yMjY3QzEwLjEzMzEgMTAuMTQ4NyA5Ljg1MzM1IDEwLjA1NDIgOS41MDM4NSAxMC4wMDM5QzguNDM0MzUgOS44NDk0NSA3LjYwNjM1IDEwLjI0MjQgNy4zNzYxIDEwLjM2MDlDNy4xNTMzNSAxMC40NzU3IDYuODM2MSAxMC42NjkyIDYuNTEzNiAxMC45ODc5TTE0LjA5NDEgOS43MTkxQzE0LjU5MjEgOS45NjM2IDE1LjA0ODggMTAuMTM0NiAxNS42MDk4IDEwLjIxOTNDMTUuNzk3MyAxMC4yNDc4IDE1LjkzNzYgMTAuNDA1MyAxNS45Mzc2IDEwLjU5MjhWMTEuOTY3NkMxNS45Mzc2IDEyLjYyNDYgMTUuNjQ4OCAxMy4xOTkxIDE1LjA4MTggMTMuNjc1M0MxNC42ODgxIDE0LjAwNjggMTQuMjYyMSAxNC4xOTM2IDE0LjA5NDEgMTQuMjQ5OEMxMy45MjYxIDE0LjE5MzYgMTMuNTAwOCAxNC4wMDY4IDEzLjEwNzEgMTMuNjc1M0MxMi41MzkzIDEzLjE5OTEgMTIuMjUxMyAxMi42MjQ2IDEyLjI1MTMgMTEuOTY3NlYxMC41OTI4QzEyLjI1MTMgMTAuNDA1MyAxMi4zOTE2IDEwLjI0NzggMTIuNTc5MSAxMC4yMTkzQzEzLjE0MDEgMTAuMTM0NiAxMy41OTY4IDkuOTYzNiAxNC4wOTQxIDkuNzE5MVoiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2U9ImJsYWNrIi8+CjwvZz4KPC9zdmc+Cg==\">", "signal": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjE4IiBoZWlnaHQ9IjE4IiB2aWV3Qm94PSIwIDAgMTggMTgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJiYXNlbGluZV9vdWlfbW9iaWxlX2RhdGFfMjQiPgo8cGF0aCBpZD0iVmVjdG9yIiBkPSJNMTMuNzkwMiAyLjcxODZDMTQuMjAzNSAyLjcxODYgMTQuNTQwMiAzLjA1OTg1IDE0LjU0MDIgMy40ODEzNVYxNC41MTgzQzE0LjU0MDIgMTQuOTM5MSAxNC4yMDM1IDE1LjI4MTEgMTMuNzkwMiAxNS4yODExQzEzLjM3NDggMTUuMjgxMSAxMy4wNDAyIDE0LjkzOTEgMTMuMDQwMiAxNC41MTgzVjMuNDgxMzVDMTMuMDQwMiAzLjA1OTg1IDEzLjM3NDggMi43MTg2IDEzLjc5MDIgMi43MTg2Wk0xMC41OTY1IDUuNzY5OUMxMS4wMTA1IDUuNzY5OSAxMS4zNDY1IDYuMTExMTUgMTEuMzQ2NSA2LjUzMTlWMTQuNTE4N0MxMS4zNDY1IDE0LjkzOTQgMTEuMDEwNSAxNS4yODE0IDEwLjU5NjUgMTUuMjgxNEMxMC4xODE3IDE1LjI4MTQgOS44NDY1MyAxNC45Mzk0IDkuODQ2NTMgMTQuNTE4N1Y2LjUzMTlDOS44NDY1MyA2LjExMTE1IDEwLjE4MTcgNS43Njk5IDEwLjU5NjUgNS43Njk5Wk03LjQwMzEgOS4yMDI0M0M3LjgxNzEgOS4yMDI0MyA4LjE1MzEgOS41NDQ0MyA4LjE1MzEgOS45NjQ0M1YxNC41MTg0QzguMTUzMSAxNC45MzkyIDcuODE3MSAxNS4yODEyIDcuNDAzMSAxNS4yODEyQzYuOTg5MSAxNS4yODEyIDYuNjUzMSAxNC45MzkyIDYuNjUzMSAxNC41MTg0VjkuOTY0NDNDNi42NTMxIDkuNTQ0NDMgNi45ODkxIDkuMjAyNDMgNy40MDMxIDkuMjAyNDNaTTQuMjA5ODIgMTIuMDcyNEM0LjYyNDUgMTIuMDcyNCA0Ljk1OTgyIDEyLjQxMzYgNC45NTk4MiAxMi44MzUxVjE0LjUxODFDNC45NTk4MiAxNC45Mzk2IDQuNjI0NSAxNS4yODA5IDQuMjA5ODIgMTUuMjgwOUMzLjc5NTgyIDE1LjI4MDkgMy40NTk4MiAxNC45Mzk2IDMuNDU5ODIgMTQuNTE4MVYxMi44MzUxQzMuNDU5ODIgMTIuNDEzNiAzLjc5NTgyIDEyLjA3MjQgNC4yMDk4MiAxMi4wNzI0WiIgZmlsbD0iYmxhY2siLz4KPC9nPgo8L3N2Zz4K\">", "eco": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIiB2aWV3Qm94PSIwIDAgMTAgMTAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJlY28iPgo8bWFzayBpZD0ibWFzazBfMF8xNDUiIHN0eWxlPSJtYXNrLXR5cGU6YWxwaGEiIG1hc2tVbml0cz0idXNlclNwYWNlT25Vc2UiIHg9IjAiIHk9IjAiIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCI+CjxyZWN0IGlkPSJCb3VuZGluZyBib3giIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIgZmlsbD0iI0Q5RDlEOSIvPgo8L21hc2s+CjxnIG1hc2s9InVybCgjbWFzazBfMF8xNDUpIj4KPHBhdGggaWQ9ImVjb18yIiBkPSJNMi4yNSA4LjE2NjczQzEuOTM3NSA3Ljg1NDIzIDEuNjkyNzEgNy40OTMxMiAxLjUxNTYyIDcuMDgzMzlDMS4zMzg1NCA2LjY3MzY3IDEuMjUgNi4yNTAwNiAxLjI1IDUuODEyNTZDMS4yNSA1LjM3NTA2IDEuMzMzMzMgNC45NDI3NyAxLjUgNC41MTU2OEMxLjY2NjY3IDQuMDg4NiAxLjkzNzUgMy42ODc1NiAyLjMxMjUgMy4zMTI1NkMyLjU1NTU2IDMuMDY5NSAyLjg1NTkgMi44NjExNyAzLjIxMzU0IDIuNjg3NTZDMy41NzExOCAyLjUxMzk1IDMuOTk0NzkgMi4zNzY4IDQuNDg0MzcgMi4yNzYxQzQuOTczOTYgMi4xNzU0MSA1LjUzMjk5IDIuMTE0NjQgNi4xNjE0NiAyLjA5MzgxQzYuNzg5OTMgMi4wNzI5OCA3LjQ5MzA1IDIuMDk3MjggOC4yNzA4MyAyLjE2NjczQzguMzI2MzkgMi45MDI4NCA4LjM0Mzc1IDMuNTc5OTIgOC4zMjI5MiA0LjE5Nzk4QzguMzAyMDggNC44MTYwMyA4LjI0NDc5IDUuMzczMzIgOC4xNTEwNCA1Ljg2OTg1QzguMDU3MjkgNi4zNjYzOCA3LjkyNTM1IDYuODAwNDEgNy43NTUyMSA3LjE3MTkzQzcuNTg1MDcgNy41NDM0NiA3LjM3NSA3Ljg1NDIzIDcuMTI1IDguMTA0MjNDNi43NTY5NCA4LjQ3MjI4IDYuMzY2MzIgOC43NDEzOCA1Ljk1MzEyIDguOTExNTJDNS41Mzk5MyA5LjA4MTY2IDUuMTE4MDUgOS4xNjY3MyA0LjY4NzUgOS4xNjY3M0M0LjIzNjExIDkuMTY2NzMgMy43OTUxNCA5LjA3ODE5IDMuMzY0NTggOC45MDExQzIuOTM0MDMgOC43MjQwMiAyLjU2MjUgOC40NzkyMyAyLjI1IDguMTY2NzNaTTMuNDE2NjcgOC4wMDAwNkMzLjYxODA2IDguMTE4MTIgMy44MjQ2NSA4LjIwMzE4IDQuMDM2NDYgOC4yNTUyN0M0LjI0ODI2IDguMzA3MzUgNC40NjUyOCA4LjMzMzM5IDQuNjg3NSA4LjMzMzM5QzUuMDA2OTQgOC4zMzMzOSA1LjMyMjkyIDguMjY5MTYgNS42MzU0MiA4LjE0MDY5QzUuOTQ3OTIgOC4wMTIyMSA2LjI0NjUzIDcuODA1NjIgNi41MzEyNSA3LjUyMDg5QzYuNjU2MjUgNy4zOTU4OSA2Ljc4Mjk5IDcuMjIwNTUgNi45MTE0NiA2Ljk5NDg1QzcuMDM5OTMgNi43NjkxNiA3LjE1MTA0IDYuNDc0MDIgNy4yNDQ3OSA2LjEwOTQzQzcuMzM4NTQgNS43NDQ4NSA3LjQwOTcyIDUuMzAzODggNy40NTgzMyA0Ljc4NjUyQzcuNTA2OTQgNC4yNjkxNiA3LjUxMzg5IDMuNjUyODQgNy40NzkxNyAyLjkzNzU2QzcuMTM4ODkgMi45MjM2NyA2Ljc1NTIxIDIuOTE4NDYgNi4zMjgxMiAyLjkyMTkzQzUuOTAxMDQgMi45MjU0MSA1LjQ3NTY5IDIuOTU4MzkgNS4wNTIwOCAzLjAyMDg5QzQuNjI4NDcgMy4wODMzOSA0LjIyNTY5IDMuMTg0MDkgMy44NDM3NSAzLjMyMjk4QzMuNDYxODEgMy40NjE4NiAzLjE0OTMxIDMuNjUyODQgMi45MDYyNSAzLjg5NTg5QzIuNTkzNzUgNC4yMDgzOSAyLjM3ODQ3IDQuNTE3NDIgMi4yNjA0MiA0LjgyMjk4QzIuMTQyMzYgNS4xMjg1MyAyLjA4MzMzIDUuNDIzNjcgMi4wODMzMyA1LjcwODM5QzIuMDgzMzMgNi4xMTgxMiAyLjE2MTQ2IDYuNDc3NDkgMi4zMTc3MSA2Ljc4NjUyQzIuNDczOTYgNy4wOTU1NSAyLjYxMTExIDcuMzEyNTYgMi43MjkxNyA3LjQzNzU2QzMuMDIwODMgNi44ODIgMy40MDYyNSA2LjM0OTAyIDMuODg1NDIgNS44Mzg2QzQuMzY0NTggNS4zMjgxOCA0LjkyMzYxIDQuOTA5NzggNS41NjI1IDQuNTgzMzlDNS4wNjI1IDUuMDIwODkgNC42MjY3NCA1LjUxNTY4IDQuMjU1MjEgNi4wNjc3N0MzLjg4MzY4IDYuNjE5ODUgMy42MDQxNyA3LjI2Mzk1IDMuNDE2NjcgOC4wMDAwNloiIGZpbGw9IndoaXRlIi8+CjwvZz4KPC9nPgo8L3N2Zz4K\">", "box": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjMxLjUiIGhlaWdodD0iMzEuMzMzMyIgdmlld0JveD0iMCAwIDMxLjUgMzEuMzMzMyIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggaWQ9IlZlY3RvciAxNTYiIGQ9Ik0yMy4yNSAzLjcwODMzTDE2LjUxOTIgMC45MDM4NDZDMTYuMDI2OSAwLjY5ODcxOCAxNS40NzMxIDAuNjk4NzE4IDE0Ljk4MDggMC45MDM4NDZMMC43NSA2LjgzMzMzVjIzLjY2NjdDMC43NSAyNC4wNzA0IDAuOTkyNzM4IDI0LjQzNDUgMS4zNjUzOCAyNC41ODk3TDE1Ljc1IDMwLjU4MzNMMzAuMTM0NiAyNC41ODk3QzMwLjUwNzMgMjQuNDM0NSAzMC43NSAyNC4wNzA0IDMwLjc1IDIzLjY2NjdWNi44MzMzM0wyMy4yNSAzLjcwODMzWk0xNS43NSAxMy4wODMzTDguMjUgOS45NTgzM0wwLjc1IDYuODMzMzNNMTUuNzUgMTMuMDgzM1YzMC41ODMzTTE1Ljc1IDEzLjA4MzNMMzAuNzUgNi44MzMzM004LjI1IDkuOTU4MzNMMjMuMjUgMy43MDgzMyIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8L3N2Zz4K\">", "food": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjM0IiBoZWlnaHQ9IjM0IiB2aWV3Qm94PSIwIDAgMzQgMzQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxnIGlkPSJJY29uZXgvTGlnaHQvU3Bvb24gYW5kIENob3BzdGlja3MiPgo8cGF0aCBpZD0iU3Bvb24gYm93bCIgZD0iTTE0LjU5MTcgMTAuMTI5MkMxNC41OTE3IDEzLjE4MDUgMTIuOTEwOSAxNS42NTQyIDEwLjgzNzUgMTUuNjU0MkM4Ljc2NDEzIDE1LjY1NDIgNy4wODMzMyAxMy4xODA1IDcuMDgzMzMgMTAuMTI5MkM3LjA4MzMzIDcuMDc3NzkgOC43NjQxMyA0LjYwNDE3IDEwLjgzNzUgNC42MDQxN0MxMi45MTA5IDQuNjA0MTcgMTQuNTkxNyA3LjA3Nzc5IDE0LjU5MTcgMTAuMTI5MloiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8cGF0aCBpZD0iU3Bvb24gaGFuZGxlIiBkPSJNMTAuODM3NSAxNS42NTQyVjI5LjM5NTgiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8cGF0aCBpZD0iQ2hvcHN0aWNrIGxlZnQiIGQ9Ik0yMS4zOTE2IDQuNjA0MTdMMTkuOTc1IDI4LjY4NzUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZT0iIzJCM0Y2QyIvPgo8cGF0aCBpZD0iQ2hvcHN0aWNrIHJpZ2h0IiBkPSJNMjYuOTE2NyA0LjYwNDE3TDI1LjkyNTEgMjkuMzk1OCIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlPSIjMkIzRjZDIi8+CjwvZz4KPC9zdmc+Cg==\">", "people": "<img alt=\"\" src=\"data:image/svg+xml;base64,PHN2ZyBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJub25lIiBvdmVyZmxvdz0idmlzaWJsZSIgc3R5bGU9ImRpc3BsYXk6IGJsb2NrOyIgd2lkdGg9IjI3LjUiIGhlaWdodD0iMzMuNjk0NSIgdmlld0JveD0iMCAwIDI3LjUgMzMuNjk0NSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGcgaWQ9IlVzZXIiPgo8ZWxsaXBzZSBpZD0iRWxsaXBzZSAzMyIgY3g9IjEzLjc0OTEiIGN5PSI4LjE3ODA1IiByeD0iNy40Mjg1NyIgcnk9IjcuNDI4MDUiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2U9IiMyQjNGNkMiLz4KPHBhdGggaWQ9IlJlY3RhbmdsZSAyIiBkPSJNMTcuNTY4MSAzMS45Mzg0TDI0LjQ2NzIgMzIuOTIzOUMyNS42NzIgMzMuMDk2IDI2Ljc1IDMyLjE2MTEgMjYuNzUgMzAuOTQ0VjI2LjYyOTVDMjYuNzUgMjUuMDMxNiAyNS43NDU1IDIzLjYwNjIgMjQuMjQwNiAyMy4wNjg4QzE3LjQ1NjcgMjAuNjQ2MSAxMC4wNDMzIDIwLjY0NjEgMy4yNTkzNiAyMy4wNjg4QzEuNzU0NTMgMjMuNjA2MiAwLjc1IDI1LjAzMTYgMC43NSAyNi42Mjk1VjMwLjk0NEMwLjc1IDMyLjE2MTEgMS44Mjc5NiAzMy4wOTYgMy4wMzI4MiAzMi45MjM5TDkuOTMxODggMzEuOTM4NEMxMi40NjQ0IDMxLjU3NjYgMTUuMDM1NiAzMS41NzY2IDE3LjU2ODEgMzEuOTM4NFoiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2U9IiMyQjNGNkMiLz4KPC9nPgo8L3N2Zz4K\">"};
// Mobile Figma frames — retain existing data, validators, actions and desktop views.
const figDesign=()=>true; // same design and flow on every screen size
const figIcon=name=>'<span class="fig-icon" aria-hidden="true">'+(FIG_ICONS[name]||icon(name))+'</span>';
const figOld={home:renderHome,schedule:renderSchedule,editor:renderSiteEditor,repair:renderRepair,assign:renderAssign,expense:renderExpenseList,month:renderMonth,site:renderSite,nav,save,handle:handleAction,pick:renderPick,picked:pickAction};
const figHidden=(name,value)=>'<input type="hidden" name="'+name+'" id="'+name+'" value="'+esc(value||'')+'">';
const figGroup=(name,label,opts,val='',multi=false,hint='')=>{
 const list=String(val||'').split(',').map(x=>x.trim());
 return '<div class="form__field fig-choice-field"><span class="form__label">'+label+(hint?' <small>'+hint+'</small>':'')+'</span>'+figHidden(name,val)+'<div class="fig-choices">'+opts.map(p=>{const [v,t]=Array.isArray(p)?p:[p,p];return btn(esc(t),'fig-choice',{target:name,value:v,multi:multi?'1':'0'},'worker-choice',' aria-pressed="'+String(multi?list.includes(v):val===v)+'"')}).join('')+'</div></div>';
};
const figParking=['지상 주차장','지하 주차장','방문 등록','주차 불가','기타'];
const figAreas=['18','24','25','30','32','34','40'];
function figStatus(){const d=new Date();return '<span>'+d.toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'})+'　'+(d.getMonth()+1)+'월 '+d.getDate()+'일 ('+DAYS[d.getDay()]+')</span><span class="fig-status-icons">'+['mute','wifi','signal'].map(figIcon).join('')+'<span class="fig-battery">'+figIcon('eco')+'65</span></span>'}
nav=function(active,label="하단 메뉴"){

 return '<nav class="nav fig-nav" aria-label="'+esc(label)+'">'+[['home','홈','home'],['schedule','일정','calendar'],['clients','거래처','download'],['workers','작업자','users']].map(([v,t,i])=>btn(figIcon(i)+'<span>'+t+'</span>',v==='workers'?'pick':'nav',v==='workers'?{kind:'assign',date:today}:{screen:v},'nav__tab',v===active?' aria-current="page"':'')).join('')+'</nav>';
};
function figCalendar(){return renderCalendar(scheduleModel(selected,expanded))}
function figScheduleActions(){return primary(icon('plus')+'현장 추가','new-site',{date:selected})+secondary('하자 보수 추가','new-repair',{date:selected})}
renderSchedule=function(){
 if(!figDesign())return figOld.schedule();
 header('현장 일정',false,textBtn('오늘','today'));const m=scheduleModel(selected,expanded),c=m.current;
 const list=c.sites.map(s=>siteRow(s,'site',{},crewOn(s,selected).join(', ')||stateOn(s,selected))).join('')+c.repairs.map(repairRow).join('');
 $('main').innerHTML='<div class="fig-schedule-layout"><section class="fig-calendar-panel">'+figCalendar()+'</section><section class="fig-date-results'+(list?'':' fig-date-empty')+'"><div class="fig-date-heading"><div><h2>'+esc(dayLabel(selected))+'</h2><p>현장 '+c.siteCount+'곳 · 작업자 '+c.workerCount+'명</p></div>'+textBtn('현장 목록','day',{date:selected})+'</div>'+(list||'<p class="fig-empty-note">등록된 일정이 없어요.</p>')+'<details class="fig-period"><summary>기간별 배정 현황</summary><ul class="ledger__records">'+m.groups.map(g=>groupHtml(g,m)).join('')+'</ul>'+(!m.groups.length?'<p class="fig-empty-note">등록된 배정이 없어요.</p>':'')+repairSection(m.validDays,m.periodRepairs)+'</details></section></div>';
 footer(figScheduleActions(),'schedule',true);return scheduleFeedback(c);
};
renderHome=function(){
 if(!figDesign())return figOld.home();
 header('도배리어',false,'<span class="fig-header-date">'+esc(new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'}))+'</span>');const c=dayScheduleModel(today),m=monthModel(today),s=c.sites[0],repair=[...data.repairs].filter(r=>r.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
 const quick=[['document','현장 추가','new-site',{date:today}],['person','작업자 배정','pick',{kind:'assign',date:today}],['card','지출 내역','pick',{kind:'expense',date:today}]];
 $('main').innerHTML='<section class="fig-home-card"><div class="fig-home-heading"><div><h2>오늘의 현장</h2><strong>현장 '+c.siteCount+'곳 · 작업자 '+c.workerCount+'명</strong></div>'+(s?badge(stateOn(s,today)==='작업 전'?'공사 전':stateOn(s,today)):'')+'</div>'+(!c.sites.length?'<p class="fig-empty-note">오늘 등록된 현장이 없어요.</p>':'')+c.sites.map(s=>btn(figIcon('location')+'<div><strong>'+esc(s.name)+'</strong><small>'+esc(siteMeta(s))+(s.sample?' · 예시':'')+'</small><p>'+esc(crewOn(s,today).join(', '))+'</p></div>'+figIcon('right'),'site',{sid:s.id},'fig-home-site')).join('')+'</section><section class="fig-home-month">'+btn('<div><h2>이번 달 정산</h2><strong>'+won(m.balance)+'</strong></div>'+figIcon('right'),'open-month',{date:today},'fig-home-heading')+'<dl>'+financeRow('받을 돈',m.outstanding)+financeRow('나갈 돈',m.spent)+'</dl></section><section class="fig-home-card fig-quick"><h2>빠른 기록</h2><div>'+quick.map(([i,t,a,o])=>btn('<span class="fig-quick-icon">'+figIcon(i)+'</span><strong>'+t+'</strong>',a,o,'fig-quick-button')).join('')+'</div></section>'+btn(figIcon('spanner')+'<span><strong>하자 보수 일정</strong>'+(repair?'<small>'+esc(dayLabel(repair.date))+'</small>':'')+'</span>'+figIcon('right'),repair?'edit-repair':'new-repair',repair?{rid:repair.id}:{date:today},'fig-home-repair')+'<div class="fig-home-management">'+sampleText()+settingsHtml()+'</div>';
 footer('','home');
};
function figSheet(content,actions){
 expanded=true;header('현장 일정',false,textBtn('오늘','today'));$('app').dataset.figOverlay='sheet';
 $('main').innerHTML='<div class="fig-underlay" inert>'+figCalendar()+'</div><div class="fig-scrim"></div><section class="fig-sheet" role="dialog" aria-modal="true" aria-label="현장 등록"><h2>현장 등록</h2><div class="fig-sheet-body">'+content+'</div><div class="fig-sheet-actions">'+actions+'</div></section>';
 footer();
}
renderSiteEditor=function(r){
 if(!figDesign()&&r.screen!=='site-step3')return figOld.editor(r);
 const s=draft;
 if(r.screen==='site-step1')return figSheet(form(field('name','현장 이름',s.name,'text',true,'maxlength="150" placeholder="예: 성남 ○○아파트"')+field('start','시작일',s.start,'date',true)+field('end','종료일',s.end,'date',false)),submit('다음')+secondary('취소','cancel-edit'));
 if(r.screen==='site-step2'){
  const selectedParking=String(s.parking||'').split(',').map(x=>x.trim()).filter(x=>figParking.includes(x)).join(', ');
  const custom=!!s.area&&!figAreas.includes(String(s.area));
  const content=figGroup('building','건물 유형',BUILDINGS,s.building)+figGroup('areaChoice','평수',[...figAreas.map(x=>[x,x+'평']),['custom','직접 입력']],custom?'custom':s.area)+'<div id="fig-area-custom" '+(custom?'':'hidden')+'>'+field('customArea','평수',custom?s.area:'','number',false,'min="0.1" max="100000" step="any" inputmode="decimal"')+'</div>'+figGroup('elevator','엘리베이터',['있음','없음','확인 필요'],s.elevator)+figGroup('parking','주차 정보',figParking,selectedParking,true,'복수 선택 가능');
  return figSheet(form(content),submit('다음')+secondary('이전','back'));
 }
 return figSheet(form(figHidden('building',s.building)+figHidden('area',s.area)+figHidden('elevator',s.elevator)+figHidden('parking',s.parking)+field('address','현장 주소',s.address,'text',false,'maxlength="200" placeholder="예: 수원시 ○○로"')+field('contact','연락 참고',s.contact,'text',false,'maxlength="150" placeholder="담당자 또는 연락처"')+field('entryCode','공동현관 비밀번호',s.entryCode,'text',false,'maxlength="100" placeholder="예: 출입 방법 또는 비밀번호"')+field('parkingExtra','추가 주차 정보',r.parkingExtra||'','text',false,'maxlength="200" placeholder="예: 주차 위치 또는 등록 방법"')+textArea('memo','현장 메모',s.memo)+'<p class="form__hint access-privacy">출입 정보는 이 브라우저와 백업 파일에 저장돼요. 공유할 때 주의해 주세요.</p>','fig-no-optional'),submit('현장 저장')+secondary('이전','back'));
};
renderSite=function(r){
 if(!figDesign()||r.screen!=='saved')return figOld.site(r);
 const s=siteBy(r.sid);if(!s)return reset('schedule');header('현장 일정',false,textBtn('오늘','today'));$('app').dataset.figOverlay='saved';
 $('main').innerHTML='<div class="fig-underlay" inert>'+figCalendar()+'</div><div class="fig-scrim"></div><section class="fig-save-dialog" role="dialog" aria-modal="true" aria-label="저장 완료"><h2>저장을 완료했어요</h2><div>'+secondary('현장 목록으로','return-schedule',{date:s.start})+primary('작업자 배정','assign',{sid:s.id,date:s.start})+'</div></section>';
 footer(secondary('하자 보수 추가','new-repair',{date:selected})+primary(icon('plus')+'현장 추가','new-site',{date:selected}),'schedule',true);
};
renderRepair=function(r){
 if(!figDesign())return figOld.repair(r);
 const m=r.row;header(r.edit?'하자 보수 일정 수정':'하자 보수 일정 추가',true);
 const times=Array.from({length:8},(_,i)=>{const hr=i+9;return [String(hr).padStart(2,'0')+':00',(hr<12?'오전 ':'오후 ')+(hr>12?hr-12:hr)+'시']});
 const custom=!!m.time&&!times.some(x=>x[0]===m.time);
 $('main').innerHTML=form('<div class="fig-form-heading"><h2>방문 일정</h2><p>해당하는 항목을 선택해 주세요.</p></div>'+selectField('repair-site','기존 현장 연결',[['','직접 입력'],...data.sites.map(s=>[s.id,s.name])],m.siteId).replace('기존 현장 연결</span>','기존 현장 연결 <small>예시 현장</small></span>')+field('date','방문 날짜',m.date,'date',true)+figGroup('timeChoice','방문 시간',[...times,['','미정'],['custom','다른 시간']],custom?'custom':m.time,false,'선택')+figHidden('time',m.time)+'<div id="fig-time-custom" '+(custom?'':'hidden')+'>'+field('customTime','방문 시간',custom?m.time:'','time')+'</div>'+figGroup('free','비용 구분',[['yes','무상'],['no','유상']],m.free?'yes':'no')+figGroup('status','작업 상태',DAY_STATES,m.status)+'<div class="fig-form-heading fig-divider"><h2>현장 상세 정보</h2><p>필요한 정보만 입력해 주세요.</p></div>'+field('name','현장 이름',m.name,'text',true,'maxlength="150" placeholder="예: 수원시 ○○단지"')+field('address','현장 주소',m.address,'text',false,'maxlength="200" placeholder="예: 수원시 ○○로"')+textArea('memo','하자 내용',m.memo)+'<p class="form__hint">보수 일정은 달력에만 등록됩니다. 실제 수입·지출은 정산에서 따로 기록하세요.</p>','fig-repair');
 footer(submit('보수 일정 저장')+(r.edit?btn('삭제','delete-repair',{rid:m.id},'button--delete'):''));
};
renderAssign=function(r){
 figOld.assign(r);if(!figDesign())return;const s=siteBy(r.sid);if(s){const el=$('main').querySelector('.site-summary p');if(el)el.textContent=dateRange(s.start,s.end)}
};
renderExpenseList=function(r){
 if(!figDesign())return figOld.expense(r);
 const s=siteBy(r.sid),sid=s?.id||'',date=validDate(r.date)?r.date:today,t=totals(rowsFor(sid));header('지출 내역',true);
 $('main').innerHTML=(s?siteSummary(s)+'<p class="expense-context">'+esc(s.address||'')+'</p>':'<section class="site-summary"><h2>공통 장부</h2></section>')+balance('총 지출',t.spent,'해당 현장의 전체 지출')+'<div class="feature-grid fig-expense-grid">'+COSTS.map((c,i)=>btn(figIcon(['person','box','food','dots'][i])+'<strong>'+esc(c==='부자재비'?'부자재':c)+'</strong><small>'+won(t.expenses[c])+'</small>','route',{screen:'expense-category-list',sid,cat:c,date},'feature')).join('')+'</div>';
 footer(primary('+ 지출 기록','expense-kind',{sid,date}));
};
renderMonth=function(){
 if(!figDesign())return figOld.month();
 const t=monthModel(financeDate);header('월별 정산',false,textBtn('이번 달','this-month'));
 $('main').innerHTML='<div class="fig-month-workspace"><div class="fig-month-top">'+monthNav()+'</div><section class="fig-month-overview">'+balance('이번 달 남은 돈',t.balance,'받은 돈 − 실제 지출')+'<dl class="finance-list">'+financeRow('받은 돈',t.income,'finance-row--major')+COSTS.map(c=>financeRow(c,t.expenses[c])).join('')+financeRow('쓴 돈 (합계)',t.spent,'finance-row--total finance-row--major')+financeRow('아직 받을 돈 (별도)',t.outstanding)+'</dl><div class="inline-action">'+secondary('현장별 내역 보기','route',{screen:'month-sites'})+'</div>'+(t.unconfirmed?'<p class="notice">받기로 한 돈이 미확정인 현장 '+t.unconfirmed+'곳은 미수금에서 제외했어요.</p>':'')+'<p class="notice">월별 수입·지출은 실제 거래 날짜 기준, 아직 받을 돈은 해당 월 관련 현장의 현재 미수금이에요.</p></section><section class="fig-month-records"><div class="fig-month-actions">'+primary('+ 수입','pick',{kind:'income',date:financeDate})+secondary('+ 지출','pick',{kind:'expense',date:financeDate})+'</div><div class="desktop-only">'+monthSiteTable(t)+'</div><details class="fig-transaction-details" open><summary>수입·지출 기록</summary><div class="mobile-only">'+recordList(t.rows)+'</div><div class="desktop-only">'+transactionTable(t.rows)+'</div></details>'+settingsHtml()+'</section></div>';
 footer('','month');
};
renderPick=function(r){
 if(r.kind!=='assign')return figOld.pick(r);
 const d=r.date||today,ss=sitesOn(d);header('현장 선택',true);
 $('main').innerHTML='<div class="pick-heading">'+figIcon('person')+'<h2>어느 현장의 작업자를 배정할까요?</h2></div><div class="form__field"><label class="form__label" for="pick-date">날짜</label><input class="input" id="pick-date" type="date" value="'+d+'"></div><div class="site-list">'+(ss.length?ss.map(s=>siteRow(s,'picked',{kind:'assign',date:d})).join(''):empty('이 날짜에 등록된 현장이 없어요.'))+'</div><div class="inline-action">'+secondary('전체 현장 보기','pick-all',{kind:'assign',date:d})+'</div>';footer();
};
pickAction=function(kind,sid,date){if(kind==='assign'){const s=siteBy(sid);if(s)go('assign',{sid,date:date>=s.start&&date<=s.end?date:s.start});return}return figOld.picked(kind,sid,date)};
handleAction=function(b){
 const a=b.dataset.action;
 if(route().screen==='clients'){
  if(a==='client-add'){showClientAdd();return}
  if(a==='client-detail'){showClientDetail(b.dataset.cid);return}
  if(a==='client-close'){closeClientDialog();return}
 }
 if(a==='fig-choice'){
  const {target,value,multi}=b.dataset,f=$(target);if(!f)return;
  if(multi==='1'){const items=f.value.split(',').map(x=>x.trim()).filter(Boolean);f.value=(items.includes(value)?items.filter(x=>x!==value):[...items,value]).join(', ')}
  else f.value=value;
  const values=f.value.split(',').map(x=>x.trim());b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(multi==='1'?values.includes(x.dataset.value):f.value===x.dataset.value)));
  if(target==='areaChoice')$('fig-area-custom').hidden=value!=='custom';
  if(target==='timeChoice'){$('fig-time-custom').hidden=value!=='custom';$('time').value=value==='custom'?$('customTime').value:value}
  dirty=true;return;
 }
 if(a==='pick'&&b.closest('.nav')&&!allowLeave())return;
 if(figDesign()&&a==='nav'&&b.dataset.screen==='schedule'){if(allowLeave()){expanded=true;reset('schedule')}return}
 return figOld.handle(b);
};
save=function(e){
 const r=route(),f=e.target;
 if(r.screen==='clients')return saveClient(e);
 if(figDesign()&&r.screen==='site-step2'){
  e.preventDefault();const v=values(f),a=v.areaChoice==='custom'?v.customArea:v.areaChoice;
  if(a&&(!Number.isFinite(Number(a))||Number(a)<=0||Number(a)>100000)){err('평수를 확인해 주세요.');return}
  const extra=String(draft.parking||'').split(',').map(x=>x.trim()).filter(x=>x&&!figParking.includes(x)).join(', ');
  Object.assign(draft,{building:v.building,area:a||'',elevator:v.elevator,parking:v.parking});go('site-step3',{edit:r.edit,parkingExtra:extra});return;
 }
 if(r.screen==='site-step3'){
  const parking=$('parking'),base=parking.value;parking.value=[base,$('parkingExtra').value.trim()].filter(Boolean).join(', ');
  r.screen='site-step2';try{return figOld.save(e)}finally{r.screen='site-step3';parking.value=base}
 }
 if(figDesign()&&r.screen==='repair'&&$('timeChoice'))$('time').value=$('timeChoice').value==='custom'?$('customTime').value:$('timeChoice').value;
 return figOld.save(e);
};
// 거래처 — 확정한 모바일 시안의 목록 / 상세 / 등록. 기존 장부 저장소를 같이 사용한다.
function clientRows(q=''){
 const needle=q.trim().toLocaleLowerCase('ko-KR');
 return (data.clients||[]).filter(s=>(s.name+' '+s.person).toLocaleLowerCase('ko-KR').includes(needle));
}
function renderClientRows(q=''){
 const rows=clientRows(q);
 $('client-count').textContent='거래처 '+rows.length+'곳';
 $('client-list').innerHTML=rows.length?rows.map(s=>btn('<span class="client-icon">'+figIcon('person')+'</span><span class="client-text"><strong>'+esc(s.name)+'</strong><small>'+esc(s.person?'담당자 '+s.person:'담당자 미입력')+'</small></span>'+figIcon('right'),'client-detail',{cid:s.id},'client-row')).join(''):'<p class="client-empty">'+(q.trim()?'찾으시는 거래처가 없어요.':'등록된 거래처가 없어요.')+'</p>';
}
function renderClients(){
 header('거래처');
 $('main').innerHTML='<label class="client-search"><span class="client-search-icon" aria-hidden="true"></span><input id="client-search" type="search" placeholder="거래처 이름 또는 담당자 검색" aria-label="거래처 검색" value="'+esc(route().query||'')+'"></label><div class="client-list-heading"><h2 id="client-count">거래처 0곳</h2></div><div id="client-list"></div><dialog id="client-dialog" class="client-dialog" aria-labelledby="client-dialog-title"><div class="client-dialog-title"><h2 id="client-dialog-title">거래처 정보</h2>'+btn('×','client-close',{},'client-close',' aria-label="닫기"')+'</div><div id="client-dialog-body"></div></dialog>';
 renderClientRows(route().query||'');
 $('client-search').oninput=e=>{route().query=e.target.value;renderClientRows(e.target.value)};
 $('client-dialog').oncancel=e=>{e.preventDefault();closeClientDialog()};
 footer(primary('＋ 거래처 추가','client-add'),'clients');
}
function closeClientDialog(){
 const popup=$('client-dialog');
 if(popup?.open&&allowLeave()){popup.close();dirty=false}
}
function showClientDetail(cid){
 const s=(data.clients||[]).find(c=>c.id===cid);if(!s)return;
 $('client-dialog-title').textContent='거래처 정보';
 $('client-dialog-body').innerHTML=[['거래처 이름',s.name],['담당자',s.person],['연락처',s.phone],['메모',s.memo]].map(([label,v])=>'<div class="client-detail-row"><span>'+label+'</span><strong>'+esc(v||'미입력')+'</strong></div>').join('')+'<div class="client-dialog-foot">'+primary('확인','client-close')+'</div>';
 dirty=false;$('client-dialog').showModal();
}
function showClientAdd(){
 $('client-dialog-title').textContent='거래처 추가';
 $('client-dialog-body').innerHTML=form(field('client-name','거래처 이름','','text',true,'maxlength="150" placeholder="예: ○○인테리어"')+field('client-person','담당자','','text',false,'maxlength="150" placeholder="담당자 이름"')+field('client-phone','연락처','','tel',false,'maxlength="100" placeholder="전화번호"')+textArea('client-memo','메모','')+submit('거래처 저장'),'client-form');
 dirty=false;$('client-dialog').showModal();
}
function saveClient(e){
 e.preventDefault();const v=values(e.target);
 const name=String(v['client-name']||'').trim(),person=String(v['client-person']||'').trim(),phone=String(v['client-phone']||'').trim(),memo=String(v['client-memo']||'').trim();
 if(!name){err('거래처 이름을 입력해 주세요.');$('client-name')?.focus();return}
 if(name.length>150||person.length>150||phone.length>100||memo.length>1000){err('입력한 내용의 길이를 확인해 주세요.');return}
 if((data.clients||[]).length>=10000){err('거래처 등록 한도를 초과했어요.');return}
 (data.clients??=[]).push({id:id(),name,person,phone,memo});
 if(!persist('거래처를 저장했어요.'))return;
 dirty=false;$('client-dialog').close();route().query='';render();
}

const figRender=render;
render=function(o){
 $('app').dataset.figOverlay='';$('app').dataset.figScreen=route().screen;$('fig-status').innerHTML=figStatus();
 const result=figRender(o);
 const overlay=!!$('app').dataset.figOverlay;
 ['desktop-sidebar','header','footer'].forEach(id=>$(id).inert=overlay);
 if(overlay){const dialog=$('main').querySelector('[role="dialog"]');if(dialog){dialog.tabIndex=-1;dialog.focus({preventScroll:true})}}
 return result;
};
stack=[{screen:'home'}];expanded=true;

render();

