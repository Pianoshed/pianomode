import { ChevronDown, Cable, Bluetooth, Piano, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { HandBadge } from "@/components/ui/HandIcon";

const STEPS: { title: string; body: ReactNode }[] = [
  {
    title: "Plug the piano in and switch it on",
    body: (
      <>
        Use a USB cable from the piano&apos;s <strong>USB to Host</strong> port (often square, marked &ldquo;USB&rdquo; or &ldquo;MIDI&rdquo;) to your computer. Plug it straight into the computer, not through a hub, if you can. On a phone or tablet you need an OTG / USB-C adapter.
      </>
    ),
  },
  {
    title: "Open MyPianoBuddy in Chrome or Edge",
    body: "These browsers can talk to MIDI keyboards. Safari and all iPhone/iPad browsers cannot, so use a computer or an Android phone.",
  },
  {
    title: "Press Connect and choose Allow",
    body: "Use the Connect button in this workspace, or the Connect my keyboard button on a lesson. The browser asks for permission once; choose Allow.",
  },
  {
    title: "Play one key to test",
    body: "The key lights up on screen and you hear it. The status line then says which keyboard it is listening to.",
  },
  {
    title: "Start learning",
    body: "Open a lesson and press Play it yourself under an example, or use the Practice room. The screen shows when you have played it right.",
  },
];

const FIXES: { problem: string; fix: string }[] = [
  { problem: "No keyboard found", fix: "Try another USB cable (some only charge), switch the piano off and on, then press the connect button again." },
  { problem: "Permission was refused", fix: "Click the lock icon beside the address, open Site settings, set MIDI devices to Allow, then reload." },
  { problem: "Keys light up but no sound", fix: "Click anywhere on the page once (browsers wait for a click before playing sound) and check the volume in the Sound panel." },
  { problem: "Every note sounds twice", fix: "Your piano is playing itself and the app too. Turn Local Control off on the piano, or turn the piano's volume down." },
  { problem: "Still not working", fix: "Close other programs or browser tabs that use the piano (music software, other MIDI sites). Often only one can hold it at a time." },
];

/** A short, collapsible how-to for plugging in an external MIDI piano. Static content, no state. */
export function MidiConnectGuide({ className = "", defaultOpen = false }: { className?: string; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className={`ks-details ks-card rounded-xl border border-line bg-surface ${className}`}>
      <summary className="flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 py-3">
        <span className="flex items-center gap-2.5 text-base font-semibold">
          <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Piano className="h-4 w-4" />
          </span>
          How to connect your own piano
        </span>
        <ChevronDown aria-hidden className="ks-chev h-5 w-5 text-muted" />
      </summary>

      <div className="ks-details-body space-y-6 border-t border-line px-4 pb-5 pt-4 text-sm">
        <p className="max-w-[64ch] text-muted">
          Any digital piano or MIDI keyboard with USB or Bluetooth works. MyPianoBuddy only listens to the keys you press; it does not change anything on your piano.
        </p>

        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">
                {i + 1}
              </span>
              <div className="max-w-[64ch]">
                <p className="font-semibold">{s.title}</p>
                <p className="mt-0.5 text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg bg-surface-2 p-3.5">
            <h3 className="flex items-center gap-2 font-semibold"><Cable aria-hidden className="h-4 w-4" /> USB (best)</h3>
            <p className="mt-1 text-muted">Most reliable and the quickest response. Nothing to pair: plug in, switch on, connect.</p>
          </div>
          <div className="rounded-lg bg-surface-2 p-3.5">
            <h3 className="flex items-center gap-2 font-semibold"><Bluetooth aria-hidden className="h-4 w-4" /> Bluetooth</h3>
            <p className="mt-1 text-muted">
              Pair the piano with your device first (on a Mac: Audio MIDI Setup, then MIDI Studio, then the Bluetooth button). Then press connect here.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-muted">
          <span>On the keys, your hands are marked:</span>
          <HandBadge side="L" />
          <HandBadge side="R" />
        </div>

        <div>
          <h3 className="mb-2 flex items-center gap-2 font-semibold"><Wrench aria-hidden className="h-4 w-4" /> If something goes wrong</h3>
          <dl className="space-y-2">
            {FIXES.map((f) => (
              <div key={f.problem} className="rounded-lg border border-line p-3">
                <dt className="font-medium">{f.problem}</dt>
                <dd className="mt-0.5 text-muted">{f.fix}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </details>
  );
}
