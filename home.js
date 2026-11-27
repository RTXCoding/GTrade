// Home page: watchlist cards
function candles(seed,trend){
  const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  let p=0;const c=[];
  for(let i=0;i<18;i++){const o=p;p=o+(rnd()-.5)*10+trend*.5;c.push([o,p,Math.max(o,p)+rnd()*4,Math.min(o,p)-rnd()*4]);}
  const max=Math.max(...c.map(x=>x[2])),min=Math.min(...c.map(x=>x[3]));
  const y=v=>(10+(max-v)/(max-min)*90).toFixed(1);
  let s='<svg viewBox="0 0 200 110" aria-hidden="true">';
  [28,55,82].forEach(g=>s+=`<line x1="0" x2="200" y1="${g}" y2="${g}" stroke="currentColor" stroke-opacity=".08"/>`);
  c.forEach(([o,cl,h,l],i)=>{
    const x=12+i*10.3,col=cl>=o?'var(--up)':'var(--down)';
    s+=`<line x1="${x}" x2="${x}" y1="${y(h)}" y2="${y(l)}" stroke="${col}"/><rect x="${x-3}" width="6" y="${y(Math.max(o,cl))}" height="${Math.max(1.5,Math.abs(y(o)-y(cl)))}" fill="${col}"/>`;
  });
  return s+'</svg>';
}

const grid=document.getElementById('grid');
list.forEach(([name,sym,type,price,chg],i)=>{
  const b=document.createElement('button');
  b.className='card';b.setAttribute('aria-pressed','false');
  b.dataset.q=searchKey(name,sym,type);
  b.innerHTML=`<span class="screen">${candles(1009+i*7919,chg)}</span><span class="name">${name}</span><span class="sym">${sym} · ${type}</span>
  <span class="quote"><span>€${price.toLocaleString('en-US',{minimumFractionDigits:2})}</span><span class="${chg>=0?'up':'dn'}">${chg>=0?'▲ +':'▼ −'}${Math.abs(chg).toFixed(2)}%</span></span>`;
  b.onclick=()=>b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
  grid.appendChild(b);
});
