import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type SelectedPhoto = {
  path: string;
  uri?: string;
  asset?: ImagePicker.ImagePickerAsset;
};

export const maxPhotos = 6;
const types = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

function mimeType(asset: ImagePicker.ImagePickerAsset) {
  return asset.mimeType || asset.file?.type || 'image/jpeg';
}

export async function choosePhotos(owner: string, listingId: string, remaining: number): Promise<SelectedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: remaining, quality: 0.85,
  });
  if (result.canceled) return [];
  return result.assets.slice(0, remaining).map((asset) => {
    const mime = mimeType(asset);
    if (!types.includes(mime)) throw new Error('Choose JPEG, PNG, WebP, or HEIC photos.');
    if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024) throw new Error('Choose photos smaller than 8 MB each.');
    return { path: [owner, listingId, randomUUID() + '.jpg'].join('/'), uri: asset.uri, asset };
  });
}

export async function photoBytes(asset: ImagePicker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(asset.uri);
  try {
    const longestSide = Math.max(asset.width, asset.height);
    if (longestSide > 1800) context.resize(asset.width >= asset.height ? { width: 1800 } : { height: 1800 });
    const image = await context.renderAsync();
    let encodedUri: string | undefined;
    try {
      const clean = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      encodedUri = clean.uri;
      const response = await fetch(encodedUri);
      if (!response.ok) throw new Error('Couldn’t prepare this photo. Choose it again.');
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 8 * 1024 * 1024) throw new Error('Choose photos smaller than 8 MB each.');
      return { bytes, mime: 'image/jpeg' };
    } finally {
      if (encodedUri?.startsWith('blob:')) URL.revokeObjectURL(encodedUri);
      image.release();
    }
  } finally {
    context.release();
  }
}
