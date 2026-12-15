# Pickeat 앱

위치와 식사 조건으로 식당을 추천하고, 선택한 식당을 Pick으로 저장하는 Expo 앱입니다.

## 갤럭시 개발 빌드에서 Pick 확인

1. `npm ci`로 의존성을 설치합니다. `.env.example`을 `.env.local`로 복사하고
   `EXPO_PUBLIC_API_BASE_URL=https://api.pickeat.kr/api`를 사용합니다.
2. `npx eas-cli@latest build --platform android --profile development`로
   `expo-location`과 `expo-secure-store`가 포함된 개발 APK를 갤럭시에 설치합니다. 해당 모듈이
   포함된 기존 개발 APK를 사용하는 경우 이 작업에는 새 빌드가 필요하지 않습니다.
   PC와 갤럭시를 같은 Wi-Fi에 연결하고 `npx expo start --dev-client --lan`을 실행합니다.
   터미널의 QR 코드를 스캔하거나 개발 앱에 Metro 주소를 입력합니다.
3. 로그인 후 홈에서 **위치기반 맛집추천 시작**을 누릅니다. **현재 위치 사용**을 눌러
   권한을 허용한 뒤 위치를 확인합니다.
   권한을 거절하거나 현재 위치를 확인할 수 없으면 **장소·주소 검색**에서 Pickeat 탐색에
   등록된 식당 이름·주소·지역으로 검색해 위치를 정합니다. 개발 모드에서는 **좌표 직접 입력**으로
   위도 `37.5764`, 경도 `127.0015`(혜화역)도 사용할 수 있습니다.
   **동행 → 음식 종류 → 1인당 가격대** 순서로 고르고 각 화면에서 **다음**을 누릅니다.
   가격이 중요하지 않다면 **가격대는 상관없어요**를 선택합니다.
4. 추천 카드를 눌러 식당 상세를 엽니다. 주소, 영업시간, 전화번호를 확인하고 **목록으로 돌아가기**로
   기존 추천 목록이 유지되는지 확인합니다. 상세를 다시 열고 **여기로 선택할게요**를 누르면
   운영 계정에 Pick이 기록됩니다. 서버가 저장을 확인하면 **오늘의 Pick 저장 완료!**가 표시됩니다.
   웹과 같은 순서로 완료 화면의 **길안내**에서 네이버지도나 카카오맵을 열고, 시스템 뒤로가기로
   Pickeat에 돌아와 완료 화면이 유지되는지 확인합니다.
5. 완료 화면 상단의 **홈으로 이동**을 누릅니다. 홈의 **최근 pick** 미리보기에서 방금 고른 식당을
   확인하고, **전체보기**를 눌러 **일주일 기준** 목록의 같은 식당과 선택 건수를 확인합니다.
   이미 Pick한 식당이면 카드가 하나로 유지되면서 선택 건수가 늘어납니다. 카드를 눌러 상세를 열고,
   돌아온 뒤 **30일 기준**으로 바꿔 목록을 확인합니다.

자동 검증은 `node --test tests/pickeat-api.test.mjs`로 실행합니다. 고정 응답으로 로그인,
갱신, 추천, 저장, 기간별 최근 Pick 조회를 검증하며 운영 API에 요청하지 않습니다.

## 갤럭시에서 로그인 세션 확인

SecureStore가 포함된 새 개발 APK를 설치하고 위의 Metro 연결 절차를 따릅니다.

1. 잘못된 암호로 로그인해 **이메일과 비밀번호를 확인해주세요.**가 표시되는지 확인합니다.
2. 올바른 정보로 로그인해 홈을 엽니다. Android 설정에서 앱을 강제 종료한 뒤
   다시 열고 필요하면 같은 Metro 서버에 연결합니다. 로그인 입력 없이 홈으로 이동하는지
   확인합니다. 유효한 갱신 토큰은 SecureStore에 저장되며, 재실행하면 서버에서 새 토큰을 발급받습니다.
3. 만료 확인은 별도 테스트 계정으로 로그인한 뒤 웹에서 비밀번호를 재설정해 갱신 토큰을
   폐기하는 방식으로 실행할 수 있습니다. 앱을 강제 종료 후 다시 열어 만료 안내와 로그인 화면을 확인합니다.
4. 다시 로그인하고 홈 하단에서 **로그아웃**을 선택합니다. 앱을 강제 종료하고 다시 열어도
   로그인 화면이 표시되는지 확인합니다. 오프라인 로그아웃은 기기의 토큰을 삭제하며, 서버 폐기는 연결이 필요합니다.

회원가입과 비밀번호 찾기는 브라우저에서 Pickeat 웹을 엽니다. Google과 Apple 로그인 버튼은
웹과 동일하게 준비 중 안내를 표시합니다. Expo 웹에서는 앱이 열린 동안 세션을 메모리에서 유지합니다.

API 계약은 웹의 `src/api/`와 백엔드의
[회원](https://github.com/INU-pickeat/pickeat-backend/blob/main/docs/domains/member.md),
[추천](https://github.com/INU-pickeat/pickeat-backend/blob/main/docs/domains/recommendation.md),
[Pick](https://github.com/INU-pickeat/pickeat-backend/blob/main/docs/domains/pick.md) 문서와 구현을 기준으로 합니다.
추천 반경은 서버 기본값을 사용합니다. 백엔드에 추가된 선택 필드 `parkingRequired`는
웹과 동일하게 생략합니다. Notion 원본 명세와 운영 배포 버전은 직접 대조하지 못했습니다.

웹 위치 검색은 브라우저용 Google Maps JavaScript Geocoder와
`VITE_GOOGLE_MAP_API_KEY`를 사용합니다. 앱은 기존 `GET /v1/discovery-spots`에서
검색 후보를 찾고, 선택한 식당의 좌표만 `GET /v1/restaurants/{restaurantId}`에서 조회합니다.
탐색에 등록되지 않은 일반 주소·장소까지 검색하려면 앱용 Places SDK 설정 또는 인증된
백엔드 검색 API가 필요합니다. Android의 Expo Geocoder는 현재 위치 권한이 있어야 동작합니다.

## 웹에서 실행

의존성과 API 주소를 위와 같이 설정한 뒤 `npm run web`을 실행합니다.
Expo Router의 루트 경로 `/`에서 Pickeat 로그인이 열립니다.
