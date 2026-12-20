import assert from 'node:assert/strict';
import test from 'node:test';
import { createPickeatApi, maxProfilePhotoBytes, notificationsInPeriod, profilePhotoType } from '../src/api/pickeat.ts';

const base = 'https://pickeat.test/api/';
const input = { latitude: 37.5764, longitude: 127.0015, foodCategories: ['KOREAN'], companionType: 'SOLO' };
const session = { sessionId: 11, items: [{ restaurantId: 23, name: '테스트 식당', rank: 1, distanceMeters: 320 }] };
const firstTokens = { accessToken: 'mock-access', refreshToken: 'mock-refresh' };
const rotated = { accessToken: 'mock-rotated-access', refreshToken: 'mock-rotated-refresh' };

function fixture(responses, store) {
  let index = 0;
  const api = createPickeatApi(
    base,
    async (url, init) => {
      const step = responses[index++];
      assert.ok(step, `예상하지 않은 요청: ${url}`);
      assert.equal(init.method, step.method ?? (step.body ? 'POST' : 'GET'));
      assert.equal(url, `${base}v1${step.path}`);
      assert.deepEqual(init.body ? JSON.parse(init.body) : undefined, step.body);
      assert.equal(init.headers.Authorization, step.token && `Bearer ${step.token}`);
      if (step.offline) throw new TypeError('mock offline');
      if (step.status === 204) return new Response(null, { status: 204 });
      return Response.json(step.data, { status: step.status ?? 200 });
    },
    store,
  );
  return { api, check: () => assert.equal(index, responses.length) };
}

const login = { path: '/auth/login', body: { email: 'mock@example.test', password: 'fake-password' }, data: firstTokens };
const recommend = { path: '/recommendations', body: input, token: firstTokens.accessToken, status: 201, data: session };
const save = {
  path: '/picks',
  body: { recommendationSessionId: 11, restaurantId: 23 },
  token: rotated.accessToken,
  status: 201,
  data: { pickId: 55, restaurantId: 23, status: 'SELECTED' },
};

test('로그인, 인증 만료 후 토큰 교체, 추천 재시도, Pick 저장', async () => {
  const { api, check } = fixture([
    login,
    { ...recommend, status: 401 },
    { path: '/auth/refresh', body: { refreshToken: firstTokens.refreshToken }, data: rotated },
    { ...recommend, token: rotated.accessToken },
    save,
  ]);
  await api.login(' Mock@Example.test ', 'fake-password');
  assert.deepEqual(await api.recommend(input), session);
  assert.equal(await api.savePick(11, 23), 55);
  check();
});

test('빈 결과를 반환하고 연결 실패·Pick 거절 후 동일 세션으로 재시도', async () => {
  const pick = { ...save, token: firstTokens.accessToken };
  const { api, check } = fixture([
    login,
    { ...recommend, data: { sessionId: 10, items: [] } },
    { ...recommend, offline: true },
    recommend,
    { ...pick, status: 503 },
    { ...pick, data: { ...save.data, restaurantId: 24 } },
    pick,
  ]);
  await api.login(login.body.email, login.body.password);
  assert.deepEqual((await api.recommend(input)).items, []);
  await assert.rejects(api.recommend(input), /연결/);
  await api.recommend(input);
  await assert.rejects(api.savePick(11, 23), { status: 503 });
  await assert.rejects(api.savePick(11, 23), /응답/);
  assert.equal(await api.savePick(11, 23), 55);
  check();
});

test('갱신이 거절되면 인증 요청을 중단하고 다시 로그인을 요구', async () => {
  const { api, check } = fixture([
    login,
    { ...recommend, status: 401 },
    { path: '/auth/refresh', body: { refreshToken: firstTokens.refreshToken }, data: { code: 'MEMBER_004' }, status: 401 },
  ]);
  await api.login(login.body.email, login.body.password);
  await assert.rejects(api.recommend(input), { status: 401 });
  await assert.rejects(api.recommend(input), { status: 401 });
  check();
});

test('탐색 스팟 검색은 일치하는 장소를 중복 없이 반환하고 선택한 식당의 좌표를 조회', async () => {
  const place = { restaurantId: 23, name: '테스트 식당', address: '서울 종로구 대학로' };
  const discovery = {
    path: '/discovery-spots',
    data: { spots: [{ regionName: '대학로', restaurants: [place, place] }] },
  };
  const location = { name: place.name, latitude: 37.5764, longitude: 127.0015 };
  const { api, check } = fixture([
    login,
    discovery,
    discovery,
    { ...discovery, status: 503 },
    { path: '/restaurants/23', token: firstTokens.accessToken, data: { id: 23, ...location } },
    { path: '/restaurants/23', token: firstTokens.accessToken, data: { id: 23, ...location, latitude: 100 } },
    recommend,
  ]);
  await api.login(login.body.email, login.body.password);
  assert.deepEqual(await api.searchPlaces('종로구 대학로'), [place]);
  assert.deepEqual(await api.searchPlaces('없는 장소'), []);
  await assert.rejects(api.searchPlaces('대학로'), { status: 503 });
  const selected = await api.getPlaceLocation(23);
  assert.deepEqual(selected, location);
  await assert.rejects(api.getPlaceLocation(23), /장소의 위치/);
  await api.recommend({
    latitude: selected.latitude,
    longitude: selected.longitude,
    foodCategories: input.foodCategories,
    companionType: input.companionType,
  });
  check();
});

test('상세·길안내·Pick 요청이 선택한 식당과 추천 세션을 유지한다', async () => {
  const photo = 'https://pickeat.test/api/v1/restaurants/23/photo';
  const { api, check } = fixture([
    login,
    recommend,
    {
      path: '/restaurants/23',
      data: {
        id: 23,
        name: '테스트 식당',
        foodCategory: 'KOREAN',
        phoneNumber: '02-000-0000',
        openingHoursText: '매일 11:00',
        imageUrls: [photo, photo],
        oneLineReview: '후기가 없습니다.',
      },
    },
    {
      path: '/picks',
      body: { recommendationSessionId: 11, restaurantId: 23 },
      status: 201,
      token: firstTokens.accessToken,
      data: { pickId: 31, restaurantId: 23, status: 'SELECTED' },
    },
    {
      path: '/restaurants/23/navigation-links',
      token: firstTokens.accessToken,
      data: { naverMapUrl: 'https://map.naver.com/p/', kakaoMapUrl: 'http://map.kakao.com/' },
    },
    { path: '/restaurants/23/navigation-links', token: firstTokens.accessToken, data: {} },
    { path: '/restaurants/23', data: { id: 24, name: '다른 식당' } },
  ]);
  await api.login(login.body.email, login.body.password);
  const recommendation = await api.recommend(input);
  const details = await api.getRestaurantDetails(recommendation.items[0].restaurantId);
  assert.deepEqual(details.images, [photo]);
  assert.equal(details.phone, '02-000-0000');
  assert.equal(details.openingHoursText, '매일 11:00');
  assert.equal(await api.savePick(recommendation.sessionId, details.id), 31);
  assert.deepEqual(await api.getNavigationLinks(details.id), {
    naverMapUrl: 'https://map.naver.com/p/',
    kakaoMapUrl: undefined,
  });
  assert.deepEqual(await api.getNavigationLinks(details.id), { naverMapUrl: undefined, kakaoMapUrl: undefined });
  await assert.rejects(api.getRestaurantDetails(23), /식당 정보를 확인/);
  check();
});

test('추천 가격은 원화로 전달하고 사진·거리 메타데이터와 서버 추천 반경을 유지', async () => {
  const priceInput = { ...input, priceRange: { min: 20000, max: 120000 } };
  const first = {
    ...session.items[0],
    foodCategory: 'KOREAN',
    representativeImageUrl: '/api/v1/restaurants/23/photo',
    dataAttribution: 'Google Maps',
  };
  const second = { ...first, restaurantId: 24, rank: 2, representativeImageUrl: null };
  const { api, check } = fixture([
    login,
    { ...recommend, body: priceInput, data: { ...session, items: [second, first], radiusMeters: 1000 } },
  ]);
  await api.login(login.body.email, login.body.password);
  assert.deepEqual(await api.recommend(priceInput), { ...session, items: [first, second], radiusMeters: 1000 });
  check();
});

function tokenStore(initialToken) {
  let token = initialToken;
  return {
    read: async () => token,
    write: async (next) => {
      token = next;
    },
    remove: async () => {
      token = undefined;
    },
  };
}

const refresh = { path: '/auth/refresh', body: { refreshToken: firstTokens.refreshToken }, data: rotated };

test('로그인 실패는 저장하지 않고 성공 후 재실행하면 갱신 토큰을 교체한다', async () => {
  const store = tokenStore();
  const first = fixture([{ ...login, status: 401 }, login], store);
  await assert.rejects(first.api.login(login.body.email, 'fake-password'), { status: 401 });
  assert.equal(await store.read(), undefined);
  await first.api.login(login.body.email, 'fake-password');
  assert.equal(await store.read(), firstTokens.refreshToken);
  first.check();

  const reopened = fixture([refresh, { ...recommend, token: rotated.accessToken }], store);
  assert.equal(await reopened.api.restoreSession(), 'restored');
  assert.equal(await store.read(), rotated.refreshToken);
  assert.deepEqual(await reopened.api.recommend(input), session);
  reopened.check();
});

test('만료 토큰은 삭제하고 일시적인 연결 실패는 재시도할 수 있다', async () => {
  const store = tokenStore(firstTokens.refreshToken);
  const pending = fixture(
    [
      { ...refresh, status: 503 },
      { ...refresh, status: 401 },
    ],
    store,
  );
  await assert.rejects(pending.api.restoreSession(), { status: 503 });
  assert.equal(await store.read(), firstTokens.refreshToken);
  assert.equal(await pending.api.restoreSession(), 'expired');
  assert.equal(await store.read(), undefined);
  pending.check();
  const reopened = fixture([], store);
  assert.equal(await reopened.api.restoreSession(), 'missing');
  reopened.check();
});

test('로그아웃 후 재실행하면 서버 연결 여부에 관계없이 로그인 화면 상태를 반환한다', async () => {
  for (const offline of [false, true]) {
    const store = tokenStore(firstTokens.refreshToken);
    const active = fixture(
      [
        refresh,
        {
          path: '/auth/logout',
          body: { refreshToken: rotated.refreshToken },
          status: 204,
          offline,
        },
      ],
      store,
    );
    assert.equal(await active.api.restoreSession(), 'restored');
    await active.api.logout();
    active.check();
    const reopened = fixture([], store);
    assert.equal(await reopened.api.restoreSession(), 'missing');
    reopened.check();
  }
});

test('최근 Pick을 인증된 기간별 요청으로 조회하고 가장 최근 선택부터 정렬한다', async () => {
  const first = {
    restaurantId: 23,
    restaurantName: '먼저 고른 식당',
    pickCount: 1,
    latestPickedAt: '2026-12-14T14:59:00Z',
    representativeImageUrl: null,
  };
  const last = {
    restaurantId: 51,
    restaurantName: '다시 고른 식당',
    pickCount: 2,
    foodCategory: 'KOREAN',
    latestPickedAt: '2026-12-14T15:01:00Z',
    representativeImageUrl: '/api/v1/restaurants/51/photo',
  };
  const week = { path: '/me/picks?period=week', token: firstTokens.accessToken };
  const month = { path: '/me/picks?period=month', token: firstTokens.accessToken };
  const { api, check } = fixture([
    login,
    { path: '/me', token: firstTokens.accessToken, data: { nickname: ' 픽잇 ' } },
    { ...week, data: { restaurants: [first, last] } },
    { ...month, status: 503, data: {} },
    { ...month, data: { restaurants: [] } },
    { ...month, data: { restaurants: [{ ...first, latestPickedAt: null }] } },
  ]);
  await api.login(login.body.email, login.body.password);
  assert.equal(await api.getNickname(), '픽잇');
  const sorted = await api.getMyPicks('week');
  assert.deepEqual(
    sorted.map(({ restaurantId, pickCount }) => ({ restaurantId, pickCount })),
    [
      { restaurantId: 51, pickCount: 2 },
      { restaurantId: 23, pickCount: 1 },
    ],
  );
  assert.equal(sorted[0].representativeImageUrl, 'https://pickeat.test/api/v1/restaurants/51/photo');
  assert.equal(sorted[1].representativeImageUrl, undefined);
  await assert.rejects(api.getMyPicks('month'), { status: 503 });
  assert.deepEqual(await api.getMyPicks('month'), []);
  await assert.rejects(api.getMyPicks('month'), /최근 Pick을 불러오지 못했어요/);
  check();
});

test('회원 조회 및 부분 수정은 인증을 사용하고 자기 소개를 빈 문자열로 지울 수 있다', async () => {
  const profile = { memberId: 5, nickname: '픽잇', bio: '음식을 좋아해요.', profileImageUrl: 'https://pickeat.test/profile.png' };
  const update = { path: '/me', method: 'PATCH', body: { nickname: '새이름', bio: '' }, token: firstTokens.accessToken };
  const updated = { ...profile, nickname: '새이름', bio: null };
  const { api, check } = fixture([
    login,
    { path: '/me', token: firstTokens.accessToken, data: profile },
    { ...update, status: 401, data: {} },
    { path: '/auth/refresh', body: { refreshToken: firstTokens.refreshToken }, data: rotated },
    { ...update, token: rotated.accessToken, data: updated },
    { path: '/me', token: rotated.accessToken, data: updated },
  ]);
  await api.login(login.body.email, login.body.password);
  assert.deepEqual(await api.getMyInfo(), profile);
  assert.deepEqual(await api.updateMyInfo(update.body), { ...updated, bio: '' });
  assert.equal(await api.getNickname(), '새이름');
  check();
});

test('프로필 사진 발급은 파일 크기를 보내고 인증 헤더 없이 원본 바이트를 업로드한다', async () => {
  const bytes = Uint8Array.of(0xff, 0xd8, 0xff, 1).buffer;
  const uploadUrl = 'https://upload.pickeat.test/photo?signature=test';
  const imageUrl = 'https://images.pickeat.test/profiles/photo.jpg';
  let uploads = 0;
  let signatures = 0;
  const api = createPickeatApi(base, async (url, init) => {
    if (url === uploadUrl) {
      assert.equal(init.method, 'PUT');
      assert.deepEqual(init.headers, { 'Content-Type': 'image/jpeg' });
      assert.equal(init.credentials, 'omit');
      assert.equal(init.body, bytes);
      return new Response(null, { status: ++uploads === 1 ? 503 : 200 });
    }
    if (url.endsWith('/auth/login')) return Response.json(firstTokens);
    assert.equal(url, base + 'v1/me/profile-image/upload-url');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer mock-access');
    assert.deepEqual(JSON.parse(init.body), { contentType: 'image/jpeg', contentLength: bytes.byteLength });
    signatures++;
    return Response.json({ uploadUrl, imageUrl, contentType: 'image/jpeg' });
  });
  await api.login(login.body.email, login.body.password);
  await assert.rejects(api.uploadProfileImage(bytes), /사진을 업로드하지 못했어요/);
  assert.equal(await api.uploadProfileImage(bytes), imageUrl);
  assert.equal(signatures, 2);
  assert.equal(uploads, 2);
});

test('프로필 사진 형식은 실제 바이트로 확인하고 5MB 초과는 거절한다', () => {
  assert.equal(profilePhotoType(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a).buffer), 'image/png');
  assert.equal(profilePhotoType(new TextEncoder().encode('RIFF0000WEBP').buffer), 'image/webp');
  assert.throws(() => profilePhotoType(new TextEncoder().encode('GIF89a').buffer), /JPEG, PNG 또는 WebP/);
  assert.throws(() => profilePhotoType(new ArrayBuffer(maxProfilePhotoBytes + 1)), /5MB/);
});

test('알림은 서버 순서를 유지하고 7일·30일 경계에 맞는 좋아요만 표시한다', async () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const item = {
    type: 'REVIEW_LIKE',
    restaurantName: '테스트 식당',
    actorNickname: '픽잇',
    message: '픽잇님이 회원님의 기록을 좋아해요',
    actorProfileImageUrl: '/photos/profile.png',
  };
  const notifications = [
    { ...item, reviewId: 31, createdAt: '2026-12-15T12:00:00Z' },
    { ...item, reviewId: 20, createdAt: '2026-12-08T12:00:00Z' },
    { ...item, reviewId: 18, createdAt: '2026-11-15T12:00:00Z' },
    { ...item, reviewId: 17, createdAt: '2026-11-15T11:59:59Z' },
    { ...item, reviewId: 9, type: 'UNKNOWN', createdAt: '2026-12-15T12:00:00Z' },
  ];
  const get = { path: '/me/notifications', token: firstTokens.accessToken };
  const { api, check } = fixture([
    login,
    { ...get, status: 503, data: { message: '잠시 후 다시 시도해주세요.' } },
    { ...get, data: { notifications } },
    {
      path: '/reviews/31',
      token: firstTokens.accessToken,
      data: {
        reviewId: 31,
        restaurantName: item.restaurantName,
        content: '좋았어요.',
        imageUrls: ['/photos/review.png'],
      },
    },
    { ...get, data: { notifications: [] } },
  ]);
  await api.login(login.body.email, login.body.password);
  await assert.rejects(api.getNotifications(), { status: 503, serverMessage: '잠시 후 다시 시도해주세요.' });
  const rows = await api.getNotifications();
  assert.deepEqual(
    notificationsInPeriod(rows, 'week', now).map(({ reviewId }) => reviewId),
    [31, 20],
  );
  assert.deepEqual(
    notificationsInPeriod(rows, 'month', now).map(({ reviewId }) => reviewId),
    [31, 20, 18],
  );
  assert.equal(rows[0].actorProfileImageUrl, 'https://pickeat.test/photos/profile.png');
  assert.equal((await api.getReview(31)).image, 'https://pickeat.test/photos/review.png');
  assert.deepEqual(await api.getNotifications(), []);
  check();
});

test('나의 기록은 선택 시각 최신순으로 표시하고 비공개 기록 상세를 조회한다', async () => {
  const older = {
    reviewId: 17,
    restaurantName: '먼저 선택한 식당',
    selectedAt: '2026-12-14T14:59:00Z',
    createdAt: '2026-12-15T08:00:00Z',
    imageUrls: [],
  };
  const newer = {
    reviewId: 18,
    restaurantName: '나중에 선택한 식당',
    selectedAt: '2026-12-14T15:01:00Z',
    createdAt: '2026-12-15T01:00:00Z',
    imageUrls: ['/photos/review.png'],
    visibility: 'PRIVATE',
  };
  const week = { path: '/me/reviews?period=week', token: firstTokens.accessToken };
  const { api, check } = fixture([
    login,
    { ...week, status: 503, data: {} },
    { ...week, data: { reviews: [older, newer] } },
    { path: '/reviews/18', token: firstTokens.accessToken, data: { ...newer, content: '나만 보는 기록' } },
    { path: '/me/reviews?period=month', token: firstTokens.accessToken, data: { reviews: [] } },
  ]);
  await api.login(login.body.email, login.body.password);
  await assert.rejects(api.getMyReviews('week'), { status: 503 });
  const items = await api.getMyReviews('week');
  assert.deepEqual(
    items.map(({ reviewId }) => reviewId),
    [18, 17],
  );
  assert.equal(items[0].image, 'https://pickeat.test/photos/review.png');
  assert.equal((await api.getReview(items[0].reviewId)).content, '나만 보는 기록');
  assert.deepEqual(await api.getMyReviews('month'), []);
  check();
});

test('제외에는 기존 세션을 쓰고 반경 변경 뒤 Pick에는 새 세션과 식당 ID를 전달한다', async () => {
  const current = { ...session, radiusMeters: 500, radiusOptions: [500, 800, 1600] };
  const replacement = { ...current.items[0], restaurantId: 24 };
  const changed = { ...current, sessionId: 12, radiusMeters: 800, items: [replacement] };
  const auth = firstTokens.accessToken;
  const exclusion = { path: '/recommendations/11/exclusions', token: auth, body: { restaurantId: 23, reason: 'WANT_DIFFERENT' } };
  const { api, check } = fixture([
    login,
    { ...recommend, data: current },
    { ...exclusion, status: 503, data: {} },
    { ...exclusion, data: { ...current, items: [] } },
    { ...recommend, body: { ...input, radiusMeters: 800 }, data: changed },
    { path: '/restaurants/24', data: { id: 24, name: '대체 식당', oneLineReview: '기록 없음' } },
    {
      path: '/picks',
      token: auth,
      body: { recommendationSessionId: 12, restaurantId: 24 },
      data: { pickId: 55, restaurantId: 24, status: 'SELECTED' },
    },
  ]);
  await api.login(login.body.email, login.body.password);
  assert.deepEqual((await api.recommend(input)).radiusOptions, [500, 800, 1600]);
  await assert.rejects(api.excludeRecommendation(11, 23, 'WANT_DIFFERENT'), { status: 503 });
  assert.deepEqual(await api.excludeRecommendation(11, 23, 'WANT_DIFFERENT'), { ...current, items: [] });
  const result = await api.recommend({ ...input, radiusMeters: 800 });
  const details = await api.getRestaurantDetails(result.items[0].restaurantId);
  assert.equal(await api.savePick(result.sessionId, details.id), 55);
  check();
});

test('탐색 지역과 식당은 서버의 노출 순서로 표시하고 위치 검색 계약도 유지한다', async () => {
  const first = {
    restaurantId: 23,
    name: '먼저 보여줄 식당',
    displayOrder: 1,
    foodCategory: 'CAFE_DESSERT',
    representativeImageUrl: '/images/discovery/first.jpg',
    address: '서울 혜화',
  };
  const second = { restaurantId: 24, name: '두 번째 식당', displayOrder: 2 };
  const discovery = {
    path: '/discovery-spots',
    data: {
      spots: [
        { regionCode: 'SINSA', regionName: '신사', displayOrder: 2, restaurants: [] },
        { regionCode: 'HYEHWA', regionName: '혜화', displayOrder: 1, restaurants: [second, first] },
      ],
    },
  };
  const { api, check } = fixture([discovery, discovery, { ...discovery, data: { spots: [] } }, { ...discovery, status: 503 }]);
  const spots = await api.getDiscoverySpots();
  assert.deepEqual(
    spots.map(({ slug }) => slug),
    ['hyehwa', 'sinsa'],
  );
  assert.deepEqual(
    spots[0].restaurants.map(({ id, rank }) => [id, rank]),
    [
      [23, 1],
      [24, 2],
    ],
  );
  assert.equal(spots[0].restaurants[0].category, '커피·디저트');
  assert.equal(spots[0].restaurants[0].image, 'https://pickeat.test/images/discovery/first.jpg');
  assert.deepEqual(await api.searchPlaces('서울 혜화'), [{ restaurantId: 23, name: first.name, address: first.address }]);
  assert.deepEqual(await api.getDiscoverySpots(), []);
  await assert.rejects(api.getDiscoverySpots(), { status: 503 });
  check();
});

test('식당별 Pick 취소는 기간 없이 요청하고 기록이 남은 집계와 서버 오류를 반환한다', async () => {
  const token = firstTokens.accessToken;
  const mixed = { restaurantId: 10, restaurantName: '테스트 식당', pickCount: 3, latestPickedAt: '2026-12-14T00:00:00Z' };
  const retained = { ...mixed, pickCount: 1, latestPickedAt: '2026-12-12T00:00:00Z' };
  const remove = { path: '/me/picks/restaurants/10', method: 'DELETE', token };
  const { api, check } = fixture([
    login,
    { path: '/me/picks?period=month', token, data: { restaurants: [mixed] } },
    { ...remove, status: 503, data: {} },
    { ...remove, status: 204 },
    { path: '/me/picks?period=month', token, data: { restaurants: [retained] } },
    { path: '/me/picks?period=week', token, data: { restaurants: [retained] } },
    { ...remove, status: 409, data: { code: 'PICK_006' } },
    { ...remove, status: 404, data: { code: 'PICK_001' } },
  ]);
  await api.login(login.body.email, login.body.password);
  assert.equal((await api.getMyPicks('month'))[0].pickCount, 3);
  await assert.rejects(api.deleteRestaurantPicks(10), { status: 503 });
  await api.deleteRestaurantPicks(10);
  assert.equal((await api.getMyPicks('month'))[0].pickCount, 1);
  assert.equal((await api.getMyPicks('week'))[0].pickCount, 1);
  await assert.rejects(api.deleteRestaurantPicks(10), { status: 409, code: 'PICK_006' });
  await assert.rejects(api.deleteRestaurantPicks(10), { status: 404, code: 'PICK_001' });
  check();
});

test('캘린더는 요청 월을 확인하고 취소된 Pick과 미기록 상세를 제외한다', async () => {
  const query = { path: '/me/picks/calendar?year=2026&month=11', token: firstTokens.accessToken };
  const row = { date: '2026-11-20', restaurantName: '캘린더 식당' };
  const month = {
    year: 2026,
    month: 11,
    dates: [{ date: row.date, recordCount: 1 }],
    picks: [
      { ...row, pickId: 1, reviewId: 20, status: 'REVIEWED' },
      { ...row, pickId: 2, status: 'SELECTED' },
      { ...row, pickId: 3, status: 'CANCELED' },
      { ...row, pickId: 4, status: 'REVIEWED' },
    ],
  };
  const { api, check } = fixture([login, { ...query, data: { ...month, month: 12 } }, { ...query, data: month }]);
  await api.login(login.body.email, login.body.password);
  await assert.rejects(api.getPickCalendar(2026, 11), /캘린더를 불러오지 못했어요/);
  const result = await api.getPickCalendar(2026, 11);
  assert.equal(result.dates[0].recordCount, 1);
  assert.deepEqual(
    result.picks.map(({ pickId, reviewId }) => [pickId, reviewId]),
    [
      [1, 20],
      [2, undefined],
    ],
  );
  check();
});

test('사진 발급은 크기를 포함하고 기록 저장은 원본 Pick에 비공개로 연결된다', async () => {
  const bytes = Uint8Array.of(0xff, 0xd8, 0xff, 1).buffer;
  const uploadUrl = 'https://upload.pickeat.test/review?signature=test';
  const imageUrl = 'https://images.pickeat.test/reviews/photo.jpg';
  const draft = { pickId: 55, restaurantName: '기록 식당', foodCategory: 'KOREAN', companionType: 'SOLO' };
  let uploads = 0;
  let saves = 0;
  const api = createPickeatApi(base, async (url, init) => {
    if (url.endsWith('/auth/login')) return Response.json(firstTokens);
    if (url === uploadUrl) {
      assert.equal(init.method, 'PUT');
      assert.deepEqual(init.headers, { 'Content-Type': 'image/jpeg' });
      assert.equal(init.credentials, 'omit');
      assert.equal(init.body, bytes);
      return new Response(null, { status: ++uploads === 1 ? 503 : 200 });
    }
    assert.equal(init.headers.Authorization, 'Bearer mock-access');
    assert.equal(init.method, 'POST');
    if (url === base + 'v1/reviews/images/upload-urls') {
      assert.deepEqual(JSON.parse(init.body), { images: [{ contentType: 'image/jpeg', contentLength: bytes.byteLength }] });
      return Response.json({ uploads: [{ uploadUrl, imageUrl, contentType: 'image/jpeg' }] });
    }
    assert.equal(url, base + 'v1/reviews');
    assert.deepEqual(JSON.parse(init.body), {
      pickId: 55,
      visibility: 'PRIVATE',
      content: '기록 내용',
      foodCategory: 'KOREAN',
      companionType: 'SOLO',
      imageUrls: [imageUrl],
    });
    return ++saves === 1 ? Response.json({}, { status: 503 }) : Response.json({ reviewId: 44, pickId: 55 }, { status: 201 });
  });
  await api.login(login.body.email, login.body.password);
  await assert.rejects(api.createPrivateReview(draft, '기록 내용', []), /기록 내용을 확인해주세요/);
  await assert.rejects(api.uploadReviewImage(bytes), /사진을 업로드하지 못했어요/);
  assert.equal(await api.uploadReviewImage(bytes), imageUrl);
  await assert.rejects(api.createPrivateReview(draft, '기록 내용', [imageUrl]), { status: 503 });
  assert.equal(await api.createPrivateReview(draft, ' 기록 내용 ', [imageUrl]), 44);
  assert.equal(uploads, 2);
  assert.equal(saves, 2);
});
