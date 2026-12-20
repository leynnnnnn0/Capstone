"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import { ApiError } from "@/lib/api";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FieldError,
  ImageUploader,
  OptionGroupEditor,
  ProductBasicsCard,
  Product3DModelUploader,
  ProductWarrantyCard,
} from "@/components/products/ProductFormParts";
import { createProduct } from "@/features/products/product-api";
import { validateProductForm } from "@/lib/schemas/product-schema";
import type { Category, ProductFormErrors, ProductFormState } from "@/features/products/types";
import {
  appendProductFormData,
  createInitialProductForm,
  MAX_PRODUCT_IMAGES,
} from "@/features/products/product-utils";

export default function ProductCreateForm({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [data, setData] = useState<ProductFormState>(() => createInitialProductForm());
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const setField = <K extends keyof ProductFormState>(
    field: K,
    value: ProductFormState[K],
  ) => {
    setData((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const setBasicField = (
    field: "name" | "description" | "category_ids" | "unit" | "price_per_unit",
    value: ProductFormState[typeof field],
  ) => {
    setData((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const setWarrantyField = <K extends keyof ProductFormState["warranty"]>(
    field: K,
    value: ProductFormState["warranty"][K],
  ) => {
    setData((current) => ({
      ...current,
      warranty: { ...current.warranty, [field]: value },
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next[`warranty.${field}` as keyof ProductFormErrors];
      delete next.form;
      return next;
    });
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateProductForm(data);
    if (Object.keys(nextErrors).length > 0) {
      setErrors({ ...nextErrors, form: "Please fix the highlighted fields." });
      return;
    }

    setConfirmOpen(true);
  }

  async function createConfirmed() {
    setSubmitting(true);
    try {
      const product = await createProduct(appendProductFormData(data));
      toast.success("Product created successfully.");
      router.push(`/dashboard/products/${product.id}`);
    } catch (error) {
      setConfirmOpen(false);
      toast.error(error instanceof Error ? error.message : "Failed to create product.");
      if (error instanceof ApiError && error.errors) {
        setErrors(
          Object.entries(error.errors).reduce<ProductFormErrors>(
            (acc, [field, value]) => {
              acc[field as keyof ProductFormErrors] = Array.isArray(value)
                ? value[0]
                : value;
              return acc;
            },
            {},
          ),
        );
      } else {
        setErrors({ form: "Failed to create product. Please try again." });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="product-editor space-y-6">
      <ProductBasicsCard
        value={{
          name: data.name,
          description: data.description,
          category_ids: data.category_ids,
          unit: data.unit,
          price_per_unit: data.price_per_unit,
        }}
        categories={categories}
        errors={errors}
        onChange={setBasicField}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Product Images</CardTitle>
            <CardDescription>
              Drag images to reorder them. The first image becomes the product cover.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ImageUploader
              images={data.images}
              imageOrder={data.image_order}
              max={MAX_PRODUCT_IMAGES}
              error={errors.images}
              onChange={(images) => setField("images", images)}
              onOrderChange={(imageOrder) =>
                setField("image_order", imageOrder)
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3D Model</CardTitle>
            <CardDescription>Used by the AR product preview and measuring tool.</CardDescription>
          </CardHeader>
          <CardContent>
            <Product3DModelUploader
              modelFile={data.model_3d}
              hideEmptyPreview
              error={errors.model_3d}
              onChange={(file) => setField("model_3d", file)}
            />
          </CardContent>
        </Card>
      </div>

      <ProductWarrantyCard
        value={data.warranty}
        errors={errors}
        onChange={setWarrantyField}
      />

      <OptionGroupEditor
        groups={data.option_groups}
        errors={errors}
        onChange={(groups) => setField("option_groups", groups)}
      />

      {errors.form && <FieldError message={errors.form} />}

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white/95 px-5 py-4 shadow-lg shadow-slate-900/5 backdrop-blur sm:px-6">
        <p className="text-sm text-muted-foreground">Review the product details before saving.</p>
        <div className="ml-auto flex items-center gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/dashboard/products")}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Create Product"}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will add the product, warranty policy, option groups, images, and 3D model to the catalog.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Review</AlertDialogCancel>
            <AlertDialogAction
              disabled={submitting}
              onClick={(event) => {
                event.preventDefault();
                void createConfirmed();
              }}
            >
              {submitting ? "Creating..." : "Create Product"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
