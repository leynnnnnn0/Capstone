"use client";

import { useState, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { cn } from "@/lib/utils";

type AttentionTone = "red" | "orange" | "yellow";
const attentionStyles: Record<AttentionTone, string> = {
  red: "border-red-500 bg-red-50 text-red-700 hover:text-red-800 data-[state=active]:border-red-500 data-[state=active]:text-red-700",
  orange: "border-orange-500 bg-orange-50 text-orange-700 hover:text-orange-800 data-[state=active]:border-orange-500 data-[state=active]:text-orange-700",
  yellow: "border-yellow-500 bg-yellow-50 text-yellow-800 hover:text-yellow-900 data-[state=active]:border-yellow-500 data-[state=active]:text-yellow-800",
};
const attentionDots: Record<AttentionTone, string> = {
  red: "bg-red-600",
  orange: "bg-orange-600",
  yellow: "bg-yellow-500",
};

export default function AdminDetailTabs({
  label,
  tabs,
  attentionTab,
  attentionTone = "red",
  attentionDescription = "Action required",
}: {
  label: string;
  attentionTab?: string;
  attentionTone?: AttentionTone;
  attentionDescription?: string;
  tabs: { value: string; label: string; content: ReactNode; indicatorDescription?: string; attention?: { tone: AttentionTone; description: string } }[];
}) {
  const [selectedTab, setSelectedTab] = useState("overview");
  const activeTab = tabs.some(({ value }) => value === selectedTab) ? selectedTab : "overview";

  return (
    <Tabs.Root value={activeTab} onValueChange={setSelectedTab}>
      <Tabs.List aria-label={label} className="flex flex-wrap gap-x-5 border-b">
        {tabs.map(({ value, label: tabLabel, indicatorDescription, attention }) => {
          const tone = attention?.tone ?? attentionTone;
          const needsAttention = Boolean(attention) || value === attentionTab;
          const description = attention?.description ?? attentionDescription;
          return (
            <Tabs.Trigger
              key={value}
              value={value}
              aria-description={needsAttention ? description : indicatorDescription}
              title={needsAttention ? description : undefined}
              className={cn(
                "group/tab inline-flex min-h-11 items-center gap-2 border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[state=active]:border-primary data-[state=active]:text-primary",
                needsAttention && (attention || tone === "orange") && [
                  "rounded-t-md px-2 motion-safe:animate-pulse",
                  attentionStyles[tone],
                ],
              )}
            >
              {tabLabel}
              {indicatorDescription && (
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-yellow-500 motion-safe:group-data-[state=inactive]/tab:animate-pulse" />
              )}
              {needsAttention && (
                <span aria-hidden="true" className="relative flex size-2 shrink-0">
                  <span className={cn("absolute inset-0 rounded-full opacity-70 motion-safe:animate-ping group-data-[state=active]/tab:hidden", attentionDots[tone])} />
                  <span className={cn("relative size-full rounded-full", attentionDots[tone])} />
                </span>
              )}
            </Tabs.Trigger>
          );
        })}
      </Tabs.List>
      {tabs.map(({ value, content }) => (
        <Tabs.Content
          key={value}
          value={value}
          forceMount
          className="mt-4 min-w-0 space-y-4 outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=inactive]:hidden"
        >
          {content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
