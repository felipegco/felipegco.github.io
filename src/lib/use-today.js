'use client';

import { useEffect, useState } from 'react';

export function useToday(builtAt) {
    const [today, setToday] = useState(() => new Date(builtAt));
    useEffect(() => {
        setToday(new Date());
    }, []);
    return today;
}
