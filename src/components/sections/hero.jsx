import Topbar from '@/components/ui/Topbar';
import ApiIde from '@/components/sections/api-ide';
import HeroTitle from '@/components/sections/hero-title';

export default function Hero({ dict, lang }) {
    const { nav, hero, api, work, journey } = dict;
    const [line1, line2] = hero.title.split(', ');

    return (
        <section id="about" className="hero" data-slide aria-labelledby="hero-title">
            <Topbar nav={nav} lang={lang} home />
            <div className="hero-body">
                <div className="hero-copy">
                    <HeroTitle id="hero-title" lines={[`${line1},`, line2]} />
                </div>
                <ApiIde api={api} work={work} journey={journey} />
            </div>
        </section>
    );
}
