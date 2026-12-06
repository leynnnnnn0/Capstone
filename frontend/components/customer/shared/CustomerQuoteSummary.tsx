"use client";

import { customerRecordSurfaceClass } from "@/components/customer/shared/customer-surfaces";
import { useState } from "react";
import Image from "next/image";
import { Calculator, CalendarDays, CheckCircle2, Download, FileText, Images, Layers, Maximize2, Package, PenLine } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import CustomerSignatureDialog from "@/components/customer/shared/CustomerSignatureDialog";
import { quotationPdfUrl } from "@/features/admin-appointments/admin-appointment-api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { normalizeAssetUrl } from "@/features/products/product-utils";
import { formatPeso } from "@/features/customer/customer-utils";
import { formatDimensionAsCentimeters } from "@/features/quotes/quote-utils";
import type { CustomerAppointment, CustomerQuotation, CustomerQuotationItem, CustomerQuotationItemImage } from "@/features/customer/types";
import type { Product, ProductImage, ResourceCollection } from "@/features/products/types";

export default function CustomerQuoteSummary({
  quotation,
  signerName,
  canSign = true,
  canDownload = true,
  onSigned,
  onApprove,
  approving = false,
  appointment,
}: {
  quotation?: CustomerQuotation | null;
  signerName?: string | null;
  canSign?: boolean;
  canDownload?: boolean;
  onSigned?: () => void;
  onApprove?: () => void | Promise<void>;
  approving?: boolean;
  appointment?: CustomerAppointment;
}) {
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [photoItemId, setPhotoItemId] = useState<number | null>(null);
  const items = quotation?.items ?? [];

  const showSignAction = canSign && items.every((item) => item.status === "approved");

  if (!quotation || items.length === 0) {
    return (
      <div className={`rounded-xl border border-dashed bg-card p-6 ${customerRecordSurfaceClass}`}>
        <p className="text-sm font-medium text-[#101820]">No quote items yet</p>
        <p className="mt-1 text-sm text-[#667584]">
          Quote details will appear once your selected items are prepared.
        </p>
      </div>
    );
  }

  const totalEstimate = quotation.total || quotation.subtotal - quotation.discount;
  const isSigned = quotation.signature_status === "signed";
  const needsResign = quotation.signature_status === "needs_resign";
  const visibleItems = showAllItems ? items : items.slice(0, 1);
  const activePhotoItem = items.find((item) => item.id === photoItemId) ?? null;
  canDownload = isSigned;

  return (
    <section id="customer-quotation" className={`@container min-w-0 scroll-mt-24 rounded-xl border bg-card p-4 sm:p-5 ${customerRecordSurfaceClass}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <FileText className="size-4 text-primary" />
            <h2 className="text-sm font-semibold text-slate-950">Quotation</h2>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {quotation.created_at ? `Created ${formatDate(quotation.created_at)}` : "Quote summary"}
          </p>
          {quotation.expires_at && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <CalendarDays className="size-3" />
              Valid until {formatDate(quotation.expires_at)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {canDownload && (
            <Button asChild type="button" variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
              <a href={quotationPdfUrl(quotation.id)} target="_blank" rel="noreferrer">
                <Download className="size-3.5" />
                Download
              </a>
            </Button>
          )}
          {showSignAction && (
            <Button
              type="button"
              variant={isSigned ? "outline" : "default"}
              size="sm"
              className="h-7 gap-1.5 text-xs"
              onClick={() => setSignOpen(true)}
            >
              {isSigned ? <CheckCircle2 className="size-3.5" /> : <PenLine className="size-3.5" />}
              {isSigned ? "Signed" : needsResign ? "Sign Again" : "Sign"}
            </Button>
          )}
          <Badge variant="outline" className="text-xs">
            {items.length} item{items.length === 1 ? "" : "s"}
          </Badge>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {visibleItems.map((item, index) => (
          <ReadonlyQuoteItem
            key={item.id}
            item={item}
            index={index}
            onOpenPhotos={() => setPhotoItemId(item.id)}
            appointmentStatus={appointment?.status ?? ""}
          />
        ))}
      </div>
      {items.length > 1 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 h-8 w-full text-xs"
          onClick={() => setShowAllItems((value) => !value)}
        >
          {showAllItems ? "Show Less" : `Show All ${items.length} Items`}
        </Button>
      )}

      <Separator className="my-5" />

      <div className="space-y-3">
        <SummaryRow label="All items subtotal" value={formatPeso(quotation.subtotal)} />
        {(quotation.charges ?? []).map((charge, index) => (
          <SummaryRow key={index} label={charge.name} value={formatPeso(Number(charge.amount))} />
        ))}
        {quotation.discount > 0 && (
          <SummaryRow label="Discount" value={`-${formatPeso(quotation.discount)}`} />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-4">
        <div className="flex items-center gap-3">
          <Calculator className="size-5 text-slate-900" />
          <div>
            <p className="text-sm font-semibold text-slate-950">Total Estimate</p>
            <p className="text-xs text-emerald-700">
              {quotation.items.length} quoted item{quotation.items.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <p className="text-sm font-semibold text-emerald-600">{formatPeso(totalEstimate)}</p>
      </div>

      {quotation.notes && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm leading-relaxed text-amber-700">
          {quotation.notes}
        </p>
      )}

      {onApprove && (
        <Button type="button" className="mt-4 w-full" disabled={approving || submittingApproval} onClick={() => setApprovalOpen(true)}>
          {approving ? "Approving…" : "Approve quotation"}
        </Button>
      )}

      <Dialog open={approvalOpen && Boolean(onApprove)} onOpenChange={(open) => {
        if (!approving && !submittingApproval) setApprovalOpen(open);
      }}>
        <DialogContent showCloseButton={!approving && !submittingApproval}>
          <DialogHeader>
            <DialogTitle>Approve this quotation?</DialogTitle>
            <DialogDescription>
              Please confirm that you have reviewed the items, prices, and quotation details before approving.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/30 p-4 text-sm">
            <span>{items.length} quoted item{items.length === 1 ? "" : "s"}</span>
            <span className="font-semibold">{formatPeso(totalEstimate)}</span>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={approving || submittingApproval} onClick={() => setApprovalOpen(false)}>
              Go back
            </Button>
            <Button type="button" disabled={approving || submittingApproval} onClick={async () => {
              if (!onApprove || approving || submittingApproval) return;
              setSubmittingApproval(true);
              try {
                await onApprove();
                setApprovalOpen(false);
              } finally {
                setSubmittingApproval(false);
              }
            }}>
              {approving || submittingApproval ? "Approving…" : "Confirm approval"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isSigned && quotation.customer_signed_at && (
        <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">
          Signed by {quotation.customer_signature_name ?? "customer"} on {formatDate(quotation.customer_signed_at)}.
        </p>
      )}

      {needsResign && showSignAction && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
          This quotation changed after it was signed. Please review and sign again.
        </p>
      )}

      {showSignAction && (
        <CustomerSignatureDialog
          quotationId={quotation.id}
          defaultName={signerName}
          open={signOpen}
          onOpenChange={setSignOpen}
          onSigned={() => onSigned?.()}
        />
      )}
      {activePhotoItem && (
        <ReadonlyPhotoDialog
          item={activePhotoItem}
          open={photoItemId !== null}
          onOpenChange={(open) => {
            if (!open) setPhotoItemId(null);
          }}
        />
      )}
    </section>
  );
}

function ReadonlyQuoteItem({
  item,
  index,
  onOpenPhotos,
  appointmentStatus
}: {
  item: CustomerQuotationItem;
  index: number;
    onOpenPhotos: () => void;
  appointmentStatus: string
}) {
  const optionsTotal = Number(item.options_amount || 0);
  const image = productImage(item.product);
  const options = item.options ?? [];
  const beforeImages = item.before_images ?? [];
  const afterImages = item.after_images ?? [];
  const photoCount = beforeImages.length + afterImages.length;

  return (
    <article className="overflow-hidden rounded-lg border border-slate-200">
      <div className="flex flex-col items-start gap-3 p-3 @min-[22rem]:flex-row @min-[22rem]:justify-between @min-[22rem]:p-4">
        <div className="flex min-w-0 gap-3">
          {image && (
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
              <Image
                src={image}
                alt={item.name}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          )}
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary">
            {index + 1}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="wrap-anywhere text-sm font-semibold leading-tight text-slate-950">
                {item.name}
              </h3>
              <Badge
                variant="outline"
                className="h-5 rounded-full px-2 text-[10px] font-medium"
              >
                {formatItemStatus(item.status)}
              </Badge>
            </div>
            {item.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                {item.description}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {item.width && item.height && (
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] text-slate-700">
                  {formatDimensionAsCentimeters(item.width)} x {formatDimensionAsCentimeters(item.height)} cm
                </span>
              )}
              {item.thickness && (
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] text-slate-700">
                  Depth {item.thickness} mm
                </span>
              )}
              <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] text-slate-700">
                {item.pieces} pc
              </span>
            </div>
          </div>
        </div>
        <p className="self-end text-right text-sm font-semibold text-primary @min-[22rem]:self-start">
          {formatPeso(item.total_amount)}
        </p>
      </div>

      {options.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            <Layers className="size-4" />
            Material Options
          </div>
          <div className="space-y-1">
            {options.map((option) => (
              <div
                key={option.id}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-slate-500">
                  {option.group_name}:{" "}
                  <span className="font-medium text-slate-950">
                    {option.option_name}
                  </span>
                </span>
                <span className="text-slate-500">
                  {Number(option.price_modifier) > 0
                    ? `+${formatPeso(Number(option.price_modifier))}`
                    : "Included"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {appointmentStatus != "pending" && (
        <div className="border-t border-slate-200 bg-white px-4 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-auto min-h-8 w-full gap-2 whitespace-normal py-1.5 text-xs"
            onClick={onOpenPhotos}
          >
            <Images className="size-3.5" />
            View Before / After Photos
            {photoCount > 0 && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                {photoCount}
              </span>
            )}
          </Button>
        </div>
      )}

      <div className="border-t border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-2">
            <Package className="size-4" />
            Base price
          </span>
          <span>{formatPeso(Number(item.total_amount) - optionsTotal)}</span>
        </div>
        {optionsTotal > 0 && (
          <div className="mt-1 flex items-center justify-between gap-3 text-xs text-emerald-600">
            <span>Options</span>
            <span>+{formatPeso(optionsTotal)}</span>
          </div>
        )}
      </div>
    </article>
  );
}

function ReadonlyPhotoDialog({
  item,
  open,
  onOpenChange,
}: {
  item: CustomerQuotationItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [previewImage, setPreviewImage] = useState<CustomerQuotationItemImage | null>(null);
  const previewSrc = normalizeAssetUrl(previewImage?.image_url || previewImage?.url);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-medium">{item.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <ReadonlyImageGroup title="Before photos" images={item.before_images} onPreview={setPreviewImage} />
            <ReadonlyImageGroup title="After photos" images={item.after_images} onPreview={setPreviewImage} />
            {(item.before_images ?? []).length + (item.after_images ?? []).length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                No photos uploaded yet.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(previewImage)} onOpenChange={(nextOpen) => !nextOpen && setPreviewImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-medium">{previewImage?.caption ?? "Photo preview"}</DialogTitle>
          </DialogHeader>
          {previewSrc && (
            <div className="relative h-[75vh] max-h-[760px] overflow-hidden rounded-lg bg-slate-950">
              <Image src={previewSrc} alt={previewImage?.caption ?? "Quotation photo"} fill unoptimized className="object-contain" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReadonlyImageGroup({
  title,
  images,
  onPreview,
}: {
  title: string;
  images?: CustomerQuotationItem["before_images"];
  onPreview: (image: CustomerQuotationItemImage) => void;
}) {
  const safeImages = images ?? [];
  if (safeImages.length === 0) return null;

  return (
    <div className="mb-3 last:mb-0">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">{title}</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {safeImages.map((image) => {
          const src = normalizeAssetUrl(image.image_url || image.url);

          if (!src) return null;

          return (
            <button
              key={image.id}
              type="button"
              onClick={() => onPreview(image)}
              className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100"
            >
              <Image src={src} alt={image.caption ?? title} fill unoptimized className="object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                <Maximize2 className="size-4 text-white" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800">{value}</span>
    </div>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-PH", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatItemStatus(status?: string | null) {
  if (!status) return "For Acceptance";

  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function productImage(product?: Product | null) {
  if (!product) return null;
  if (product.cover_image) return normalizeAssetUrl(product.cover_image);

  return firstImage(product.images) ?? firstImage(product.product_images);
}

function firstImage(collection?: ResourceCollection<ProductImage>) {
  const images = Array.isArray(collection) ? collection : collection?.data;
  const image = images?.[0];

  return normalizeAssetUrl(image?.image_url ?? image?.url) || null;
}
