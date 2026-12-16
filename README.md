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

## 밴픽 티어 자동 갱신

GitHub 저장소의 Settings → Secrets and variables → Actions에 RIOT_API_KEY를 등록하고 Actions → KR ranked meta → Run workflow로 첫 수집을 실행합니다. 매일 한국 시간 03시 17분에도 실행됩니다. 지속 운영에는 유효한 Riot 키와 Actions의 main 쓰기 권한이 필요합니다. 개발 키는 만료 시 갱신하세요. 집계 결과 public/stats.json만 커밋하며 배포 환경에는 해당 커밋이 반영되어야 합니다.

KR 다이아 I부터 챌린저까지 티어별 최대 15명의 최근 솔로 랭크에서 중복과 10분 미만 경기를 제외합니다. 현 패치 600경기가 목표이며 300경기 미만이면 기존 파일을 보존합니다. 로컬에서는 npm run collect -- DIAMOND,MASTER,GRANDMASTER,CHALLENGER 15 0 1 600 으로 실행합니다.

현 패치 단독 집계, 수집 후 48시간 미만, 전체 300경기 이상, 챔피언별 해당 라인 30픽 이상일 때 자체 등급을 부여합니다. 보정 승률·픽률·밴율 지표의 비중은 픽 55/35/10, 밴 35/25/40입니다. 조합과 상성에 따라 최종 추천 순위가 달라집니다. 티어는 자체 집계한 KR 랭크 기준입니다.

## 진영과 개인화 추천

블루가 항상 먼저 시작합니다. 우리 팀은 왼쪽에 고정되고 진영 전환 시 양 팀의 멤버와 라인이 유지됩니다. 이미 진행된 밴픽은 기존 색상에 남습니다.

밴픽에 배정한 Riot ID의 프로필과 최근 솔로 랭크 최대 5경기를 순차 조회합니다. 서버에서 RIOT_API_KEY와 ENABLE_SCOUT=true가 필요합니다. 공개 운영 시 요청 제한과 접근 제어를 별도 구성하세요. 멤버 데이터가 도착할 때마다 추천을 다시 계산하며 실패한 정보는 중립 처리합니다.

- 배정 라인에서 쓸 수 있는 숙련도 상위 5개 챔피언에 누적 점수의 로그값과 숙련도 레벨을 반영합니다. 최근 같은 라인에서 플레이한 챔피언에는 횟수와 5승 5패를 더해 보정한 승률을 반영합니다.
- 같은 라인의 양쪽 솔로 랭크가 확인되면 티어 차이에 따라 최대 3점까지 조정합니다. 상대가 높을 때 아군의 익숙한 픽과 상대 주력 밴에 가점을 줍니다. 아직 나오지 않은 맞라인 후보의 상성을 계산할 때 주력 챔피언의 픽 빈도 가중치를 숙련도·티어·최근 기록에 따라 높입니다.
- 저격 밴은 상대의 미확정 라인에서 숙련도 내부 등급 4/5 이상 또는 최근 동일 라인 점수 4 이상인 후보를 우선합니다. 아군의 남은 라인에서도 주력이면 저격 대상에서 제외합니다. 저격 후보가 있으면 일반 밴은 59점 이하, 저격 밴은 60점 이상으로 구분합니다. 저격 후보 간에는 숙련도, 솔로 랭크, 최근 경기와 조합을 비교합니다. 티어만으로 주력을 추정하지 않습니다.
- 픽은 상대가 아직 확보하지 않은 라인에서 주력 챔피언을 선점할 수 있으면 가점을 줍니다. 우리 팀에도 플레이 근거가 있으면 더 크게 반영합니다. 화면의 흐름 해설은 현재 순서와 추천 결과에 따라 달라지고 점수에는 영향을 주지 않습니다.
- 통계가 있는 경우 패치 티어, 라인 상성, 동반 픽, 프로 경기 자료를 함께 씁니다. ★는 해당 라인에 배정한 멤버의 숙련도 또는 최근 경기 근거가 있는 후보입니다. 추천 점수는 경험적 가중치이며 실제 내전 승률을 예측하도록 학습하거나 검증한 값이 아닙니다.
