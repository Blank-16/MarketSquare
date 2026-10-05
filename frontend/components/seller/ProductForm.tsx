"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Category, Product, ProductPayload, ProductVariantPayload } from "@/types/catalog";

type VariantDraft = ProductVariantPayload & { attributeName: string; attributeValue: string };

interface ProductFormProps {
  categories: Category[];
  initialProduct?: Product;
  pending: boolean;
  error?: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (payload: ProductPayload) => void;
}

function blankVariant(): VariantDraft {
  return {
    sku: "",
    name: "",
    price: 0,
    compareAtPrice: null,
    stockQuantity: 0,
    attributes: {},
    attributeName: "",
    attributeValue: "",
  };
}

export function ProductForm({
  categories,
  initialProduct,
  pending,
  error,
  submitLabel,
  onCancel,
  onSubmit,
}: ProductFormProps) {
  const initialCategory =
    categories.find((category) => category.name === initialProduct?.categoryName)?.id ?? "";
  const [title, setTitle] = useState(initialProduct?.title ?? "");
  const [brand, setBrand] = useState(initialProduct?.brand ?? "");
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [categoryId, setCategoryId] = useState(initialCategory);
  const [maxOrderQuantity, setMaxOrderQuantity] = useState(
    initialProduct?.maxOrderQuantity ? String(initialProduct.maxOrderQuantity) : "",
  );
  const [imageUrls, setImageUrls] = useState(initialProduct?.imageUrls.join("\n") ?? "");
  const [variants, setVariants] = useState<VariantDraft[]>(
    () =>
      initialProduct?.variants.map((variant) => {
        const attribute = Object.entries(variant.attributes)[0];
        return {
          sku: variant.sku,
          name: variant.name,
          price: variant.price,
          compareAtPrice: variant.compareAtPrice,
          stockQuantity: variant.stockQuantity,
          attributes: variant.attributes,
          attributeName: attribute?.[0] ?? "",
          attributeValue: attribute?.[1] ?? "",
        };
      }) ?? [blankVariant()],
  );

  function updateVariant(index: number, patch: Partial<VariantDraft>) {
    setVariants((current) =>
      current.map((variant, variantIndex) => (variantIndex === index ? { ...variant, ...patch } : variant)),
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const normalizedVariants = variants.map(({ attributeName, attributeValue, ...variant }) => ({
      ...variant,
      sku: variant.sku.trim().toUpperCase(),
      name: variant.name.trim(),
      attributes:
        attributeName.trim() && attributeValue.trim()
          ? { [attributeName.trim()]: attributeValue.trim() }
          : {},
    }));
    const stock = normalizedVariants.reduce((sum, variant) => sum + variant.stockQuantity, 0);
    const price = Math.min(...normalizedVariants.map((variant) => variant.price));
    onSubmit({
      title: title.trim(),
      brand: brand.trim(),
      description: description.trim(),
      categoryId,
      price,
      stockQuantity: stock,
      imageUrls: imageUrls
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
      variants: normalizedVariants,
      maxOrderQuantity: maxOrderQuantity ? parseInt(maxOrderQuantity, 10) : null,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="surface-card rounded-xl p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Product information</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold sm:col-span-2">
            Product title
            <input
              required
              minLength={3}
              maxLength={220}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line px-3 font-normal"
            />
          </label>
          <label className="text-sm font-semibold">
            Brand
            <input
              required
              maxLength={120}
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line px-3 font-normal"
            />
          </label>
          <label className="text-sm font-semibold">
            Category
            <select
              required
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3 font-normal"
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold sm:col-span-2">
            Purchase limit per customer / order{" "}
            <span className="font-normal text-ink-500">
              (optional, maximum quantity a buyer can purchase)
            </span>
            <input
              type="number"
              min={1}
              max={999}
              value={maxOrderQuantity}
              onChange={(event) => setMaxOrderQuantity(event.target.value)}
              placeholder="No limit (leave blank)"
              className="mt-1 h-11 w-full rounded-xl border border-line px-3 font-normal"
            />
          </label>
          <label className="text-sm font-semibold sm:col-span-2">
            Description
            <textarea
              required
              minLength={10}
              maxLength={10000}
              rows={6}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-normal"
            />
          </label>
          <label className="text-sm font-semibold sm:col-span-2">
            Image URLs <span className="font-normal text-ink-500">(one HTTPS URL per line)</span>
            <textarea
              rows={3}
              value={imageUrls}
              onChange={(event) => setImageUrls(event.target.value)}
              placeholder="https://images.example.com/product.jpg"
              className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-normal"
            />
          </label>
        </div>
      </section>

      <section className="surface-card rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">SKUs and variants</h2>
            <p className="mt-1 text-xs text-ink-500">
              Each purchasable option has its own price and stock ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVariants((current) => [...current, blankVariant()])}
            className="flex items-center gap-1 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-brand-600"
          >
            <Plus aria-hidden="true" size={16} /> Add option
          </button>
        </div>
        <div className="mt-5 space-y-4">
          {variants.map((variant, index) => (
            <fieldset key={index} className="rounded-xl border border-line bg-slate-50 p-4">
              <legend className="px-2 text-sm font-semibold tracking-tight">Option {index + 1}</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-semibold">
                  Option name
                  <input
                    required
                    maxLength={160}
                    value={variant.name}
                    onChange={(event) => updateVariant(index, { name: event.target.value })}
                    placeholder="Black / 128 GB"
                    className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold">
                  SKU
                  <input
                    required
                    maxLength={80}
                    pattern="[A-Za-z0-9._-]+"
                    value={variant.sku}
                    onChange={(event) => updateVariant(index, { sku: event.target.value })}
                    placeholder="PHONE-BLK-128"
                    className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal uppercase"
                  />
                </label>
                <label className="text-xs font-semibold">
                  Stock
                  <input
                    required
                    type="number"
                    min={0}
                    max={10000000}
                    value={variant.stockQuantity}
                    onChange={(event) => updateVariant(index, { stockQuantity: Number(event.target.value) })}
                    className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold">
                  Sale price (USD)
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={variant.price}
                    onChange={(event) => updateVariant(index, { price: Number(event.target.value) })}
                    className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold">
                  List price (optional)
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={variant.compareAtPrice ?? ""}
                    onChange={(event) =>
                      updateVariant(index, {
                        compareAtPrice: event.target.value ? Number(event.target.value) : null,
                      })
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold">
                    Attribute
                    <input
                      maxLength={80}
                      value={variant.attributeName}
                      onChange={(event) => updateVariant(index, { attributeName: event.target.value })}
                      placeholder="Color"
                      className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Value
                    <input
                      maxLength={160}
                      value={variant.attributeValue}
                      onChange={(event) => updateVariant(index, { attributeValue: event.target.value })}
                      placeholder="Black"
                      className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm font-normal"
                    />
                  </label>
                </div>
              </div>
              {variants.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setVariants((current) => current.filter((_, variantIndex) => variantIndex !== index))
                  }
                  className="mt-3 flex items-center gap-1 text-xs font-semibold text-danger-500"
                >
                  <Trash2 aria-hidden="true" size={14} /> Remove option
                </button>
              )}
            </fieldset>
          ))}
        </div>
      </section>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-primary px-6 py-3 text-sm font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-60"
        >
          {pending ? "Saving" : submitLabel}
        </button>
      </div>
    </form>
  );
}
