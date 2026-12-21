import type { ChatThemeId, ThemeState } from "@/types/store";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const CHAT_THEMES: {
  id: ChatThemeId;
  label: string;
  swatch: string;
}[] = [
  { id: "rainbow", label: "Cầu vồng", swatch: "linear-gradient(135deg, #2563EB 0%, #7C3AED 50%, #EC4899 100%)" },
  { id: "ocean", label: "Biển xanh", swatch: "linear-gradient(135deg, #06B6D4 0%, #2563EB 100%)" },
  { id: "sunset", label: "Hoàng hôn", swatch: "linear-gradient(135deg, #F97316 0%, #EC4899 100%)" },
  { id: "mint", label: "Bạc hà", swatch: "linear-gradient(135deg, #10B981 0%, #0EA5E9 100%)" },
  { id: "berry", label: "Kẹo dâu", swatch: "linear-gradient(135deg, #8B5CF6 0%, #F43F5E 100%)" },
  { id: "sunny", label: "Nắng mai", swatch: "linear-gradient(135deg, #F59E0B 0%, #EF4444 100%)" },
  { id: "lavender", label: "Oải hương", swatch: "linear-gradient(135deg, #A78BFA, #7C3AED)" },
  { id: "coral", label: "San hô", swatch: "linear-gradient(135deg, #FB7185, #F97316)" },
  { id: "forest", label: "Rừng xanh", swatch: "linear-gradient(135deg, #22C55E, #0F766E)" },
  { id: "slate", label: "Sương bạc", swatch: "linear-gradient(135deg, #94A3B8, #475569)" },
];

export const applyThemeAttributes = (dark: boolean, chatTheme: ChatThemeId, artworkUrl = "", scene = "") => {
  if (dark) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
  document.documentElement.dataset.chatTheme = chatTheme;
  if (scene) document.documentElement.dataset.themeScene = scene;
  else delete document.documentElement.dataset.themeScene;
  if (artworkUrl) {
    try {
      const base = new URL(import.meta.env.VITE_API_URL || "/api", window.location.origin);
      const artwork = new URL(artworkUrl, artworkUrl.startsWith("/theme-images/") ? base : window.location.origin);
      if (["https:", "http:"].includes(artwork.protocol)) document.documentElement.style.setProperty("--theme-wallpaper", `url(${JSON.stringify(artwork.href)})`);
      else document.documentElement.style.removeProperty("--theme-wallpaper");
    } catch { document.documentElement.style.removeProperty("--theme-wallpaper"); }
  } else document.documentElement.style.removeProperty("--theme-wallpaper");
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      isDark: false,
      chatTheme: "rainbow",
      activeThemeProductId: null,
      themeArtworkUrl: "",
      themeScene: "",
      previewTheme: null,

      toggleTheme: () => {
        const newValue = !get().isDark;
        set({ isDark: newValue });
        const preview = get().previewTheme;
        applyThemeAttributes(newValue, preview?.chatTheme ?? get().chatTheme, preview?.artworkUrl ?? get().themeArtworkUrl, preview?.scene ?? get().themeScene);
      },

      setTheme: (dark: boolean) => {
        set({ isDark: dark });
        const preview = get().previewTheme;
        applyThemeAttributes(dark, preview?.chatTheme ?? get().chatTheme, preview?.artworkUrl ?? get().themeArtworkUrl, preview?.scene ?? get().themeScene);
      },

      setChatTheme: (chatTheme: ChatThemeId) => {
        set({ chatTheme, activeThemeProductId: null, themeArtworkUrl: "", themeScene: "", previewTheme: null });
        applyThemeAttributes(get().isDark, chatTheme, "");
      },
      previewStoreTheme: (chatTheme: ChatThemeId, id: string, name: string, artworkUrl: string, scene: string) => {
        set({ previewTheme: { id, name, chatTheme, artworkUrl, scene } });
        applyThemeAttributes(get().isDark, chatTheme, artworkUrl, scene);
      },
      exitThemePreview: () => {
        set({ previewTheme: null });
        applyThemeAttributes(get().isDark, get().chatTheme, get().themeArtworkUrl, get().themeScene);
      },
      applyStoreTheme: (chatTheme: ChatThemeId, activeThemeProductId: string, themeArtworkUrl: string, scene: string) => {
        set({ chatTheme, activeThemeProductId, themeArtworkUrl, themeScene: scene, previewTheme: null });
        applyThemeAttributes(get().isDark, chatTheme, themeArtworkUrl, scene);
      },
      restoreTheme: () => get().exitThemePreview(),
    }),
    {
      name: "fabae-theme-v2",
      partialize: (state) => ({
        isDark: state.isDark,
        chatTheme: state.chatTheme,
        activeThemeProductId: state.activeThemeProductId,
        themeArtworkUrl: state.themeArtworkUrl,
        themeScene: state.themeScene,
      }),
    }
  )
);
