import type { Metadata } from "next";
import { Check, ChevronDown, Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand, Tagline } from "@/components/Brand";
import { ChordFloat } from "@/components/ChordFloat";
import { HeroKeys } from "@/components/HeroKeys";
import { PricingCards } from "@/components/PricingCards";
import { NavIcon } from "@/components/NavIcon";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { buttonStyles } from "@/components/ui/button";
import { currenciesOf, isFreeTier, planPrice } from "@/lib/billing/format";
import { getBillingStatus, getPlans } from "@/lib/billing/server";
import { FREE_LESSONS, FREE_PROGRESSIONS } from "@/lib/free-tier";
import { lessonsPlus, progressionsPlus, togetherPlus } from "@/lib/library-stats";
import type { IconName } from "@/lib/nav";
import { getCurrentUser } from "@/lib/user";

export const metadata: Metadata = {
  title: { absolute: "Piano Lessons Online, Chord Theory & Keyboard Training | MyPianoBuddy" },
  description:
    "Learn piano online: lessons, chord theory, scales and keyboard training on an 88-key piano you can play. Free to start, with logins for schools and music studios.",
  keywords: [
    "piano lessons online", "learn piano", "piano teaching", "piano training", "chord theory", "piano chords",
    "keyboard training", "music theory", "chord progressions", "piano lessons Nigeria", "piano for schools", "music school software",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "MyPianoBuddy",
    title: "Piano Lessons Online, Chord Theory & Keyboard Training",
    description: "See every chord and scale on a keyboard you can play. Free to start. Logins for schools and music studios.",
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "MyPianoBuddy: learn piano, chords and music theory online", description: "Lessons, chord theory and keyboard training you can play. Free to start." },
};
export const dynamic = "force-dynamic";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://mypianobuddy.com").replace(/\/$/, "");

type Tool = { icon: IconName; name: string; benefit: string; free?: string; full?: string };

const FREE_TOOLS: Tool[] = [
  {
    icon: "piano",
    name: "Interactive Piano",
    benefit: "An 88-key keyboard you can play. Choose a chord or scale and the notes light up on the keys, left hand in blue, right hand in amber.",
    free: "Everything, always",
  },
  {
    icon: "learn",
    name: "Learn",
    benefit: "Lessons from beginner to advanced, each with examples you can hear and practice questions that check what stuck.",
    free: `First ${FREE_LESSONS} lessons`,
    full: "Every lesson",
  },
  {
    icon: "progressions",
    name: "Chord Progressions",
    benefit: "Real chord movements with voicings for both hands, so you play them properly instead of guessing the fingering.",
    free: `${FREE_PROGRESSIONS} starters`,
    full: "All of them, in any key and time signature",
  },
];

const FULL_TOOLS: Tool[] = [
  { icon: "practice", name: "Practice Room", benefit: "Loop the hard bar and slow it down until it feels easy, then bring the tempo back up." },
  { icon: "midi", name: "MIDI Studio", benefit: "Drop in any MIDI file and watch it on a piano roll, with chord analysis and a left and right hand split." },
  { icon: "audio", name: "Audio Analyzer", benefit: "Upload a recording and get estimated chords on a timeline. Review them and correct what it missed." },
  { icon: "theory", name: "Music Theory", benefit: "Scales, intervals, chords and harmony with exercises, so the theory connects to what your hands are doing." },
  { icon: "library", name: "My Library", benefit: "Keep your saved progressions, MIDI files and analyses in one place and come back to them." },
];

type Row = { name: string; free: string | false; full: string | true };
const ROWS: Row[] = [
  { name: "Interactive Piano", free: "Full", full: true },
  { name: "Lessons", free: `First ${FREE_LESSONS}`, full: "All" },
  { name: "Chord progressions", free: `${FREE_PROGRESSIONS} starters, original key`, full: "All, any key and time signature" },
  { name: "Practice Room", free: false, full: true },
  { name: "Music Theory exercises", free: false, full: true },
  { name: "MIDI Studio", free: false, full: true },
  { name: "Audio Analyzer", free: false, full: true },
  { name: "My Library", free: false, full: true },
];

const TOPICS: { name: string; body: string; level: string }[] = [
  { name: "Triads", body: "Major, minor, diminished and augmented triads, their inversions, and how to play them in both hands.", level: "Beginner" },
  { name: "Diatonic chords", body: "Build the chords of every major and minor key, name them with roman numerals, and hear how they pull toward home.", level: "Beginner to intermediate" },
  { name: "Arpeggios and broken chords", body: "Roll a chord note by note: up, down and Alberti patterns that make accompaniment sound finished.", level: "Beginner to intermediate" },
  { name: "Seventh chords and extensions", body: "Sevenths, ninths and thirteenths, with the voicings that keep your hands relaxed.", level: "Intermediate" },
  { name: "Scales and modes", body: "Major, minor, pentatonic and blues scales, plus the modes, each played and lit up on the keys.", level: "All levels" },
  { name: "Jazz and altered chords", body: "ii-V-I in every colour, tritone substitutions, sharp nines, flat thirteens and altered dominants.", level: "Advanced to expert" },
  { name: "Gospel and worship", body: "Walk-ups, shouts, lifts and the chord movements that fill a church band.", level: "Intermediate to advanced" },
  { name: "Highlife, Afrobeats and juju", body: "Vamps and grooves from Nigerian music, so you can sit in with a band.", level: "Intermediate to expert" },
  { name: "Voicings and voice leading", body: "Drop-2, rootless and inner-voice moves that make chord changes sound smooth.", level: "Intermediate to advanced" },
  { name: "Cadences and substitution", body: "How chords end phrases, and how to swap one chord for another without losing the tune.", level: "Intermediate to advanced" },
];

const FAQ: { q: string; a: string }[] = [
  { q: "How often is new material added?", a: `The library is updated every day. Today it holds ${lessonsPlus()} lessons and ${progressionsPlus()} chord progressions, covering triads, diatonic chords, arpeggios, scales, jazz, gospel and Nigerian styles, and it keeps growing.` },
  { q: "How do I learn piano chords online?", a: "Open the Interactive Piano, pick a chord such as C major or A minor, and its notes light up on an 88-key keyboard, with the left and right hand shown in different colours. The lessons then explain how chords are built and the progressions show how songs use them." },
  { q: "Can I learn piano for free?", a: `Yes. The Interactive Piano is free for good, along with the first ${FREE_LESSONS} lessons and ${FREE_PROGRESSIONS} starter chord progressions. Subscribe only when you want every lesson, the Practice Room, MIDI Studio and Audio Analyzer.` },
  { q: "Is MyPianoBuddy good for learning chord theory and music theory?", a: "Yes. Scales, intervals, chords and harmony each come with exercises, and everything is tied to the keyboard so you see what the theory looks like under your hands." },
  { q: "Can I practise keyboard training on a real keyboard or piano?", a: "Yes. Play on screen, or connect a MIDI keyboard and the keys light up as you play. Use the Practice Room to loop a hard bar and slow it down." },
  { q: "Can a school, music studio or teacher subscribe for everyone?", a: "Yes. The school opens one account, subscribes to an institution plan, and then creates a separate login for each learner or teacher from that account. The steps are in the section above." },
];

const INSTITUTION_STEPS: { title: string; body: string }[] = [
  { title: "Open one account for the school", body: "Create a free account with the school's or studio's email. This is the main account. It is the one that pays and the one that manages everyone else, so use an email the school controls, not a student's." },
  { title: "Choose an institution plan", body: "On the Subscription page pick the plan with enough places for your people, type the institution's name, and pay securely with Paystack. Each place is one login." },
  { title: "Create a login for each person", body: "Open Institution logins from the menu and type one name per line. Every person gets their own Login ID and password. Copy them or download the list, and hand them out." },
  { title: "Everyone signs in on their own", body: "People use the normal sign-in page and type their Login ID where the email goes. Each login has its own progress, and works on one device at a time." },
];

function Cell({ value, locked }: { value: string | boolean; locked?: boolean }) {
  if (value === true) return (<><Check aria-hidden className="h-5 w-5 text-success" /><span className="sr-only">Included</span></>);
  if (value === false) return (<><Lock aria-hidden className="h-4 w-4 text-muted" /><span className="sr-only">Not included</span></>);
  return <span className={locked ? "text-muted" : "font-medium"}>{value}</span>;
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="ks-reveal scroll-mt-6 py-12 sm:py-16">
      <h2 id={`${id}-title`} className="max-w-[24ch] text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{title}</h2>
      {intro ? <p className="mt-3 max-w-[60ch] text-lg text-muted">{intro}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  );
}

export default async function LandingPage() {
  const user = await getCurrentUser();
  const [status, plans] = await Promise.all([user ? getBillingStatus() : null, getPlans()]);
  const mode: "guest" | "free" | "full" = !user ? "guest" : isFreeTier(status) ? "free" : "full";

  // Where each button leads. A guest has to make a (free) account before they can pay.
  const primary = {
    guest: { href: "/register", label: "Start free" },
    free: { href: "/subscription?reason=free_tier", label: "Unlock everything" },
    full: { href: "/dashboard", label: "Open the app" },
  }[mode];
  const buy = mode === "guest" ? { href: "/register", label: "Create a free account to subscribe" } : { href: "/subscription?reason=free_tier", label: "Choose a plan" };
  const individual = plans?.plans.find((p) => p.kind === "individual");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "MyPianoBuddy", url: SITE },
      {
        "@type": "WebApplication",
        name: "MyPianoBuddy",
        url: SITE,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (web browser)",
        description: "Piano lessons, chord theory and keyboard training on an 88-key piano you can play.",
        ...(individual && plans
          ? {
              offers: currenciesOf(plans)
                .map((c) => ({ c, minor: planPrice(individual, "month", c, plans.currency || "NGN") }))
                .filter((o): o is { c: string; minor: number } => o.minor !== null)
                .map((o) => ({ "@type": "Offer", price: String(o.minor / 100), priceCurrency: o.c })),
            }
          : {}),
      },
      { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 py-6 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="flex items-center justify-between gap-4">
        <Brand href="/" />
        <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-3">
          <a href="#tools" className="hidden rounded-md px-2 py-2 text-muted hover:text-fg sm:inline">Tools</a>
          <a href="#library" className="hidden rounded-md px-2 py-2 text-muted hover:text-fg sm:inline">Library</a>
          <a href="#compare" className="hidden rounded-md px-2 py-2 text-muted hover:text-fg sm:inline">Free or full</a>
          <a href="#schools" className="hidden rounded-md px-2 py-2 text-muted hover:text-fg sm:inline">Schools</a>
          <a href="#pricing" className="hidden rounded-md px-2 py-2 text-muted hover:text-fg sm:inline">Pricing</a>
          {mode === "guest" ? <Link href="/login" className="rounded-md px-2 py-2 font-medium hover:underline">Sign in</Link> : null}
          <Link href={primary.href} className={buttonStyles({ size: "md" })}>{primary.label}</Link>
        </nav>
      </header>

      <main className="flex-1">
        <div className="relative isolate">
          <ChordFloat />
          <div className="relative pb-6 pt-14 sm:pt-20">
            <h1 className="ks-rise max-w-[22ch] text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Learn piano online: chords, theory and keyboard training you can play.
            </h1>
            <p className="ks-rise ks-d1 mt-5 max-w-[60ch] text-lg text-muted">
              MyPianoBuddy is a piano teaching and practice studio. Take piano lessons, learn chord theory and scales, and train on an 88-key
              keyboard where every chord lights up with the left and right hands colour-coded.
            </p>
            <div className="ks-rise ks-d2 mt-8 flex flex-wrap items-center gap-3">
              <Link href={primary.href} className={buttonStyles({ size: "lg" })}>{primary.label}</Link>
              <a href="#schools" className={buttonStyles({ variant: "secondary", size: "lg" })}>For schools and studios</a>
            </div>
            {mode === "guest" ? <p className="ks-rise ks-d3 mt-3 text-sm text-muted">Free account. No card needed. Upgrade only when you want more.</p> : null}
          </div>
        </div>

        <HeroKeys octaves={3} />

        <Section
          id="library"
          title="A library that grows every day"
          intro="New lessons and chord progressions are added daily, so there is always something new to learn. Everything is played on the keyboard, with examples you can hear."
        >
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { n: lessonsPlus(), l: "lessons", d: "Each with examples to hear and practice questions that check what stuck." },
              { n: progressionsPlus(), l: "chord progressions", d: "Voiced for both hands, in any key and time signature." },
              { n: "Daily", l: "new additions", d: `Over ${togetherPlus()} lessons and progressions today, and more every day.` },
            ].map((x, i) => (
              <div key={x.l} className={`ks-rise ks-card rounded-xl border border-line bg-surface p-5 ${["ks-d1", "ks-d2", "ks-d3"][i]}`}>
                <dt className="text-sm font-semibold text-muted">{x.l}</dt>
                <dd className="mt-1 text-4xl font-extrabold tracking-tight text-accent">{x.n}</dd>
                <dd className="mt-2 text-sm text-muted">{x.d}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-10 text-xl font-bold">What you can learn</h3>
          <p className="mt-1 max-w-[60ch] text-sm text-muted">From your first triad to altered dominants, in the order that makes sense.</p>
          <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOPICS.map((t, i) => (
              <li key={t.name} className={`ks-pop ks-card rounded-xl border border-line bg-surface p-5 ${["ks-d1", "ks-d2", "ks-d3", "ks-d4"][i % 4]}`}>
                <p className="font-semibold">{t.name}</p>
                <p className="mt-1 text-sm text-muted">{t.body}</p>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-accent">{t.level}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">The first {FREE_LESSONS} lessons and {FREE_PROGRESSIONS} starter progressions are free. A subscription opens the rest.</p>
        </Section>

        <Section id="tools" title="Piano lessons, chord theory and keyboard training in one place" intro="The free version is a real starting point, not a demo. When you outgrow it, every tool you need is one upgrade away.">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-2">
              <h3 className="text-lg font-bold">Free, always</h3>
              <ul className="mt-4 space-y-5">
                {FREE_TOOLS.map((t) => (
                  <li key={t.name} className="flex gap-3">
                    <NavIcon name={t.icon} className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <div>
                      <p className="font-semibold">{t.name} <span className="ml-1 text-sm font-normal text-muted">{t.free}</span></p>
                      <p className="mt-1 text-sm text-muted">{t.benefit}</p>
                      {t.full ? <p className="mt-1 text-sm font-medium text-accent">Full version: {t.full}</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-accent bg-accent-soft p-5 lg:col-span-3">
              <h3 className="text-lg font-bold">Full version adds</h3>
              <ul className="mt-4 grid gap-5 sm:grid-cols-2">
                {FULL_TOOLS.map((t) => (
                  <li key={t.name} className="flex gap-3">
                    <NavIcon name={t.icon} className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <div>
                      <p className="font-semibold">{t.name}</p>
                      <p className="mt-1 text-sm text-muted">{t.benefit}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section id="compare" title="Free or full: what you get" intro="Everything on the free side stays free. The rows below are what a subscription opens.">
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <caption className="sr-only">Free version compared with the full version</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="p-4 font-semibold">Feature</th>
                  <th scope="col" className="p-4 font-semibold">Free</th>
                  <th scope="col" className="bg-accent-soft p-4 font-semibold text-accent">Full version</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.name} className="border-b border-line last:border-0">
                    <th scope="row" className="p-4 font-medium">{r.name}</th>
                    <td className="p-4"><Cell value={r.free} locked /></td>
                    <td className="bg-accent-soft/60 p-4"><Cell value={r.full} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="schools" title="For schools, music studios and teachers: one account runs everyone's logins" intro="Do not share one password. The school opens a single main account, and from there creates a separate login for every learner and teacher.">
          <ol className="grid gap-4 sm:grid-cols-2">
            {INSTITUTION_STEPS.map((st, n) => (
              <li key={st.title} className="rounded-xl border border-line bg-surface p-5">
                <p className="flex items-center gap-3 font-bold">
                  <span aria-hidden className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm text-accent-fg">{n + 1}</span>
                  {st.title}
                </p>
                <p className="mt-2 text-sm text-muted">{st.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 rounded-xl border border-accent bg-accent-soft p-5 text-sm">
            <p className="font-semibold">The main account is the hub.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>It sees every login, when each person last signed in, and how many places are left.</li>
              <li>It can make a new password for anyone who forgets theirs.</li>
              <li>It can close a login when someone leaves, which frees the place for the next person.</li>
              <li>If the plan ends, all the logins stop working until it is renewed. You can move to a bigger plan at any time.</li>
            </ul>
          </div>
          <div className="mt-6">
            <Link href={mode === "guest" ? "/register" : "/subscription?reason=free_tier"} className={buttonStyles({ size: "lg" })}>
              {mode === "guest" ? "Create the school's main account" : "Choose an institution plan"}
            </Link>
          </div>
        </Section>

        <Section id="pricing" title="Pay by the day, week or month. No surprises." intro="Prepaid blocks of time. Nothing is charged by itself unless you switch on automatic renewal.">
          {plans ? (
            <PricingCards plans={plans} buy={buy} />
          ) : (
            <Link href={buy.href} className={buttonStyles({ size: "lg" })}>{buy.label}</Link>
          )}
          <p className="mt-4 text-sm text-muted">Secure payment through Paystack. See the <Link href="/refunds" className="underline underline-offset-4">refund policy</Link>.</p>
        </Section>

        <Section id="faq" title="Questions people ask before they start">
          <div className="divide-y divide-line rounded-xl border border-line bg-surface">
            {FAQ.map((f) => (
              <details key={f.q} className="ks-details group p-4">
                <summary className="flex items-center justify-between gap-4 font-semibold">{f.q}<ChevronDown aria-hidden className="ks-chev h-4 w-4 shrink-0 text-muted" /></summary>
                <p className="ks-details-body mt-2 max-w-[65ch] text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {mode !== "full" ? (
          <section aria-labelledby="final-title" className="ks-reveal mb-12 rounded-2xl border border-line bg-surface p-6 sm:p-10">
            <h2 id="final-title" className="max-w-[26ch] text-2xl font-extrabold tracking-tight sm:text-3xl">
              {mode === "guest" ? "Your first chord is free. Make it today." : "Ready for the whole studio?"}
            </h2>
            <p className="mt-2 max-w-[56ch] text-muted">
              {mode === "guest"
                ? "Create a free account, play the piano and try the first lessons. Subscribe when you want the rest."
                : "You are on the free version. Subscribe to open every lesson, the Practice Room, MIDI Studio and Audio Analyzer."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={primary.href} className={buttonStyles({ size: "lg" })}>{primary.label}</Link>
              {mode === "free" ? <Link href="/dashboard" className={buttonStyles({ variant: "secondary", size: "lg" })}>Back to the app</Link> : null}
            </div>
          </section>
        ) : null}
      </main>
      <footer className="space-y-3 border-t border-line pt-6"><Tagline /><LegalLinks /></footer>
    </div>
  );
}
