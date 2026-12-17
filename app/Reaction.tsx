import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

type Stage = 'idle' | 'wait' | 'go' | 'early' | 'paused' | 'hit' | 'done'
const storageKey = 'lolban-reaction-best'
const rounds = 5

export default function Reaction() {
  const [stage,setStage] = useState<Stage>('idle')
  const [times,setTimes] = useState<number[]>([])
  const [best,setBest] = useState(0)
  const start = useRef(0)
  const pad = useRef<HTMLButtonElement>(null)
  const average = times.length ? Math.round(times.reduce((a,b)=>a+b,0)/times.length) : 0

  useEffect(()=>{
    try { setBest(Number(localStorage.getItem(storageKey)) || 0) } catch {}
    pad.current?.focus()
    function pause() {
      setStage(s=>s==='wait'||s==='go' ? 'paused' : s)
    }
    window.addEventListener('blur',pause)
    document.addEventListener('visibilitychange',pause)
    return ()=>{
      window.removeEventListener('blur',pause)
      document.removeEventListener('visibilitychange',pause)
    }
  },[])

  useEffect(()=>{
    if (stage!=='wait') return
    let frame = 0
    const timer = window.setTimeout(()=>{
      frame = requestAnimationFrame(()=>{
        flushSync(()=>setStage('go'))
        start.current = performance.now()
      })
    },1500+Math.random()*3000)
    return ()=>{ clearTimeout(timer); cancelAnimationFrame(frame) }
  },[stage])

  function press(time:number) {
    if (stage==='wait' || (stage==='go' && time<=start.current)) return setStage('early')
    if (stage!=='go') {
      if (stage==='done') setTimes([])
      return setStage('wait')
    }
    const next = [...times,Math.max(1,Math.round(time-start.current))]
    setTimes(next)
    if (next.length<rounds) return setStage('hit')
    const result = Math.round(next.reduce((a,b)=>a+b,0)/rounds)
    if (!best || result<best) {
      setBest(result)
      try { localStorage.setItem(storageKey,String(result)) } catch {}
    }
    setStage('done')
  }
  const [title,hint] = {
    idle:['눌러서 시작','초록색으로 바뀌는 순간 누르세요'],
    wait:['준비…','초록 신호를 기다리세요'],
    go:['지금!','클릭 · 터치 · 스페이스'],
    early:['너무 빨라요!','눌러서 같은 라운드 재시도'],
    paused:['잠시 멈춤','눌러서 같은 라운드 재시도'],
    hit:[times.at(-1)+' ms','눌러서 다음 라운드'],
    done:['평균 '+average+' ms','최단 '+Math.min(...times)+' ms · 눌러서 재도전']
  }[stage]
  return <section className="reaction">
    <div className="reaction-head"><h1>반응속도 테스트</h1><span>최고 평균　{best ? best+' ms' : '—'}</span></div>
    <button className={'signal '+stage} ref={pad}
      onPointerDown={e=>{ if(e.isPrimary && e.button===0) press(e.timeStamp) }}
      onClick={e=>{ if(e.detail===0) press(e.timeStamp) }}
      onKeyDown={e=>{
        if(e.key===' ' || e.key==='Enter') {
          e.preventDefault()
          if (!e.repeat) press(e.timeStamp)
        }
      }}>
      <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="currentColor">
        <circle cx="50" cy="50" r="47" strokeDasharray="3 5"/>
        <circle cx="50" cy="50" r="39" opacity=".55"/>
        <path fill="currentColor" d="M57 18 29 55h17l-5 27 30-40H53z"/>
      </svg>
      <span aria-live="polite">{title}</span><small>{hint}</small>
    </button>
    <ol>{Array.from({length:rounds},(_,i)=><li key={i} aria-current={i===times.length?'step':undefined}>
      {i+1}회<b>{times[i] ? times[i]+' ms' : '—'}</b>
    </li>)}</ol>
  </section>
}
