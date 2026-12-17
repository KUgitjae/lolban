import { useCallback, useEffect, useRef, useState } from 'react'
import Reaction from './Reaction'

const games = [
  ['ϟ','반응속도 테스트','초록 신호에 반응하기','5회 평균'],
  ['◎','표적 맞히기','표적을 빠르고 정확하게 클릭','15초 · 명중 수'],
  ['◆','막타 연습','체력이 25 이하일 때 공격','20초 · CS'],
  ['➤','스킬샷 회피','붉은 경로를 벗어나기','12회 · 회피 수']
]

export default function Arcade(){
  const [game,select] = useState(-1)
  return <section className="arcade">
    {game<0 ? <>
      <h1>미니게임</h1>
      <div className="drills">{games.map(([icon,title,desc,rule],i)=>
        <button key={title} onClick={()=>select(i)}>
          <i aria-hidden="true">{icon}</i><small>{rule}</small>
          <b>{title}</b><span>{desc}</span>
        </button>)}</div>
    </> : <>
      <button onClick={()=>select(-1)}>‹ 미니게임 목록</button>
      {game===0 ? <Reaction/> : <Drill mode={game}/>}
    </>}
  </section>
}

const random = (limit:number)=>Math.floor(Math.random()*limit)
function position(){
  return {left:(12+random(77))+'%',top:(12+random(77))+'%'}
}

function Drill({mode}:{mode:number}){
  const [round,start] = useState(0)
  const [result,finish] = useState('')
  const key = 'lolban-drill-'+mode
  const [best,setBest] = useState(()=>{
    try { return Number(localStorage.getItem(key)) || 0 } catch { return 0 }
  })
  const end = useCallback((score:number,text:string)=>{
    finish(text)
    if(score>best){
      setBest(score)
      try { localStorage.setItem(key,String(score)) } catch {}
    }
  },[key,best])
  const Game = [Aim,LastHit,Dodge][mode-1]
  return <section className="drill">
    <div className="reaction-head"><h1>{games[mode][1]}</h1><span>최고 기록　{best}</span></div>
    {!round || result ? <div className="arena intro-drill">
      <b>{result || games[mode][3]}</b>
      <p>{games[mode][2]}</p>
      <button onClick={()=>{finish('');start(round+1)}}>{result?'재도전':'시작'}</button>
    </div> : <Game end={end}/>}
  </section>
}

type Props = {end:(score:number,text:string)=>void}
function useClock(duration:number){
  const [left,setLeft] = useState(duration)
  useEffect(()=>{
    const deadline = performance.now()+duration
    const timer = setInterval(()=>setLeft(Math.max(0,deadline-performance.now())),50)
    return ()=>clearInterval(timer)
  },[duration])
  return left
}

function Aim({end}:Props){
  const left = useClock(15000)
  const [point,move] = useState(position)
  const [hits,hit] = useState(0)
  const [misses,miss] = useState(0)
  const accuracy = Math.round(100*hits/Math.max(1,hits+misses))
  useEffect(()=>{
    if(!left) end(hits,hits+'회 명중 · 정확도 '+accuracy+'%')
  },[left,hits,accuracy,end])
  return <>
    <p>{Math.ceil(left/1000)}초　·　{hits}회 명중　·　정확도 {accuracy}%</p>
    <div className="arena aim" onPointerDown={e=>{
      if(e.button!==0 || !e.isPrimary) return
      if(e.target===e.currentTarget) return miss(n=>n+1)
      hit(n=>n+1)
      move(position())
    }}>
      <span aria-label="표적" className="bull" style={point}/>
    </div>
  </>
}

function LastHit({end}:Props){
  const left = useClock(20000)
  const [health,change] = useState([99,76,50])
  const [cs,add] = useState(0)
  const [cooldown,lock] = useState(false)
  const [feedback,say] = useState('공격력 25 · 공격 간격 0.7초')
  useEffect(()=>{
    const tick = setInterval(()=>change(hp=>hp.map(h=>{
      const next=h-4-random(7)
      return next>0 ? next : 100
    })),300)
    return ()=>clearInterval(tick)
  },[])
  useEffect(()=>{
    if(!cooldown) return
    const timer=setTimeout(()=>lock(false),700)
    return ()=>clearTimeout(timer)
  },[cooldown])
  useEffect(()=>{if(!left) end(cs,cs+' CS')},[left,cs,end])
  return <>
    <p>{Math.ceil(left/1000)}초　·　{cs} CS　·　{feedback}</p>
    <div className="arena creeps">
      {health.map((hp,i)=><button key={i} disabled={cooldown} className={hp<=25?'killable':''}
        onClick={()=>{
          lock(true)
          if(hp<=25){add(n=>n+1);say('막타 성공 +1')}
          else say('너무 일찍 공격했어요')
          change(all=>all.map((h,j)=>j!==i?h:h<=25?100:h-25))
        }}>
        <span><i style={{width:hp+'%'}}/></span>{hp}<b>◆</b>
      </button>)}
    </div>
  </>
}

type Axis = 'x'|'y'
function Dodge({end}:Props){
  const [pos,move] = useState({x:50,y:50})
  const [shot,aim] = useState({axis:'x' as Axis,center:50})
  const [count,advance] = useState(0)
  const [score,add] = useState(0)
  const [flash,show] = useState('')
  const player = useRef(pos)
  useEffect(()=>{
    const timer=setTimeout(()=>{
      if(flash){
        const axis = random(2) ? 'x' : 'y'
        aim({axis,center:player.current[axis]})
        show('')
        return
      }
      const safe=Math.abs(player.current[shot.axis]-shot.center)>12
      const total=score+Number(safe)
      if(count===11) return end(total,total+' / 12 회피')
      add(total)
      advance(count+1)
      show(safe?'회피 성공':'피격')
    },flash?400:1100-count*50)
    return ()=>clearTimeout(timer)
  },[shot,count,flash,player,score,end])
  const vertical=shot.axis==='x'
  return <>
    <p>{count} / 12　·　{score}회 회피　·　{flash || '클릭 또는 터치로 이동'}</p>
    <div className="arena dodge" onContextMenu={e=>e.preventDefault()} onPointerDown={e=>{
      const rect=e.currentTarget.getBoundingClientRect()
      const clamp=(n:number)=>Math.min(96,Math.max(4,n))
      player.current={
        x:clamp(100*(e.clientX-rect.left)/rect.width),
        y:clamp(100*(e.clientY-rect.top)/rect.height)
      }
      move(player.current)
    }}>
      <div className={'beam '+(flash?'blast':'')} style={vertical?
        {left:shot.center-12+'%',width:'24%',height:'100%'}:
        {top:shot.center-12+'%',height:'24%',width:'100%'}}/>
      <span className="orb" style={{left:pos.x+'%',top:pos.y+'%'}}/>
    </div>
  </>
}
