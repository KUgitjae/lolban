# LOL BAN
Node 22.18 이상, Windows PowerShell에서 프로젝트 폴더를 열고 실행합니다.

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd run dev
```
http://localhost:3000 에서 멤버 관리 → Riot ID(게임 이름#태그) 저장 → 밴픽에서 팀별 라인에 멤버 배정 순으로 사용합니다.
클릭하면 즉시 입력됩니다. 픽한 챔피언의 포지션을 확정하면 상성 계산에 반영됩니다. 팀과 기록은 이 브라우저에만 저장됩니다.

## Riot 키와 KR 통계
https://developer.riotgames.com/ 에서 로그인하고 Development API Key를 발급합니다.
.env.example을 .env.local로 복사한 뒤 메모장으로 .env.local을 열어 RIOT_API_KEY= 뒤에 키를 붙입니다.
맞라이너 분석을 로컬에서 쓸 때만 ENABLE_SCOUT=true 로 변경하고 개발 서버를 재시작합니다.
서버가 본인과 상대의 ID를 Riot으로 보내고 최근 솔로랭크 각 10경기에서 선택한 라인을 비교합니다.
서버 메모리 한도는 여러 인스턴스 간 공유되지 않으므로 공개 배포에서는 비활성화하세요.
개발 키 만료 시 갱신합니다. NEXT_PUBLIC_ 접두사는 사용하지 않습니다.

```powershell
npm.cmd run collect -- EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER 50 0.35 1
```
인수는 티어 목록, 티어당 기준 유저 수, 이전 패치 비중, 일반 티어 페이지입니다.
일반 티어는 I 디비전 기준 유저로 샘플링합니다. 경기 당시 전원의 티어를 보장하지 않습니다.
같은 명령으로 재개합니다. .cache의 일별 ID 목록과 경기별 파일을 재사용합니다. 다른 인수로 실행하면 출력 통계가 교체됩니다.
소규모 표본은 추천이 적거나 없을 수 있습니다. 집계 후 페이지를 새로고침하세요.

## 프로 경기
사용 권한이 있는 기록만 .cache/pro.json에 입력합니다. 한 경기당 고유 출처 URL, ISO 날짜, 패치, 리그, 팀별 탑/정글/미드/원딜/서폿 순서 영문 Data Dragon ID와 밴 목록을 사용합니다.
```json
[{"date":"YYYY-MM-DD","patch":"16.1","url":"https://example.org/game/1","league":"LCK","teams":[["Gnar","LeeSin","Ahri","Jinx","Thresh"],["Ornn","Vi","Azir","Ashe","Braum"]],"bans":["Yasuo"]}]
```
npm.cmd run pro 로 집계합니다. 실행일 기준 45일 이내만 포함합니다. 예시 데이터는 실제 경기가 아닙니다.
추천 점수는 승률이 아닙니다. 픽 추정치는 기본 승률과 상성 및 조합 보정치이며 내전 검증 전입니다.

## GitHub와 Vercel
GitHub에서 README 없이 빈 비공개 저장소 lolban을 만들고 실행합니다.
```powershell
git add .
git status --short
```
.env.local과 .cache가 없는지 확인한 뒤 아래 YOUR_ID를 본인 계정으로 바꿔 실행합니다.
```powershell
git commit -m "Initial draft tool"
git remote add origin https://github.com/YOUR_ID/lolban.git
git push -u origin main
```
Vercel에서 Add New → Project → lolban → Import → Deploy 합니다. 통계 JSON만 쓸 경우 키를 배포하지 않습니다.
비공개 저장소도 배포 URL은 공개될 수 있습니다. 접근 보호를 확인하고 공개 운영 전 Riot 제품 등록과 정책을 확인하세요.
