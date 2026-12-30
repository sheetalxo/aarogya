const CATEGORY_IMAGE_MAP: Record<string, string> = {
  'pain-relief': '/images/cat-pain-relief.jpg',
  vitamins: '/images/cat-vitamins.jpg',
  'digestive-care': '/images/cat-digestive.jpg',
  'personal-care': '/images/cat-personal-care.jpg',
  'first-aid': '/images/cat-first-aid.jpg',
  other: '/images/cat-other.jpg',
};

export function getCategoryImage(slug?: string | null, name?: string | null): string {
  const normalizedSlug = (slug || '').trim().toLowerCase();
  if (normalizedSlug && CATEGORY_IMAGE_MAP[normalizedSlug]) {
    return CATEGORY_IMAGE_MAP[normalizedSlug];
  }

  const normalizedName = (name || '').trim().toLowerCase();
  if (normalizedName.includes('pain') || normalizedName.includes('fever')) {
    return CATEGORY_IMAGE_MAP['pain-relief'];
  }
  if (normalizedName.includes('vitamin') || normalizedName.includes('supplement')) {
    return CATEGORY_IMAGE_MAP.vitamins;
  }
  if (normalizedName.includes('digest') || normalizedName.includes('stomach') || normalizedName.includes('gut')) {
    return CATEGORY_IMAGE_MAP['digestive-care'];
  }
  if (normalizedName.includes('personal') || normalizedName.includes('skin') || normalizedName.includes('hygiene')) {
    return CATEGORY_IMAGE_MAP['personal-care'];
  }
  if (normalizedName.includes('first aid') || normalizedName.includes('wound') || normalizedName.includes('antiseptic')) {
    return CATEGORY_IMAGE_MAP['first-aid'];
  }
  return CATEGORY_IMAGE_MAP.other;
}
