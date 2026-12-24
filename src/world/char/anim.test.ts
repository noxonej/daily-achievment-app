import { describe, expect, it } from 'vitest';
import { Animator, BRIDGES, CLIPS, FRAMES, LOOPS, getUpMs, rigFor, swivelEase, viewAt, type Frame } from './anim';

describe('character animator', () => {
  it('passes through eight connected poses per stride at both speeds', () => {
    for (const [mode, step] of [['walk', 65], ['run', 45]] as const) {
      const a = new Animator();
      a.setBase(mode, 0);
      const cycle = Array.from({ length: 8 }, (_, i) => a.sample(90 + i * step).frame);
      expect(new Set(cycle).size).toBe(8);
      expect(a.sample(90 + step * 8).frame).toBe(cycle[0]);
      expect(a.torsoLift(90)).toBeCloseTo(0);
      expect(a.torsoLift(90 + step * 2)).toBeGreaterThan(.7);
      expect(a.torsoLift(90 + step * 4)).toBeCloseTo(0);
    }
  });

  it('breathes smoothly, stops lifting in reduced motion and holds the stride after a jump', () => {
    const a = new Animator();
    expect(a.torsoLift(1500)).toBeGreaterThan(a.torsoLift(500));
    expect(new Animator(0, true).torsoLift(1500)).toBe(0);
    const plain = new Animator();
    for (const walker of [plain, a]) walker.setBase('walk', 100);
    a.play('jump', 300);
    expect(a.sample(1080).frame).toBe(plain.sample(1080).frame);
  });

  it('waits for the chair before starting a gesture and keeps reduced motion seated', () => {
    const a = new Animator();
    a.setBase('desk', 0);
    a.sample(3000);
    a.setBase('idle', 3000);
    expect(a.play('wave', 3090)).toBe(true);
    expect(a.sample(3000 + getUpMs('desk') + 115).frame).toBe('wave1');
    const quiet = new Animator(0, true);
    quiet.setBase('desk', 0);
    quiet.play('deskLook', 1);
    expect(quiet.sample(900).seat.a).toBe(180);
  });

  it('loops idle with breathing', () => {
    const a = new Animator(0);
    expect(a.sample(100).frame).toBe('stand');
    expect(a.sample(1400).frame).toBe('stand');
    expect(a.sample(1800).frame).toBe('inhale');
  });

  it('settles for a moment after walking, then stands', () => {
    const a = new Animator(0);
    a.setBase('walk', 0);
    // Leans into the first step, then strides from the first walking frame.
    expect(a.sample(10).frame).toBe('lean');
    expect(a.sample(100).frame).toBe('walk1');
    a.setBase('idle', 500);
    expect(a.sample(520).frame).toBe('settle');
    expect(a.sample(700).frame).toBe('stand');
  });

  it('keeps the stride phase between walk and run', () => {
    const a = new Animator(0);
    a.setBase('walk', 0);
    a.setBase('run', 350); // halfway through the walk cycle (it started after the 90 ms lean)
    expect(a.sample(351).frame).toBe('run3');
  });

  it('never stacks clips: a weaker clip cannot cut into a stronger one', () => {
    const a = new Animator(0);
    expect(a.play('celebrate', 0)).toBe(true);
    expect(a.play('wave', 100)).toBe(false);
    expect(a.playing).toBe('celebrate');
  });

  it('moving cancels gestures but jumps are allowed while walking', () => {
    const a = new Animator(0);
    a.play('wave', 0);
    a.setBase('walk', 50);
    expect(a.playing).toBe(null);
    expect(a.play('wave', 60)).toBe(false);
    expect(a.play('jump', 60)).toBe(true);
    // The legs keep walking during the jump.
    expect(a.sample(70).frame.startsWith('walk')).toBe(true);
  });

  it('a jump lifts the sprite in an arc and lands back on the floor', () => {
    const a = new Animator(0);
    a.play('jump', 0);
    const lifts = Array.from({ length: 80 }, (_, i) => a.sample(i * 10).lift);
    expect(Math.max(...lifts)).toBeCloseTo(6, 1);
    expect(lifts[0]).toBe(0);
    // Smooth (2026-12-03): no big steps between frames, and the arc isn't snapped to whole pixels.
    for (let i = 1; i < lifts.length; i++) expect(Math.abs(lifts[i] - lifts[i - 1])).toBeLessThan(1);
    expect(lifts.some((l) => l > 0 && !Number.isInteger(l))).toBe(true);
    expect(a.sample(2000).lift).toBe(0);
    expect(a.playing).toBe(null);
  });

  it('uses jump arms above an uninterrupted stride, even when changing speed', () => {
    const jumper = new Animator();
    const control = new Animator();
    for (const a of [jumper, control]) a.setBase('walk', 0);
    jumper.play('jump', 200, 1);
    for (const [t, arms] of [[510, 'up'], [630, 'out'], [810, 'fwd']] as const) {
      if (t === 630) for (const a of [jumper, control]) a.setBase('run', 570);
      const step = control.sample(t);
      const before = rigFor(step, control.base);
      const jump = jumper.sample(t);
      expect(jump.frame).toBe(step.frame);
      expect(rigFor(jump, jumper.base)).toEqual({ ...before, arms: [arms, arms] });
    }
    expect(jumper.sample(920)).toEqual(control.sample(920));
    expect(jumper.torsoLift(920)).toBeCloseTo(control.torsoLift(920));
  });

  it('does not restart a jump on a rapid tap, nor replay older inputs after an emote', () => {
    const a = new Animator();
    expect(a.play('jump', 0, 100)).toBe(true);
    expect(a.play('jump', 300, 101)).toBe(false);
    expect(a.sample(310).lift).toBeCloseTo(6);
    expect(a.sample(730).clip).toBeNull();
    expect(a.play('jump', 730, 101)).toBe(false);
    expect(a.play('wave', 760, 102)).toBe(true);
    expect(a.sample(2500).clip).toBeNull();
    expect(a.play('jump', 2500, 100)).toBe(false);
    expect(a.play('jump', 2600, 103)).toBe(true);
  });

  it('loads the knees and absorbs landing once even when the stick is released', () => {
    const a = new Animator();
    a.play('jump', 0);
    expect(a.torsoLift(65)).toBeLessThan(-1);
    expect(a.torsoLift(130)).toBeGreaterThan(0);
    expect(a.sample(520).lift).toBe(0);
    expect(a.torsoLift(580)).toBeLessThan(-1);
    const runner = new Animator();
    runner.setBase('run', 0);
    runner.play('jump', 150);
    runner.setBase('idle', 790);
    expect(runner.sample(870).frame).toBe('stand');
    expect(runner.torsoLift(870)).toBe(0);
  });

  it('uses each torso curve once with ordered beats and an exact return to rest', () => {
    for (const [name, clip] of Object.entries(CLIPS)) {
      if (!clip.weight) continue;
      const end = clip.steps.reduce((sum, s) => sum + s.ms, 0);
      const a = new Animator();
      if (name.startsWith('desk')) a.setBase('desk', 0);
      a.sample(4000);
      expect(a.play(name as keyof typeof CLIPS, 4000)).toBe(true);
      let prev = 0;
      for (const [time, height] of clip.weight) {
        expect(time).toBeGreaterThan(prev);
        expect(time).toBeLessThan(end);
        expect(a.torsoLift(4000 + time)).toBeCloseTo(height);
        expect(rigFor(a.sample(4000 + time), a.base).body ?? 0).toBe(0);
        prev = time;
      }
      expect(a.torsoLift(4000 + end)).toBeCloseTo(0);
    }
  });

  it('preserves the breath phase after a background pause spanning the end of a clip', () => {
    const a = new Animator();
    const b = new Animator();
    const length = CLIPS.wave.steps.reduce((sum, s) => sum + s.ms, 0);
    for (const sprite of [a, b]) sprite.play('wave', 0);
    a.sample(length);
    expect(b.sample(length + 1920)).toEqual(a.sample(length + 1920));
    expect(a.torsoLift(length + 1920)).toBeCloseTo(b.torsoLift(length + 1920));
  });

  it('clips finish once and report it', () => {
    const a = new Animator(0);
    const ended: string[] = [];
    a.onEnd = (n) => ended.push(n);
    a.play('nod', 0);
    a.sample(5000);
    a.sample(6000);
    expect(ended).toEqual(['nod']);
  });

  it('sitting only allows seated gestures; sleeping allows none', () => {
    const a = new Animator(0);
    a.setBase('sit', 0);
    expect(a.play('jump', 10)).toBe(false);
    expect(a.play('wave', 10)).toBe(true);
    a.setBase('sleep', 20);
    expect(a.playing).toBe(null);
    expect(a.play('wave', 30)).toBe(false);
  });

  it('reduced motion: no arcs or bobbing', () => {
    const a = new Animator(0, true);
    a.play('celebrate', 0);
    for (let t = 0; t < 3000; t += 20) expect(a.sample(t).lift).toBe(0);
    expect(a.sample(5000).frame).toBe('stand');
  });

  it('at the desk: sits facing out, then body and chair swivel round together (PC rework 2026-12-06)', () => {
    const a = new Animator(0);
    a.setBase('desk', 0);
    expect(a.bridging).toBe(true);
    const len = BRIDGES.deskIn.reduce((n, s) => n + s.ms, 0);
    const views: string[] = [];
    let lastA = -1;
    let lastG = -1;
    for (let t = 0; t <= len + 40; t += 10) {
      const s = a.sample(t);
      const f = FRAMES[s.frame] as Frame;
      // Sits down while still facing you: the chair has not turned yet.
      if (s.seat.g < 1) expect(s.seat.a).toBe(0);
      // Into the seat only ever goes forward, and the turn never goes backwards (bar the settle).
      expect(s.seat.g).toBeGreaterThanOrEqual(lastG - 1e-9);
      expect(s.seat.a).toBeGreaterThanOrEqual(Math.min(lastA, 180) - 0.5);
      lastA = s.seat.a;
      lastG = s.seat.g;
      const v = s.frame.startsWith('sw') ? s.frame : f.view ?? 'front';
      if (views[views.length - 1] !== v) views.push(v);
    }
    // front → three-quarter → side → three-quarter back → back, in that order, each once.
    const turn = views.filter((v) => v.startsWith('sw'));
    expect(turn).toEqual(['swFront', 'swFront3q', 'swSide', 'swBack3q', 'swBack']);
    // Swings a few degrees past the desk and settles back, ends scooted in and typing.
    expect(lastA).toBe(180);
    const end = a.sample(len + 100);
    expect(end.seat).toEqual({ a: 180, g: 1, s: 1 });
    expect(FRAMES[end.frame]).toMatchObject({ view: 'back', seat: true });
    expect(a.bridging).toBe(false);
  });

  it('the swivel eases in and out and overshoots only a little', () => {
    expect(swivelEase(0)).toBe(0);
    expect(swivelEase(1)).toBeCloseTo(1, 6);
    const vals = Array.from({ length: 101 }, (_, i) => swivelEase(i / 100));
    expect(Math.max(...vals)).toBeLessThan(1.04);
    // Slow start: the first 10 % of the time turns less than 2 % of the way.
    expect(vals[10]).toBeLessThan(0.02);
    for (let i = 1; i < vals.length; i++) expect(Math.abs(vals[i] - vals[i - 1])).toBeLessThan(0.03);
  });

  it('getting up from the desk turns back to face you before standing, without jumps', () => {
    const a = new Animator(0);
    a.setBase('desk', 0);
    a.sample(5000);
    a.setBase('idle', 5000);
    expect(a.sample(5005).seat).toMatchObject({ a: 180, g: 1 });
    const out = getUpMs('desk');
    let prev = a.sample(5010).seat;
    for (let t = 5010; t < 5000 + out; t += 10) {
      const s = a.sample(t).seat;
      expect(Math.abs(s.a - prev.a)).toBeLessThan(8);
      expect(Math.abs(s.g - prev.g)).toBeLessThan(0.2);
      // Stands up only once the chair faces you again.
      if (s.g < 1) expect(s.a).toBeLessThan(1);
      prev = s;
    }
    expect(a.sample(5000 + out + 10).frame).toBe('stand');
    expect(a.sample(5000 + out + 10).seat).toEqual({ a: 0, g: 0, s: 0 });
  });

  it('getting up half-way through the turn turns back from where the chair is', () => {
    const a = new Animator(0);
    a.setBase('desk', 0);
    const mid = a.sample(1300).seat.a;
    expect(mid).toBeGreaterThan(20);
    expect(mid).toBeLessThan(170);
    a.setBase('idle', 1300);
    expect(Math.abs(a.sample(1310).seat.a - mid)).toBeLessThan(3);
  });

  it('the desk wave turns the chair round to you and back', () => {
    const a = new Animator(0);
    a.setBase('desk', 0);
    a.sample(4000);
    a.play('deskLook', 4000);
    const len = CLIPS.deskLook.steps.reduce((n, s) => n + s.ms, 0);
    const angles = Array.from({ length: Math.ceil(len / 20) }, (_, i) => a.sample(4000 + i * 20).seat.a);
    expect(Math.min(...angles)).toBeLessThan(20);
    for (let i = 1; i < angles.length; i++) expect(Math.abs(angles[i] - angles[i - 1])).toBeLessThan(14);
    expect(a.sample(4000 + len + 50).seat.a).toBe(180);
  });

  it('protects the swivel during a desk wave and exits from the current angle', () => {
    const a = new Animator();
    expect(a.play('deskLook', 0)).toBe(false);
    a.setBase('desk', 0);
    a.sample(4000);
    expect(a.play('deskLook', 4000)).toBe(true);
    const seat = a.sample(4660).seat;
    expect(seat.a).toBeGreaterThan(40);
    expect(seat.a).toBeLessThan(140);
    expect(a.play('deskScratch', 4660)).toBe(false);
    a.setBase('idle', 4660);
    expect(a.playing).toBeNull();
    expect(a.sample(4660).seat).toEqual(seat);
    expect(a.sample(4660 + getUpMs('desk')).seat).toEqual({ a: 0, s: 0, g: 0 });
  });

  it('honours live reduced motion during a jump, chair turn or queued gesture', () => {
    const a = new Animator();
    a.play('jump', 0, 4);
    expect(a.sample(300).lift).toBeGreaterThan(5);
    a.setReduced(true);
    expect(a.sample(320)).toMatchObject({ lift: 0, clip: null });
    expect(a.torsoLift(320)).toBe(0);
    a.setReduced(false);
    expect(a.play('jump', 330, 4)).toBe(false);
    a.setBase('desk', 400);
    a.play('deskLook', 420, 5);
    expect(a.sample(1700).seat.a).toBeLessThan(180);
    a.setReduced(true);
    expect(a.bridging).toBe(false);
    expect(a.sample(1700).seat).toEqual({ a: 180, g: 1, s: 1 });
    expect(a.playing).toBeNull();
    a.setBase('idle', 1710);
    a.play('look', 1720, 6);
    expect(a.sample(2750).flip).toBe(false);
  });

  it('sitting on the sofa glides into the seat without turning', () => {
    const a = new Animator(0);
    a.setBase('sit', 0);
    const len = BRIDGES.sitIn.reduce((n, s) => n + s.ms, 0);
    for (let t = 0; t < len; t += 10) expect(a.sample(t).seat.a).toBe(0);
    expect(a.sample(len + 10).seat).toEqual({ a: 0, g: 1, s: 0 });
  });

  it('every chair angle has a view', () => {
    expect(viewAt(0)).toBe('swFront');
    expect(viewAt(90)).toBe('swSide');
    expect(viewAt(180)).toBe('swBack');
    expect(viewAt(186)).toBe('swBack');
    expect(viewAt(-5)).toBe('swFront');
  });

  it('walking off cancels the sit-down frames, and reduced motion skips them', () => {
    const a = new Animator(0);
    a.setBase('sit', 0);
    a.setBase('walk', 50);
    expect(a.bridging).toBe(false);
    const r = new Animator(0, true);
    r.setBase('desk', 0);
    expect(r.bridging).toBe(false);
  });

  it('desk moments play while sitting at the desk and end typing again', () => {
    const a = new Animator(0);
    a.setBase('desk', 0);
    for (const n of ['deskStretch', 'deskScratch', 'deskLook', 'deskNod'] as const) {
      expect(a.play(n, 2000)).toBe(true);
      a.stop();
    }
    expect(a.play('jump', 2000)).toBe(false);
  });

  it('every step points at a real frame', () => {
    const steps = [...Object.values(LOOPS).flat(), ...Object.values(CLIPS).flatMap((c) => c.steps), ...Object.values(BRIDGES).flat()];
    for (const s of steps) if (s.f !== 'turn') expect(FRAMES[s.f]).toBeDefined();
  });

  it('every emote you can pick plays from standing and ends back at rest (2026-12-02)', async () => {
    const { EMOTES, CLIPS } = await import('./anim');
    for (const e of EMOTES) {
      const a = new Animator(0);
      expect(a.play(e.id, 0)).toBe(true);
      const len = CLIPS[e.id].steps.reduce((n, s) => n + s.ms, 0);
      expect(len).toBeLessThan(2600);
      expect(['stand', 'settle']).toContain(CLIPS[e.id].steps[CLIPS[e.id].steps.length - 1].f);
      expect(a.sample(len + 10).clip).toBeNull();
    }
  });
});

