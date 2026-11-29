"use client";

import { Piano } from "lucide-react";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { type MidiMessage, type MidiStatus, connectMidi, midiAlreadyAllowed, midiStatusText } from "@/lib/piano/midiInput";
import { MidiConnectGuide } from "@/components/piano/MidiConnectGuide";

/** One MIDI connection for a whole lesson page. A browser input can have only one listener, so
 *  the examples on a page must share a connection instead of each opening their own. Whichever
 *  example the learner switched to "Play it yourself" most recently claims the keyboard; the
 *  one that had it is told it lost it. */

type Claim = { onMessage: (m: MidiMessage) => void; onLost: () => void };
type Ctx = {
  /** False outside a lesson page (for example the admin preview): the examples then offer no MIDI. */
  available: boolean;
  status: MidiStatus | null;
  connect: () => Promise<void>;
  claim: (c: Claim) => () => void;
};

const NONE: Ctx = { available: false, status: null, connect: async () => undefined, claim: () => () => undefined };
const LessonMidiContext = createContext<Ctx>(NONE);
export const useLessonMidi = (): Ctx => useContext(LessonMidiContext);

export function LessonMidiProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<MidiStatus | null>(null);
  const claimant = useRef<Claim | null>(null);
  const stop = useRef<(() => void) | null>(null);

  const connect = useCallback(async () => {
    stop.current?.();
    stop.current = await connectMidi({
      onStatus: setStatus,
      onMessage: (m) => claimant.current?.onMessage(m),
    });
  }, []);

  // A returning learner who already allowed MIDI is connected without another click.
  useEffect(() => {
    let cancelled = false;
    void midiAlreadyAllowed().then((ok) => {
      if (ok && !cancelled) void connect();
    });
    return () => {
      cancelled = true;
      stop.current?.();
      stop.current = null;
    };
  }, [connect]);

  const claim = useCallback((c: Claim) => {
    if (claimant.current && claimant.current !== c) claimant.current.onLost();
    claimant.current = c;
    return () => {
      if (claimant.current === c) claimant.current = null;
    };
  }, []);

  const value = useMemo<Ctx>(() => ({ available: true, status, connect, claim }), [status, connect, claim]);
  return <LessonMidiContext.Provider value={value}>{children}</LessonMidiContext.Provider>;
}

/** The "connect your piano" card at the top of a lesson. */
export function LessonMidiBar() {
  const { status, connect } = useLessonMidi();
  const ready = status?.state === "ready" && status.devices.length > 0;
  const problem = status?.state === "unsupported" || status?.state === "denied";
  return (
    <section aria-labelledby="midi-heading" className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-[60ch]">
          <h2 id="midi-heading" className="flex items-center gap-2 text-base font-semibold">
            <Piano aria-hidden className="h-4 w-4" /> Play along on your own piano
          </h2>
          <p className="mt-1 text-sm text-muted">
            Connect a USB or Bluetooth MIDI keyboard or digital piano, then press <em>Play it yourself</em> under any example. The keys you press light up here and make sound, and the screen tells you when you have played it right.
          </p>
        </div>
        {status?.state === "unsupported" ? null : (
          <button type="button" onClick={() => void connect()} className={buttonStyles({ variant: ready ? "secondary" : "primary" })}>
            {ready ? "Look for keyboards again" : "Connect my keyboard"}
          </button>
        )}
      </div>
      <p role="status" aria-live="polite" className={`mt-2 text-sm ${problem ? "text-danger" : "text-muted"}`}>
        {status ? midiStatusText(status) : "Your browser will ask permission the first time. Plug the keyboard in first."}
      </p>
      <MidiConnectGuide className="mt-3 bg-bg" />
    </section>
  );
}
