import { roles } from '../lib/config'
import { order, type Draft } from '../lib/draft'
import type { recommend } from '../lib/engine'

type Props = {
  draft: Draft
  best?: ReturnType<typeof recommend>[number]
  name: (id:string) => string
  ours: number[]
  theirs: number[]
}

export default function DraftRead({draft, best, name, ours, theirs}: Props) {
  const seq = order(draft)
  const index = draft.history.length
  const turn = seq[index]
  if (!turn) return null
  const mine = turn.toUpperCase() === draft.side
  const ban = turn === turn.toLowerCase()
  const last = draft.history[index-1]
  const target = best?.target
  const enemyLanes = mine === ban
  const remaining = (enemyLanes ? theirs : ours).map(r => roles[r]).join('·')
  const doublePick = !ban && seq[index+1] === turn
  const label = (s:string) => (s.toUpperCase() === draft.side ? '우리 ' : '상대 ') + (s === s.toLowerCase() ? '밴' : '픽')
  const next = seq.slice(index+1,index+3).split('').map(label).join(' → ')
  const line = !mine ? (ban ? '주챔 잘리면? 플랜 B 대기.' : doublePick ? '상대 연속 픽. 듀오 조합 나오는지 체크.' : '상대 픽 보고 맞라인부터 체크.')
    : target ? (ban ? '주챔은 밴창에서 쉬는 걸로.' : '상대 모스트? 우리가 먼저 가져감.')
    : ban ? (theirs.length <= 2 ? '남은 라인 챔프 폭부터 줄이자.' : '저격 각 없으면 조합부터 끊자.')
    : ours.length === 1 ? '막픽 각 나왔다.' : doublePick ? '연속 픽 찬스. 세트로 가져가자.' : '조합 빈칸부터 채우자.'
  return <section className={'draft-read' + (target ? ' targeted' : '')} aria-label="밴픽 흐름">
    <div className="read-head"><b>{target ? (ban ? '◎ 저격 밴' : '◇ 선점 기회') : '밴픽 흐름'}</b>
      <span>{line}</span></div>
    {best && target && <div className="read-target">
      <b>{roles[best.r]} · {target.name}</b> {target.tier && <em>{target.tier}</em>}
      <span>{name(best.id)} · {target.evidence}</span>
    </div>}
    <div className="read-path">
      {last && <span>직전 {label(seq[index-1])} · {name(last.id)}</span>}
      <span>{enemyLanes ? '상대' : '우리'} 남은 라인 추정 · {remaining || '없음'}</span>
      <span>다음 · {next || '완료'}</span>
    </div>
  </section>
}
