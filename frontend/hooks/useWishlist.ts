"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { wishlistService } from "@/services/wishlistService";
import { useAuthStore } from "@/hooks/useAuthStore";

/** Centralizes wishlist state so ProductCard, the product detail page, and the wishlist page all
 * share one cached list and stay in sync after a toggle, instead of each re-fetching separately. */
export function useWishlist() {
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);

  const { data: items } = useQuery({
    queryKey: ["wishlist"],
    queryFn: wishlistService.list,
    enabled: Boolean(email),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["wishlist"] });

  const addMutation = useMutation({ mutationFn: wishlistService.add, onSuccess: invalidate });
  const removeMutation = useMutation({ mutationFn: wishlistService.remove, onSuccess: invalidate });

  const wishlistedProductIds = new Set(items?.map((item) => item.productId) ?? []);

  function toggle(productId: string) {
    if (wishlistedProductIds.has(productId)) {
      removeMutation.mutate(productId);
    } else {
      addMutation.mutate(productId);
    }
  }

  return {
    items: items ?? [],
    isWishlisted: (productId: string) => wishlistedProductIds.has(productId),
    toggle,
    isPending: addMutation.isPending || removeMutation.isPending,
  };
}
