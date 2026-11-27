// Shared by both pages: navigation, watchlist data, search, header popovers
const PAGES={"Home":"index.html","Charts and Screening":"charts.html"};
const nav=document.getElementById('nav');
const view=document.getElementById('app').dataset.view;
["Home","Charts and Screening","Heatmaps","News","Calendars","Lists","Portfolios","Graphs","Help"].forEach(name=>{
  const href=PAGES[name];
  const el=document.createElement(href?'a':'button');
  el.className='key';el.innerHTML='<i></i><span>'+name+'</span>';
  if(href){
    el.href=href;
    if(href===(view==='charts'?'charts.html':'index.html'))el.setAttribute('aria-current','page');
  }else{
    el.type='button';
    el.onclick=e=>{e.stopPropagation();closePop();pop.textContent=name+' is not built yet.';pop.hidden=false;};
  }
  nav.appendChild(el);
});

// [Name, Symbol, Typ, Kurs, Veränderung %]
const list=[
 ["Nordwind Energy","NWE","Stock",84.20,1.82],["Hafen Logistics","HFL","Stock",41.55,-0.64],
 ["Quantum Forge","QFG","Stock",212.90,3.41],["Global 500 ETF","GL5","ETF",103.12,0.27],
 ["Bytecoin Classic","BYC","Crypto",1874.00,-4.10],["Elbe Robotics","ELB","Stock",67.80,2.05],
 ["Solar Basket ETF","SOL5","ETF",28.34,-1.18],["Lumen Pharma","LMP","Stock",156.40,0.93],
 ["Orbit Systems","ORB","Stock",12.76,-2.37],["Ethra","ETR","Crypto",312.45,5.62]];

const searchKey=(name,sym,type)=>(name+' '+sym+' '+type).toLowerCase();

document.getElementById('search').addEventListener('input',e=>{
  const q=e.target.value.trim().toLowerCase();
  [['#grid .card','empty'],['#watch li','wnote']].forEach(([selector,note])=>{
    const message=document.getElementById(note);
    if(!message)return;
    let n=0;
    document.querySelectorAll(selector).forEach(el=>{el.hidden=!el.dataset.q.includes(q);if(!el.hidden)n++;});
    message.hidden=n>0;
  });
});

const pop=document.getElementById('pop'),rounds=[...document.querySelectorAll('.round')];
function closePop(){pop.hidden=true;rounds.forEach(r=>r.setAttribute('aria-expanded','false'));}
rounds.forEach(r=>r.onclick=e=>{
  e.stopPropagation();const open=r.getAttribute('aria-expanded')==='true';closePop();
  if(!open){pop.textContent=r.dataset.pop;pop.hidden=false;r.setAttribute('aria-expanded','true');}
});
document.addEventListener('click',closePop);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePop();});

