# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## 갤럭시 개발 빌드에서 Pick 확인

1. `npm ci`로 의존성을 설치합니다. `.env.example`을 `.env.local`로 복사하고
   `EXPO_PUBLIC_API_BASE_URL=https://api.pickeat.kr/api`를 사용합니다.
2. [기존 Android 개발 APK](https://expo.dev/accounts/inu-pickeat/projects/pickeat-app/builds/fb0553e0-8583-4bc7-b822-7d87b4fa4baf)를 갤럭시에 설치합니다.
   PC와 갤럭시를 같은 Wi-Fi에 연결하고 `npx expo start --dev-client --lan`을 실행합니다.
   터미널의 QR 코드를 스캔하거나 개발 앱에 Metro 주소를 입력합니다.
3. 홈에서 기존 Pickeat 이메일과 비밀번호로 직접 로그인합니다. 예를 들어 위도
   `37.5764`, 경도 `127.0015`(혜화역)를 입력하고 음식 종류와 동행을 선택한 뒤
   **추천받기**를 누릅니다. 결과가 없으면 조건을 바꾸거나 다시 추천받습니다.
4. 추천 카드 한 곳에서 **Pick 저장**을 누릅니다. 요청 중 버튼이 잠기며 서버가 선택을
   확인하면 식당 이름과 Pick 번호가 표시됩니다. 이 단계에서 운영 계정에 Pick이 기록됩니다.

자동 검증은 `node --test tests/pickeat-api.test.mjs`로 실행합니다. 고정 응답으로 로그인,
갱신, 추천, 저장을 검증하며 운영 API에 요청하지 않습니다. 세션 토큰은 앱 메모리에 보관하며
앱을 완전히 종료하거나 다시 로드하면 다시 로그인해야 합니다.

API 계약은 웹의 `src/api/`와 백엔드의
[회원](https://github.com/INU-pickeat/pickeat-backend/blob/main/docs/domains/member.md),
[추천](https://github.com/INU-pickeat/pickeat-backend/blob/main/docs/domains/recommendation.md),
[Pick](https://github.com/INU-pickeat/pickeat-backend/blob/main/docs/domains/pick.md) 문서와 구현을 기준으로 합니다.
추천 반경은 서버 기본값을 사용합니다. 백엔드에 추가된 선택 필드 `parkingRequired`는
웹과 동일하게 생략합니다. Notion 원본 명세와 운영 배포 버전은 직접 대조하지 못했습니다.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
