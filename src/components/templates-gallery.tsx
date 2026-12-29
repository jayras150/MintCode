"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Smartphone, Globe } from "lucide-react";
import { FRAMEWORKS, type FrameworkId } from "@/lib/frameworks";

interface TemplateItem {
  slug: string;
  title: string;
  description: string;
  category: string;
  frameworkId: FrameworkId;
  forksCount: number;
}

const SAMPLE_TEMPLATES: readonly TemplateItem[] = [
  {
    slug: "saas-analytics-dashboard",
    title: "SaaS Analytics Dashboard",
    description:
      "Revenue KPI summary, monthly trend chart, date filters, and transactions table.",
    category: "Dashboard",
    frameworkId: "nextjs",
    forksCount: 142,
  },
  {
    slug: "modern-auth-portal",
    title: "Modern Auth Portal",
    description:
      "Responsive sign-in and sign-up forms with email validation and dark mode toggle.",
    category: "UI & Auth",
    frameworkId: "nextjs",
    forksCount: 98,
  },
  {
    slug: "expo-pos-kasir",
    title: "Mobile POS App (Android/iOS)",
    description:
      "Lightweight point-of-sale app with menu catalog, cart, and QRIS confirmation screen.",
    category: "Mobile",
    frameworkId: "expo_rn",
    forksCount: 76,
  },
  {
    slug: "product-launch-landing",
    title: "SaaS Product Landing Page",
    description:
      "Sharp hero section, feature grid, pricing table, testimonials, and interactive FAQ.",
    category: "Landing Page",
    frameworkId: "react_vite",
    forksCount: 121,
  },
  {
    slug: "vue-inventory-panel",
    title: "Warehouse Inventory Panel",
    description:
      "Stock search, low-inventory status badges, and add-product form built with Vue 3.",
    category: "Dashboard",
    frameworkId: "vue_vite",
    forksCount: 44,
  },
  {
    slug: "sveltekit-docs-starter",
    title: "Lightweight Docs Portal",
    description:
      "Fast sidebar navigation, instant search, and clean article typography in SvelteKit.",
    category: "Content",
    frameworkId: "sveltekit",
    forksCount: 38,
  },
  {
    slug: "vanilla-portfolio",
    title: "Fast Static Portfolio",
    description:
      "Semantic HTML5, Tailwind CSS, and lightweight interactions with zero bundler overhead.",
    category: "Landing Page",
    frameworkId: "html_vanilla",
    forksCount: 65,
  },
] as const;

const CATEGORIES = [
  "All",
  "Dashboard",
  "Landing Page",
  "Mobile",
  "UI & Auth",
  "Content",
] as const;

export function TemplatesGallery() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [activeFramework, setActiveFramework] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_TEMPLATES.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) {
        return false;
      }
      if (activeFramework !== "all" && item.frameworkId !== activeFramework) {
        return false;
      }
      if (
        q.length > 0 &&
        !item.title.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [searchQuery, activeCategory, activeFramework]);

  return (
    <div>
      {/* Search & framework filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates..."
            className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <select
          value={activeFramework}
          onChange={(e) => setActiveFramework(e.target.value)}
          aria-label="Filter by framework"
          className="h-9 rounded-lg border bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Frameworks</option>
          {FRAMEWORKS.map((fw) => (
            <option key={fw.id} value={fw.id}>
              {fw.shortLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Category filters */}
      <div className="mt-4 flex flex-wrap gap-2">
        {CATEGORIES.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            No matching templates found.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try a different search keyword or select another category.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const fw = FRAMEWORKS.find((f) => f.id === item.frameworkId);
            const isMobile = item.frameworkId === "expo_rn";
            return (
              <article
                key={item.slug}
                className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-medium text-foreground">
                    {isMobile ? (
                      <Smartphone className="h-3 w-3" />
                    ) : (
                      <Globe className="h-3 w-3" />
                    )}
                    {fw?.displayName ?? item.frameworkId}
                  </span>
                  <span>{item.category}</span>
                </div>

                <h2 className="mt-3 text-base font-semibold text-foreground">
                  {item.title}
                </h2>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </p>

                <div className="mt-5 flex items-center justify-between border-t pt-3">
                  <span className="text-[11px] text-muted-foreground">
                    {item.forksCount} forks
                  </span>
                  <Link
                    href={`/chat/demo?framework=${item.frameworkId}&template=${item.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <span>Use / Fork</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
