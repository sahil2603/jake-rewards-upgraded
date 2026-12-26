// temporary, read only: prints totals and times, never names
const t=(process.env.STAKE_API_TOKEN||'').trim(), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const split=l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(c);c=''}else c+=ch}o.push(c);return o};
async function get(label,tp,a,b){let rows=[],err='';for(let p=0;p<8;p++){const q=new URLSearchParams({timePeriod:tp,isStakeExclusive:'false',limit:'1000',offset:String(p*1000)});if(a){q.set('startDate',a);q.set('endDate',b)}
 const r=await fetch('https://api.stake.com/affiliate/leaderboard?'+q,{headers:{'x-access-token':t,Accept:'text/csv','User-Agent':'JakeRewards-Leaderboard/1.0 (+https://jakerewards.com)'}});if(!r.ok){err='HTTP '+r.status+' '+(r.headers.get('content-type')||'').slice(0,30);break}
 const L=(await r.text()).trim().split('\n').map(split);const h=L.shift();rows.push(...L.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]]))));if(L.length<1000)break;await sleep(300)}
 const n=(x,k)=>Number(String(x[Object.keys(x).find(z=>z.startsWith(k))]||'').replace(/[$,]/g,''))||0;const s=k=>rows.reduce((z,x)=>z+n(x,k),0).toFixed(2);
 console.log('RESULT',label.padEnd(34),err||`players ${rows.filter(x=>n(x,'total_weighted')>0).length} raw ${s('total_wagered')} weighted ${s('total_weighted')} updated ${rows[0]?.last_updated_at}`);await sleep(500)}
const H=36e5,N=Date.UTC(2026,10,1),D=Date.UTC(2026,11,1);
await get('current','currentMonth');await get('previous','previousMonth');
await get('Nov by UTC','customRange',N,D-1);
await get('Nov by US Eastern','customRange',N+4*H,D+5*H-1);
await get('Nov UTC, cut at noon ET Nov 30','customRange',N,Date.UTC(2026,10,30,17)-1);
await get('Nov UTC, without Nov 30','customRange',N,Date.UTC(2026,10,30)-1);
await get('Dec UTC to now','customRange',D,Date.now());
