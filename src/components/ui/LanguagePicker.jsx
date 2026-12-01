"use client";

import { usePathname } from "next/navigation";

export default function LanguagePicker({ lang, labels }) {
    const pathname = usePathname();

    const redirectedPathname = (locale) => {
        if (!pathname) return `/${locale}`;
        const segments = pathname.split("/");
        segments[1] = locale;
        return segments.join("/");
    };

    return (
        <a
            href={redirectedPathname(lang === "pt" ? "en" : "pt")}
            className="tool"
            aria-label={labels.switchLang}
            title={labels.switchLang}
        >
            {labels.langShort}
        </a>
    );
}
