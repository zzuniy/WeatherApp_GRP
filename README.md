# Next Weather

다음 날씨 변화를 토끼가 알려주는 작은 데스크톱 위젯이에요. (Mac, Windows)

## 설치

[Releases](../../releases)에서 받아요.

- **Mac**: `.dmg`를 열고 Next Weather를 Applications로 옮긴 뒤 열어요. 처음에는 Mac이 막아요. **시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기**를 한 번 눌러 주세요. Apple 개발자 등록이 없는 앱이라 나오는 안내예요.
- **Windows**: `Setup.exe`를 열어요. "Windows의 PC 보호"가 나오면 **추가 정보 → 실행**을 눌러 주세요.

## 사용법

- 토끼 클릭: 토끼 + 날씨 → 토끼만 → 날씨 화면
- 토끼 드래그: 위치 옮기기
- 토끼 오른쪽 클릭, 또는 메뉴 막대(Mac)·작업 표시줄(Windows) 아이콘: 보기 바꾸기, 새로 고침, 종료

## 웹사이트

`docs/`가 다운로드·사용법 페이지예요 (한국어·영어). 받기 버튼은 최신 Release의 파일로 연결돼서, 저장소가 Public이어야 누구나 받을 수 있어요. 위젯 화면을 바꾸면 `npm run site`로 페이지 속 토끼도 맞춰 주세요.

## 개발

Node.js 22가 필요해요.

```
npm install
npm start      # 실행
npm test       # 화면 확인 (test/shots에 스크린샷 저장)
npm run mac    # Mac에서 .dmg 만들기
npm run win    # Windows 설치 파일 만들기
```

- `src/index.html`: 위젯 화면
- `src/main.js`, `src/preload.js`: 창, 메뉴, 날씨 요청
- `v1.0.1` 같은 태그를 올리면 GitHub가 두 설치 파일을 만들어 Releases에 올려요.

날씨 데이터: [Open-Meteo](https://open-meteo.com) (KNMI), [Buienradar](https://www.buienradar.nl)
