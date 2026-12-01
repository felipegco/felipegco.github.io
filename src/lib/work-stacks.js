export const STACKS = {
    emove: { layers: ['MariaDB', 'JPA', 'Java 17 · Spring Boot 3', 'Spring Security', 'Next.js'], core: 2, topper: 'pin' },
    greentech: { layers: ['PostgreSQL 16', 'Django REST Framework', 'JWT', 'Docker Compose'], core: 1, topper: 'greenhouse' },
    triagem: { layers: ['Redis', 'Ollama · Llama 3.1', 'Groq API', 'n8n'], core: 3, topper: 'chat' },
    clinicare: { layers: ['Vite 7', 'React 19', 'React Router', 'Swiper', 'Liquid Glass · WebGL'], core: 1, topper: 'tooth' },
    'clinicare-guias': { layers: ['Docker', 'Django 5.2 · Ninja', 'Cliente Odontoprev', 'React 19 · Vite'], core: 1, topper: 'guide' },
    simi: { layers: ['Vercel', 'Next.js · App Router', 'TypeScript', 'Tailwind CSS'], core: 1, topper: 'bag' },
    groundops: { layers: ['MSFS 2024 SDK', 'Rust · WASM', 'Protocolo GSX', 'Painel HTML/JS'], core: 1, topper: 'tug' },
    windfree: { layers: ['SmartThings API', 'Swift', 'SwiftUI · WidgetKit', 'Live Activity'], core: 1, topper: 'aircon' },
    helmetcrop: { layers: ['Win32', 'Direct3D 11 · HLSL', 'C++20 · OpenXR', 'iRacing SDK', 'Dear ImGui'], core: 2, topper: 'helmet' },
    notch: { layers: ['macOS', 'Swift', 'SwiftUI'], core: 2, topper: 'notch' },
    atoll: { layers: ['macOS', 'Swift', 'SwiftUI'], core: 2, topper: 'atoll' },
};

export function stackOf(project) {
    return STACKS[project.id] ?? { layers: project.stack.split(', ').slice(0, 5).reverse(), core: -1 };
}
