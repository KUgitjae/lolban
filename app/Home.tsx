export default function Home({go,members,turn,games}:{go:(i:number)=>void,members:number,turn:number,games:number}){
 const cards=[
 ['멤버 관리','Riot ID 저장 및 팀 배정',members+'명 저장','Thresh'],
 ['맞라이너 분석','두 Riot ID 비교와 연습 추천','최근 솔로랭크','Yasuo'],
 ['내전 기록','지난 밴픽과 승패 돌아보기',games+'경기','Azir']]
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
