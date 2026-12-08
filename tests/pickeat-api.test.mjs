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
    assert.equal(init.method, 'POST');
    assert.equal(url, `${base}v1${step.path}`);
    assert.deepEqual(JSON.parse(init.body), step.body);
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
