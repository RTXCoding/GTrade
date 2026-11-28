// Charts page: watchlists from /watchlists, symbol search, Lightweight Charts, live data
const $=id=>document.getElementById(id);
const UP='#047857', DOWN='#BE123C';
const VALID=/^[A-Z0-9][A-Z0-9.\-\/]{0,14}$/;
const store={get:n=>{try{return localStorage.getItem(n)||''}catch{return ''}},
  set:(n,v)=>{try{localStorage.setItem(n,v)}catch{}},del:n=>{try{localStorage.removeItem(n)}catch{}}};
const num=v=>v===null||v===undefined||v===''||isNaN(v)?null:Number(v);
const fmt=(v,d=2,suffix='')=>num(v)===null?'n/a':num(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})+suffix;
const signed=(v,suffix='')=>num(v)===null?'n/a':(num(v)>=0?'+':'−')+Math.abs(num(v)).toFixed(2)+suffix;
function paint(id,v){const el=$(id);el.textContent=signed(v,'%');el.className=num(v)===null?'':num(v)>=0?'up':'dn';}
const setText=(id,text)=>{$(id).textContent=text;};
const keys={td:'',fh:''};
let current={symbol:'GOOG'}, bars=[], timer=null, run=0;

async function getJSON(url,source){
  let res;
  try{res=await fetch(url);}catch{throw new Error('Could not reach '+source+'.');}
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data||data.status==='error'||data.error){
    const err=new Error(source+': '+((data&&(data.message||data.error))||('HTTP '+res.status)));
    err.code=(data&&data.code)||res.status;throw err;
  }
  return data;
}
const td=(path,key)=>getJSON('https://api.twelvedata.com/'+path+'&apikey='+encodeURIComponent(key),'Twelve Data');
const fh=(path,key)=>getJSON('https://finnhub.io/api/v1/'+path+'&token='+encodeURIComponent(key),'Finnhub');

// Big chart: [open, close, high, low] on a 0-100 scale, shaped like the wireframe
const k=[[2,3,7,0],[3,27,31,2],[24,37,41,22],[34,21,35,15],[21,41,43,19],[35,47,49,33],[45,22,46,16],[22,24,25,12],
[24,44,46,22],[48,44,49,40],[46,35,47,33],[35,39,45,33],[39,28,40,18],[28,32,39,21],[29,41,43,27],[40,63,70,39],
[56,79,86,54],[60,51,65,41],[51,86,90,48],[76,97,100,73],[85,52,96,42],[52,56,58,35],[56,91,95,53],[98,91,100,83],
[95,76,96,73],[76,83,94,73],[83,64,84,48],[64,71,82,53],[66,87,91,63]];
// ----- Chart -----
let chart=null, series=null;
if(window.LightweightCharts){
  chart=LightweightCharts.createChart($('big'),{
    autoSize:true,
    layout:{background:{color:'#FFFFFF'},textColor:'#475569',fontFamily:"'Plus Jakarta Sans',system-ui,sans-serif"},
    grid:{vertLines:{visible:false},horzLines:{color:'#E2E8F0'}},
    rightPriceScale:{borderColor:'#E2E8F0'},
    timeScale:{borderColor:'#E2E8F0'}
  });
  series=chart.addSeries(LightweightCharts.CandlestickSeries,{upColor:UP,downColor:DOWN,wickUpColor:UP,wickDownColor:DOWN,borderVisible:false});
}else{
  $('big').textContent='The chart library could not be loaded. Check your connection.';
}
function chartMode(live){
  if(!chart)return;
  series.applyOptions({lastValueVisible:live,priceLineVisible:live});
  chart.applyOptions({rightPriceScale:{visible:live},timeScale:{visible:live}});
}
// Without keys: wireframe-shaped candles on invented dates, no price axis
function showExample(){
  setText('cnote','Example chart, not real prices');
  if(!chart)return;
  const day=new Date(), dates=[];
  while(dates.length<k.length){if(day.getDay()%6)dates.unshift(day.toISOString().slice(0,10));day.setDate(day.getDate()-1);}
  chartMode(false);
  series.setData(k.map(([open,close,high,low],i)=>({time:dates[i],open,high,low,close})));
  requestAnimationFrame(()=>chart.timeScale().fitContent());
}

// ----- Selected symbol -----
function resetPanels(){
  document.querySelectorAll('.info dd, #q-price, #q-chg').forEach(el=>{el.textContent='—';el.className='';});
  setText('c-name',current.name||'—');
  setText('c-exchange',current.exchange||'—');
}
function markActive(){
  document.querySelectorAll('#watch button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.symbol===current.symbol&&!current.mic)));
}
function selectSymbol(item){
  current=item;run++;clearTimeout(timer);bars=[];
  setText('title',item.symbol+(item.name?' · '+item.name:''));
  setText('t-symbol',item.symbol);
  resetPanels();markActive();
  if(!keys.td){showExample();setText('q-note','No live data');return;}
  load(run);
}
const query=()=>'symbol='+encodeURIComponent(current.symbol)+(current.mic?'&mic_code='+encodeURIComponent(current.mic):'');

function applyQuote(q){
  const bar={time:q.datetime.slice(0,10),open:+q.open,high:+q.high,low:+q.low,close:+q.close};
  const last=bars[bars.length-1];
  if(last&&bar.time>=last.time){
    if(bar.time===last.time)bars[bars.length-1]=bar;else bars.push(bar);
    series.update({...bar}); // the library rewrites the objects it gets
  }
  if(q.name){setText('title',current.symbol+' · '+q.name);setText('c-name',q.name);}
  if(q.exchange)setText('c-exchange',q.exchange);
  setText('q-price',fmt(q.close)+' '+(q.currency||''));
  setText('q-chg',signed(q.change)+' '+signed(q.percent_change,'%'));
  $('q-chg').className=+q.change>=0?'up':'dn';
  setText('q-note','Market '+(q.is_market_open?'open':'closed')+' · checked '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}));
  const price=+q.close, since=base=>base?(price/base.close-1)*100:null;
  paint('p-w',since(bars[bars.length-6]));
  paint('p-m',since(bars[bars.length-22]));
  paint('p-y',since(bars[bars.length-253]));
  paint('p-ytd',since(bars.filter(b=>b.time.slice(0,4)<bar.time.slice(0,4)).pop()));
  setText('s-vol',num(q.volume)===null?'n/a':fmt(q.volume/1e6,1,' M'));
  const r=q.fifty_two_week||{};
  setText('s-range',fmt(r.low)+' – '+fmt(r.high));
}

async function poll(id){
  let wait=60000;
  if(!document.hidden){
    try{
      const q=await td('quote?'+query(),keys.td);
      if(id!==run)return;
      applyQuote(q);
      if(!q.is_market_open)wait=300000; // saves free-plan credits
    }catch(e){
      if(id!==run)return;
      setText('q-note','Update failed. '+e.message);
    }
  }
  timer=setTimeout(()=>poll(id),wait);
}

async function fundamentals(id){
  const iso=d=>d.toISOString().slice(0,10), now=new Date(), later=new Date(Date.now()+120*864e5);
  const symbol=encodeURIComponent(current.symbol);
  const [metric,cal,profile]=await Promise.allSettled([
    fh('stock/metric?metric=all&symbol='+symbol,keys.fh),
    fh('calendar/earnings?symbol='+symbol+'&from='+iso(now)+'&to='+iso(later),keys.fh),
    fh('stock/profile2?symbol='+symbol,keys.fh)]);
  if(id!==run)return;
  const m=metric.status==='fulfilled'?metric.value.metric||{}:{};
  const p=profile.status==='fulfilled'?profile.value:{};
  setText('f-eps',fmt(m.epsTTM));
  setText('f-margin',fmt(m.netProfitMarginTTM,1,'%'));
  setText('f-growth',fmt(m.revenueGrowthTTMYoy,1,'%'));
  setText('s-pe',fmt(m.peTTM,1));
  setText('s-cap',num(m.marketCapitalization)===null?'n/a':fmt(m.marketCapitalization/1e6,2,' T'));
  setText('c-country',p.country||'n/a');
  setText('c-industry',p.finnhubIndustry||'n/a');
  const dates=cal.status==='fulfilled'?(cal.value.earningsCalendar||[]).map(e=>e.date).sort():[];
  setText('f-next',dates.length?dates[0].split('-').reverse().join('.'):'n/a');
  const failed=[metric,cal,profile].find(r=>r.status==='rejected');
  if(failed)setText('status',failed.reason.message);
}

async function load(id){
  setText('cnote','Loading '+current.symbol+'…');setText('q-note','Loading…');
  if(series){chartMode(true);series.setData([]);}
  try{
    if(!series)throw new Error('The chart library is not loaded.');
    const history=await td('time_series?'+query()+'&interval=1day&outputsize=260',keys.td);
    if(id!==run)return;
    bars=history.values.map(v=>({time:v.datetime.slice(0,10),open:+v.open,high:+v.high,low:+v.low,close:+v.close}))
      .sort((a,b)=>a.time.localeCompare(b.time));
    series.setData(bars.map(b=>({...b})));
    chart.timeScale().setVisibleLogicalRange({from:bars.length-90,to:bars.length+2});
    setText('cnote','Daily candles · Twelve Data');
    const firstConnect=!$('keys').hidden;
    store.set('tv_td',keys.td);store.set('tv_fh',keys.fh);
    $('keys').hidden=true;$('off').hidden=false;
    setText('status',keys.fh?'Live data connected.':'Live prices connected. Add a Finnhub key for financials.');
    if(firstConnect)refreshPrices();
    await poll(id);
    // Finnhub lookups are by US ticker, so skip them for foreign listings
    if(id===run&&keys.fh&&!current.mic)await fundamentals(id);
  }catch(e){
    if(id!==run)return;
    setText('status',e.message);setText('q-note',e.message);setText('cnote','No data for '+current.symbol);
    if(e.code===401){keys.td='';$('keys').hidden=false;showExample();}
  }
}

// ----- Watchlists: every .txt file in the /watchlists folder -----
const MAIN='watchlist_main.txt';
let listSymbols=[], listRun=0, priceTimer=null;
const quotes=new Map();
const listName=file=>{
  if(file===MAIN)return 'Watchlist';
  const n=file.replace(/\.txt$/i,'').replace(/^watchlist[_-]*/i,'').replace(/[_-]+/g,' ').trim()||file;
  return (n[0].toUpperCase()+n.slice(1)).replace(/\betfs\b/i,'ETFs');
};
// One symbol per line or comma separated. "# comment" lines and ###sections are ignored,
// an exchange prefix such as NASDAQ:AAPL is dropped.
const parseList=text=>[...new Set(text.split(/\r?\n/).filter(l=>!/^\s*#(?!##)/.test(l)).join(',').split(',')
  .map(t=>t.trim()).filter(t=>t&&!t.startsWith('#')).map(t=>t.split(':').pop().toUpperCase()).filter(t=>VALID.test(t)))];

async function findLists(){
  // GitHub Pages has no folder listing, so ask GitHub's public API (public repos, 60 requests/hour)
  if(location.hostname.endsWith('.github.io')){
    const owner=location.hostname.split('.')[0];
    const parts=location.pathname.split('/').filter(Boolean);
    const repo=parts.length&&!parts[0].endsWith('.html')?parts[0]:location.hostname;
    try{
      const res=await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/watchlists`);
      if(res.ok){
        const files=(await res.json()).filter(f=>f.type==='file'&&/\.txt$/i.test(f.name)).map(f=>f.name);
        if(files.length)return files;
      }
    }catch{}
  }
  // Fallback (custom domain, private repo, other hosts): watchlists/index.json
  try{
    const res=await fetch('watchlists/index.json',{cache:'no-cache'});
    if(res.ok)return await res.json();
  }catch{}
  return [MAIN];
}

function renderRows(){
  const ul=$('watch');ul.textContent='';
  listSymbols.forEach(symbol=>{
    const li=document.createElement('li'), b=document.createElement('button');
    b.type='button';b.dataset.symbol=symbol;
    const name=document.createElement('strong');name.textContent=symbol;
    const price=document.createElement('span');
    const q=quotes.get(symbol);
    if(q){
      const value=document.createElement('b');value.textContent=q.c?fmt(q.c):'n/a';
      const change=document.createElement('small');change.textContent=q.c?signed(q.dp,'%'):'';change.className=q.dp>=0?'up':'dn';
      price.append(value,change);
    }
    b.append(name,price);
    b.onclick=()=>selectSymbol({symbol});
    li.appendChild(b);ul.appendChild(li);
  });
  markActive();
}

// Row prices come from Finnhub (60 calls/minute free): first 30 symbols, every 5 minutes
async function refreshPrices(){
  clearTimeout(priceTimer);
  const id=listRun;
  if(!keys.fh||!keys.td)return;
  if(!document.hidden){
    for(const symbol of listSymbols.slice(0,30)){
      const old=quotes.get(symbol);
      if(old&&Date.now()-old.at<240000)continue;
      try{quotes.set(symbol,{...await fh('quote?symbol='+encodeURIComponent(symbol),keys.fh),at:Date.now()});}
      catch{break;}
      if(id!==listRun)return;
      renderRows();
    }
  }
  priceTimer=setTimeout(refreshPrices,300000);
}

async function showList(file){
  const id=++listRun;
  const note=$('wnote');note.hidden=true;
  let symbols=[];
  try{
    const res=await fetch('watchlists/'+encodeURIComponent(file),{cache:'no-cache'});
    if(!res.ok)throw new Error();
    symbols=parseList(await res.text());
    if(!symbols.length){note.textContent=file+' has no symbols yet.';note.hidden=false;}
  }catch{
    note.textContent='Could not read watchlists/'+file+'.';note.hidden=false;
  }
  if(id!==listRun)return;
  listSymbols=symbols;
  setText('wl-count',symbols.length+' symbols');
  renderRows();refreshPrices();
}

async function initLists(){
  const files=(await findLists()).sort((a,b)=>(b===MAIN)-(a===MAIN)||a.localeCompare(b));
  const select=$('wl-select');select.textContent='';
  files.forEach(file=>select.add(new Option(listName(file),file)));
  select.onchange=()=>showList(select.value);
  await showList(files[0]);
}

// ----- Search: finds any symbol, independent of the watchlists -----
// common.js filters lists through the search box; a fresh copy of the input drops that behaviour here.
const search=$('search').cloneNode(true);
$('search').replaceWith(search);
const results=$('results');
let searchRun=0, debounce=null;

async function findSymbols(text){
  const typed=text.toUpperCase();
  let found=[];
  try{
    const url='https://api.twelvedata.com/symbol_search?outputsize=20&symbol='+encodeURIComponent(text);
    const data=await getJSON(keys.td?url+'&apikey='+encodeURIComponent(keys.td):url,'Twelve Data');
    found=(data.data||[]).map(d=>({symbol:d.symbol,name:d.instrument_name,exchange:d.exchange,
      mic:d.country==='United States'?'':d.mic_code,type:d.instrument_type,country:d.country}));
  }catch{}
  // exact ticker first, then US listings
  const rank=r=>(r.symbol===typed?0:2)+(r.mic?1:0);
  found.sort((a,b)=>rank(a)-rank(b));
  if(!found.length&&VALID.test(typed))found=[{symbol:typed}];
  return found.slice(0,8);
}
function closeResults(){searchRun++;clearTimeout(debounce);results.hidden=true;}
function pick(item){closeResults();search.value='';selectSymbol(item);}
async function suggest(){
  const text=search.value.trim(), id=++searchRun;
  if(!text){results.hidden=true;return;}
  const found=await findSymbols(text);
  if(id!==searchRun)return;
  results.textContent='';
  found.forEach(item=>{
    const li=document.createElement('li'), b=document.createElement('button');
    b.type='button';b.textContent=item.symbol;
    const detail=document.createElement('small');
    detail.textContent=item.name?[item.name,item.exchange].join(' · '):'Open this symbol';
    b.appendChild(detail);b.onclick=()=>pick(item);
    li.appendChild(b);results.appendChild(li);
  });
  if(!found.length){const li=document.createElement('li');li.className='none';li.textContent='No symbol found.';results.appendChild(li);}
  results.hidden=false;
}
search.addEventListener('input',()=>{clearTimeout(debounce);searchRun++;debounce=setTimeout(suggest,350);});
search.addEventListener('keydown',async e=>{
  if(e.key==='Enter'){
    e.preventDefault();
    const text=search.value.trim();if(!text)return;
    clearTimeout(debounce);const id=++searchRun;
    const found=await findSymbols(text);
    if(id===searchRun&&found.length)pick(found[0]);
  }else if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button')?.focus();}
  else if(e.key==='Escape')closeResults();
});
results.addEventListener('keydown',e=>{
  const all=[...results.querySelectorAll('button')], i=all.indexOf(document.activeElement);
  if(e.key==='ArrowDown'){e.preventDefault();all[Math.min(i+1,all.length-1)]?.focus();}
  if(e.key==='ArrowUp'){e.preventDefault();(i>0?all[i-1]:search).focus();}
  if(e.key==='Escape'){closeResults();search.focus();}
});
document.addEventListener('click',e=>{if(!results.contains(e.target)&&e.target!==search)closeResults();});

// ----- Start -----
const more=$('more');
more.onclick=()=>{const open=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(open));$('extra').hidden=!open;};

if(window.TV_LIVE){
  $('live').innerHTML=`<h3>Live data</h3>
    <form id="keys">
      <label>Twelve Data API key<input type="password" id="k-td" autocomplete="off" required></label>
      <label>Finnhub key (optional)<input type="password" id="k-fh" autocomplete="off"></label>
      <button class="btn" type="submit">Connect</button>
    </form>
    <button class="btn quiet" id="off" type="button" hidden>Disconnect and forget keys</button>
    <p class="note" id="status" role="status">Keys are saved only in this browser.</p>`;
  $('keys').addEventListener('submit',e=>{
    e.preventDefault();
    keys.td=$('k-td').value.trim();keys.fh=$('k-fh').value.trim();
    selectSymbol(current);
  });
  $('off').onclick=()=>{store.del('tv_td');store.del('tv_fh');location.reload();};
  keys.td=store.get('tv_td');keys.fh=store.get('tv_fh');
  $('k-td').value=keys.td;$('k-fh').value=keys.fh;
}
initLists().then(()=>selectSymbol({symbol:listSymbols[0]||'GOOG'}));
