export default function Home({go,members,turn}:{go:(i:number)=>void,members:number,turn:number}){
 const cards=[
 ['멤버 관리','Riot ID 저장 및 팀 배정',members+'명 저장','Thresh'],
 ['라인별 챔피언','포지션별 픽 목록과 티어 보기','챔피언 도감','Yasuo'],
 ['반응속도 테스트','초록 신호에 맞춰 클릭하기','미니게임 · 5회','Zeri'],
 ]
 return <div className="home">
 <section className="hero">
 <div className="seal" aria-hidden="true"/>
 <div className="intro"><div className="eyebrow">소환사의 협곡　◆　5 대 5 내전</div>
 <h1>밴픽 전략실</h1>
 <p>상대의 선택을 읽고, 우리 조합에 맞는<br/>다음 한 수를 찾아보세요.</p>
 <button className="launch" onClick={()=>go(0)}>{turn?'밴픽 이어하기':'밴픽 시작'}　❯</button></div>
 </section>
 <div className="destinations">{cards.map(([title,desc,label,id],i)=><button key={title} onClick={()=>go(i+1)} style={{backgroundImage:'linear-gradient(90deg,#06111cf7 12%,#07121ccc 47%,#07121c25),url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/'+id+'_0.jpg)'}}>
 <small>{label}</small><h2>{title}　›</h2><span>{desc}</span></button>)}</div>
 </div>
}
