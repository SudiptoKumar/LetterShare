"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { L } from "@/components/screens/ui";
import {
  advanceReplay, emptyReplayState, replayDuration,
  type ReplayEvent, type ReplayFrame, type ReplayState,
} from "@/lib/replay";

/**
 * Exact writing-replay player. Position is tracked in event-time
 * milliseconds and advanced by real elapsed time x speed, so pauses in
 * writing replay as pauses. Scrubbing while playing keeps playing from the
 * new position; changing speed applies from that moment; pause freezes the
 * exact frame.
 */
export default function ReplayPlayer({
  events,
  lang,
  onFrame,
  title,
  subText,
}: {
  events: ReplayEvent[];
  lang: string;
  onFrame: (frame: ReplayFrame | null) => void;
  title?: string;
  subText?: string;
}) {
  const duration = useMemo(() => replayDuration(events), [events]);
  const [playing, setPlaying] = useState(false);
  const [posMs, setPosMs] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
  const rafRef = useRef<number | null>(null);
  const posRef = useRef(0);
  const lastRef = useRef(0);
  const speedRef = useRef(1);
  const stateRef = useRef<ReplayState>(emptyReplayState());
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  function show(ms: number) {
    stateRef.current = advanceReplay(stateRef.current, eventsRef.current, ms);
    const s = stateRef.current;
    onFrameRef.current({ body: s.body, subject: s.subject, caret: s.caret, field: s.field });
    setPosMs(ms);
  }

  function stopRaf() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }

  function tick(now: number) {
    const delta = now - lastRef.current;
    lastRef.current = now;
    posRef.current += delta * speedRef.current;
    if (posRef.current >= replayDuration(eventsRef.current)) {
      posRef.current = replayDuration(eventsRef.current);
      show(posRef.current);
      setPlaying(false);
      rafRef.current = null;
      return;
    }
    show(posRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }

  function play() {
    if (!eventsRef.current.length) return;
    if (playing) { setPlaying(false); stopRaf(); return; }
    if (posRef.current >= duration) {
      posRef.current = 0;
      stateRef.current = emptyReplayState();
    }
    show(posRef.current);
    setPlaying(true);
    lastRef.current = performance.now();
    stopRaf();
    rafRef.current = requestAnimationFrame(tick);
  }

  function scrub(ms: number) {
    posRef.current = ms;
    show(ms);
    // Keep playing from the scrubbed position, with a fresh clock baseline
    // so the scrub itself does not jump the position.
    if (playing) lastRef.current = performance.now();
  }

  function changeSpeed(v: number) {
    const next = Math.max(0.5, Math.min(4, v));
    setSpeed(next);
    speedRef.current = next;
    if (playing) lastRef.current = performance.now();
  }

  function reset() {
    setPlaying(false);
    stopRaf();
    posRef.current = 0;
    stateRef.current = emptyReplayState();
    setPosMs(null);
    onFrameRef.current(null);
  }

  useEffect(() => () => stopRaf(), []);
  // New letter / new capture: back to the full letter.
  useEffect(() => { reset(); }, [events]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!events.length) return null;
  const positionSeconds = Math.floor((posMs ?? duration) / 1000);
  const durationSeconds = Math.ceil(duration / 1000);

  return (
    <div className="replay-player" aria-label={L(lang, "লেখার রিপ্লে প্লেয়ার", "Writing replay player")}>
      <div className="replay-player-head">
        <div>
          <p className="replay-player-title">{title || L(lang, "লেখার রিপ্লে", "Writing replay")}</p>
          <p className="replay-player-sub">{subText || L(lang, "চিঠিটি যেভাবে লেখা হয়েছিল সেভাবেই দেখুন", "Watch the letter as it was written")}</p>
        </div>
        <span className="replay-player-time">{positionSeconds}s / {durationSeconds}s</span>
      </div>
      <div className="replay-player-controls">
        <button type="button" className="replay-play" onClick={play}
          aria-label={playing ? L(lang, "থামান", "Pause replay") : L(lang, "ওর টাইপ করা দেখুন", "Watch them type")}>
          {playing ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
        </button>
        <input aria-label={L(lang, "রিপ্লের অবস্থান", "Replay position")} type="range"
          min={0} max={Math.max(duration, 1)} step={1} value={posMs ?? duration}
          onChange={(e) => scrub(Number(e.target.value))} />
        {posMs !== null && (
          <button type="button" className="replay-reset" onClick={reset}>{L(lang, "পুরোটা", "Full")}</button>
        )}
      </div>
      <div className="replay-speed-row" role="group" aria-label={L(lang, "রিপ্লের গতি", "Replay speed")}>
        <span>{L(lang, "গতি", "Speed")}</span>
        <button type="button" className="replay-speed-step" onClick={() => changeSpeed(speed - 0.5)} aria-label={L(lang, "গতি কমান", "Slow down")}>−</button>
        {[0.5, 1, 2, 4].map((v) => (
          <button key={v} type="button" className="replay-speed" aria-pressed={speed === v} onClick={() => changeSpeed(v)}>{v}×</button>
        ))}
        <button type="button" className="replay-speed-step" onClick={() => changeSpeed(speed + 0.5)} aria-label={L(lang, "গতি বাড়ান", "Speed up")}>+</button>
      </div>
    </div>
  );
}
