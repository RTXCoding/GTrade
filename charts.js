// Charts page: sidebar watchlist, Lightweight Charts, live data
list.forEach(([name,sym,type,price,chg])=>{
  const li=document.createElement('li');
  li.dataset.q=searchKey(name,sym,type);
  li.innerHTML=`<span>${sym}<small>${name}</small></span><span>€${price.toLocaleString('en-US',{minimumFractionDigits:2})}<small class="${chg>=0?'up':'dn'}">${chg>=0?'+':'−'}${Math.abs(chg).toFixed(2)}%</small></span>`;
  document.getElementById('watch').appendChild(li);
  document.getElementById('watch').appendChild(li);
});

// Big chart: [open, close, high, low] on a 0-100 scale, shaped like the wireframe
const k=[[2,3,7,0],[3,27,31,2],[24,37,41,22],[34,21,35,15],[21,41,43,19],[35,47,49,33],[45,22,46,16],[22,24,25,12],
[24,44,46,22],[48,44,49,40],[46,35,47,33],[35,39,45,33],[39,28,40,18],[28,32,39,21],[29,41,43,27],[40,63,70,39],
[56,79,86,54],[60,51,65,41],[51,86,90,48],[76,97,100,73],[85,52,96,42],[52,56,58,35],[56,91,95,53],[98,91,100,83],
[95,76,96,73],[76,83,94,73],[83,64,84,48],[64,71,82,53],[66,87,91,63]];
const more=document.getElementById('more');
more.onclick=()=>{const open=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(open));document.getElementById('extra').hidden=!open;};

// ----- TradingView Lightweight Charts -----
const $=id=>document.getElementById(id);
const UP='#047857', DOWN='#BE123C';
let chart=null, series=null;
if(window.LightweightCharts){
  chart=LightweightCharts.createChart($('big'),{
    autoSize:true,
    layout:{background:{color:'#FFFFFF'},textColor:'#475569',fontFamily:"'Plus Jakarta Sans',system-ui,sans-serif"},
    grid:{vertLines:{visible:false},horzLines:{color:'#E2E8F0'}},
    rightPriceScale:{visible:false,borderColor:'#E2E8F0'},
    timeScale:{visible:false,borderColor:'#E2E8F0'}
  });
  series=chart.addSeries(LightweightCharts.CandlestickSeries,{upColor:UP,downColor:DOWN,wickUpColor:UP,wickDownColor:DOWN,
    borderVisible:false,lastValueVisible:false,priceLineVisible:false});
  // Example candles: wireframe shape on invented dates, no price axis
  const day=new Date();
  const dates=[];
  while(dates.length<k.length){if(day.getDay()%6)dates.unshift(day.toISOString().slice(0,10));day.setDate(day.getDate()-1);}
  series.setData(k.map(([open,close,high,low],i)=>({time:dates[i],open,high,low,close})));
}else{
  $('big').textContent='The chart library could not be loaded. Check your connection.';
}
if(chart)requestAnimationFrame(()=>chart.timeScale().fitContent());

// ----- Live data (downloaded file only) -----
const SYMBOL='GOOG';
const store={get:n=>{try{return localStorage.getItem(n)||''}catch{return ''}},
  set:(n,v)=>{try{localStorage.setItem(n,v)}catch{}},del:n=>{try{localStorage.removeItem(n)}catch{}}};
const num=v=>v===null||v===undefined||v===''||isNaN(v)?null:Number(v);
const fmt=(v,d=2,suffix='')=>num(v)===null?'n/a':num(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})+suffix;
const signed=(v,suffix='')=>num(v)===null?'n/a':(num(v)>=0?'+':'−')+Math.abs(num(v)).toFixed(2)+suffix;
function paint(id,v){const el=$(id);el.textContent=signed(v,'%');el.className=num(v)===null?'':num(v)>=0?'up':'dn';}
let bars=[], timer=null, run=0;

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

function applyQuote(q){
  const bar={time:q.datetime.slice(0,10),open:+q.open,high:+q.high,low:+q.low,close:+q.close};
  const last=bars[bars.length-1];
  if(bar.time>=last.time){
    if(bar.time===last.time)bars[bars.length-1]=bar;else bars.push(bar);
    series.update({...bar}); // the library rewrites the objects it gets
  }
  $('q-price').textContent=fmt(q.close)+' USD';
  $('q-chg').textContent=signed(q.change)+' '+signed(q.percent_change,'%');
  $('q-chg').className=+q.change>=0?'up':'dn';
  $('q-note').textContent='Market '+(q.is_market_open?'open':'closed')+' · checked '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
  const price=+q.close, since=base=>base?(price/base.close-1)*100:null;
  paint('p-w',since(bars[bars.length-6]));
  paint('p-m',since(bars[bars.length-22]));
  paint('p-y',since(bars[bars.length-253]));
  const year=bar.time.slice(0,4);
  paint('p-ytd',since(bars.filter(b=>b.time.slice(0,4)<year).pop()));
  $('s-vol').textContent=num(q.volume)===null?'n/a':fmt(q.volume/1e6,1,' M');
  const r=q.fifty_two_week||{};
  $('s-range').textContent=fmt(r.low,0)+' – '+fmt(r.high,0);
}

async function poll(key,id){
  let wait=60000;
  if(!document.hidden){
    try{
      const q=await td('quote?symbol='+SYMBOL,key);
      if(id!==run)return;
      applyQuote(q);
      if(!q.is_market_open)wait=300000; // saves free-plan credits
    }catch(e){
      if(id!==run)return;
      $('q-note').textContent='Update failed. '+e.message;
    }
  }
  timer=setTimeout(()=>poll(key,id),wait);
}

async function fundamentals(key,id){
  const iso=d=>d.toISOString().slice(0,10), now=new Date(), later=new Date(Date.now()+120*864e5);
  const [metric,cal]=await Promise.allSettled([
    fh('stock/metric?metric=all&symbol='+SYMBOL,key),
    fh('calendar/earnings?symbol='+SYMBOL+'&from='+iso(now)+'&to='+iso(later),key)]);
  if(id!==run)return;
  const m=metric.status==='fulfilled'?metric.value.metric||{}:{};
  $('f-eps').textContent=fmt(m.epsTTM);
  $('f-margin').textContent=fmt(m.netProfitMarginTTM,1,'%');
  $('f-growth').textContent=fmt(m.revenueGrowthTTMYoy,1,'%');
  $('s-pe').textContent=fmt(m.peTTM,1);
  $('s-cap').textContent=num(m.marketCapitalization)===null?'n/a':fmt(m.marketCapitalization/1e6,2,' T');
  const dates=cal.status==='fulfilled'?(cal.value.earningsCalendar||[]).map(e=>e.date).sort():[];
  $('f-next').textContent=dates.length?dates[0].split('-').reverse().join('.'):'n/a';
  const failed=[metric,cal].find(r=>r.status==='rejected');
  if(failed)$('status').textContent=failed.reason.message;
}

async function connect(tdKey,fhKey){
  const id=++run;clearTimeout(timer);
  const status=$('status');status.textContent='Connecting…';
  try{
    if(!series)throw new Error('The chart library is not loaded.');
    const history=await td('time_series?symbol='+SYMBOL+'&interval=1day&outputsize=260',tdKey);
    if(id!==run)return;
    bars=history.values.map(v=>({time:v.datetime.slice(0,10),open:+v.open,high:+v.high,low:+v.low,close:+v.close}))
      .sort((a,b)=>a.time.localeCompare(b.time));
    series.setData(bars.map(b=>({...b})));
    series.applyOptions({lastValueVisible:true,priceLineVisible:true});
    chart.applyOptions({rightPriceScale:{visible:true},timeScale:{visible:true}});
    chart.timeScale().setVisibleLogicalRange({from:bars.length-90,to:bars.length+2});
    $('cnote').textContent='Daily candles · Twelve Data';
    store.set('tv_td',tdKey);store.set('tv_fh',fhKey);
    $('keys').hidden=true;$('off').hidden=false;
    status.textContent='Live data connected.';
    await poll(tdKey,id);
    if(fhKey)await fundamentals(fhKey,id);
    else status.textContent='Live prices connected. Add a Finnhub key for financials.';
  }catch(e){
    if(id!==run)return;
    status.textContent=e.message;
  }
}

if(window.TV_LIVE){
  $('live').innerHTML=`<h3>Live data</h3>
    <form id="keys">
      <label>Twelve Data API key<input type="password" id="k-td" autocomplete="off" required></label>
      <label>Finnhub key (optional, financials)<input type="password" id="k-fh" autocomplete="off"></label>
      <button class="btn" type="submit">Connect</button>
    </form>
    <button class="btn quiet" id="off" type="button" hidden>Disconnect and forget keys</button>
    <p class="note" id="status" role="status">Keys are saved only in this browser.</p>`;
  $('keys').addEventListener('submit',e=>{e.preventDefault();connect($('k-td').value.trim(),$('k-fh').value.trim());});
  $('off').onclick=()=>{store.del('tv_td');store.del('tv_fh');location.reload();};
  const saved=store.get('tv_td');
  if(saved){$('k-td').value=saved;$('k-fh').value=store.get('tv_fh');connect(saved,store.get('tv_fh'));}
}
