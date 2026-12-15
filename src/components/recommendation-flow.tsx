import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  ApiError,
  companions,
  foodCategories,
  type Companion,
  type createPickeatApi,
  type FoodCategory,
  type PriceRange,
  type Recommendation,
  type Restaurant,
  type SelectedLocation,
} from '@/api/pickeat';
import {
  AnyCategory,
  CategoryOptions,
  ConditionStep,
  PickCompletion,
  PriceOptions,
  RecommendationAction,
  recommendationBackgrounds,
  recommendationColors,
  recommendationFonts,
  RecommendationLoading,
  RestaurantCard,
  ResultHeading,
  SituationOptions,
} from '@/components/recommendation-ui';

import { NavigationLinksDialog, RestaurantDetail } from '@/components/restaurant-detail';

type Step = 'situation' | 'category' | 'price' | 'loading' | 'result' | 'detail' | 'complete';
const allCategories = Object.keys(foodCategories) as FoodCategory[];
const initialRange = { min: 0, max: 20 };

/** 추천 조건과 Pick 저장 흐름 */
export function RecommendationFlow({
  api,
  location,
  onChangeLocation,
  onHome,
  onSessionExpired,
}: {
  api: Pick<ReturnType<typeof createPickeatApi>, 'recommend' | 'savePick' | 'getRestaurantDetails' | 'getNavigationLinks'>;
  location: SelectedLocation;
  onChangeLocation: () => void;
  onHome: () => void;
  onSessionExpired: () => void;
}) {
  useFonts(recommendationFonts);
  const [step, setStep] = useState<Step>('situation');
  const [companion, setCompanion] = useState<Companion>();
  const [category, setCategory] = useState<FoodCategory>('KOREAN');
  const [anyFood, setAnyFood] = useState(false);
  const [range, setRange] = useState<PriceRange>(initialRange);
  const [anyPrice, setAnyPrice] = useState(false);
  const [priceSelected, setPriceSelected] = useState(false);
  const [result, setResult] = useState<Recommendation>();
  const [selected, setSelected] = useState<Restaurant>();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [saved, setSaved] = useState<Restaurant>();
  const [savingId, setSavingId] = useState<number>();
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);

  function changeStep(next: Step) {
    setError('');
    setStep(next);
  }

  function back() {
    if (locked.current) return;
    if (navigationOpen) setNavigationOpen(false);
    else if (step === 'detail') changeStep('result');
    else if (step === 'complete') onHome();
    else if (step === 'situation') onChangeLocation();
    else if (step === 'category') changeStep('situation');
    else if (step === 'price') changeStep('category');
    else changeStep('price');
  }

  function restart() {
    setCompanion(undefined);
    setCategory('KOREAN');
    setAnyFood(false);
    setRange(initialRange);
    setAnyPrice(false);
    setPriceSelected(false);
    setResult(undefined);
    setSaved(undefined);
    setSelected(undefined);
    setConflict(false);
    changeStep('situation');
  }

  function report(failure: unknown, fallback: string) {
    if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
    else setError(failure instanceof ApiError ? failure.message : fallback);
  }

  /** 조건별 식당 추천 조회 */
  async function recommend() {
    if (locked.current || !companion || (!anyPrice && !priceSelected)) return;
    locked.current = true;
    changeStep('loading');
    setResult(undefined);
    try {
      const next = await api.recommend({
        latitude: location.latitude,
        longitude: location.longitude,
        foodCategories: anyFood ? allCategories : [category],
        companionType: companion,
        ...(anyPrice ? {} : { priceRange: { min: range.min * 10000, max: range.max * 10000 } }),
      });
      setResult(next);
      setConflict(false);
      changeStep('result');
    } catch (failure) {
      report(failure, '추천을 불러오지 못했어요. 다시 시도해 주세요.');
    } finally {
      locked.current = false;
    }
  }

  /** 추천 식당 Pick 저장 */
  async function save(restaurant: Restaurant, name: string) {
    if (locked.current || !result || conflict || saved) return;
    locked.current = true;
    setSavingId(restaurant.restaurantId);
    setError('');
    try {
      await api.savePick(result.sessionId, restaurant.restaurantId);
      setSaved({ ...restaurant, name });
      changeStep('complete');
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'PICK_003') {
        setConflict(true);
        setError('이 추천에는 이미 Pick이 기록되어 있어요.');
      } else {
        report(failure, 'Pick을 저장하지 못했어요. 다시 시도해 주세요.');
      }
    } finally {
      setSavingId(undefined);
      locked.current = false;
    }
  }

  const background = step === 'category' || step === 'result' || step === 'complete' ? recommendationBackgrounds[step] : undefined;

  return (
    <Modal animationType="none" onRequestClose={back} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider>
        <View style={styles.screen}>
          {!!background && <Image source={background} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />}
          <SafeAreaView style={styles.frame}>
            <StatusBar style="dark" />
            {step === 'situation' && (
              <ConditionStep
                onBack={back}
                footer={<RecommendationAction label="다음" onPress={() => changeStep('category')} disabled={!companion} />}
              >
                <SituationOptions value={companion} onChange={setCompanion} />
              </ConditionStep>
            )}
            {step === 'category' && (
              <ConditionStep
                key="category"
                onBack={back}
                footer={
                  <>
                    <AnyCategory checked={anyFood} onPress={() => setAnyFood(!anyFood)} />
                    <RecommendationAction label="다음" onPress={() => changeStep('price')} />
                  </>
                }
              >
                <CategoryOptions value={category} onChange={setCategory} />
              </ConditionStep>
            )}
            {step === 'price' && (
              <ConditionStep
                key="price"
                onBack={back}
                footer={<RecommendationAction label="다음" onPress={recommend} disabled={!anyPrice && !priceSelected} />}
              >
                <PriceOptions
                  range={range}
                  any={anyPrice}
                  onRange={(next) => {
                    setRange(next);
                    setAnyPrice(false);
                    setPriceSelected(true);
                  }}
                  onAny={() => setAnyPrice(!anyPrice)}
                />
              </ConditionStep>
            )}
            {step === 'loading' && <RecommendationLoading location={location.name} error={error} onRetry={recommend} onBack={back} />}
            {(step === 'result' || step === 'detail') && result && (
              <>
                <ScrollView
                  style={styles.scroll}
                  contentInsetAdjustmentBehavior="never"
                  accessibilityElementsHidden={step === 'detail'}
                  importantForAccessibility={step === 'detail' ? 'no-hide-descendants' : 'auto'}
                >
                  <ResultHeading location={location.name} radius={result.radiusMeters} onBack={back} disabled={savingId != null} />
                  <View style={styles.results}>
                    {result.items.length === 0 ? (
                      <>
                        <Text accessibilityLiveRegion="polite" style={styles.notice}>
                          조건에 맞는 맛집이 없어요.
                        </Text>
                        <RecommendationAction label="다시 추천받기" onPress={recommend} />
                      </>
                    ) : (
                      result.items.map((restaurant) => (
                        <RestaurantCard
                          key={restaurant.restaurantId}
                          restaurant={restaurant}
                          onOpen={() => {
                            setSelected(restaurant);
                            changeStep('detail');
                          }}
                        />
                      ))
                    )}
                    <RecommendationAction label="조건 다시 선택하기" onPress={restart} disabled={savingId != null} secondary />
                  </View>
                </ScrollView>
                {step === 'detail' && selected && (
                  <View style={StyleSheet.absoluteFill}>
                    <RestaurantDetail
                      key={selected.restaurantId}
                      id={selected.restaurantId}
                      load={api.getRestaurantDetails}
                      companion={companion ? companions[companion] : undefined}
                      onBack={back}
                      onSave={(name) => {
                        void save(selected, name);
                      }}
                      saving={savingId != null}
                      blocked={conflict}
                      feedback={error}
                    />
                  </View>
                )}
              </>
            )}
            {step === 'complete' && saved && (
              <>
                <View
                  style={styles.scroll}
                  accessibilityElementsHidden={navigationOpen}
                  importantForAccessibility={navigationOpen ? 'no-hide-descendants' : 'auto'}
                >
                  <PickCompletion name={saved.name} onHome={onHome} onRestart={restart} onNavigate={() => setNavigationOpen(true)} />
                </View>
                {navigationOpen && (
                  <NavigationLinksDialog id={saved.restaurantId} load={api.getNavigationLinks} onClose={() => setNavigationOpen(false)} />
                )}
              </>
            )}
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: recommendationColors.cream },
  frame: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  scroll: { flex: 1 },
  results: { paddingHorizontal: 24, paddingBottom: 28, gap: 16 },
  notice: { textAlign: 'center', color: '#795238', fontSize: 15, lineHeight: 22 },
});
