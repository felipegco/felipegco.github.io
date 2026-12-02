import { Geist, Geist_Mono } from "next/font/google";
import "../globals.css";
import { getDictionary } from "@/lib/get-dictionary";
import EasterEggs from "@/components/ui/EasterEggs";
import Matrix from "@/components/ui/Matrix";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export async function generateMetadata({ params }) {
    const { lang } = await params;
    const dict = await getDictionary(lang);
    return {
        title: dict.meta.title,
        description: dict.meta.description,
    };
}

export async function generateStaticParams() {
    return [{ lang: 'pt' }, { lang: 'en' }];
}

export default async function RootLayout({ children, params }) {
    const { lang } = await params;
    const dict = await getDictionary(lang);

    return (
        <html lang={lang} suppressHydrationWarning>
        <head>
            <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js');addEventListener('pageswap',function(e){if(e.viewTransition&&!document.querySelector('[data-opening]'))e.viewTransition.skipTransition()});" }} />
        </head>
        <body className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
        {children}
        <EasterEggs eggs={dict.eggs} />
        <Matrix text={dict.eggs.matrix} />
        </body>
        </html>
    );
}
