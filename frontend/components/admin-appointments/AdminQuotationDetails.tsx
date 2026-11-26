"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ImageIcon,
  Images,
  Layers,
  Package,
  PenLine,
  StickyNote,
} from "lucide-react";

import AdminQuotationItemImages from "@/components/admin-appointments/AdminQuotationItemImages";
import CustomerSignatureDialog from "@/components/customer/shared/CustomerSignatureDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  quotationPdfUrl,
  signAdminQuotation,
  updateQuotationItemStatus,
} from "@/features/admin-appointments/admin-appointment-api";
import { fmtPeso } from "@/features/admin-appointments/admin-quotation-line-utils";
import { formatDimensionAsCentimeters } from "@/features/quotes/quote-utils";
import type { CustomerQuotation, CustomerQuotationItem } from "@/features/customer/types";
import { productCover } from "@/features/products/product-utils";

const approvedStatus = "approved";

const itemStatuses = [
  { value: "for_acceptance", label: "For Acceptance" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "revision_needed", label: "Revision Needed" },
  { value: "on_hold", label: "On Hold" },
];

export default function AdminQuotationDetails({
  quotation,
  canDownload = true,
  canSign = true,
  collapsible = true,
}: {
  quotation?: CustomerQuotation | null;
  canDownload?: boolean;
  canSign?: boolean;
  collapsible?: boolean;
}) {
  const [itemOverrides, setItemOverrides] = useState<Record<number, CustomerQuotationItem>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [photoItemId, setPhotoItemId] = useState<number | null>(null);
  const [showAllItems, setShowAllItems] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const sectionOpen = !collapsible || expanded;
  const [signatureOverride, setSignatureOverride] = useState<{
    status?: CustomerQuotation["signature_status"];
    signedAt?: CustomerQuotation["customer_signed_at"];
    name?: CustomerQuotation["customer_signature_name"];
  } | null>(null);

  const items = useMemo(
    () => (quotation?.items ?? []).map((item) => itemOverrides[item.id] ?? item),
    [quotation?.items, itemOverrides],
  );
  const signature = signatureOverride ?? {
    status: quotation?.signature_status,
    signedAt: quotation?.customer_signed_at,
    name: quotation?.customer_signature_name,
  };
  const activePhotoItem = items.find((item) => item.id === photoItemId) ?? null;
  const approvedItems = useMemo(() => items.filter((item) => item.status === approvedStatus), [items]);
  const visibleItems = !collapsible || showAllItems ? items : items.slice(0, 1);
  const allTotal = items.reduce((sum, item) => sum + Number(item.total_amount), 0);
  const approvedTotal = approvedItems.reduce((sum, item) => sum + Number(item.total_amount), 0);
  const signatureLabel = signature.status === "signed"
    ? "Signed"
    : signature.status === "needs_resign"
      ? "Needs re-sign"
      : null;

  if (!quotation || items.length === 0) {
    return (
      <Card className="shadow-sm">
        <CardHeader className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">Quotation</h2>
            {collapsible && (
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => setExpanded((open) => !open)} aria-expanded={sectionOpen} aria-label={sectionOpen ? "Collapse quotation" : "Expand quotation"}>
                {sectionOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </Button>
            )}
          </div>
          {sectionOpen && <CardDescription className="text-xs">No quotation yet.</CardDescription>}
        </CardHeader>
      </Card>
    );
  }

  async function changeStatus(itemId: number, status: string) {
    const previousItems = items;
    setSavingId(itemId);
    setItemOverrides((current) => {
      const currentItem = items.find((item) => item.id === itemId);
      return currentItem ? { ...current, [itemId]: { ...currentItem, status } } : current;
    });

    try {
      await updateQuotationItemStatus(itemId, status);
    } catch (error) {
      setItemOverrides((current) => {
        const next = { ...current };
        previousItems.forEach((item) => {
          next[item.id] = item;
        });
        return next;
      });
      throw error;
    } finally {
      setSavingId(null);
    }
  }

  return (
    <>
      <Card className="shadow-sm">
        <CardHeader className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-primary">Quotation</h2>
            <div className="flex max-w-full flex-wrap items-center gap-1.5 sm:justify-end">
              {sectionOpen && canDownload && (
                <Button asChild variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                  <a href={quotationPdfUrl(quotation.id)} target="_blank" rel="noreferrer">
                    <Download className="h-3 w-3" />
                    PDF
                  </a>
                </Button>
              )}
              {sectionOpen && approvedItems.length > 0 && canSign && (
                <Button
                  type="button"
                  variant={signature.status === "signed" ? "outline" : "default"}
                  size="sm"
                  className="h-7 gap-1.5 text-xs"
                  onClick={() => setSignOpen(true)}
                >
                  {signature.status === "signed" ? <CheckCircle2 className="h-3 w-3" /> : <PenLine className="h-3 w-3" />}
                  {signature.status === "signed" ? "Re-sign" : signature.status === "needs_resign" ? "Sign Again" : "Sign"}
                </Button>
              )}
              {sectionOpen && approvedItems.length > 0 && (
                <Badge className="h-7 bg-green-600 text-[10px] leading-tight text-white hover:bg-green-700">
                  {approvedItems.length} approved
                </Badge>
              )}
              {sectionOpen && signatureLabel && (
                <Badge
                  variant={signature.status === "signed" ? "secondary" : "outline"}
                  className={signature.status === "needs_resign" ? "h-7 border-amber-300 bg-amber-50 text-[10px] text-amber-700" : "h-7 text-[10px]"}
                >
                  {signatureLabel}
                </Badge>
              )}
              {sectionOpen && <Badge variant="outline" className="h-7 text-xs leading-tight">
                {items.length} item{items.length !== 1 ? "s" : ""}
              </Badge>}
              {collapsible && (
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setExpanded((open) => !open)} aria-expanded={sectionOpen} aria-label={sectionOpen ? "Collapse quotation" : "Expand quotation"}>
                  {sectionOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </Button>
              )}
            </div>
          </div>
          {sectionOpen && <CardDescription className="text-xs">Created {formatQuoteDate(quotation.created_at, quotation.id)}</CardDescription>}
          {sectionOpen && quotation.expires_at && (
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <CalendarDays className="h-3 w-3" />
              Valid until {formatQuoteDate(quotation.expires_at, quotation.id)}
            </CardDescription>
          )}
          {sectionOpen && signature.status === "signed" && signature.signedAt && (
            <CardDescription className="text-xs">
              Signed by {signature.name ?? "customer"} on {formatQuoteDate(signature.signedAt, quotation.id)}
            </CardDescription>
          )}
          {sectionOpen && signature.status === "needs_resign" && (
            <CardDescription className="text-xs text-amber-700">
              Signature is no longer current. Customer needs to sign again.
            </CardDescription>
          )}
        </CardHeader>

        {sectionOpen && <CardContent className="space-y-4 p-5 pt-0 sm:p-5 sm:pt-0 lg:p-5 lg:pt-0">
          {quotation.notes && (
            <div className="rounded-lg bg-muted/40 p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <StickyNote className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">Notes</span>
              </div>
              <p className="text-sm">{quotation.notes}</p>
            </div>
          )}

          <div className="space-y-3">
            {visibleItems.map((item, index) => (
              <QuotationItemCard
                key={item.id}
                item={item}
                index={index}
                saving={savingId === item.id}
                onStatusChange={changeStatus}
                onOpenPhotos={() => setPhotoItemId(item.id)}
              />
            ))}
          </div>
          {collapsible && items.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 w-full text-xs"
              onClick={() => setShowAllItems((value) => !value)}
            >
              {showAllItems ? "Show Less" : `Show All ${items.length} Items`}
            </Button>
          )}

          {items.length === 0 && (
            <div className="flex flex-col items-center justify-center py-6 text-sm text-muted-foreground">
              <Package className="mb-2 h-8 w-8 opacity-30" />
              <p>No items in this quotation.</p>
            </div>
          )}

          <Separator />

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>All items subtotal</span>
              <span>₱{fmtPeso(allTotal)}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-green-50 px-3 py-2 dark:bg-green-950/20">
              <div className="flex items-center gap-1.5">
                <Calculator className="h-4 w-4" />
                <span className="text-sm font-semibold">Approved Total</span>
                <span className="text-[10px] text-green-600 dark:text-green-500">
                  ({approvedItems.length} of {items.length} items)
                </span>
              </div>
              <span className="text-xl font-bold text-green-700 dark:text-green-400">₱{fmtPeso(approvedTotal)}</span>
            </div>
            {approvedItems.length === 0 && (
              <p className="text-center text-[11px] text-muted-foreground">No items approved yet - approve items above to calculate the total.</p>
            )}
          </div>
        </CardContent>}
      </Card>

      {activePhotoItem && (
        <ItemPhotosDialog
          item={activePhotoItem}
          open={photoItemId !== null}
          onOpenChange={(open) => {
            if (!open) setPhotoItemId(null);
          }}
          onItemChange={(nextItem) => {
            setItemOverrides((current) => ({ ...current, [nextItem.id]: nextItem }));
          }}
        />
      )}
      <CustomerSignatureDialog
        quotationId={quotation.id}
        defaultName={signature.name}
        signAction={signAdminQuotation}
        open={signOpen}
        onOpenChange={setSignOpen}
        onSigned={(nextQuotation) => {
          setSignatureOverride({
            status: nextQuotation.signature_status,
            signedAt: nextQuotation.customer_signed_at,
            name: nextQuotation.customer_signature_name,
          });
        }}
      />
    </>
  );
}

function QuotationItemCard({
  item,
  index,
  saving,
  onStatusChange,
  onOpenPhotos,
}: {
  item: CustomerQuotationItem;
  index: number;
  saving: boolean;
  onStatusChange: (itemId: number, status: string) => Promise<void>;
  onOpenPhotos: () => void;
}) {
  const isApproved = item.status === approvedStatus;
  const photoCount = (item.before_images?.length ?? 0) + (item.after_images?.length ?? 0);
  const cover = item.product ? productCover(item.product) : "";

  return (
    <div className="rounded-lg border transition-colors">
      <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${isApproved ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300" : "bg-primary/10 text-primary"}`}>
            {index + 1}
          </div>
          <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted sm:size-24">
            {cover ? (
              <Image src={cover} alt={item.product?.name ?? item.name} fill unoptimized className="object-contain" />
            ) : (
              <ImageIcon className="size-5 text-muted-foreground sm:size-7" aria-label="No product image available" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm leading-tight font-semibold">{item.name}</p>
            {item.description && <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>}
            <div className="mt-1 flex flex-wrap gap-1.5">
              {(item.width || item.height) && <Badge variant="outline" className="text-[10px]">{formatDimensionAsCentimeters(item.width)} x {formatDimensionAsCentimeters(item.height)} cm</Badge>}
              {item.thickness && <Badge variant="outline" className="text-[10px]">Depth {item.thickness} mm</Badge>}
              <Badge variant="outline" className="text-[10px]">{item.pieces} pc{item.pieces !== 1 ? "s" : ""}</Badge>
            </div>
          </div>
        </div>
        <div className="ml-2 shrink-0 text-right">
          <p className={`text-sm font-bold ${isApproved ? "text-green-700 dark:text-green-400" : ""}`}>₱{fmtPeso(item.total_amount)}</p>
          {item.pieces > 1 && <p className="text-[10px] text-muted-foreground">₱{fmtPeso(item.amount_per_piece)} x {item.pieces}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between border-t bg-muted/20 px-3 py-2">
        <Select value={item.status ?? "for_acceptance"} onValueChange={(status) => onStatusChange(item.id, status)} disabled={saving}>
          <SelectTrigger className="h-7 w-[150px] rounded-lg border-dashed text-[11px]">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </div>
          </SelectTrigger>
          <SelectContent>
            {itemStatuses.map((status) => <SelectItem key={status.value} value={status.value}>{status.label}</SelectItem>)}
          </SelectContent>
        </Select>

        <Button type="button" variant="ghost" size="sm" onClick={onOpenPhotos} className="h-7 gap-1.5 text-[11px] text-muted-foreground hover:text-foreground">
          <Images className="h-3.5 w-3.5" />
          Photos
          {photoCount > 0 && <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium">{photoCount}</span>}
        </Button>
      </div>

      {(item.options?.length ?? 0) > 0 && (
        <div className="border-t px-3 py-2">
          <div className="mb-1.5 flex items-center gap-1">
            <Layers className="h-3 w-3 text-muted-foreground" />
            <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">Material Options</span>
          </div>
          <div className="space-y-1">
            {item.options?.map((option) => (
              <div key={option.id} className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">{option.group_name}:</span>
                  <span className="text-xs font-medium">{option.option_name}</span>
                </div>
                {Number(option.price_modifier) > 0 ? (
                  <span className="text-xs font-medium text-green-600">+₱{fmtPeso(option.price_modifier)}</span>
                ) : (
                  <span className="text-xs text-muted-foreground">Included</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {Number(item.options_amount) > 0 && (
        <div className="border-t bg-muted/30 px-3 py-2">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Base price</span>
            <span>₱{fmtPeso(item.amount_per_piece)}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Options</span>
            <span className="text-green-600">+₱{fmtPeso(item.options_amount)}</span>
          </div>
        </div>
      )}

      {item.notes && (
        <div className="border-t px-3 py-2">
          <p className="text-xs text-muted-foreground italic">{item.notes}</p>
        </div>
      )}
    </div>
  );
}

function ItemPhotosDialog({
  item,
  open,
  onOpenChange,
  onItemChange,
}: {
  item: CustomerQuotationItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onItemChange: (item: CustomerQuotationItem) => void;
}) {
  const totalCount = (item.before_images?.length ?? 0) + (item.after_images?.length ?? 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm">
            <ImageIcon className="h-4 w-4 text-muted-foreground" />
            {item.name}
            {totalCount > 0 && <Badge variant="secondary" className="text-[10px]">{totalCount} photo{totalCount !== 1 ? "s" : ""}</Badge>}
          </DialogTitle>
        </DialogHeader>
        <AdminQuotationItemImages
          quotationItemId={item.id}
          beforeImages={item.before_images ?? []}
          afterImages={item.after_images ?? []}
          mode="content"
          onImagesChange={(nextImages) => {
            onItemChange({
              ...item,
              before_images: nextImages.before,
              after_images: nextImages.after,
            });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function formatQuoteDate(date: string | undefined, quoteId: number) {
  if (!date) return `quote #${quoteId}`;

  return new Intl.DateTimeFormat("en-PH", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}
