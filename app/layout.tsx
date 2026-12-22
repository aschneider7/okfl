import type {Metadata,Viewport} from "next";
import "@fontsource-variable/public-sans/wght.css";
import "@fontsource-variable/big-shoulders/wght.css";
import "./globals.css";
import "./site-refresh.css";
import "./visual-overhaul.css";
import "./smooth-ui.css";
import "./live-suite.css";
import "./qol-polish.css";
import "./awards-suite.css";
import "./editorial-v7.css";
import "./keeper-submission.css";
import "./my-franchise.css";
import "./league-intelligence.css";
import "./communications.css";
import "./commissioner-settings.css";
import "./league-calendar.css";
import "./mobile-tuneup.css";
import "./ui-refinement.css";
import "./front-office-suite.css";
import "./okfl-v9.css";
import "./draft-day.css";
import "./game-day.css";
import "./clubhouse.css";
import "./theme.css";
import "./readable.css";
import {AppShell} from "@/components/AppShell";
import {DataProvider} from "@/components/DataProvider";
import {AuthProvider} from "@/components/AuthProvider";
import {PwaBootstrap} from "@/components/PwaBootstrap";

const deploymentHost = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const metadataBase = new URL(deploymentHost ? (deploymentHost.startsWith("http") ? deploymentHost : `https://${deploymentHost}`) : "http://localhost:3000");
const title = "OKFL · The Clubhouse";
const description = "The Obama Keeper Fantasy League, reframed through live standings, playoff odds, trades, drafts, records, and franchise intelligence.";

export const viewport:Viewport={themeColor:"#ffffff",width:"device-width",initialScale:1,viewportFit:"cover"};

export const metadata: Metadata = {
  metadataBase, title, description,
  manifest:"/manifest.webmanifest",
  applicationName:"OKFL OS",
  appleWebApp:{capable:true,statusBarStyle:"default",title:"OKFL OS"},
  formatDetection:{telephone:false},
  icons:{icon:"/okfl-logo.png",apple:"/okfl-logo.png"},
  openGraph: {title, description, type: "website", images: [{url: "/og-v4.png", width: 1536, height: 1024, alt: "OKFL OS — The whole league. One clear view."}]},
  twitter: {card: "summary_large_image", title, description, images: ["/og-v4.png"]},
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body><PwaBootstrap/><AuthProvider><DataProvider><AppShell>{children}</AppShell></DataProvider></AuthProvider></body></html>;
}
