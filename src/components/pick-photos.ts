import { File } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Platform } from 'react-native';

import { ApiError, maxProfilePhotoBytes, profilePhotoSizeError, profilePhotoType } from '@/api/pickeat';

export type PickedPhoto = { uri: string; bytes: ArrayBuffer };

export function releasePhoto(uri: string) {
  if (Platform.OS === 'web') URL.revokeObjectURL(uri);
}

/** 시스템 사진 선택과 원본 검사 */
export async function pickPhotos(limit: number): Promise<PickedPhoto[]> {
  const result = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
  });
  if (result.canceled) return [];
  try {
    if (result.assets.length > limit) throw new ApiError('사진은 최대 5장까지 첨부할 수 있어요.');
    const photos: PickedPhoto[] = [];
    for (const asset of result.assets) {
      const file = asset.file ?? new File(asset.uri);
      if (file.size > maxProfilePhotoBytes) throw new ApiError(profilePhotoSizeError);
      const bytes = await file.arrayBuffer();
      profilePhotoType(bytes);
      photos.push({ uri: asset.uri, bytes });
    }
    return photos;
  } catch (error) {
    result.assets.forEach((asset) => releasePhoto(asset.uri));
    throw error;
  }
}
