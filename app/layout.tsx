import type { Metadata } from "next";
import { Architects_Daughter, Noto_Sans_Devanagari, Noto_Sans_JP, Kantumruy_Pro, Montserrat } from "next/font/google";
import "./globals.css";
import CustomCursor from "@/components/CustomCursor";
import SmoothScrollProvider from "@/components/SmoothScrollProvider";
import SplashScreen from "@/components/SplashScreen";

const architectsDaughter = Architects_Daughter({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-architects",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  weight: "400",
  subsets: ["devanagari"],
  display: "swap",
  variable: "--font-devanagari",
});

const notoSansJP = Noto_Sans_JP({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-japanese",
});

const kantumruyPro = Kantumruy_Pro({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-kantumruy",
});

const montserrat = Montserrat({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  title: "Kanak | Portfolio",
  description: "Product Designer & UI/UX Designer Portfolio",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${architectsDaughter.variable} ${notoSansDevanagari.variable} ${notoSansJP.variable} ${kantumruyPro.variable} ${montserrat.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Google Tag Manager */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-MHHNPG58" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());`,
          }}
        />
        {/* Microsoft Clarity */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "znsv7mczjv");`,
          }}
        />
        {/* Instant Session Check before First Paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var path=window.location.pathname;var isSubpage=path!=='/'&&path!=='';var q=window.location.search;var forceSplash=q.indexOf('splash=1')!==-1;var splashSeen=sessionStorage.getItem('visited_session');var prefersReduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(isSubpage||(!forceSplash&&splashSeen)){document.documentElement.classList.add('splash-skip');}else{document.documentElement.classList.add('splash-pending');}if(!isSubpage&&!prefersReduced){document.documentElement.classList.add('hero-building');document.documentElement.setAttribute('data-hero-building','true');}}catch(e){document.documentElement.classList.add('splash-skip');}})();`,
          }}
        />
        <noscript>
          <style>{`#splash-screen { display: none !important; } html.splash-pending, html.splash-pending body { overflow: auto !important; }`}</style>
        </noscript>
        {/* Preload Critical Assets */}
        <link rel="preload" as="image" href="/assets/logo-nav-vectorized.svg" />
        <link rel="preload" as="image" href="/assets/des-ida-gner1.png" />
      </head>
      <body className="antialiased relative min-h-screen">
        {/* Fixed background layer: stays static on dedicated GPU compositing layer to prevent repaints */}
        <div
          className="fixed inset-0 -z-10 pointer-events-none bg-white will-change-transform"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(0, 0, 0, 0.22) 1.2px, transparent 1.2px)",
            backgroundSize: "25px 25px",
            backgroundPosition: "calc(50% + 4px) 18px",
            transform: "translateZ(0)",
          }}
          aria-hidden="true"
        />
        {/* Splash Screen Component */}
        <SplashScreen />
        <div id="hero-reveal-wrapper" suppressHydrationWarning className="w-full">
          <div id="main-page-content" suppressHydrationWarning className="w-full">
            <SmoothScrollProvider>
              {children}
            </SmoothScrollProvider>
          </div>
        </div>
        <CustomCursor />
      </body>
    </html>
  );
}
