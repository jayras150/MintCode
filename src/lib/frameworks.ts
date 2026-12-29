export type FrameworkId =
  | "nextjs"
  | "react_vite"
  | "vue_vite"
  | "sveltekit"
  | "html_vanilla"
  | "expo_rn";

export type TargetPlatform = "web_nextjs" | "mobile_expo";

export type PreviewRuntime =
  | "sandpack_nextjs"
  | "sandpack_react"
  | "sandpack_vue"
  | "sandpack_svelte"
  | "iframe_static"
  | "rn_web_frame";

export interface StarterFile {
  path: string;
  content: string;
}

export interface FrameworkConfig {
  id: FrameworkId;
  displayName: string;
  shortLabel: string;
  description: string;
  targetPlatform: TargetPlatform;
  previewRuntime: PreviewRuntime;
  isDefault: boolean;
  badge?: string;
  preBundledPackages: string[];
  starterFiles: StarterFile[];
}

export const FRAMEWORKS: readonly FrameworkConfig[] = [
  {
    id: "nextjs",
    displayName: "Next.js",
    shortLabel: "Next.js (App Router)",
    description: "App Router, TypeScript, Tailwind CSS & modern UI components",
    targetPlatform: "web_nextjs",
    previewRuntime: "sandpack_nextjs",
    isDefault: true,
    badge: "Default",
    preBundledPackages: ["lucide-react", "zod", "clsx", "tailwind-merge"],
    starterFiles: [
      {
        path: "package.json",
        content: JSON.stringify(
          {
            name: "mintcode-nextjs-starter",
            private: true,
            scripts: { dev: "next dev", build: "next build" },
            dependencies: {
              next: "15.2.4",
              react: "19.0.0",
              "react-dom": "19.0.0",
              "lucide-react": "^0.487.0",
              zod: "^3.24.2",
              clsx: "^2.1.1",
              "tailwind-merge": "^3.2.0",
            },
          },
          null,
          2
        ),
      },
      {
        path: "app/layout.tsx",
        content: `import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "MintCode Project",
  description: "Built with MintCode",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
`,
      },
      {
        path: "app/page.tsx",
        content: `export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Starter Next.js Siap</h1>
      <p className="mt-3 text-slate-600">Deskripsikan aplikasi yang ingin Anda bangun pada kotak prompt.</p>
    </main>
  );
}
`,
      },
      {
        path: "app/globals.css",
        content: `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`,
      },
      {
        path: "lib/utils.ts",
        content: `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`,
      },
    ],
  },
  {
    id: "react_vite",
    displayName: "React + Vite",
    shortLabel: "React + Vite",
    description: "Fast SPA with React 19, Vite, TypeScript & Tailwind CSS",
    targetPlatform: "web_nextjs",
    previewRuntime: "sandpack_react",
    isDefault: false,
    preBundledPackages: ["lucide-react", "zod", "clsx", "tailwind-merge"],
    starterFiles: [
      {
        path: "package.json",
        content: JSON.stringify(
          {
            name: "mintcode-react-vite-starter",
            private: true,
            type: "module",
            scripts: { dev: "vite", build: "vite build" },
            dependencies: {
              react: "^19.0.0",
              "react-dom": "^19.0.0",
              "lucide-react": "^0.487.0",
              zod: "^3.24.2",
              clsx: "^2.1.1",
              "tailwind-merge": "^3.2.0",
            },
          },
          null,
          2
        ),
      },
      {
        path: "src/main.tsx",
        content: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
      },
      {
        path: "src/App.tsx",
        content: `export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Starter React + Vite</h1>
        <p className="mt-2 text-sm text-slate-600">Siap dikembangkan dengan prompt AI.</p>
      </div>
    </main>
  );
}
`,
      },
      {
        path: "src/index.css",
        content: `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`,
      },
    ],
  },
  {
    id: "vue_vite",
    displayName: "Vue 3 + Vite",
    shortLabel: "Vue 3 + Vite",
    description: "Composition API, <script setup lang='ts'> & Tailwind CSS",
    targetPlatform: "web_nextjs",
    previewRuntime: "sandpack_vue",
    isDefault: false,
    preBundledPackages: ["lucide-vue-next", "zod", "clsx"],
    starterFiles: [
      {
        path: "package.json",
        content: JSON.stringify(
          {
            name: "mintcode-vue-starter",
            private: true,
            type: "module",
            scripts: { dev: "vite", build: "vite build" },
            dependencies: {
              vue: "^3.5.13",
              "lucide-vue-next": "^0.487.0",
              zod: "^3.24.2",
              clsx: "^2.1.1",
            },
          },
          null,
          2
        ),
      },
      {
        path: "src/main.ts",
        content: `import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";

createApp(App).mount("#app");
`,
      },
      {
        path: "src/App.vue",
        content: `<script setup lang="ts">
const title = "Starter Vue 3 + Vite";
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-slate-50 p-6">
    <div class="rounded-2xl border bg-white p-8 text-center shadow-sm">
      <h1 class="text-2xl font-semibold text-slate-900">{{ title }}</h1>
      <p class="mt-2 text-sm text-slate-600">Siap dikembangkan dengan Composition API.</p>
    </div>
  </main>
</template>
`,
      },
      {
        path: "src/style.css",
        content: `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`,
      },
    ],
  },
  {
    id: "sveltekit",
    displayName: "SvelteKit",
    shortLabel: "Svelte / SvelteKit",
    description: "File-based routing with SvelteKit, TypeScript & Tailwind CSS",
    targetPlatform: "web_nextjs",
    previewRuntime: "sandpack_svelte",
    isDefault: false,
    preBundledPackages: ["zod", "clsx", "tailwind-merge"],
    starterFiles: [
      {
        path: "package.json",
        content: JSON.stringify(
          {
            name: "mintcode-sveltekit-starter",
            private: true,
            type: "module",
            scripts: { dev: "vite dev", build: "vite build" },
            dependencies: {
              svelte: "^5.23.0",
              zod: "^3.24.2",
              clsx: "^2.1.1",
              "tailwind-merge": "^3.2.0",
            },
          },
          null,
          2
        ),
      },
      {
        path: "src/routes/+layout.svelte",
        content: `<script lang="ts">
  import "../app.css";
  let { children } = $props();
</script>

{@render children()}
`,
      },
      {
        path: "src/routes/+page.svelte",
        content: `<main class="flex min-h-screen items-center justify-center bg-slate-50 p-6">
  <div class="rounded-2xl border bg-white p-8 text-center shadow-sm">
    <h1 class="text-2xl font-semibold text-slate-900">Starter SvelteKit</h1>
    <p class="mt-2 text-sm text-slate-600">Ringan, reaktif, dan siap diproduksi.</p>
  </div>
</main>
`,
      },
      {
        path: "src/app.css",
        content: `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`,
      },
    ],
  },
  {
    id: "html_vanilla",
    displayName: "HTML / Tailwind",
    shortLabel: "HTML + Vanilla JS",
    description: "Zero-bundler static site: semantic HTML5, Tailwind & Vanilla JS",
    targetPlatform: "web_nextjs",
    previewRuntime: "iframe_static",
    isDefault: false,
    preBundledPackages: [],
    starterFiles: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Starter HTML + Tailwind</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <main class="container">
      <h1>Starter HTML + Vanilla JS</h1>
      <p>Langsung berjalan di iframe preview tanpa bundler.</p>
    </main>
    <script src="./app.js"></script>
  </body>
</html>
`,
      },
      {
        path: "styles.css",
        content: `body { font-family: system-ui, sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
.container { min-height: 100vh; display: grid; place-content: center; text-align: center; padding: 1.5rem; }
`,
      },
      {
        path: "app.js",
        content: `document.addEventListener("DOMContentLoaded", () => {
  // Inisialisasi interaksi aplikasi
});
`,
      },
    ],
  },
  {
    id: "expo_rn",
    displayName: "Expo (React Native)",
    shortLabel: "Expo — Android & iOS",
    description: "Android & iOS mobile apps with live device frame preview",
    targetPlatform: "mobile_expo",
    previewRuntime: "rn_web_frame",
    isDefault: false,
    badge: "Mobile",
    preBundledPackages: ["lucide-react-native", "expo-status-bar", "zod"],
    starterFiles: [
      {
        path: "package.json",
        content: JSON.stringify(
          {
            name: "mintcode-expo-starter",
            private: true,
            main: "expo-router/entry",
            scripts: { start: "expo start", web: "expo start --web" },
            dependencies: {
              expo: "~52.0.0",
              "expo-router": "~4.0.0",
              "expo-status-bar": "~2.0.0",
              react: "18.3.1",
              "react-native": "0.76.7",
              "react-native-safe-area-context": "4.12.0",
              zod: "^3.24.2",
            },
          },
          null,
          2
        ),
      },
      {
        path: "app/_layout.tsx",
        content: `import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
`,
      },
      {
        path: "app/index.tsx",
        content: `import { SafeAreaView, StyleSheet, Text, View } from "react-native";

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Starter Expo Mobile</Text>
        <Text style={styles.subtitle}>Android & iOS siap dipratinjau di device frame.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC", justifyContent: "center", padding: 24 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 24, alignItems: "center" },
  title: { fontSize: 22, fontWeight: "700", color: "#0F172A" },
  subtitle: { marginTop: 8, fontSize: 14, color: "#475569", textAlign: "center" },
});
`,
      },
    ],
  },
] as const;

export const DEFAULT_FRAMEWORK_ID: FrameworkId = "nextjs";

export function isValidFrameworkId(value: string): value is FrameworkId {
  return FRAMEWORKS.some((fw) => fw.id === value);
}

export function getFrameworkConfig(id: FrameworkId): FrameworkConfig {
  const found = FRAMEWORKS.find((fw) => fw.id === id);
  return found ?? FRAMEWORKS[0]!;
}

export function getFrameworkStarterSnapshot(id: FrameworkId): StarterFile[] {
  return getFrameworkConfig(id).starterFiles.map((file) => ({ ...file }));
}
