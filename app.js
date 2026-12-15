const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const LENGTHS=[30,30,31,30,30,31,30,30,31,30,30,31];
const BASE_YEAR=2034, BASE_DATE='2026-01-31';
const $=s=>document.querySelector(s);
const state={year:Number(localStorage.getItem('enochYear')||BASE_YEAR),anchorYear:Number(localStorage.getItem('enochAnchorYear')||BASE_YEAR),anchorDate:localStorage.getItem('enochAnchorDate')||BASE_DATE,events:new Map(),installPrompt:null};
const fmt=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const pad=n=>String(n).padStart(2,'0');
function dateFromISO(s){const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))}
function iso(d){return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`}
function plusDays(d,n){const x=new Date(d);x.setUTCDate(x.getUTCDate()+n);return x}
function startOfYear(y){return plusDays(dateFromISO(state.anchorDate),(y-state.anchorYear)*364)}
function yearDay(y,day){return plusDays(startOfYear(y),day-1)}
function endOfYear(y){return plusDays(startOfYear(y),363)}
function daysInMonthBefore(m){return LENGTHS.slice(0,m).reduce((a,b)=>a+b,0)}
function localOrdinal(y,d){const diff=Math.floor((d-startOfYear(y))/86400000);return diff+1}
function monthForOrdinal(n){let i=0;while(n>LENGTHS[i]&&i<11){n-=LENGTHS[i];i++}return [i,n]}
function dateSpanText(a,b){return `${fmt.format(a)} – ${fmt.format(b)}`}
function showToast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove('show'),2700)}

function easterSunday(year){ // Gregorian computus (Meeus/Jones/Butcher)
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  return new Date(Date.UTC(year,month-1,day));
}
function nearestSundayOnOrAfter(d){const n=(7-d.getUTCDay())%7;return plusDays(d,n)}
function westernEventsFor(year){
  const e=easterSunday(year), events=[];
  const add=(name,date,detail='')=>events.push({name,date:iso(date),group:'christian',detail});
  const fixed=(name,m,d)=>add(name,new Date(Date.UTC(year,m-1,d)));
  fixed('Epiphany (fixed date)',1,6); fixed('Presentation of the Lord (Candlemas)',2,2);
  add('Ash Wednesday',plusDays(e,-46));add('Palm Sunday',plusDays(e,-7));add('Maundy Thursday',plusDays(e,-3));add('Good Friday',plusDays(e,-2));add('Holy Saturday',plusDays(e,-1));add('Easter Sunday',e);add('Easter Monday',plusDays(e,1));
  add('Ascension Day',plusDays(e,39));add('Pentecost Sunday',plusDays(e,49));add('Trinity Sunday',plusDays(e,56));add('Corpus Christi (Catholic)',plusDays(e,60));
  fixed("All Saints' Day",11,1);fixed("All Souls' Day (Catholic)",11,2);
  const advent=nearestSundayOnOrAfter(new Date(Date.UTC(year,10,27)));
  add('First Sunday of Advent',advent);add('Christ the King',plusDays(advent,-7));
  fixed('Christmas Eve',12,24);fixed('Christmas Day',12,25);
  const epiphanyUS=nearestSundayOnOrAfter(new Date(Date.UTC(year,0,2)));
  add('Epiphany (U.S. Catholic observance)',epiphanyUS);
  const baptismBase=epiphanyUS.getUTCMonth()===0&&epiphanyUS.getUTCDate()===6?plusDays(epiphanyUS,1):plusDays(epiphanyUS,7);
  add('Baptism of the Lord',baptismBase);
  return events;
}
function yearBounds(y){return {start:startOfYear(y),end:endOfYear(y)}}
function eventCacheKey(y){const {start,end}=yearBounds(y);return `enoch-events-${iso(start)}-${iso(end)}`}
async function jewishEvents(y){
  const {start,end}=yearBounds(y), key=eventCacheKey(y);let cached=[];
  try{cached=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
  if(cached.length)cached.forEach(e=>putEvent(y,e));
  const params=new URLSearchParams({v:'1',cfg:'json',start:iso(start),end:iso(end),maj:'on',min:'on',mod:'on',nx:'on',mf:'on',ss:'off',lg:'s'});
  try{
    $('#sync-state').textContent='Updating Jewish dates…';
    const res=await fetch(`https://www.hebcal.com/hebcal?${params}`,{headers:{Accept:'application/json'}});
    if(!res.ok)throw new Error('Holiday feed unavailable');
    const body=await res.json();
    const items=(body.items||[]).filter(x=>x.category==='holiday'&&x.date&&!x.date.includes('T')).map(x=>({name:x.title,date:x.date,group:'jewish',detail:x.hdate||''}));
    localStorage.setItem(key,JSON.stringify(items));items.forEach(e=>putEvent(y,e));$('#sync-state').textContent='Jewish dates updated';
  }catch{ $('#sync-state').textContent=cached.length?'Using saved holiday dates':'Jewish dates need internet'; }
}
function putEvent(y,e){const n=localOrdinal(y,dateFromISO(e.date));if(n<1||n>364)return;const [mi,day]=monthForOrdinal(n),key=`${mi}-${day}`;if(!state.events.has(key))state.events.set(key,[]);if(!state.events.get(key).some(x=>x.name===e.name&&x.group===e.group))state.events.get(key).push(e)}
function fillEvents(y){state.events=new Map();const s=startOfYear(y),e=endOfYear(y);for(let gy=s.getUTCFullYear();gy<=e.getUTCFullYear();gy++)westernEventsFor(gy).forEach(ev=>putEvent(y,ev));try{const saved=JSON.parse(localStorage.getItem(eventCacheKey(y))||'[]');saved.forEach(ev=>putEvent(y,ev))}catch{}for(let n=1;n<=364;n++){const d=yearDay(y,n);if(d.getUTCDay()===6){const [mi,day]=monthForOrdinal(n);const k=`${mi}-${day}`;if(!state.events.has(k))state.events.set(k,[]);state.events.get(k).push({name:'Shabbat',date:iso(d),group:'shabbat'})}}}
function drawMonthNav(){const nav=$('#month-nav');nav.innerHTML=MONTHS.map((m,i)=>`<a href="#month-${i}" data-month="${i}">${m}</a>`).join('')}
function render(){
  const y=state.year;$('#year-label').textContent=y;$('#year-span').textContent=dateSpanText(startOfYear(y),endOfYear(y));
  fillEvents(y);const root=$('#months');root.innerHTML='';let offset=0;
  for(let mi=0;mi<12;mi++){
    const start=yearDay(y,offset+1),len=LENGTHS[mi],weekday=start.getUTCDay();
    const card=document.createElement('article');card.className='month-card';card.id=`month-${mi}`;
    card.innerHTML=`<div class="month-head"><div><h2>${MONTHS[mi]}</h2><p>${fmt.format(start)} – ${fmt.format(plusDays(start,len-1))}</p></div><span class="month-index">${String(mi+1).padStart(2,'0')} / 12</span></div><div class="weekdays">${['S','M','T','W','T','F','S'].map(x=>`<span>${x}</span>`).join('')}</div><div class="days"></div><div class="month-footer"><span>${len} days · begins ${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][weekday]}</span><span class="shabbat-label">Shabbat marked</span></div>`;
    const grid=card.querySelector('.days');for(let i=0;i<weekday;i++){const blank=document.createElement('div');blank.className='day empty';grid.appendChild(blank)}
    for(let day=1;day<=len;day++){
      const date=plusDays(start,day-1),cell=document.createElement('div');cell.className=`day${date.getUTCDay()===6?' saturday':''}`;
      if(iso(date)===iso(new Date(Date.UTC(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()))))cell.classList.add('today');
      cell.innerHTML=`<span class="day-num">${day}</span>`;
      const evs=(state.events.get(`${mi}-${day}`)||[]).filter(e=>e.group!=='shabbat');
      evs.sort((a,b)=>(a.group==='jewish'?0:1)-(b.group==='jewish'?0:1));
      evs.slice(0,2).forEach(e=>{const pill=document.createElement('span');pill.className=`event-dot ${e.group==='jewish'?(e.detail&&/minor|mod|Rosh Chodesh|New Month/i.test(e.name)?'jewish-minor':'jewish'):'christian'}`;pill.textContent=e.name;pill.title=`${e.name}${e.detail?` · ${e.detail}`:''} · ${fmt.format(date)}`;cell.appendChild(pill)});
      if(evs.length>2){const more=document.createElement('span');more.className='event-more';more.textContent=`+${evs.length-2} more`;cell.appendChild(more)}
      grid.appendChild(cell)
    }
    while(grid.children.length<42){const blank=document.createElement('div');blank.className='day empty';grid.appendChild(blank)}
    root.appendChild(card);offset+=len;
  }
  drawMonthNav();renderToday();
}
function renderToday(){const now=new Date(),today=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())),n=Math.floor((today-startOfYear(state.year))/86400000)+1;
  if(n>=1&&n<=364){const [mi,day]=monthForOrdinal(n);$('#today-label').textContent=`${MONTHS[mi]} ${day}, ${state.year}`;$('#today-gregorian').textContent=fmt.format(today);$('#today-button').onclick=()=>document.getElementById(`month-${mi}`).scrollIntoView({behavior:'smooth'});}
  else{$('#today-label').textContent='Outside selected year';$('#today-gregorian').textContent=fmt.format(today);$('#today-button').onclick=()=>{state.year=state.anchorYear+Math.floor((today-dateFromISO(state.anchorDate))/86400000/364);localStorage.setItem('enochYear',state.year);loadYear()}}
}
async function loadYear(){render();await jewishEvents(state.year);if(state.year===Number($('#year-label').textContent))render()}
function exportCSV(){const rows=[['Enoch year','Month','Enoch day','Gregorian date','Weekday','Observance','Group','Hebrew date']];let ordinal=1;for(let mi=0;mi<12;mi++)for(let day=1;day<=LENGTHS[mi];day++,ordinal++){const date=yearDay(state.year,ordinal),events=state.events.get(`${mi}-${day}`)||[];if(!events.length)rows.push([state.year,MONTHS[mi],day,iso(date),date.toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'}),'','']);else events.forEach(e=>rows.push([state.year,MONTHS[mi],day,iso(date),date.toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'}),e.name,e.group,e.detail||'']))}
  download(`enochian-calendar-${state.year}.csv`,'text/csv;charset=utf-8',rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\r\n'))}
function escapeICS(s){return String(s).replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replaceAll('\n','\\n')}
function exportICS(){const events=[];let n=1;for(let mi=0;mi<12;mi++)for(let day=1;day<=LENGTHS[mi];day++,n++){for(const e of state.events.get(`${mi}-${day}`)||[]){const date=iso(yearDay(state.year,n)).replaceAll('-','');events.push(['BEGIN:VEVENT',`UID:${state.year}-${mi+1}-${day}-${encodeURIComponent(e.name)}@enochian-calendar`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART;VALUE=DATE:${date}`,`DTEND;VALUE=DATE:${iso(plusDays(yearDay(state.year,n),1)).replaceAll('-','')}`,`SUMMARY:${escapeICS(e.name)}`,`DESCRIPTION:${escapeICS(`${e.group==='jewish'?'Jewish observance':e.group==='shabbat'?'Weekly Sabbath':'Western Christian observance'}${e.detail?` · ${e.detail}`:''}`)}`,'END:VEVENT'].join('\r\n'))}}
  download(`enochian-calendar-${state.year}.ics`,'text/calendar;charset=utf-8',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Enochian Calendar//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',...events,'END:VCALENDAR'].join('\r\n'))}
function download(name,type,text){const blob=new Blob([text],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);showToast(`${name} downloaded`)}
function openSettings(){$('#anchor-year-input').value=state.anchorYear;$('#anchor-date-input').value=state.anchorDate;$('#settings-dialog').showModal()}
$('#prev-year').onclick=()=>{state.year--;localStorage.setItem('enochYear',state.year);loadYear()};$('#next-year').onclick=()=>{state.year++;localStorage.setItem('enochYear',state.year);loadYear()};
$('#ics-button').onclick=exportICS;$('#csv-button').onclick=exportCSV;$('#pdf-button').onclick=()=>window.print();$('#settings-button').onclick=openSettings;$('#menu-button').onclick=openSettings;
$('#save-settings').onclick=e=>{e.preventDefault();const y=Number($('#anchor-year-input').value),d=$('#anchor-date-input').value;if(!y||!d){showToast('Enter an anchor year and date');return}state.anchorYear=y;state.anchorDate=d;localStorage.setItem('enochAnchorYear',y);localStorage.setItem('enochAnchorDate',d);state.year=y;localStorage.setItem('enochYear',y);$('#settings-dialog').close();loadYear()};
$('#about-button').onclick=()=>$('#about-dialog').showModal();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();state.installPrompt=e;$('#install-button').hidden=false;$('#install-banner').hidden=false});
window.addEventListener('appinstalled',()=>{state.installPrompt=null;$('#install-button').hidden=true;showToast('Calendar installed')});
async function install(){if(state.installPrompt){state.installPrompt.prompt();await state.installPrompt.userChoice;state.installPrompt=null}else showToast('On iPhone: use Share → Add to Home Screen. On desktop: use Install in your browser menu.')}
$('#install-button').onclick=install;$('#banner-install').onclick=install;
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register(new URL('./sw.js',document.baseURI),{updateViaCache:'none'}).catch(()=>{}));
render();jewishEvents(state.year).then(()=>render());
