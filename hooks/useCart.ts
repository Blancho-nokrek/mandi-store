"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { CART_STORAGE_KEY, getEffectivePrice } from "@/lib/constants";
import type { CartItem, Product } from "@/types/database";

export const CART_UPDATED_EVENT = "mandi-cart-updated";

function serializeVariants(variants: Record<string, string> | undefined | null): string {
  if (!variants) return "{}";
  const sortedKeys = Object.keys(variants).sort();
  const normalized: Record<string, string> = {};
  for (const key of sortedKeys) {
    if (variants[key] !== undefined && variants[key] !== "") {
      normalized[key] = variants[key];
    }
  }
  return JSON.stringify(normalized);
}

function makeVariantMatchKey(
  productId: string,
  selectedVariants: Record<string, string> | undefined | null
): string {
  return `${productId}::${serializeVariants(selectedVariants)}`;
}

function readGuestCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as CartItem[];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function notifyCartUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_UPDATED_EVENT));
  }
}

export interface UseCartResult {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  loading: boolean;
  addItem: (
    product: Product,
    quantity?: number,
    selectedVariants?: Record<string, string>
  ) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

export function useCart(): UseCartResult {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const userIdRef = useRef<string | null>(null);
  const isMergingRef = useRef<boolean>(false);

  const loadAuthenticatedCart = useCallback(async (userId: string): Promise<CartItem[]> => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("cart_items")
      .select("*, product:products(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (error || !data) {
      return [];
    }

    return (data as CartItem[]).filter((row) => Boolean(row.product));
  }, []);

  const mergeGuestCartIntoSupabase = useCallback(async (userId: string): Promise<void> => {
    if (isMergingRef.current) return;
    const guestItems = readGuestCart();
    if (guestItems.length === 0) return;

    isMergingRef.current = true;
    try {
      const supabase = createClient();
      const { data: existingRows } = await supabase
        .from("cart_items")
        .select("id, product_id, quantity, selected_variants")
        .eq("user_id", userId);

      const existingMap = new Map<string, { id: string; quantity: number }>();
      for (const row of (existingRows ?? []) as Array<{
        id: string;
        product_id: string;
        quantity: number;
        selected_variants: Record<string, string> | null;
      }>) {
        const key = makeVariantMatchKey(row.product_id, row.selected_variants);
        existingMap.set(key, { id: row.id, quantity: row.quantity });
      }

      for (const guestItem of guestItems) {
        const variants = guestItem.selected_variants ?? {};
        const key = makeVariantMatchKey(guestItem.product_id, variants);
        const existing = existingMap.get(key);
        const maxStock = guestItem.product?.stock && guestItem.product.stock > 0
          ? guestItem.product.stock
          : 99;

        if (existing) {
          const mergedQty = Math.min(existing.quantity + guestItem.quantity, maxStock);
          await supabase
            .from("cart_items")
            .update({ quantity: mergedQty })
            .eq("id", existing.id)
            .eq("user_id", userId);
        } else {
          await supabase.from("cart_items").insert({
            user_id: userId,
            product_id: guestItem.product_id,
            quantity: Math.min(Math.max(1, guestItem.quantity), maxStock),
            selected_variants: variants,
          });
        }
      }

      writeGuestCart([]);
      notifyCartUpdated();
    } finally {
      isMergingRef.current = false;
    }
  }, []);

  const refreshCart = useCallback(async () => {
    setLoading(true);
    try {
      if (!isSupabaseConfigured()) {
        userIdRef.current = null;
        setItems(readGuestCart());
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        userIdRef.current = user.id;
        await mergeGuestCartIntoSupabase(user.id);
        const synced = await loadAuthenticatedCart(user.id);
        setItems(synced);
      } else {
        userIdRef.current = null;
        setItems(readGuestCart());
      }
    } catch {
      setItems(readGuestCart());
    } finally {
      setLoading(false);
    }
  }, [loadAuthenticatedCart, mergeGuestCartIntoSupabase]);

  useEffect(() => {
    void refreshCart();

    const handleCartEvent = () => {
      void refreshCart();
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) {
        void refreshCart();
      }
    };

    window.addEventListener(CART_UPDATED_EVENT, handleCartEvent);
    window.addEventListener("storage", handleStorageEvent);

    let unsubscribe: (() => void) | null = null;
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_IN" && session?.user) {
          userIdRef.current = session.user.id;
          void refreshCart();
        } else if (event === "SIGNED_OUT") {
          userIdRef.current = null;
          setItems(readGuestCart());
          notifyCartUpdated();
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    }

    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, handleCartEvent);
      window.removeEventListener("storage", handleStorageEvent);
      if (unsubscribe) unsubscribe();
    };
  }, [refreshCart]);

  const addItem = useCallback(
    async (
      product: Product,
      quantity = 1,
      selectedVariants: Record<string, string> = {}
    ): Promise<void> => {
      const safeQty = Math.max(1, Math.floor(quantity));
      const maxStock = product.stock > 0 ? product.stock : 99;
      const key = makeVariantMatchKey(product.id, selectedVariants);

      if (isSupabaseConfigured() && userIdRef.current) {
        const supabase = createClient();
        const userId = userIdRef.current;
        const existing = items.find(
          (item) => makeVariantMatchKey(item.product_id, item.selected_variants) === key
        );

        if (existing) {
          const nextQty = Math.min(existing.quantity + safeQty, maxStock);
          await supabase
            .from("cart_items")
            .update({ quantity: nextQty })
            .eq("id", existing.id)
            .eq("user_id", userId);
        } else {
          await supabase.from("cart_items").insert({
            user_id: userId,
            product_id: product.id,
            quantity: Math.min(safeQty, maxStock),
            selected_variants: selectedVariants,
          });
        }

        const synced = await loadAuthenticatedCart(userId);
        setItems(synced);
        notifyCartUpdated();
        return;
      }

      const current = readGuestCart();
      const existingIndex = current.findIndex(
        (item) => makeVariantMatchKey(item.product_id, item.selected_variants) === key
      );

      let updated: CartItem[];
      if (existingIndex >= 0) {
        updated = current.map((item, idx) =>
          idx === existingIndex
            ? {
                ...item,
                quantity: Math.min(item.quantity + safeQty, maxStock),
                product,
              }
            : item
        );
      } else {
        const newItem: CartItem = {
          id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          product_id: product.id,
          quantity: Math.min(safeQty, maxStock),
          selected_variants: selectedVariants,
          created_at: new Date().toISOString(),
          product,
        };
        updated = [...current, newItem];
      }

      writeGuestCart(updated);
      setItems(updated);
      notifyCartUpdated();
    },
    [items, loadAuthenticatedCart]
  );

  const removeItem = useCallback(
    async (itemId: string): Promise<void> => {
      if (isSupabaseConfigured() && userIdRef.current) {
        const supabase = createClient();
        const userId = userIdRef.current;
        await supabase.from("cart_items").delete().eq("id", itemId).eq("user_id", userId);
        setItems((prev) => prev.filter((item) => item.id !== itemId));
        notifyCartUpdated();
        return;
      }

      const updated = readGuestCart().filter((item) => item.id !== itemId);
      writeGuestCart(updated);
      setItems(updated);
      notifyCartUpdated();
    },
    []
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number): Promise<void> => {
      if (quantity <= 0) {
        await removeItem(itemId);
        return;
      }

      const target = items.find((item) => item.id === itemId);
      const maxStock =
        target?.product?.stock && target.product.stock > 0 ? target.product.stock : 99;
      const clampedQty = Math.min(Math.max(1, Math.floor(quantity)), maxStock);

      if (isSupabaseConfigured() && userIdRef.current) {
        const supabase = createClient();
        const userId = userIdRef.current;
        await supabase
          .from("cart_items")
          .update({ quantity: clampedQty })
          .eq("id", itemId)
          .eq("user_id", userId);

        setItems((prev) =>
          prev.map((item) => (item.id === itemId ? { ...item, quantity: clampedQty } : item))
        );
        notifyCartUpdated();
        return;
      }

      const updated = readGuestCart().map((item) =>
        item.id === itemId ? { ...item, quantity: clampedQty } : item
      );
      writeGuestCart(updated);
      setItems(updated);
      notifyCartUpdated();
    },
    [items, removeItem]
  );

  const clearCart = useCallback(async (): Promise<void> => {
    if (isSupabaseConfigured() && userIdRef.current) {
      const supabase = createClient();
      await supabase.from("cart_items").delete().eq("user_id", userIdRef.current);
    }
    writeGuestCart([]);
    setItems([]);
    notifyCartUpdated();
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (!item.product) return sum;
        const unit = getEffectivePrice(item.product.price, item.product.discount_price);
        return sum + unit * item.quantity;
      }, 0),
    [items]
  );

  return {
    items,
    itemCount,
    subtotal,
    loading,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    refreshCart,
  };
}
