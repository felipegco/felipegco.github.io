'use client';

import { useEffect } from 'react';

export default function RevealObserver() {
    useEffect(() => {
        document.documentElement.classList.add('js');

        const pending = new Set(document.querySelectorAll('[data-reveal]'));
        const reveal = (el) => {
            el.classList.add('in');
            pending.delete(el);
            observer.unobserve(el);
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) reveal(entry.target);
            });
        }, { rootMargin: '0px 0px -8% 0px' });

        let frame = 0;
        const catchUp = () => {
            frame = 0;
            pending.forEach((el) => {
                if (el.getBoundingClientRect().top < window.innerHeight * 0.92) reveal(el);
            });
            if (!pending.size) window.removeEventListener('scroll', onScroll);
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(catchUp);
        };

        pending.forEach((el) => observer.observe(el));
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(frame);
        };
    }, []);

    return null;
}
