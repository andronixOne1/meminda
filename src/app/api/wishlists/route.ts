import { NextRequest, NextResponse } from "next/server";
import { readDb, updateWishlistInDb, WishlistRecord, logAnalyticsEvent } from "@/lib/db";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { hasProfanityInFields, PROFANITY_ERROR_KA } from "@/lib/profanity";

export async function GET(req: NextRequest) {
  const db = await readDb();
  const currentUser = await getCurrentUser();
  const { searchParams } = new URL(req.url);
  const usernameParam = searchParams.get("username")?.toLowerCase();
  const wishlistIdParam = searchParams.get("wishlistId");

  const usersPublic = db.users.map((u) => toPublicUser(u, currentUser?.id === u.id));

  let wishlists = db.wishlists;
  if (usernameParam) {
    const owner = db.users.find((u) => u.username.toLowerCase() === usernameParam);
    wishlists = owner ? wishlists.filter((w) => w.ownerId === owner.id) : [];
  }
  if (wishlistIdParam) {
    wishlists = wishlists.filter(
      (w) => w.id === wishlistIdParam || w.slug === wishlistIdParam
    );
  }

  // Strip guestCancelTokenHash from public responses
  const sanitizedItems = db.items.map((item) => {
    if (!item.reservation) return item;
    const { guestCancelTokenHash, ...safeReservation } = item.reservation;
    void guestCancelTokenHash;
    return {
      ...item,
      reservation: safeReservation,
    };
  });

  return NextResponse.json({
    users: usersPublic,
    wishlists,
    items: sanitizedItems,
    currentUser: currentUser ? toPublicUser(currentUser, true) : null,
  });
}

export async function POST(req: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const title = (body.title || "").trim();
    const description = (body.description || "").trim();
    const occasion = body.occasion || "birthday";
    const eventDate = body.eventDate || undefined;

    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    if (hasProfanityInFields(title, description)) {
      return NextResponse.json({ error: PROFANITY_ERROR_KA }, { status: 400 });
    }

    const db = await readDb();
    const id = `wl-${Date.now()}`;
    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${currentUser.username}-${slugBase || Date.now()}`;

    const newWishlist: WishlistRecord = {
      id,
      slug,
      ownerId: currentUser.id,
      title,
      description:
        description || "აირჩიეთ და დაჯავშნეთ სასურველი საჩუქარი სიიდან 🎁",
      occasion,
      eventDate,
      isPublic: body.isPublic !== false,
      createdAt: new Date().toISOString(),
    };

    await updateWishlistInDb(newWishlist);

    await logAnalyticsEvent({
      eventType: "wishlist_created",
      userId: currentUser.id,
      userGender: currentUser.gender,
      userAge: currentUser.age,
      isMinorUnder16: currentUser.isMinorUnder16,
      wishlistId: newWishlist.id,
      metadata: {
        occasion: newWishlist.occasion,
        title: newWishlist.title,
      },
    });

    return NextResponse.json({ wishlist: newWishlist });
  } catch {
    return NextResponse.json({ error: "Failed to create wishlist" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const wishlistId = body.wishlistId;
    if (!wishlistId || typeof body.isPublic !== "boolean") {
      return NextResponse.json(
        { error: "wishlistId and boolean isPublic are required" },
        { status: 400 }
      );
    }

    const db = await readDb();
    const wl = db.wishlists.find((w) => w.id === wishlistId);
    if (!wl || wl.ownerId !== currentUser.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    wl.isPublic = body.isPublic;
    await updateWishlistInDb(wl);

    return NextResponse.json({ ok: true, wishlist: wl });
  } catch {
    return NextResponse.json(
      { error: "Failed to update wishlist visibility" },
      { status: 500 }
    );
  }
}
