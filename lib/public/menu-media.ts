const ITEM_MEDIA_BY_NAME: Record<string, string> = {
  "Al-Qasr Royal Arabic Breakfast":
    "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=900&q=80",
  "Classic Continental Breakfast":
    "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
  "Wild Berry & Maple Pancakes":
    "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=900&q=80",
  "Saffron Naimi Lamb Kabsa":
    "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=900&q=80",
  "Grilled Wagyu Ribeye Steak":
    "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80",
  "Al-Qasr Signature Club Sandwich":
    "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=80",
  "Herb-Crusted Grilled Salmon":
    "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=900&q=80",
  "Saudi Coffee Dallah & Khalas Dates":
    "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80",
  "Fresh Pomegranate & Orange Juice":
    "https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=900&q=80",
  "Warm Sticky Date Pudding":
    "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=80",
};

const CATEGORY_FALLBACK: Record<string, string> = {
  "breakfast-bakery":
    "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=900&q=80",
  "main-courses":
    "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80",
  "beverages-desserts":
    "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80",
};

export function resolveMenuItemImage(input: {
  imageUrl: string | null;
  nameEn: string;
  categorySlug: string;
}): string {
  if (input.imageUrl && input.imageUrl.startsWith("https://")) {
    return input.imageUrl;
  }
  return (
    ITEM_MEDIA_BY_NAME[input.nameEn] ??
    CATEGORY_FALLBACK[input.categorySlug] ??
    "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80"
  );
}
