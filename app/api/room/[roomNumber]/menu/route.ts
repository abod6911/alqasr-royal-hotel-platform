import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { resolveMenuItemImage } from "@/lib/public/menu-media";
import {
  requireActiveStaySession,
  withApiErrorHandling,
} from "@/lib/security";
import { getRoomServiceMenu } from "@/services/room-service.service";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async (
    _req: Request,
    context: { params: Promise<{ roomNumber: string }> }
  ) => {
    const { roomNumber } = await context.params;
    await requireActiveStaySession(roomNumber);

    const [categories, settings] = await Promise.all([
      getRoomServiceMenu(),
      prisma.hotelSettings.findUnique({
        where: { id: "default" },
        select: { currency: true },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      currency: settings?.currency ?? "SAR",
      categories: categories.map((cat) => ({
        id: cat.id,
        slug: cat.slug,
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
        descriptionAr: cat.descriptionAr,
        descriptionEn: cat.descriptionEn,
        items: cat.items.map((item) => ({
          id: item.id,
          nameAr: item.nameAr,
          nameEn: item.nameEn,
          descriptionAr: item.descriptionAr,
          descriptionEn: item.descriptionEn,
          price: Number(item.price),
          imageUrl: resolveMenuItemImage({
            imageUrl: item.imageUrl,
            nameEn: item.nameEn,
            categorySlug: cat.slug,
          }),
        })),
      })),
    });
  }
);
