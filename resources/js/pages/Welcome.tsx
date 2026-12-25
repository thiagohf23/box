import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    BatteryCharging,
    Box,
    Camera,
    MapPin,
    Search,
    ShieldCheck,
    Trash2,
    type LucideIcon,
} from 'lucide-react';
import {
    LazyMotion,
    MotionConfig,
    domAnimation,
    m,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
} from 'motion/react';
import { useRef } from 'react';

import HeroBoxAnimation from '@/components/hero-box-animation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Feature {
    icon: LucideIcon;
    title: string;
    description: string;
}

interface SpacePhoto {
    src: string;
    alt: string;
    title: string;
    caption: string;
}

const SPACES: SpacePhoto[] = [
    {
        src: '/landing/estante.webp',
        alt: 'Estante de madeira clara organizada com caixas neutras, cerâmicas, tecidos dobrados e uma planta em vaso.',
        title: 'Casa e estantes',
        caption: 'Caixas fechadas e prateleiras sem precisar abrir tudo para lembrar o que há dentro.',
    },
    {
        src: '/landing/garagem.webp',
        alt: 'Bancada de garagem organizada com painel de ferramentas manuais, cabos enrolados e prateleira com caixas organizadoras.',
        title: 'Garagem e obra',
        caption: 'Ferramentas, cabos e caixas organizadoras sempre fáceis de localizar.',
    },
    {
        src: '/landing/cozinha.webp',
        alt: 'Gaveta de cozinha de madeira aberta com divisórias organizando colheres de pau, batedor, medidores, espátulas, panos e potes de tempero.',
        title: 'Cozinha e despensa',
        caption: 'Utensílios, potes e acessórios separados por gaveta e fáceis de conferir.',
    },
    {
        src: '/landing/atelie.webp',
        alt: 'Mesa de madeira de ateliê com cestos trançados, bandejas organizadoras, carretéis de linha, tecidos dobrados, tesoura, pincéis e cadernos.',
        title: 'Ateliê e projetos',
        caption: 'Linhas, tecidos, pincéis e materiais separados por organizador.',
    },
];

const FEATURES: Feature[] = [
    {
        icon: Camera,
        title: 'Foto leve em cada item',
        description: 'Registre o que guardou com foto otimizada para reconhecer tudo em lista ou grade visual.',
    },
    {
        icon: MapPin,
        title: 'Ambientes, lugares e caixas',
        description: 'Separe Casa, Garagem, Escritório ou Sítio e mova itens ou caixas inteiras sem recadastrar.',
    },
    {
        icon: Search,
        title: 'Busca rápida em tudo',
        description: 'Pesquise por nome, observação, lugar ou caixa — dentro do Ambiente ou entre todos os espaços.',
    },
    {
        icon: BatteryCharging,
        title: 'Controle de baterias',
        description: 'Registre uso e recarga em um toque e receba avisos antes de a bateria perder vida útil.',
    },
    {
        icon: Trash2,
        title: 'Lixeira de 30 dias com Desfazer',
        description: 'Exclua unidades informando o motivo e restaure em um toque se mudar de ideia.',
    },
    {
        icon: ShieldCheck,
        title: 'Privado, rápido e seguro',
        description: 'Protegido com Passkeys, autenticação em duas etapas e backup completo no seu próprio servidor.',
    },
];

const STEPS = [
    {
        number: '01',
        title: 'Crie um ambiente',
        description: 'Separe seus espaços, como Casa ou Garagem, e organize os lugares e caixas onde guarda tudo.',
    },
    {
        number: '02',
        title: 'Cadastre em segundos',
        description:
            'Informe o nome, escolha onde ficou e adicione uma foto opcional — ou salve vários itens em sequência.',
    },
    {
        number: '03',
        title: 'Encontre e movimente fácil',
        description: 'Busque pelo celular ou computador, ajuste quantidades e mova itens de lugar em poucos toques.',
    },
];

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
const REVEAL_VIEWPORT = { once: true, amount: 'some' } as const;

function LandingContent() {
    const reduced = useReducedMotion() ?? false;
    const heroRef = useRef<HTMLElement>(null);

    const { scrollYProgress } = useScroll();
    const scrollProgress = useSpring(scrollYProgress, {
        stiffness: 180,
        damping: 28,
        restDelta: 0.001,
    });

    const { scrollYProgress: heroScroll } = useScroll({
        target: heroRef,
        offset: ['start start', 'end start'],
    });
    const heroBoxY = useTransform(heroScroll, [0, 1], [0, -24]);

    return (
        <div className="bg-background text-foreground flex min-h-svh flex-col">
            <header className="bg-background/85 sticky top-0 z-20 border-b backdrop-blur-sm">
                <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
                    <Link
                        href="/"
                        className="focus-visible:ring-ring/50 inline-flex items-center gap-2 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-3"
                    >
                        <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-md">
                            <Box className="size-3.5" aria-hidden="true" />
                        </span>
                        <span>box</span>
                    </Link>
                    <m.div
                        whileHover={reduced ? undefined : { scale: 1.03 }}
                        whileTap={reduced ? undefined : { scale: 0.97 }}
                    >
                        <Button asChild size="sm">
                            <Link href="/login">Entrar</Link>
                        </Button>
                    </m.div>
                </div>
                {!reduced && (
                    <m.div
                        aria-hidden="true"
                        style={{ scaleX: scrollProgress }}
                        className="bg-foreground/75 absolute inset-x-0 bottom-0 h-[2px] origin-left"
                    />
                )}
            </header>

            <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-16 px-4 py-10 sm:gap-24 sm:px-6 sm:py-16">
                <section
                    ref={heroRef}
                    aria-labelledby="hero-titulo"
                    className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12"
                >
                    <div className="flex flex-col items-start gap-5">
                        <m.div
                            initial={reduced ? false : { opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                        >
                            <Badge variant="outline">Acesso por convite</Badge>
                        </m.div>
                        <div className="flex flex-col gap-3">
                            <m.h1
                                id="hero-titulo"
                                initial={reduced ? false : { opacity: 0, y: 18 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.55, delay: 0.06, ease: EASE_OUT_EXPO }}
                                className="text-3xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl"
                            >
                                Saiba onde está cada coisa
                            </m.h1>
                            <m.p
                                initial={reduced ? false : { opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT_EXPO }}
                                className="text-muted-foreground max-w-lg text-base leading-relaxed sm:text-lg"
                            >
                                Um inventário visual para casa, obra, cozinha ou ateliê. Cada item guardado tem foto e
                                lugar certo, pensado para usar no celular.
                            </m.p>
                        </div>
                        <m.div
                            initial={reduced ? false : { opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.22, ease: EASE_OUT_EXPO }}
                            className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-4"
                        >
                            <m.div
                                whileHover={reduced ? undefined : { scale: 1.02 }}
                                whileTap={reduced ? undefined : { scale: 0.97 }}
                                className="w-full sm:w-auto"
                            >
                                <Button asChild size="lg" className="w-full sm:w-auto">
                                    <Link href="/login">
                                        Entrar
                                        <ArrowRight className="size-4" aria-hidden="true" />
                                    </Link>
                                </Button>
                            </m.div>
                            <p className="text-muted-foreground text-xs">O acesso é feito apenas por convite.</p>
                        </m.div>
                    </div>

                    <m.div
                        style={reduced ? undefined : { y: heroBoxY }}
                        initial={reduced ? false : { opacity: 0, scale: 0.96, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
                    >
                        <HeroBoxAnimation />
                    </m.div>
                </section>

                <section aria-labelledby="como-funciona-titulo" className="flex flex-col gap-6">
                    <m.div
                        initial={reduced ? false : { opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={REVEAL_VIEWPORT}
                        transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
                        className="flex flex-col gap-1.5"
                    >
                        <h2 id="como-funciona-titulo" className="text-xl font-semibold tracking-tight sm:text-2xl">
                            Como funciona
                        </h2>
                        <p className="text-muted-foreground text-sm sm:text-base">
                            Em três passos simples, do que está guardado até encontrar na hora certa.
                        </p>
                    </m.div>
                    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {STEPS.map((step, index) => (
                            <m.li
                                key={step.number}
                                initial={reduced ? false : { opacity: 0, y: 24 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={REVEAL_VIEWPORT}
                                transition={
                                    reduced
                                        ? { duration: 0 }
                                        : { duration: 0.5, delay: index * 0.1, ease: EASE_OUT_EXPO }
                                }
                                whileHover={reduced ? undefined : { y: -4 }}
                                className="bg-card ring-foreground/10 flex flex-col gap-3 rounded-2xl p-5 ring-1"
                            >
                                <m.span
                                    initial={reduced ? false : { scale: 0.7, rotate: -8, opacity: 0 }}
                                    whileInView={{ scale: 1, rotate: 0, opacity: 1 }}
                                    viewport={REVEAL_VIEWPORT}
                                    transition={
                                        reduced
                                            ? { duration: 0 }
                                            : {
                                                  type: 'spring',
                                                  stiffness: 320,
                                                  damping: 16,
                                                  delay: index * 0.1 + 0.12,
                                              }
                                    }
                                    className="bg-muted text-foreground inline-flex w-fit rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold"
                                >
                                    {step.number}
                                </m.span>
                                <h3 className="text-base leading-snug font-medium">{step.title}</h3>
                                <p className="text-muted-foreground text-sm leading-relaxed">{step.description}</p>
                            </m.li>
                        ))}
                    </ol>
                </section>

                <section aria-labelledby="recursos-titulo" className="flex flex-col gap-6">
                    <m.div
                        initial={reduced ? false : { opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={REVEAL_VIEWPORT}
                        transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
                        className="flex flex-col gap-1.5"
                    >
                        <h2 id="recursos-titulo" className="text-xl font-semibold tracking-tight sm:text-2xl">
                            O essencial para não perder nada de vista
                        </h2>
                        <p className="text-muted-foreground text-sm sm:text-base">
                            Tudo organizado por ambiente, sem planilhas nem listas soltas.
                        </p>
                    </m.div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                        {FEATURES.map(({ icon: Icon, title, description }, index) => (
                            <m.div
                                key={title}
                                initial={reduced ? false : { opacity: 0, y: 22 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={REVEAL_VIEWPORT}
                                transition={
                                    reduced
                                        ? { duration: 0 }
                                        : { duration: 0.48, delay: (index % 3) * 0.08, ease: EASE_OUT_EXPO }
                                }
                                whileHover={reduced ? undefined : { y: -4 }}
                                className="h-full"
                            >
                                <Card className="h-full">
                                    <CardHeader className="gap-2">
                                        <m.div
                                            initial={reduced ? false : { scale: 0.75, rotate: -10 }}
                                            whileInView={{ scale: 1, rotate: 0 }}
                                            viewport={REVEAL_VIEWPORT}
                                            transition={
                                                reduced
                                                    ? { duration: 0 }
                                                    : {
                                                          type: 'spring',
                                                          stiffness: 300,
                                                          damping: 16,
                                                          delay: (index % 3) * 0.08 + 0.1,
                                                      }
                                            }
                                            className="bg-muted flex size-8 items-center justify-center rounded-lg border"
                                        >
                                            <Icon className="text-foreground size-4" aria-hidden="true" />
                                        </m.div>
                                        <CardTitle>{title}</CardTitle>
                                        <CardDescription className="leading-relaxed">{description}</CardDescription>
                                    </CardHeader>
                                </Card>
                            </m.div>
                        ))}
                    </div>
                </section>

                <m.section
                    aria-labelledby="acesso-titulo"
                    initial={reduced ? false : { opacity: 0, y: 24, scale: 0.98 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={REVEAL_VIEWPORT}
                    transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                    className="bg-foreground text-background flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
                >
                    <div className="flex flex-col gap-1.5">
                        <h2 id="acesso-titulo" className="text-lg font-semibold tracking-tight sm:text-xl">
                            Já tem acesso?
                        </h2>
                        <p className="text-background/75 max-w-md text-sm leading-relaxed">
                            Entre com e-mail e senha ou use digital ou Face ID no seu aparelho. Sem cadastro aberto.
                        </p>
                    </div>
                    <m.div
                        whileHover={reduced ? undefined : { scale: 1.03 }}
                        whileTap={reduced ? undefined : { scale: 0.97 }}
                        className="w-full shrink-0 sm:w-auto"
                    >
                        <Button
                            asChild
                            size="lg"
                            className="bg-background text-foreground hover:bg-background/90 w-full sm:w-auto"
                        >
                            <Link href="/login">
                                Entrar
                                <ArrowRight className="size-4" aria-hidden="true" />
                            </Link>
                        </Button>
                    </m.div>
                </m.section>

                <section aria-labelledby="espacos-titulo" className="flex flex-col gap-6">
                    <div className="flex flex-col gap-1.5">
                        <h2 id="espacos-titulo" className="text-xl font-semibold tracking-tight sm:text-2xl">
                            Feito para os espaços do dia a dia
                        </h2>
                        <p className="text-muted-foreground max-w-xl text-sm sm:text-base">
                            Organize cada ambiente do seu jeito — das caixas da estante às ferramentas da garagem.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                        {SPACES.map((space) => (
                            <figure
                                key={space.src}
                                className="bg-card ring-foreground/10 flex flex-col overflow-hidden rounded-2xl ring-1"
                            >
                                <div className="bg-muted aspect-[4/3] w-full overflow-hidden">
                                    <img
                                        src={space.src}
                                        alt={space.alt}
                                        width={1152}
                                        height={864}
                                        loading="lazy"
                                        decoding="async"
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <figcaption className="flex flex-col gap-1 p-4">
                                    <span className="text-sm font-medium sm:text-base">{space.title}</span>
                                    <span className="text-muted-foreground text-sm leading-relaxed">
                                        {space.caption}
                                    </span>
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </section>
            </main>

            <footer className="border-t">
                <div className="text-muted-foreground mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <span className="text-foreground font-medium">box</span>
                    <span>Inventário visual · Acesso por convite</span>
                </div>
            </footer>
        </div>
    );
}

export default function Welcome() {
    return (
        <>
            <Head title="box — Saiba onde está cada coisa" />
            <MotionConfig reducedMotion="user">
                <LazyMotion features={domAnimation} strict>
                    <LandingContent />
                </LazyMotion>
            </MotionConfig>
        </>
    );
}
