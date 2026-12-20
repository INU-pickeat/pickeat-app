const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

export const foodCategories = {
  KOREAN: '한식',
  JAPANESE: '일식',
  CHINESE: '중식',
  WESTERN: '양식',
  CAFE_DESSERT: '카페·디저트',
  PUB_BAR: '술집',
  OTHER: '기타',
};

export const companions = {
  SOLO: '혼밥',
  DATE: '데이트',
  FAMILY: '가족',
  CHILDREN: '아이와 함께',
  GROUP: '모임',
  DOG: '반려견과 함께',
};

export type FoodCategory = keyof typeof foodCategories;
export type Companion = keyof typeof companions;
export type PriceRange = { min: number; max: number };
type RecommendationInput = {
  latitude: number;
  longitude: number;
  foodCategories: FoodCategory[];
  companionType: Companion;
  priceRange?: PriceRange;
  radiusMeters?: number;
};
export type Restaurant = {
  restaurantId: number;
  name: string;
  rank: number;
  distanceMeters: number;
  foodCategory?: FoodCategory;
  representativeImageUrl?: string | null;
  dataAttribution?: string | null;
};
export type Recommendation = { sessionId: number; items: Restaurant[]; radiusMeters?: number; radiusOptions?: number[] };
export const exclusionReasons = {
  DISTANCE_TOO_FAR: '거리가 멀어요.',
  PRICE_TOO_HIGH: '가격이 높아요.',
  MENU_UNSATISFACTORY: '메뉴가 아쉬워요.',
  ATMOSPHERE_MISMATCH: '분위기가 달라요.',
  WANT_DIFFERENT: '다른 곳을 볼래요.',
};
export type ExclusionReason = keyof typeof exclusionReasons;
export type RestaurantDetails = {
  id: number;
  name: string;
  category?: string;
  address?: string;
  openingHoursText?: string;
  features?: string[];
  hours: { day: string; time: string }[];
  phone?: string;
  review?: string;
  reviewError?: string;
  images: string[];
};
export type MemberProfile = {
  memberId: number;
  nickname: string;
  bio: string;
  profileImageUrl?: string;
};
export type ProfileChanges = Partial<Pick<MemberProfile, 'nickname' | 'bio' | 'profileImageUrl'>>;

export type PickPeriod = 'week' | 'month';
export type RecentPick = {
  restaurantId: number;
  restaurantName: string;
  foodCategory?: string;
  latestPickedAt: string;
  pickCount: number;
  representativeImageUrl?: string;
};

export type LikeNotification = {
  reviewId: number;
  restaurantName: string;
  actorNickname: string;
  actorProfileImageUrl?: string;
  message: string;
  createdAt: string;
};
export type ReviewDraft = { pickId: number; restaurantName: string; companionType?: string; foodCategory?: string; image?: string };

export type CalendarData = {
  dates: { date: string; recordCount: number; image?: string }[];
  picks: (ReviewDraft & { date: string; reviewId?: number })[];
};

export type ReviewDetails = {
  restaurantName: string;
  content?: string;
  image?: string;
  companionType?: string;
  foodCategory?: string;
};

export type MyReview = Pick<ReviewDetails, 'restaurantName' | 'image' | 'companionType' | 'foodCategory'> & {
  reviewId: number;
  selectedAt: string;
};

/** 조회 기간에 해당하는 알림 */
export function notificationsInPeriod(items: LikeNotification[], period: PickPeriod, loadedAt: number) {
  const cutoff = loadedAt - (period === 'week' ? 7 : 30) * 86400000;
  return items.filter((item) => Date.parse(item.createdAt) >= cutoff);
}

export type NavigationLinks = { naverMapUrl?: string; kakaoMapUrl?: string };
export type Coordinates = { latitude: number; longitude: number };
export type SelectedLocation = Coordinates & { name: string };
export type DiscoverySpot = {
  slug: string;
  name: string;
  restaurants: { id: number; name: string; rank: number; category?: string; image?: string }[];
};
type SearchPlace = { restaurantId: number; name: string; address: string | null };
type Tokens = { accessToken: string; refreshToken: string };

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;

  readonly serverMessage?: string;

  constructor(message: string, status?: number, code?: string, serverMessage?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.serverMessage = serverMessage;
  }
}

export const maxProfilePhotoBytes = 5 * 1024 * 1024;
export const profilePhotoSizeError = '5MB 이하의 사진을 골라주세요.';

/** 프로필 사진 형식 확인 */
export function profilePhotoType(bytes: ArrayBuffer) {
  if (bytes.byteLength > maxProfilePhotoBytes) throw new ApiError(profilePhotoSizeError);
  const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 12));
  const matches = (signature: number[], offset = 0) => signature.every((value, index) => header[offset + index] === value);
  if (matches([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  throw new ApiError('JPEG, PNG 또는 WebP 사진을 골라주세요.');
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function nonempty(value: unknown) {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function httpsUrl(value: unknown, base?: string) {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    const url = new URL(value, base);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function isCoordinates(value: Record<string, unknown>): value is Coordinates {
  const { latitude, longitude } = value;
  return typeof latitude === 'number' && Math.abs(latitude) <= 90 && typeof longitude === 'number' && Math.abs(longitude) <= 180;
}

function searchText(value: string) {
  return value.normalize('NFC').toLowerCase().replace(/\s+/g, '');
}

function isRestaurant(value: unknown): value is Restaurant {
  const item = record(value);
  return (
    isId(item.restaurantId) &&
    isId(item.rank) &&
    typeof item.name === 'string' &&
    typeof item.distanceMeters === 'number' &&
    Number.isFinite(item.distanceMeters)
  );
}

/** 추천 세션과 거리 옵션 확인 */
function readRecommendation(value: unknown): Recommendation {
  const { sessionId, items, radiusMeters, radiusOptions } = record(value);
  if (
    !isId(sessionId) ||
    !Array.isArray(items) ||
    !items.every(isRestaurant) ||
    (radiusOptions !== undefined &&
      (!Array.isArray(radiusOptions) || !radiusOptions.every(isId) || !isId(radiusMeters) || !radiusOptions.includes(radiusMeters)))
  ) {
    throw new ApiError('추천 결과를 확인할 수 없습니다. 다시 시도해 주세요.');
  }
  return {
    sessionId,
    items: [...items].sort((a, b) => a.rank - b.rank),
    ...(isId(radiusMeters) ? { radiusMeters } : {}),
    ...(Array.isArray(radiusOptions) ? { radiusOptions: [...new Set(radiusOptions)] } : {}),
  };
}

function readTokens(value: unknown): Tokens {
  const { accessToken, refreshToken } = record(value);
  if (typeof accessToken !== 'string' || !accessToken.trim() || typeof refreshToken !== 'string' || !refreshToken.trim()) {
    throw new ApiError('인증 응답을 확인할 수 없습니다.', undefined, 'INVALID_TOKENS');
  }
  return { accessToken, refreshToken };
}

export type RefreshTokenStore = {
  read(): Promise<string | null>;
  write(token: string): Promise<void>;
  remove(): Promise<void>;
};

/** Pickeat API 클라이언트 생성 */
export function createPickeatApi(baseUrl = apiBaseUrl, fetcher: typeof fetch = fetch, store?: RefreshTokenStore) {
  let tokens: Tokens | undefined;
  let refreshing: Promise<Tokens> | undefined;
  let version = 0;
  let authQueue = Promise.resolve();

  function serialize<T>(action: () => Promise<T>) {
    const pending = authQueue.then(action);
    authQueue = pending.then(
      () => {},
      () => {},
    );
    return pending;
  }

  async function clearSession() {
    tokens = undefined;
    version++;
    await store?.remove();
  }

  async function saveSession(next: Tokens) {
    try {
      await store?.write(next.refreshToken);
    } catch {
      void request('/auth/logout', { refreshToken: next.refreshToken }).catch(() => {});
      await clearSession();
      throw new ApiError('로그인 정보를 저장할 수 없어요. 다시 시도해주세요.', undefined, 'SESSION_STORAGE');
    }
    tokens = next;
    return next;
  }

  async function request(path: string, body?: object, accessToken?: string, method = body ? 'POST' : 'GET'): Promise<unknown> {
    if (!baseUrl?.trim()) throw new ApiError('개발 서버에 API 주소를 설정해 주세요.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetcher(`${baseUrl.trim().replace(/\/+$/, '')}/v1${path}`, {
        method,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const data: unknown = await response.json().catch(() => undefined);
      if (!response.ok) {
        const { code, message } = record(data);
        throw new ApiError('요청에 실패했습니다. 다시 시도해 주세요.', response.status, nonempty(code), nonempty(message));
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted) throw new ApiError('응답이 지연되고 있어요. 다시 시도해주세요.', undefined, 'TIMEOUT');
      throw new ApiError('서버에 연결할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.');
    } finally {
      clearTimeout(timeout);
    }
  }

  async function rotate(refreshToken: string) {
    try {
      return await saveSession(readTokens(await request('/auth/refresh', { refreshToken })));
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.code === 'INVALID_TOKENS')) {
        await clearSession();
        throw new ApiError('다시 로그인해 주세요.', 401);
      }
      throw error;
    }
  }

  async function refresh(previous: Tokens, expectedVersion: number) {
    if (!refreshing) {
      refreshing = serialize(async () => {
        if (!tokens || version !== expectedVersion) throw new ApiError('다시 로그인해 주세요.', 401);
        return tokens === previous ? rotate(previous.refreshToken) : tokens;
      }).finally(() => {
        refreshing = undefined;
      });
    }
    return refreshing;
  }

  /** 인증 요청과 토큰 갱신 */
  async function authorizedRequest(path: string, body?: object, method?: 'PATCH' | 'DELETE') {
    if (!tokens) throw new ApiError('다시 로그인해 주세요.', 401);
    const expectedVersion = version;
    const current = refreshing ? await refreshing : tokens;
    if (version !== expectedVersion) throw new ApiError('다시 로그인해 주세요.', 401);
    try {
      return await request(path, body, current.accessToken, method);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      const updated = await refresh(current, expectedVersion);
      if (version !== expectedVersion) throw new ApiError('다시 로그인해 주세요.', 401);
      try {
        return await request(path, body, updated.accessToken, method);
      } catch (retryError) {
        if (retryError instanceof ApiError && retryError.status === 401 && tokens === updated) {
          await serialize(async () => {
            if (tokens === updated && version === expectedVersion) await clearSession();
          });
        }
        throw retryError;
      }
    }
  }

  function readMemberProfile(data: unknown): MemberProfile {
    const { memberId, nickname, bio, profileImageUrl } = record(data);
    if (!isId(memberId) || typeof nickname !== 'string' || !nickname.trim() || (bio != null && typeof bio !== 'string')) {
      throw new ApiError('내 정보 응답을 확인하지 못했어요.');
    }
    return { memberId, nickname, bio: bio ?? '', profileImageUrl: httpsUrl(profileImageUrl, baseUrl) };
  }

  /** 서명 URL로 사진 원본 전송 */
  async function putPhoto(bytes: ArrayBuffer, contentType: string, signed: Record<string, unknown>) {
    const uploadUrl = httpsUrl(signed.uploadUrl);
    const imageUrl = httpsUrl(signed.imageUrl);
    if (!uploadUrl || !imageUrl || signed.contentType !== contentType) {
      throw new ApiError('사진 업로드 주소를 확인하지 못했어요.');
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetcher(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: bytes,
        credentials: 'omit',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
    } catch {
      throw new ApiError('사진을 업로드하지 못했어요. 다시 시도해주세요.');
    } finally {
      clearTimeout(timeout);
    }
    return imageUrl;
  }

  /** 공통 탐색 스팟 조회 */
  async function requestDiscoverySpots(): Promise<unknown[]> {
    const { spots } = record(await request('/discovery-spots'));
    if (!Array.isArray(spots)) throw new ApiError('장소 목록을 확인할 수 없습니다. 다시 시도해 주세요.');
    return spots;
  }

  return {
    login(email: string, password: string) {
      return serialize(async () => {
        await saveSession(readTokens(await request('/auth/login', { email: email.trim().toLowerCase(), password })));
        version++;
      });
    },
    restoreSession() {
      return serialize(async (): Promise<'restored' | 'missing' | 'expired'> => {
        if (tokens) return 'restored';
        const token = await store?.read();
        if (!token) return 'missing';
        try {
          await rotate(token);
          return 'restored';
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) return 'expired';
          throw error;
        }
      });
    },
    logout() {
      return serialize(async () => {
        const token = tokens?.refreshToken ?? (await store?.read());
        await clearSession();
        if (token) await request('/auth/logout', { refreshToken: token }).catch(() => {});
      });
    },
    /** 지역과 식당의 노출 순서 변환 */
    async getDiscoverySpots(): Promise<DiscoverySpot[]> {
      const ordered = (items: unknown[]) =>
        items
          .map(record)
          .sort(
            (first, second) =>
              (typeof first.displayOrder === 'number' ? first.displayOrder : Number.MAX_SAFE_INTEGER) -
              (typeof second.displayOrder === 'number' ? second.displayOrder : Number.MAX_SAFE_INTEGER),
          );
      const categories = { ...foodCategories, CAFE_DESSERT: '커피·디저트', PUB_BAR: '펍·와인·술집' };
      return ordered(await requestDiscoverySpots()).flatMap(({ regionCode, regionName, restaurants }) => {
        const code = nonempty(regionCode);
        const name = nonempty(regionName);
        if (!code || !name) return [];
        const items = ordered(Array.isArray(restaurants) ? restaurants : []).flatMap((item) => {
          const { restaurantId, name, foodCategory, representativeImageUrl } = item;
          if (!isId(restaurantId) || typeof name !== 'string') return [];
          const category = nonempty(foodCategory);
          return [
            {
              id: restaurantId,
              name,
              category: category && (Object.hasOwn(categories, category) ? categories[category as FoodCategory] : category),
              image: httpsUrl(representativeImageUrl, baseUrl),
            },
          ];
        });
        return [{ slug: code.toLowerCase(), name, restaurants: items.map((item, index) => ({ ...item, rank: index + 1 })) }];
      });
    },
    async searchPlaces(query: string): Promise<SearchPlace[]> {
      const term = searchText(query);
      if (!term) return [];
      const spots = await requestDiscoverySpots();
      const matches = new Map<number, SearchPlace>();
      for (const value of spots) {
        const { regionName, restaurants } = record(value);
        if (!Array.isArray(restaurants)) continue;
        for (const item of restaurants) {
          const { restaurantId, name, address } = record(item);
          if (!isId(restaurantId) || typeof name !== 'string') continue;
          const labels = [name, address, regionName];
          if (labels.some((label) => typeof label === 'string' && searchText(label).includes(term))) {
            matches.set(restaurantId, { restaurantId, name, address: typeof address === 'string' ? address : null });
          }
        }
      }
      return [...matches.values()];
    },
    async getPlaceLocation(restaurantId: number): Promise<SelectedLocation> {
      const place = record(await authorizedRequest(`/restaurants/${restaurantId}`));
      const { name, id } = place;
      if (id !== restaurantId || typeof name !== 'string' || !isCoordinates(place)) {
        throw new ApiError('이 장소의 위치를 확인할 수 없습니다. 다른 장소를 선택해 주세요.');
      }
      return { name, latitude: place.latitude, longitude: place.longitude };
    },
    async getRestaurantDetails(id: number): Promise<RestaurantDetails> {
      const data = record(await request(`/restaurants/${id}`));
      const name = nonempty(data.name);
      if (data.id !== id || !name) throw new ApiError('식당 정보를 확인할 수 없어요.');
      const photo = (url: unknown) => httpsUrl(url, baseUrl);
      const candidates = Array.isArray(data.imageUrls)
        ? data.imageUrls
        : [
            data.representativeImageUrl || `/api/v1/restaurants/${id}/photo?index=0`,
            `/api/v1/restaurants/${id}/photo?index=1`,
            `/api/v1/restaurants/${id}/photo?index=2`,
          ];
      const images = [...new Set(candidates.map(photo).filter((url): url is string => !!url))].slice(0, 3);
      const category = nonempty(data.foodCategory);
      const features = [
        ['suitableForDate', '데이트'],
        ['suitableForFamily', '가족과 함께'],
        ['suitableForChildren', '아이와 함께'],
        ['suitableForSolo', '혼밥'],
        ['suitableForGroup', '단체'],
        ['suitableForDogs', '반려견과 함께'],
      ]
        .filter(([key]) => data[key] === true)
        .map(([, label]) => label);
      const hours = Array.isArray(data.hours)
        ? data.hours.flatMap((value) => {
            const { day, time } = record(value);
            return typeof day === 'string' && typeof time === 'string' && time.trim() ? [{ day, time }] : [];
          })
        : [];
      let review = typeof data.oneLineReview === 'string' ? nonempty(data.oneLineReview) : undefined;
      let reviewError: string | undefined;
      if (typeof data.oneLineReview !== 'string') {
        try {
          const summary = record(await authorizedRequest(`/restaurants/${id}/review-summary`));
          if (summary.restaurantId !== id || typeof summary.oneLineReview !== 'string') throw new Error();
          review = nonempty(summary.oneLineReview);
        } catch {
          reviewError = '한줄평을 불러오지 못했어요.';
        }
      }
      return {
        id,
        name,
        category: category ? (foodCategories[category as FoodCategory] ?? category) : undefined,
        ...(features.length ? { features } : {}),
        address: nonempty(data.address),
        openingHoursText: nonempty(data.openingHoursText),
        hours,
        phone: nonempty(data.phoneNumber),
        review,
        reviewError,
        images,
      };
    },
    async getNavigationLinks(id: number): Promise<NavigationLinks> {
      const data = record(await authorizedRequest(`/restaurants/${id}/navigation-links`));
      return { naverMapUrl: httpsUrl(data.naverMapUrl), kakaoMapUrl: httpsUrl(data.kakaoMapUrl) };
    },
    async recommend(input: RecommendationInput): Promise<Recommendation> {
      return readRecommendation(await authorizedRequest('/recommendations', input));
    },
    /** 추천 후보 제외 및 대체 결과 조회 */
    async excludeRecommendation(sessionId: number, restaurantId: number, reason: ExclusionReason) {
      const result = readRecommendation(
        await authorizedRequest(`/recommendations/${sessionId}/exclusions`, {
          restaurantId,
          reason,
        }),
      );
      if (result.sessionId !== sessionId || result.items.some((item) => item.restaurantId === restaurantId)) {
        throw new ApiError('추천 결과를 확인할 수 없습니다. 다시 시도해 주세요.');
      }
      return result;
    },
    async getMyInfo() {
      return readMemberProfile(await authorizedRequest('/me'));
    },
    /** 후기 사진 발급 및 업로드 */
    async uploadReviewImage(bytes: ArrayBuffer) {
      const contentType = profilePhotoType(bytes);
      const { uploads } = record(
        await authorizedRequest('/reviews/images/upload-urls', {
          images: [{ contentType, contentLength: bytes.byteLength }],
        }),
      );
      if (!Array.isArray(uploads) || uploads.length !== 1) throw new ApiError('사진 업로드 주소를 확인하지 못했어요.');
      return putPhoto(bytes, contentType, record(uploads[0]));
    },
    /** 비공개 방문 기록 저장 */
    async createPrivateReview(draft: ReviewDraft, content: string, imageUrls: string[]) {
      if (
        !isId(draft.pickId) ||
        !draft.foodCategory ||
        !draft.companionType ||
        !content.trim() ||
        content.trim().length > 500 ||
        imageUrls.length < 1 ||
        imageUrls.length > 5
      ) {
        throw new ApiError('기록 내용을 확인해주세요.');
      }
      const data = record(
        await authorizedRequest('/reviews', {
          pickId: draft.pickId,
          content: content.trim(),
          foodCategory: draft.foodCategory,
          companionType: draft.companionType,
          visibility: 'PRIVATE',
          imageUrls,
        }),
      );
      if (!isId(data.reviewId) || String(data.pickId) !== String(draft.pickId)) throw new ApiError('기록 저장 결과를 확인하지 못했어요.');
      return data.reviewId;
    },
    /** 프로필 사진 업로드 */
    async uploadProfileImage(bytes: ArrayBuffer) {
      const contentType = profilePhotoType(bytes);
      const signed = record(
        await authorizedRequest('/me/profile-image/upload-url', {
          contentType,
          contentLength: bytes.byteLength,
        }),
      );
      return putPhoto(bytes, contentType, signed);
    },
    async updateMyInfo(changes: ProfileChanges) {
      return readMemberProfile(await authorizedRequest('/me', changes, 'PATCH'));
    },

    async getNickname() {
      const { nickname } = record(await authorizedRequest('/me'));
      return nonempty(nickname);
    },
    /** 내 기록 좋아요 알림 조회 */
    async getNotifications(): Promise<LikeNotification[]> {
      const { notifications } = record(await authorizedRequest('/me/notifications'));
      if (!Array.isArray(notifications)) throw new ApiError('알림을 불러오지 못했어요.');
      return notifications.flatMap((item) => {
        const { type, reviewId, restaurantName, actorNickname, actorProfileImageUrl, message, createdAt } = record(item);
        if (
          type !== 'REVIEW_LIKE' ||
          !isId(reviewId) ||
          typeof restaurantName !== 'string' ||
          typeof actorNickname !== 'string' ||
          typeof message !== 'string' ||
          typeof createdAt !== 'string' ||
          !Number.isFinite(Date.parse(createdAt))
        )
          return [];
        return [
          { reviewId, restaurantName, actorNickname, message, createdAt, actorProfileImageUrl: httpsUrl(actorProfileImageUrl, baseUrl) },
        ];
      });
    },
    /** 기간별 나의 기록 조회 */
    async getMyReviews(period: PickPeriod): Promise<MyReview[]> {
      const { reviews } = record(await authorizedRequest(`/me/reviews?period=${period}`));
      const invalid = () => new ApiError('기록을 불러오지 못했어요.');
      if (!Array.isArray(reviews)) throw invalid();
      return reviews
        .map((item) => {
          const { reviewId, selectedAt, restaurantName, imageUrls, companionType, foodCategory } = record(item);
          if (
            !isId(reviewId) ||
            typeof restaurantName !== 'string' ||
            typeof selectedAt !== 'string' ||
            !Number.isFinite(Date.parse(selectedAt))
          )
            throw invalid();
          return {
            reviewId,
            selectedAt,
            restaurantName,
            image: httpsUrl(Array.isArray(imageUrls) ? imageUrls[0] : undefined, baseUrl),
            companionType: nonempty(companionType),
            foodCategory: nonempty(foodCategory),
          };
        })
        .sort((first, second) => Date.parse(second.selectedAt) - Date.parse(first.selectedAt));
    },
    /** 기록 상세 조회 */
    async getReview(id: number): Promise<ReviewDetails> {
      const data = record(await authorizedRequest(`/reviews/${id}`));
      if (String(data.reviewId) !== String(id) || typeof data.restaurantName !== 'string') {
        throw new ApiError('기록을 불러오지 못했어요.');
      }
      return {
        restaurantName: data.restaurantName,
        content: typeof data.content === 'string' ? data.content : undefined,
        image: httpsUrl(Array.isArray(data.imageUrls) ? data.imageUrls[0] : undefined, baseUrl),
        companionType: nonempty(data.companionType),
        foodCategory: nonempty(data.foodCategory),
      };
    },
    /** 월별 Pick 캘린더 조회 */
    async getPickCalendar(year: number, month: number): Promise<CalendarData> {
      const data = record(await authorizedRequest(`/me/picks/calendar?year=${year}&month=${month}`));
      if (data.year !== year || data.month !== month || !Array.isArray(data.dates) || !Array.isArray(data.picks)) {
        throw new ApiError('캘린더를 불러오지 못했어요.');
      }
      return {
        dates: data.dates.flatMap((value) => {
          const { date, recordCount, representativeImageUrl } = record(value);
          if (typeof date !== 'string' || !isId(recordCount)) return [];
          return [{ date, recordCount, image: httpsUrl(representativeImageUrl, baseUrl) }];
        }),
        picks: data.picks.flatMap((value) => {
          const { pickId, date, restaurantName, status, reviewId, companionType, foodCategory, restaurantImageUrl } = record(value);
          if (
            (status !== 'SELECTED' && (status !== 'REVIEWED' || !isId(reviewId))) ||
            !isId(pickId) ||
            typeof date !== 'string' ||
            typeof restaurantName !== 'string'
          )
            return [];
          return [
            {
              pickId,
              date,
              restaurantName,
              image: httpsUrl(restaurantImageUrl, baseUrl),
              reviewId: status === 'REVIEWED' && isId(reviewId) ? reviewId : undefined,
              companionType: nonempty(companionType),
              foodCategory: nonempty(foodCategory),
            },
          ];
        }),
      };
    },
    async getMyPicks(period: PickPeriod): Promise<RecentPick[]> {
      const { restaurants } = record(await authorizedRequest(`/me/picks?period=${period}`));
      const invalid = () => new ApiError('최근 Pick을 불러오지 못했어요.');
      if (!Array.isArray(restaurants)) throw invalid();
      return restaurants
        .map((value) => {
          const { restaurantId, restaurantName, foodCategory, latestPickedAt, pickCount, representativeImageUrl } = record(value);
          if (
            !isId(restaurantId) ||
            typeof restaurantName !== 'string' ||
            !restaurantName.trim() ||
            typeof latestPickedAt !== 'string' ||
            !Number.isFinite(Date.parse(latestPickedAt)) ||
            !isId(pickCount)
          ) {
            throw invalid();
          }
          return {
            restaurantId,
            restaurantName,
            foodCategory: nonempty(foodCategory),
            latestPickedAt,
            pickCount,
            representativeImageUrl: httpsUrl(representativeImageUrl, baseUrl),
          };
        })
        .sort((first, second) => Date.parse(second.latestPickedAt) - Date.parse(first.latestPickedAt));
    },
    /** 식당의 미기록 Pick 전체 취소 */
    async deleteRestaurantPicks(restaurantId: number) {
      await authorizedRequest(`/me/picks/restaurants/${restaurantId}`, undefined, 'DELETE');
    },
    async savePick(recommendationSessionId: number, restaurantId: number) {
      const data = record(await authorizedRequest('/picks', { recommendationSessionId, restaurantId }));
      if (!isId(data.pickId) || data.restaurantId !== restaurantId || data.status !== 'SELECTED') {
        throw new ApiError('Pick 저장 응답을 확인할 수 없습니다.');
      }
      return data.pickId;
    },
  };
}
