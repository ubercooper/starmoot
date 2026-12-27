require('./data.js');require('./engine.js');require('./ai.js');
const H=globalThis.H,E=H.engine;const sp=Object.keys(H.data.SPECIES);
const N=+process.argv[2]||10,T=+process.argv[3]||220,verbose=process.argv[4];
const wins={},plays={};const ends=[];
const O=+process.env.OFFSET||0;for(let i=O;i<O+N;i++){
 const G=E.newGame({seed:1000+i*77,species:sp[i%sp.length],size:process.env.SIZE||'small',rivals:H.data.GALAXIES[process.env.SIZE||'small'].usual,difficulty:'normal',sim:true});
 const t0=Date.now();
 while(!G.over&&G.turn<T){E.endTurn(G);
  for(const s of G.stars)for(const k of['pop','fac','waste','bases','yard'])if(s[k]!=null&&!(s[k]>=0))throw Error(G.turn+' bad '+k+' '+s.name+' '+s[k]);
  for(const s of G.stars)if(s.owner>=0){const q=s.sl.reduce((a,b)=>a+b,0);if(q!==100||s.sl.some(x=>x<0))throw Error('sliders '+s.sl)}
  for(const e of G.empires)if(!isFinite(e.treasury))throw Error('treasury');
  if(verbose&&G.turn%20==0)console.log(G.turn,G.empires.map(e=>`${e.sp.slice(0,5)} c${G.stars.filter(s=>s.owner==e.id).length} p${E.popOf(G,e.id)|0} pp${E.gross0(G,e.id)|0} rp${e.rp|0} t${Object.keys(e.known).length} m${H.ai.military(G,e.id)|0}`).join(' | '),'wars',Object.values(G.pacts).filter(p=>p.t=='war').length);
 }
 G.empires.forEach(e=>plays[e.sp]=(plays[e.sp]||0)+1);
 const w=G.over?G.empires[G.over.winner].sp:null; if(w)wins[w]=(wins[w]||0)+1;
 ends.push(G.turn);
 console.log(i,G.turn,G.over&&G.over.how,w,'alive',G.empires.filter(e=>e.alive).length,'warden',G.stars.some(s=>s.guarded),(Date.now()-t0)+'ms','KB',(JSON.stringify(G).length/1024|0));
}
console.log(wins,plays);
