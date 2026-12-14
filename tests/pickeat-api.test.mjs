import assert from 'node:assert/strict';
import test from 'node:test';
import { createPickeatApi } from '../src/api/pickeat.ts';

const base = 'https://pickeat.test/api/';
const input = { latitude: 37.5764, longitude: 127.0015, foodCategories: ['KOREAN'], companionType: 'SOLO' };
const session = { sessionId: 11, items: [{ restaurantId: 23, name: '테스트 식당', rank: 1, distanceMeters: 320 }] };
const firstTokens = { accessToken: 'mock-access', refreshToken: 'mock-refresh' };
const rotated = { accessToken: 'mock-rotated-access', refreshToken: 'mock-rotated-refresh' };

function fixture(responses) {
  let index = 0;
  const api = createPickeatApi(base, async (url, init) => {
    const step = responses[index++];
    assert.ok(step, `예상하지 않은 요청: ${url}`);
    assert.equal(init.method, step.body ? 'POST' : 'GET');
    assert.equal(url, `${base}v1${step.path}`);
    assert.deepEqual(init.body ? JSON.parse(init.body) : undefined, step.body);
    assert.equal(init.headers.Authorization, step.token && `Bearer ${step.token}`);
    if (step.offline) throw new TypeError('mock offline');
    return Response.json(step.data, { status: step.status ?? 200 });
  });
  return { api, check: () => assert.equal(index, responses.length) };
}

const login = { path: '/auth/login', body: { email: 'mock@example.test', password: 'fake-password' }, data: firstTokens };
const recommend = { path: '/recommendations', body: input, token: firstTokens.accessToken, status: 201, data: session };
const save = {
  path: '/picks', body: { recommendationSessionId: 11, restaurantId: 23 },
  token: rotated.accessToken, status: 201, data: { pickId: 55, restaurantId: 23, status: 'SELECTED' },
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
    login, discovery, discovery, { ...discovery, status: 503 },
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
    latitude: selected.latitude, longitude: selected.longitude,
    foodCategories: input.foodCategories, companionType: input.companionType,
  });
  check();
});

test('상세·길안내·Pick 요청이 선택한 식당과 추천 세션을 유지한다', async () => {
  const photo = 'https://pickeat.test/api/v1/restaurants/23/photo';
  const { api, check } = fixture([
    login,
    recommend,
    { path: '/restaurants/23', data: { id: 23, name: '테스트 식당', foodCategory: 'KOREAN',
      phoneNumber: '02-000-0000', openingHoursText: '매일 11:00', imageUrls: [photo, photo],
      oneLineReview: '후기가 없습니다.' } },
    { path: '/picks', body: { recommendationSessionId: 11, restaurantId: 23 }, status: 201,
      token: firstTokens.accessToken, data: { pickId: 31, restaurantId: 23, status: 'SELECTED' } },
    { path: '/restaurants/23/navigation-links', token: firstTokens.accessToken,
      data: { naverMapUrl: 'https://map.naver.com/p/', kakaoMapUrl: 'http://map.kakao.com/' } },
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
    naverMapUrl: 'https://map.naver.com/p/', kakaoMapUrl: undefined,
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
