"use client";

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BriefcaseBusiness, CalendarCheck } from 'lucide-react';

interface HeroData {
  availability?: string;
  greeting?: string;
  headline?: string;
  description?: string;
  tags?: string[];
}

const FALLBACK_PORTRAIT_SRC = '/images/ola.png';

const FIRST_NAME = 'Ola';
const LAST_NAME = 'Olasunkanmi';

const DEFAULT_DESCRIPTION =
  "I’m a full-stack developer based in Lagos, Nigeria. I specialize in building MVPs, SaaS platforms, and AI-powered systems using modern technologies like Next.js, Node.js, and React Native.\n\nI help startups, businesses, and educational organizations transform ideas into scalable digital products.";

const DEFAULT_TAGS = ['Full-Stack Developer', 'SaaS Builder', 'Mobile Developer', 'AI Systems Enthusiast'];

const STACK = ['Next.js', 'React', 'Node.js', 'TypeScript', 'React Native', 'Prisma', 'Tailwind CSS'];

const PILLS = [
  { label: 'View Projects', href: '#projects', icon: ArrowRight },
  { label: 'Hire Me', href: '/contact', icon: BriefcaseBusiness },
  { label: 'Book a Consultation', href: '/contact', icon: CalendarCheck },
];

// portraitSrc comes from page.tsx: the transparent 3D cut-out when that file exists.
export function Hero({ data, portraitSrc = FALLBACK_PORTRAIT_SRC }: { data?: HeroData; portraitSrc?: string }) {
  const isCutout = portraitSrc !== FALLBACK_PORTRAIT_SRC;

  const tags = data?.tags?.length ? data.tags : DEFAULT_TAGS;
  const [intro, ...rest] = (data?.description || DEFAULT_DESCRIPTION).split(/\n\s*\n/);
  const more = rest.join('\n\n');

  return (
    <section className="relative w-full overflow-hidden bg-white dark:bg-[#0a0f1e] border-b border-[#e5e7eb] dark:border-[#222f49]">
      {/* Faint grid, fading out from the centre */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_right,rgba(17,20,24,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(17,20,24,0.05)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black_30%,transparent_100%)]"
      />
      {/* Accent glow behind the portrait */}
      <div aria-hidden className="absolute left-1/2 top-24 -translate-x-1/2 size-[520px] md:size-[680px] rounded-full bg-primary/15 dark:bg-primary/25 blur-[120px]" />

      <div className="relative z-10 w-full max-w-[1280px] mx-auto px-4 md:px-10 pt-6 md:pt-8 pb-16 md:pb-24">
        {/* Pill actions */}
        <nav aria-label="Hero actions" className="flex flex-wrap justify-center sm:justify-between gap-3">
          {PILLS.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              className="group inline-flex items-center gap-2.5 rounded-full border border-primary/25 dark:border-primary/30 bg-white/80 dark:bg-[#101827]/80 backdrop-blur-md py-1.5 pl-1.5 pr-4 text-sm md:text-base font-semibold text-[#111418] dark:text-white shadow-sm hover:border-primary/60 hover:-translate-y-0.5 transition-all"
            >
              <span className="grid place-items-center size-7 md:size-8 rounded-full bg-primary text-white shadow-[0_0_14px_rgba(13,89,242,0.45)]">
                <Icon className="size-4" aria-hidden />
              </span>
              {label}
            </Link>
          ))}
        </nav>

        {/* Stage: intro | portrait + name | description */}
        <div className="mt-8 md:mt-12 grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,460px)_1fr] items-center gap-8 lg:gap-6">
          <div className="order-2 lg:order-1 flex flex-col gap-4 text-center lg:text-left items-center lg:items-start">
            <span className="hidden lg:block h-px w-36 bg-primary/70" />
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 dark:bg-primary/20 px-3 py-1 text-xs font-bold text-primary dark:text-blue-300 uppercase tracking-wide border border-primary/20">
              <span className="size-2 rounded-full bg-green-500 animate-pulse" />
              {data?.availability || 'Available for work'}
            </div>
            <h2 className="text-xl md:text-2xl font-medium leading-snug text-[#111418] dark:text-white">
              {data?.greeting || `Hi, I'm ${FIRST_NAME} ${LAST_NAME}.`}
              <span className="block text-[#475569] dark:text-[#94a3b8]">
                {tags.slice(0, 2).join(' & ')}
              </span>
            </h2>
          </div>

          <div className="order-1 lg:order-2 relative mx-auto w-full max-w-[340px] sm:max-w-[420px] lg:max-w-none aspect-[4/5]">
            <Image
              src={portraitSrc}
              alt={`${FIRST_NAME} ${LAST_NAME}`}
              fill
              preload
              sizes="(min-width: 1024px) 460px, 420px"
              className={
                isCutout
                  ? 'object-contain object-bottom [mask-image:linear-gradient(to_bottom,black_62%,transparent_96%)]'
                  : 'object-cover object-top [mask-image:radial-gradient(ellipse_48%_52%_at_50%_40%,black_45%,transparent_100%)]'
              }
            />
            <div className="absolute inset-x-0 bottom-[6%] flex flex-col items-center pointer-events-none">
              <span className="text-xs md:text-sm font-bold uppercase tracking-[0.6em] pl-[0.6em] text-blue-100 dark:text-blue-300 [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] dark:[text-shadow:0_1px_10px_rgba(0,0,0,0.9)]">
                {LAST_NAME}
              </span>
              <span
                aria-hidden
                className="font-black leading-[0.85] tracking-tighter text-[6.5rem] sm:text-[8rem] lg:text-[9.5rem] text-transparent bg-clip-text bg-gradient-to-b from-[#111418] to-[#64748b] dark:from-white dark:to-[#94a3b8] drop-shadow-[0_8px_24px_rgba(255,255,255,0.6)] dark:drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
              >
                {FIRST_NAME}
              </span>
            </div>
          </div>

          <p className="order-3 text-sm md:text-base leading-relaxed text-[#334155] dark:text-[#cbd5e1] text-center lg:text-justify max-w-md mx-auto lg:mx-0 lg:justify-self-end">
            {intro}
          </p>
        </div>

        {/* Stack wordmarks */}
        <ul aria-label="Tech stack" className="mt-8 md:mt-10 flex flex-wrap justify-center gap-x-8 md:gap-x-10 gap-y-3">
          {STACK.map((name) => (
            <li key={name} className="text-base md:text-xl font-bold tracking-tight text-[#111418]/35 dark:text-white/30 hover:text-[#111418]/70 dark:hover:text-white/70 transition-colors">
              {name}
            </li>
          ))}
        </ul>

        {/* Headline block */}
        <div className="mt-14 md:mt-20 flex flex-col gap-4 max-w-4xl">
          <span className="h-px w-36 bg-primary/70" />
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold leading-tight tracking-tight text-[#111418] dark:text-white">
            {data?.headline || 'Building scalable SaaS & AI systems.'}
          </h1>
          {more && (
            <p className="text-sm md:text-base leading-relaxed text-[#475569] dark:text-[#94a3b8] max-w-3xl whitespace-pre-line">
              {more}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-lg bg-[#f5f6f8] dark:bg-white/5 border border-black/10 dark:border-white/10 text-neutral-700 dark:text-neutral-200"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
