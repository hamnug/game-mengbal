import { useEffect, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { attackSign, COURT, DT } from '@/game/constants';
import { clamp, damp, lerp, wrapAngle } from '@/game/math';
import { initPhysics } from '@/game/physics/PhysicsWorld';
import { MatchEngine, type MatchConfig } from '@/game/match/MatchEngine';
import { MatchCamera } from '@/game/camera/MatchCamera';
import { FACE, moodOf } from '@/game/animation/mood';
import { PlayerAnimator } from '@/game/animation/PlayerAnimator';
import { input } from '@/game/controls/InputManager';
import { audio } from '@/systems/AudioSystem/AudioSystem';
import { trackPractice } from '@/systems/ScoreSystem/practice';
import { SKILLS, isSkill } from '@/systems/SkillSystem/skills';
import { ARCHETYPE_NAME } from '@/data/players/types';
import { COMBO_WINDOW } from '@/systems/ScoreSystem/Combo';
import { daylight, dayName, jurusCfg, runtime, showBanner, showToast, useGame, useHud } from '@/store/game';
import { settle } from '@/store/progress';
import { challengeById, ChallengeTracker } from '@/systems/ChallengeSystem/challenges';
import { stadiumById } from '@/data/stadiums';
import { isTouchDevice, useSettings } from '@/store/settings';
import { net } from '../Stadium/kit';
import { createCharacter } from '../Player/createCharacter';
import { blobShadow, createBall } from './ballMesh';
import { Effects } from './Effects';
import { overlay } from '../HUD/Overlay';
import { JurusFx } from './JurusFx';
import { jurusOf } from '@/systems/JurusSystem/jurus';

const pick = (l: string[]) => l[Math.floor(Math.random() * l.length)];
const ASK = ['Oper sini!', 'Kosong, euy!', 'Bal, bal!', 'Kadieu, bos!', 'Urang bebas!'], SHOOT = ['Tembak atuh!', 'Sikat!', 'Habeuk wae!'], THANKS = ['Hatur nuhun!', 'Mantap, lur!', 'Sip!'];

/** Kompilasi WASM lebih awal supaya laga pertama langsung jalan. */
export const warmup = () => initPhysics();

export function MatchScene({ config }: { config: MatchConfig }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { let on = true; void initPhysics().then(() => on && setReady(true)); return () => { on = false; }; }, []);
  return ready ? <Running config={config} /> : null;
}

function Running({ config }: { config: MatchConfig }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const w = useMemo(() => {
    const engine = new MatchEngine(config), group = new THREE.Group();
    const actors = engine.players.map((p) => {
      const ch = createCharacter(p.team === 0 ? config.home : config.away, p.data);
      const shadow = blobShadow(0.42);
      group.add(ch.root, shadow);
      return { p, ch, shadow, anim: new PlayerAnimator(p.data.type), near: [0, 0, 0] as [number, number, number] };
    });
    const ball = createBall(), ballShadow = blobShadow(0.2), fx = new Effects();
    const flat = (g: THREE.BufferGeometry, color: string, opacity = 0.9) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = 2; group.add(m); return m;
    };
    const ring = flat(new THREE.RingGeometry(0.52, 0.64, 36), '#ffd21f');
    const target = flat(new THREE.RingGeometry(0.4, 0.45, 24), '#ffffff', 0.6);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), new THREE.MeshBasicMaterial({ color: '#ffd21f', depthTest: false, transparent: true }));
    arrow.rotation.x = Math.PI; arrow.renderOrder = 5;
    const spirit = new JurusFx(config.home, config.away);
    group.add(ball, ballShadow, fx.group, arrow, spirit.group);
    return { engine, group, actors, ball, ballShadow, fx, spirit, ready: false, ring, target, arrow, cam: new MatchCamera(), acc: 0, hudT: 0, pace: 1, excite: 0, talk: 2, mom: 0.5, settled: false, frames: 0, sec: 99 };
  }, [config]);

  const later = useMemo<ReturnType<typeof setTimeout>[]>(() => [], []);
  useEffect(() => () => later.forEach(clearTimeout), [later]);

  useEffect(() => {
    const { engine: e, fx, cam } = w;
    const mission = challengeById(config.challenge), field = stadiumById(config.stadium);
    runtime.engine = e; runtime.challenge = mission ? new ChallengeTracker(mission) : null;
    fx.dustColor = field.dust;
    input.reset(); input.enabled = true;
    input.onPause = () => {
      const g = useGame.getState();
      if (g.screen === 'match' && e.phase !== 'finished' && !g.paused) g.setPaused(true);
      else if (g.paused && g.pausePage === 'main') g.setPaused(false);
    };
    audio.setMatch(true);
    // pengaturan jurus yang diubah saat jeda langsung berlaku
    const unJurus = useSettings.subscribe((s, was) => { if (s.jurus !== was.jurus || s.jurusRate !== was.jurusRate || s.jurusLevel !== was.jurusLevel) { Object.assign(config, jurusCfg()); if (!s.jurus) e.hawa = [0, 0]; } });
    const colors = (t: 0 | 1) => { const c = (t === 0 ? config.home : config.away).colors; return [c.primary, c.secondary, c.accent]; };
    const fw: ReturnType<typeof setTimeout>[] = [];
    const off = e.on((ev) => {
      if (config.practice) trackPractice(ev);
      runtime.challenge?.onEvent(ev);
      switch (ev.type) {
        case 'kick':
          audio.play(ev.shot ? 'shot' : 'kick', ev.power);
          if (ev.shot) { if (ev.power > 0.6) { fx.ignite(); cam.kick(ev.power * 0.8); fx.ring(ev.x, ev.z, '#ffffff', 1.1 + ev.power * 0.6); overlay.pop(ev.x, 1.5, ev.z, 'HABEUK!'); } fx.dust(ev.x, ev.z, 5); w.excite = Math.max(w.excite, 0.45); }
          break;
        case 'bounce': audio.play('bounce', ev.speed / 9); if (ev.speed > 6) fx.dust(ev.x, ev.z, 3, 0.6); break;
        case 'wall': audio.play('wall', ev.speed / 20); if (ev.speed > 16) cam.kick(0.35); break;
        case 'jurus': {
          const p = e.jurus?.shooter, d = jurusOf((ev.team === 0 ? config.home : config.away).id), cine = useHud.getState().cine;
          if (ev.stage === 'start' && p) {
            audio.play('jurusUp'); input.rumble(0.4, 500); w.excite = 1.2; fx.tint(d.colors[0]); overlay.clear();
            fx.ring(ev.x, ev.z, d.colors[0], 3); fx.burst(ev.x, ev.z, d.colors[1], 18);
            useHud.setState({ cine: { side: ev.team, who: p.data.name, name: d.name, tag: d.tag, colors: d.colors, stage: 'aim', verdict: null }, combo: null, toast: null, banner: null });
          } else if (ev.stage === 'lock') {
            if (ev.human) { audio.play(ev.verdict === 'weak' ? 'lost' : 'jurusOk', ev.verdict === 'perfect' ? 1 : 0.6); input.rumble(ev.verdict === 'perfect' ? 0.9 : 0.4, 140); }
            if (cine) useHud.setState({ cine: { ...cine, stage: ev.team === 0 ? 'strike' : cine.stage === 'fly' ? 'fly' : 'strike', verdict: ev.human ? ev.verdict! : null } });
          } else if (ev.stage === 'launch') {
            audio.play('jurusGo'); audio.play('ooh'); input.rumble(1, 260); cam.kick(1); fx.ignite(1.3); fx.dust(ev.x, ev.z, 14, 2); fx.ring(ev.x, ev.z, d.colors[1], 2.6);
            if (cine) useHud.setState({ cine: { ...cine, stage: 'fly', verdict: null } });
          } else if (ev.stage === 'clash') {
            audio.play('jurusClash'); input.rumble(1, 400); cam.kick(1); fx.spark(e.ballPos.x, e.ballPos.y, e.ballPos.z, 26);
            if (cine) useHud.setState({ cine: { ...cine, stage: 'clash' } });
          } else {
            useHud.setState({ cine: null }); later.push(setTimeout(() => fx.tint(), 900));
            if (!ev.goal) { showBanner(ev.team === 0 ? 'KATAHAN!' : 'KATEPIS!', 'info', d.name, 1500); fx.ring(ev.x, ev.z, '#35e0c8', 2.4); }
          }
          break;
        }
        case 'jurusNo': showToast(ev.why === 'heat' ? 'Hawa can pinuh' : ev.why === 'zone' ? 'Jurus: maju ka daerah lawan' : 'Jurus: kudu nyekel bola', 'lost', 1100); break;
        case 'post': audio.play('post'); audio.play('ooh'); input.rumble(0.5, 120); w.excite = 0.8; cam.kick(0.6); fx.spark(e.ballPos.x, e.ballPos.y, e.ballPos.z, 14); overlay.pop(e.ballPos.x, e.ballPos.y + 0.5, e.ballPos.z, 'TIHANG!', 900); break;
        case 'out':
          if (Math.abs(ev.x) < COURT.halfL - 1 || ev.kind !== 'goalkick') audio.play('whistle');
          showBanner(ev.kind === 'in' ? 'BOLA KELUAR' : ev.kind === 'corner' ? 'SEPAK POJOK' : 'TENDANGAN GAWANG', 'info', undefined, 1300); break;
        case 'passOk': { const p = e.owner; if (ev.team === 0 && p && p !== e.controlled && Math.random() < 0.3) overlay.say(p, pick(THANKS), 1200); break; }
        case 'nearMiss': audio.play('ooh'); w.excite = Math.max(w.excite, 0.6); break;
        case 'save': audio.play('save'); audio.play('ooh'); w.excite = 0.7; fx.spark(e.ballPos.x, e.ballPos.y, e.ballPos.z, 6); overlay.pop(ev.x, 1.7, ev.z, 'CEKAP!'); break;
        case 'tackle': audio.play('tackle', ev.won ? 1 : 0.5); if (e.controlled && Math.hypot(e.controlled.pos.x - ev.x, e.controlled.pos.z - ev.z) < 1.6) input.rumble(ev.won ? 0.7 : 0.35, 130); fx.dust(ev.x, ev.z, ev.won ? 9 : 4, 1.4); if (ev.won) { cam.kick(0.25); fx.ring(ev.x, ev.z, '#35e0c8', 1.2); overlay.pop(ev.x, 1.5, ev.z, 'GABRUK!'); } break;
        case 'step': audio.play('step', ev.human ? 1 : 0.35); if (ev.speed > 7.2) fx.dust(ev.x, ev.z, 1, 0.5); break;
        case 'whistle': audio.play(ev.kind === 'end' ? 'whistleEnd' : 'whistle'); if (ev.kind === 'start' && e.elapsed < 8) showBanner('HAYU!', 'count', undefined, 800); if (ev.kind === 'end') showBanner('Beres!', 'goal', 'Peluit panjang', 2200); break;
        case 'count': audio.play('count'); showBanner(ev.n === 3 ? 'SIAP…' : String(ev.n), 'count', undefined, 900); break;
        case 'gain': audio.play('trap'); break;
        case 'skill':
          audio.play('skill', ev.human ? 1 : 0.5);
          if (SKILLS[ev.id].special) { fx.ignite(0.8); if (ev.human) cam.focus(0.8); }
          break;
        case 'trick':
          audio.play('combo', Math.min(1, ev.count / 8)); w.excite = Math.max(w.excite, 0.2 + ev.count * 0.1);
          fx.burst(ev.x, ev.z, ev.human ? '#ff5a14' : '#f2f0ea', 5 + Math.min(16, ev.count * 3));
          break;
        case 'beat': audio.play('ooh'); w.excite = Math.max(w.excite, 0.6); fx.dust(ev.x, ev.z, 7); fx.ring(ev.x, ev.z, '#ffc22e', 1.6); if (ev.team === 0) showToast('Kakelabuan!', 'beat', 900); break;
        case 'bank': if (ev.team === 0) { audio.play('bank'); showToast(`${ev.goal ? 'Gol x2 ' : ''}+${ev.points}`, 'bank'); } break;
        case 'comboLost': if (ev.team === 0 && ev.points >= 100) { audio.play('lost'); showToast(`Combo leungit -${ev.points}`, 'lost'); } break;
        case 'action': if (ev.name === 'bicycle') { audio.play('skill'); cam.focus(1.3); showBanner('Salto!', 'info', undefined, 900); } break;
        case 'overtime': audio.play('count'); showBanner('Gol emas!', 'info', 'Gol berikutnya menang', 2200); break;
        case 'goal': {
          audio.play('net'); audio.play(ev.team === 0 ? 'goal' : 'concede'); w.excite = ev.team === 0 ? 1.4 : 0.7; cam.kick(1); input.rumble(1, 420); fx.confetti(ev.x * 0.75, ev.z, [...colors(ev.team), '#ff5a14']);
          net.hit(e.ballPos.x + Math.sign(ev.x) * 0.9, e.ballPos.y, e.ballPos.z, Math.hypot(e.ballVel.x, e.ballVel.z) / 26 + 0.2);
          fw.push(setTimeout(() => { audio.play('firework'); fx.firework(ev.x, -1, 2.8, ['#ffd23f', '#35e0c8']); }, 180),
            // letusan kedua di belakang pencetak gol, saat kamera sudah mendekat
            setTimeout(() => { const s = e.scorer; if (s) { audio.play('firework', 0.6); fx.firework(s.pos.x, s.pos.z - 3.2, 1.7, ['#ff5a14', '#ffffff']); } }, 1700));
          const team = ev.team === 0 ? config.home : config.away;
          useHud.setState({ goal: { name: ev.scorer, team: team.name, own: ev.own, side: ev.team } });
          showBanner(ev.own ? 'ADUH!' : 'GOOOL!', 'goal', undefined, 2600);
          break;
        }
      }
    });
    const hide = () => { if (document.hidden && e.phase !== 'finished') useGame.getState().setPaused(true); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      off(); unJurus(); fw.forEach(clearTimeout); e.dispose(); input.enabled = false; input.onPause = () => {}; audio.setMatch(false);
      runtime.engine = null; runtime.challenge = null; runtime.excite = 0;
      w.actors.forEach((a) => a.ch.dispose()); w.spirit.dispose();
      w.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    };
  }, [w, config]);


  useFrame(({ clock }, rawDt) => {
    const { engine: e } = w, paused = useGame.getState().paused || w.frames < 4, set = useSettings.getState();
    const dt = Math.min(rawDt, 0.1);
    // beberapa frame pertama hanya untuk mengompilasi shader di balik layar muat
    if (w.frames < 4 && ++w.frames === 4) useGame.setState({ loading: null });
    input.pollGamepad();
    if (!paused) {
      w.pace = damp(w.pace, e.timeScale, 12, dt);
      w.acc += dt * w.pace;
      // langkah tetap 60 Hz, terlepas dari frame rate layar
      for (let n = 0; w.acc >= DT && n < 7; n++) { e.step(input.consume()); w.acc -= DT; }
      if (w.acc > DT) w.acc = 0;
    } else { input.consume(); }
    const a = clamp(w.acc / DT, 0, 1), sdt = paused ? 0 : dt * w.pace;

    const bp = w.ball.position.set(lerp(e.ballPrev.x, e.ballPos.x, a), lerp(e.ballPrev.y, e.ballPos.y, a), lerp(e.ballPrev.z, e.ballPos.z, a));
    const q = e.physics.ball.rotation(); w.ball.quaternion.set(q.x, q.y, q.z, q.w);
    w.ballShadow.position.set(bp.x, 0.014, bp.z); w.ballShadow.scale.setScalar(1 + bp.y * 0.25);

    for (const s of w.actors) {
      const p = s.p, x = lerp(p.prev.x, p.pos.x, a), z = lerp(p.prev.z, p.pos.z, a);
      const f = p.prev.facing + wrapAngle(p.facing - p.prev.facing) * a;
      s.ch.root.position.set(x, 0, z); s.ch.root.rotation.y = f;
      s.shadow.position.set(x, 0.012, z);
      if (sdt > 0) {
        const dx = bp.x - x, dz = bp.z - z, cf = Math.cos(f), sf = Math.sin(f), hs = 1 / p.data.look.height;
        s.near[0] = (dx * cf - dz * sf) * hs; s.near[1] = bp.y * hs; s.near[2] = (dx * sf + dz * cf) * hs;
        s.anim.update({
          ball: e.owner === p || p.action ? s.near : undefined,
          speed: p.speed, forward: p.vel.x * p.fx + p.vel.z * p.fz, lateral: p.vel.x * p.fz - p.vel.z * p.fx,
          phase: p.stridePhase, hasBall: e.owner === p, shield: p.shielding, holding: e.owner === p && e.handHold > 0,
          charge: p === e.controlled ? e.charge : 0, action: p.action, style: p.id * 1.7,
          turn: wrapAngle(p.facing - p.prev.facing) / DT,
          defend: e.phase === 'playing' && !!e.owner && e.owner.team !== p.team && Math.hypot(e.ballPos.x - p.pos.x, e.ballPos.z - p.pos.z) < 4.5,
          ready: p.isKeeper && (e.phase === 'playing' || e.phase === 'jurus') && e.owner?.team !== p.team && p.speed < 2.5 && Math.abs(e.ballPos.x - p.pos.x) < 14,
        }, sdt);
        s.ch.express(FACE[moodOf(s.anim.state, p.action, e.phase === 'playing')]);
        s.ch.lod(camera.position.distanceTo(s.ch.root.position));
        s.ch.apply(s.anim, sdt);
      }
    }

    const c = e.controlled, show = !!c && (e.phase === 'playing' || e.phase === 'countdown');
    w.ring.visible = w.arrow.visible = show;
    if (c && show) {
      const x = lerp(c.prev.x, c.pos.x, a), z = lerp(c.prev.z, c.pos.z, a);
      w.ring.position.set(x, 0.02, z);
      w.arrow.position.set(x, (COURT.open ? 2.75 : 2.5) * c.data.look.height + Math.sin(clock.elapsedTime * 5) * 0.05, z); w.arrow.rotation.y = clock.elapsedTime * 2;
      const mate = e.owner === c ? e.pickPassTarget(c, { x: c.fx, z: c.fz }) : null;
      w.target.visible = !!mate; if (mate) w.target.position.set(mate.pos.x, 0.02, mate.pos.z);
    } else w.target.visible = false;

    w.cam.update(camera, e, dt, set.cameraZoom, set.cameraSens, isTouchDevice || set.touch === 'on', set.shake);
    overlay.draw?.(camera, e, a);
    w.spirit.update(sdt, e, bp, camera, w.fx);
    w.fx.update(sdt, bp, Math.hypot(e.ballVel.x, e.ballVel.z), camera);

    const near = clamp(1 - (COURT.halfL - Math.abs(e.ballPos.x)) / 8, 0, 1) * 0.22;
    w.excite = Math.max(near, w.excite - dt * 0.3); runtime.excite = e.phase === 'finished' ? 0.6 : Math.min(1, w.excite);

    w.hudT -= dt;
    if (w.hudT <= 0) {
      w.hudT = 0.1; audio.setExcite(runtime.excite);
      const s = e.stats.teams, h = useHud.getState(), k = daylight();
      if (e.phase === 'playing') {
        w.mom = clamp(w.mom + ((e.owner ? (e.owner.team === 0 ? 0.3 : -0.3) : 0) + (e.ballPos.x * attackSign(0) / COURT.halfL) * 0.3 + 0.5 - w.mom) * 0.03, 0.08, 0.92);
        // rekan yang bebas meminta bola, atau menyuruh menembak di depan gawang
        w.talk -= 0.1;
        if (w.talk <= 0 && c && e.owner === c) {
          const free = e.team(0).filter((p) => p !== c && !p.isKeeper && Math.min(...e.team(1).map((o) => Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z))) > 2.2);
          const near = Math.hypot(c.pos.x - attackSign(0) * COURT.halfL, c.pos.z) < 10, p = free[Math.floor(Math.random() * free.length)];
          if (p) { overlay.say(p, pick(near ? SHOOT : ASK)); w.talk = 3.5 + Math.random() * 4; }
        }
      }
      const h0 = Math.floor(e.hawa[0] * 50) / 50, h1 = Math.floor(e.hawa[1] * 50) / 50;
      // larik yang sama dipakai ulang supaya HUD tidak digambar ulang tanpa perubahan
      const hawa = !config.jurus ? null : h.hawa && h.hawa[0] === h0 && h.hawa[1] === h1 ? h.hawa : [h0, h1] as [number, number];
      const next = {
        phase: e.phase, clock: e.clock, overtime: e.overtime !== null, attack: e.attacking, owner: e.owner?.team ?? null, ownerName: e.owner?.data.name ?? '',
        momentum: Math.round(w.mom * 50) / 50, energy: c ? Math.round(c.energy * 25) / 25 : 1, day: dayName(k), goal: e.phase === 'goal' ? h.goal : null,
        hawa,
        controlled: c?.data.name ?? '', controlledType: c ? ARCHETYPE_NAME[c.data.type] : '',
        trick: e.owner?.team === 0 && isSkill(e.owner.action?.name) ? SKILLS[e.owner.action.name].name : '',
      };
      const full = !!config.jurus && e.hawa[0] >= 1;
      if (full && !w.ready) { audio.play('jurusReady'); showToast('Jurus siap!', 'beat', 1400); }
      w.ready = full;
      const cb = e.stats.combos[0], st = e.stats.combos;
      useHud.setState({
        combo: cb.count && e.phase !== 'jurus' ? { name: cb.last, points: cb.lastPoints, pending: cb.pending, mult: cb.mult, count: cb.count, t: cb.t / COMBO_WINDOW } : null,
        ...(h.style[0] !== st[0].banked || h.style[1] !== st[1].banked ? { style: [st[0].banked, st[1].banked] as [number, number] } : null),
      });
      useHud.setState(h.score[0] !== s[0].goals || h.score[1] !== s[1].goals ? { ...next, score: [s[0].goals, s[1].goals] } : next);
      const sec = Math.ceil(e.clock);
      if (e.phase === 'playing' && e.overtime === null && config.duration && sec <= 10 && sec > 0 && sec < w.sec) audio.play('tick');
      w.sec = sec;
      const ch = runtime.challenge;
      if (ch) {
        const before = ch.status, now = ch.update(e);
        if (before === 'running' && now !== 'running') showBanner(now === 'done' ? 'Misi beres!' : 'Can beres', 'goal', ch.def.title, 2600);
        // misi sudah putus: akhiri laga, tapi biarkan selebrasi gol berjalan dulu
        if (now !== 'running' && e.phase !== 'finished' && (e.phase !== 'goal' || e.phaseT > 3)) { e.timeScale = 1; e.finish(); }
        if (h.mission?.n !== ch.progress || h.mission.status !== now) useHud.setState({ mission: { n: ch.progress, goal: ch.def.target, status: now } });
      }
      if (e.phase === 'finished' && !w.settled) {
        w.settled = true; settle(e, config);
        const good = ch ? ch.status === 'done' : e.winner === 0;
        if (e.winner !== null || ch) later.push(setTimeout(() => audio.play(good ? 'win' : 'lose'), 1500));
      }
      if (e.phase === 'finished' && e.phaseT > 2.6 && useGame.getState().screen === 'match') useGame.getState().go('result');
    }
  });
  return <primitive object={w.group} />;
}
