// Question picker 1.4 and scoring 1.2
import rows from './cities.js?v=1.22'
import {cityText} from './lang.js?v=1.22'
export const cities=rows.map(([name,country,lat,lon,fact,pop,person,bio])=>{const id=name;if(cityText)[name,country,fact,person,bio]=cityText[id];return {id,name,country,lat,lon,fact,pop,person,bio}}) // id is always the English name
// Minutes between sunrise and sunset on 25 December, from latitude alone (sun 23.4° south, usual allowance for refraction)
export function xmasDaylight(lat){
  const R=Math.PI/180,d=-23.4*R,c=(Math.sin(-.833*R)-Math.sin(lat*R)*Math.sin(d))/(Math.cos(lat*R)*Math.cos(d))
  return Math.round(Math.acos(Math.min(1,Math.max(-1,c)))/Math.PI*1440)
}
const by=new Map(cities.map(c=>[c.id,c]))
// Pairs people tend to get wrong. The surprise is the point, not a photo finish, so all are at least 1.5 degrees (about 170 km) apart. Pairs marked * put a mild European city against a colder-feeling one.
const TWISTERS=[`London|Montreal*
London|Vancouver
London|Seattle
Paris|Montreal*
Paris|Ottawa*
Vienna|Montreal*
Budapest|Ottawa*
Budapest|Toronto*
Venice|Toronto*
Venice|Boston*
Odesa|Toronto*
Kyiv|Montreal*
Manchester|Kyiv*
Edinburgh|Warsaw*
Edinburgh|Berlin*
Belfast|Berlin*
Glasgow|Warsaw*
Amsterdam|Prague*
Reykjavík|Helsinki
Stockholm|Edinburgh
Toronto|Barcelona
Rome|Beijing*
Rome|Seoul*
Madrid|Seoul*
Lisbon|Tokyo*
Athens|Tokyo*
Istanbul|Tokyo
Istanbul|Seoul
San Francisco|Tokyo
Los Angeles|Cairo
Cairo|Miami
Delhi|Miami
Dubai|Havana
Hong Kong|Mumbai
Hanoi|Mexico City
Lagos|Singapore
Accra|Singapore`,`Santiago|Perth
Auckland|Cape Town
Auckland|Buenos Aires
Auckland|Sydney
Melbourne|Cape Town
Melbourne|Buenos Aires
Hobart|Wellington
Queenstown|Hobart
Dunedin|Hobart
Cape Town|Perth
Sydney|Perth
Buenos Aires|Perth
Montevideo|Perth
Gqeberha|Perth
Mendoza|Durban
Perth|Durban
Canberra|Santiago
Durban|Brisbane
Bloemfontein|Brisbane
Gold Coast|Johannesburg
Brisbane|São Paulo
Johannesburg|São Paulo
Johannesburg|Rio de Janeiro
Maputo|Rio de Janeiro
Asunción|Rio de Janeiro
Darwin|Port Moresby
Lusaka|Darwin
La Paz|Lima
Luanda|Kinshasa
Port Louis|Suva`].map(t=>t.split('\n').map(l=>{const mild=l.endsWith('*'),[a,b]=l.replace('*','').split('|').map(n=>by.get(n));return {a,b,mild,twist:true}}))
const gap=(a,b)=>Math.abs(Math.abs(a.lat)-Math.abs(b.lat))
const apart=(a,b)=>Math.abs(((a.lon-b.lon)%360+540)%360-180)
export const winner=(a,b)=>Math.abs(b.lat)>Math.abs(a.lat)?1:0
const id=(a,b)=>[a.id,b.id].sort().join('|')
const ROUNDS=3 // north, south, both hemispheres
const KEEP=300
let seen=[];try{seen=JSON.parse(localStorage.getItem('latitude3d.seen'))||[]}catch{}
if(!Array.isArray(seen))seen=[]
// laps = questions each player gets in a round. Everyone gets the same kind of question in a lap.
export function plan(players,laps){
  const deck=[]
  for(let r=0;r<ROUNDS;r++){
    const used=new Set(),pool=[]
    for(let i=0;i<cities.length;i++)for(let j=0;j<i;j++){
      const a=cities[i],b=cities[j],kind=a.lat*b.lat<0?2:a.lat>0?0:1
      if(kind===r&&gap(a,b)>=1.5&&apart(a,b)<(r===2?80:115)&&apart(a,b)>12)pool.push({a,b})
    }
    for(let l=0;l<laps;l++){
      // About a quarter to a third are tricky. The rest vary between comfortable and easy.
      const tricky=laps===1?r===1:laps===2?l===1&&r>0:l%4===3,easy=[6,9,14][Math.floor(Math.random()*3)]
      for(let p=0;p<players;p++){
        const choose=(list,want)=>{let best=null,score=1/0
          for(const q of list){if(used.has(q.a)||used.has(q.b))continue
            const s=(want?Math.abs(gap(q.a,q.b)-want):0)+Math.random()*4+(at=>at<0?0:30-20*at/KEEP)(seen.indexOf(id(q.a,q.b))) // longest unseen first
            if(s<score){score=s;best=q}}
          return best}
        const q=(tricky&&r<2&&choose(TWISTERS[r]))||choose(pool,tricky?3:easy)||pool[Math.floor(Math.random()*pool.length)]
        used.add(q.a);used.add(q.b);seen.unshift(id(q.a,q.b))
        deck.push({...q,...(Math.random()<.5?{a:q.b,b:q.a}:{}),round:r,player:p,tricky})
      }
    }
  }
  seen=[...new Set(seen)].slice(0,KEEP);try{localStorage.setItem('latitude3d.seen',JSON.stringify(seen))}catch{}
  return deck
}
// Stakes reward knowing how sure you are: on average "Certain" beats "Fairly sure" only if you are right more than 2 times in 3.
export const STAKES=[{win:10,lose:0},{win:20,lose:10},{win:30,lose:30}]
export const START=100
// Other cities close to the same line, favouring those far away around the world
export const neighbours=(c,not)=>cities.filter(x=>x!==c&&x!==not&&Math.abs(x.lat-c.lat)<=1).sort((x,y)=>apart(y,c)-apart(x,c)).slice(0,3)
export {TWISTERS}
