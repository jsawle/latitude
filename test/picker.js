// Question picker 1.1 and scoring 1.2
import rows from './cities.js?v=1.3'
export const cities=rows.map(([name,country,lat,lon,fact,pop,person,bio])=>({name,country,lat,lon,fact,pop,person,bio}))
// Minutes between sunrise and sunset on 25 December, from latitude alone (sun 23.4° south, usual allowance for refraction)
export function xmasDaylight(lat){
  const R=Math.PI/180,d=-23.4*R,c=(Math.sin(-.833*R)-Math.sin(lat*R)*Math.sin(d))/(Math.cos(lat*R)*Math.cos(d))
  return Math.round(Math.acos(Math.min(1,Math.max(-1,c)))/Math.PI*1440)
}
const by=new Map(cities.map(c=>[c.name,c]))
// Pairs people tend to get wrong. Pairs marked * put a mild European city against a colder-feeling one.
const TWISTERS=[`Rome|New York*
Venice|Toronto*
Paris|Montreal*
London|Vancouver
London|Montreal*
Barcelona|New York*
Istanbul|Beijing
Dublin|Warsaw*
Manchester|Berlin*
Belfast|Warsaw*
Lisbon|Seoul*
Athens|Tokyo
San Francisco|Tokyo
Paris|Seattle
Budapest|Ottawa
Kyoto|Los Angeles
Delhi|Miami
Dubai|Havana
Hong Kong|Havana
Edinburgh|Berlin*
Amsterdam|Prague
Vienna|Seattle
Madrid|Seoul*
Bogotá|Accra
Dakar|Bangkok
Oslo|Stockholm`,`Buenos Aires|Cape Town
Buenos Aires|Sydney
Montevideo|Cape Town
Santiago|Perth
Auckland|Cape Town
Melbourne|Auckland
Christchurch|Hobart
Hobart|Wellington
Queenstown|Hobart
Perth|Durban
Alice Springs|Rio de Janeiro
Brisbane|Johannesburg
São Paulo|Windhoek
Nairobi|Quito
Dar es Salaam|Jakarta
Adelaide|Gqeberha
Mendoza|Perth
Canberra|Santiago`].map(t=>t.split('\n').map(l=>{const mild=l.endsWith('*'),[a,b]=l.replace('*','').split('|').map(n=>by.get(n));return {a,b,mild,twist:true}}))
const gap=(a,b)=>Math.abs(Math.abs(a.lat)-Math.abs(b.lat))
const apart=(a,b)=>Math.abs(((a.lon-b.lon)%360+540)%360-180)
export const winner=(a,b)=>Math.abs(b.lat)>Math.abs(a.lat)?1:0
const id=(a,b)=>[a.name,b.name].sort().join('|')
export const ROUNDS=[{name:'Go north',q:'Which is further north?',end:'further north'},{name:'Go south',q:'Which is further south?',end:'further south'},{name:'Mirror Earth',q:'Which is farther from the equator?',end:'farther from the equator'}]
let seen=[];try{seen=JSON.parse(localStorage.getItem('latitude3d.seen'))||[]}catch{}
if(!Array.isArray(seen))seen=[]
// laps = questions each player gets in a round. Everyone gets the same kind of question in a lap.
export function plan(players,laps){
  const deck=[]
  ROUNDS.forEach((_,r)=>{
    const used=new Set(),pool=[]
    for(let i=0;i<cities.length;i++)for(let j=0;j<i;j++){
      const a=cities[i],b=cities[j],kind=a.lat*b.lat<0?2:a.lat>0?0:1
      if(kind===r&&gap(a,b)>=.8&&apart(a,b)<(r===2?80:115)&&apart(a,b)>12)pool.push({a,b})
    }
    for(let l=0;l<laps;l++){
      const tricky=(l+r)%2===1||(laps>2&&l===laps-1)
      for(let p=0;p<players;p++){
        const choose=(list,want)=>{let best=null,score=1/0
          for(const q of list){if(used.has(q.a)||used.has(q.b))continue
            const s=(want?Math.abs(gap(q.a,q.b)-want):0)+Math.random()*4+(seen.includes(id(q.a,q.b))?25:0)
            if(s<score){score=s;best=q}}
          return best}
        const q=(tricky&&r<2&&choose(TWISTERS[r]))||choose(pool,tricky?2:9)||pool[Math.floor(Math.random()*pool.length)]
        used.add(q.a);used.add(q.b);seen.unshift(id(q.a,q.b))
        deck.push({...q,...(Math.random()<.5?{a:q.b,b:q.a}:{}),round:r,player:p,tricky})
      }
    }
  })
  seen=seen.slice(0,90);try{localStorage.setItem('latitude3d.seen',JSON.stringify(seen))}catch{}
  return deck
}
// Stakes reward knowing how sure you are: on average "Certain" beats "Fairly sure" only if you are right more than 2 times in 3.
export const STAKES=[{name:'Just a guess',win:10,lose:0},{name:'Fairly sure',win:20,lose:10},{name:'Certain!',win:30,lose:30}]
export const START=100
// Other cities close to the same line, favouring those far away around the world
export const neighbours=(c,not)=>cities.filter(x=>x!==c&&x!==not&&Math.abs(x.lat-c.lat)<=1).sort((x,y)=>apart(y,c)-apart(x,c)).slice(0,3)
export {TWISTERS}
