import * as THREE from 'three';
import { GamePhase } from '../game/config';
import { PlayerSimState } from '../game/simulation';
import { PowerupState } from '../game/powerups';
import { DinoRig } from './character';

export type PreviewPose = 'idle' | 'run' | 'jump' | 'crouch' | 'crash';

/**
 * Expressive anime-inspired procedural character animator for DinoRig.
 * Keeps visual squash-and-stretch, gait bounce, and follow-through decoupled from physics collider.
 */
export class DinoAnimator {
  private squashX = 1;
  private squashY = 1;
  private wasGrounded = true;
  private idleClock = 0;

  triggerJumpPop(): void {
    this.squashX = 0.88;
    this.squashY = 1.15;
  }

  triggerLandSquash(): void {
    this.squashX = 1.18;
    this.squashY = 0.82;
  }

  reset(): void {
    this.squashX = 1;
    this.squashY = 1;
    this.wasGrounded = true;
  }

  update(
    rig: DinoRig,
    phase: GamePhase,
    player: PlayerSimState,
    powerups: PowerupState,
    interpY: number,
    dt: number,
    reducedMotion: boolean
  ): void {
    this.idleClock += dt;

    // Detect jump/land transitions for snappy squash & stretch
    if (this.wasGrounded && !player.grounded) {
      this.triggerJumpPop();
    } else if (!this.wasGrounded && player.grounded) {
      this.triggerLandSquash();
    }
    this.wasGrounded = player.grounded;

    // Exponentially damp squash/stretch back to neutral (1, 1)
    const dampAlpha = 1 - Math.exp(-14 * dt);
    this.squashX = THREE.MathUtils.lerp(this.squashX, 1, dampAlpha);
    this.squashY = THREE.MathUtils.lerp(this.squashY, 1, dampAlpha);

    // Position root at interpolated foot Y (x = 0, z = 0)
    rig.root.position.set(0, Math.max(0, interpY), 0);

    // Ground contact shadow stays flush on y = 0.016 regardless of jump altitude
    rig.contactShadow.position.y = 0.016 - Math.max(0, interpY);
    const heightFade = Math.max(0.28, 1 - interpY * 0.42);
    rig.contactShadow.scale.setScalar(heightFade * (1 + player.crouchBlend * 0.2));
    const shadowMat = rig.contactShadow.material as THREE.MeshBasicMaterial;
    shadowMat.opacity = 0.62 * heightFade;

    // Apply subtle scale punch (disabled in reducedMotion)
    if (reducedMotion) {
      rig.facingGroup.scale.set(1, 1, 1);
    } else {
      rig.facingGroup.scale.set(this.squashX, this.squashY, this.squashX);
    }

    // Invulnerability blink feedback (subtle, safe frequency)
    if (powerups.invulnRemaining > 0 && phase === 'RUNNING') {
      const blink = Math.floor(this.idleClock * 12) % 2 === 0;
      rig.facingGroup.visible = reducedMotion ? true : blink || powerups.invulnRemaining > 1.8;
    } else {
      rig.facingGroup.visible = true;
    }

    // Shield aura & Agent companion visibility
    rig.shieldAura.visible = powerups.shieldRemaining > 0 && phase !== 'GAME_OVER';
    if (rig.shieldAura.visible) {
      rig.shieldAura.rotation.y += dt * 1.4;
      const pulse = 1 + Math.sin(this.idleClock * 5) * 0.03;
      rig.shieldAura.scale.setScalar(pulse);
    }

    rig.agentBot.visible = powerups.agentRemaining > 0 && phase !== 'GAME_OVER';
    if (rig.agentBot.visible) {
      rig.agentBot.position.set(
        0.72 + Math.cos(this.idleClock * 3.2) * 0.08,
        1.42 + Math.sin(this.idleClock * 4.5) * 0.09,
        0.25
      );
      rig.agentBot.rotation.z = Math.sin(this.idleClock * 3.0) * 0.08;
    }

    // Select animation pose
    if (phase === 'GAME_OVER' || player.crashed) {
      this.applyCrashPose(rig, player.crashTimer);
    } else if (phase === 'READY' || phase === 'LOADING') {
      this.applyIdlePose(rig, this.idleClock);
    } else if (!player.grounded) {
      this.applyJumpPose(rig, player.vy, this.idleClock);
    } else if (player.crouchBlend > 0.02) {
      this.applyCrouchPose(rig, player.runCyclePhase, player.crouchBlend);
    } else {
      this.applyRunPose(rig, player.runCyclePhase);
    }
  }

  applyPreviewPose(rig: DinoRig, pose: PreviewPose, timeSec: number): void {
    rig.root.position.set(0, 0, 0);
    rig.facingGroup.scale.set(1, 1, 1);
    rig.facingGroup.visible = true;
    rig.shieldAura.visible = false;
    rig.agentBot.visible = false;
    rig.contactShadow.position.y = 0.016;
    rig.contactShadow.scale.setScalar(1);

    switch (pose) {
      case 'idle':
        this.applyIdlePose(rig, timeSec);
        break;
      case 'run':
        this.applyRunPose(rig, timeSec * 14);
        break;
      case 'jump':
        rig.root.position.y = 0.35 + Math.sin(timeSec * 3.5) * 0.1;
        this.applyJumpPose(rig, Math.cos(timeSec * 3.5) * 4, timeSec);
        break;
      case 'crouch':
        this.applyCrouchPose(rig, timeSec * 14, 1.0);
        break;
      case 'crash':
        this.applyCrashPose(rig, Math.min(0.6, (timeSec % 2.0)));
        break;
    }
  }

  private applyIdlePose(rig: DinoRig, t: number): void {
    const breath = Math.sin(t * 2.6);
    rig.pelvis.position.set(0, 0.42 + breath * 0.012, 0);
    rig.pelvis.rotation.set(0, 0, 0);

    rig.torso.rotation.set(0.03 + breath * 0.02, 0, 0);
    rig.head.rotation.set(-0.04 + Math.sin(t * 1.4) * 0.04, Math.sin(t * 0.9) * 0.08, Math.sin(t * 1.1) * 0.03);
    rig.jaw.rotation.x = 0.05 + Math.max(0, breath) * 0.04;

    rig.leftShoulder.rotation.set(0.12 + breath * 0.04, 0, 0.14);
    rig.leftElbow.rotation.set(-0.32, 0, 0);
    rig.rightShoulder.rotation.set(0.12 - breath * 0.04, 0, -0.14);
    rig.rightElbow.rotation.set(-0.32, 0, 0);

    rig.leftHip.rotation.set(0, 0, 0);
    rig.leftKnee.rotation.set(0, 0, 0);
    rig.leftFoot.rotation.set(0, 0, 0);
    rig.rightHip.rotation.set(0, 0, 0);
    rig.rightKnee.rotation.set(0, 0, 0);
    rig.rightFoot.rotation.set(0, 0, 0);

    rig.tailBase.rotation.set(0.06, Math.sin(t * 2.4) * 0.16, 0);
    rig.tailMid.rotation.set(0.05, Math.sin(t * 2.4 - 0.7) * 0.2, 0);
    rig.tailTip.rotation.set(0.04, Math.sin(t * 2.4 - 1.4) * 0.22, 0);
  }

  private applyRunPose(rig: DinoRig, phase: number): void {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const bounce = Math.abs(c) * 0.055; // 0.035 - 0.07 unit energetic stride bounce

    rig.pelvis.position.set(0, 0.405 + bounce, 0);
    rig.pelvis.rotation.set(0.16, s * 0.07, s * 0.04);

    // Slight forward athletic lean, head counter-rotates to look confidently forward
    rig.torso.rotation.set(0.14, -s * 0.08, 0);
    rig.head.rotation.set(-0.2 + c * 0.03, 0, -s * 0.03);
    rig.jaw.rotation.x = 0.09 + Math.abs(s) * 0.05;

    // Opposing energetic arm swing
    rig.leftShoulder.rotation.set(-s * 0.78, 0, 0.16);
    rig.leftElbow.rotation.set(-0.55 - Math.max(0, s) * 0.35, 0, 0);
    rig.rightShoulder.rotation.set(s * 0.78, 0, -0.16);
    rig.rightElbow.rotation.set(-0.55 - Math.max(0, -s) * 0.35, 0, 0);

    // Alternating grounded running legs
    rig.leftHip.rotation.set(s * 0.85, 0, 0);
    rig.leftKnee.rotation.set(Math.max(0, -c) * 0.92 + 0.08, 0, 0);
    rig.leftFoot.rotation.set(-s * 0.32, 0, 0);

    rig.rightHip.rotation.set(-s * 0.85, 0, 0);
    rig.rightKnee.rotation.set(Math.max(0, c) * 0.92 + 0.08, 0, 0);
    rig.rightFoot.rotation.set(s * 0.32, 0, 0);

    // Delayed tail follow-through wave
    rig.tailBase.rotation.set(-0.08 + c * 0.08, -s * 0.18, 0);
    rig.tailMid.rotation.set(0.06 + Math.sin(phase - 0.6) * 0.1, -Math.sin(phase - 0.6) * 0.22, 0);
    rig.tailTip.rotation.set(0.08, -Math.sin(phase - 1.2) * 0.25, 0);
  }

  private applyJumpPose(rig: DinoRig, vy: number, t: number): void {
    const rise = THREE.MathUtils.clamp(vy / 7.6, -1, 1);

    rig.pelvis.position.set(0, 0.44, 0);
    rig.pelvis.rotation.set(0.1 - rise * 0.16, 0, 0);
    rig.torso.rotation.set(0.08 - rise * 0.12, 0, 0);
    rig.head.rotation.set(-0.12 - rise * 0.08, 0, 0);
    rig.jaw.rotation.x = 0.16 + Math.max(0, rise) * 0.1;

    // Expressive anime jump pose: arms raised slightly out, legs tucked dynamically
    rig.leftShoulder.rotation.set(-0.45 - rise * 0.45, 0, 0.48);
    rig.leftElbow.rotation.set(-0.5, 0, 0);
    rig.rightShoulder.rotation.set(-0.25 - rise * 0.45, 0, -0.48);
    rig.rightElbow.rotation.set(-0.5, 0, 0);

    rig.leftHip.rotation.set(-0.65 + (1 - rise) * 0.2, 0, 0);
    rig.leftKnee.rotation.set(0.95, 0, 0);
    rig.leftFoot.rotation.set(0.25, 0, 0);

    rig.rightHip.rotation.set(0.25 - rise * 0.35, 0, 0);
    rig.rightKnee.rotation.set(0.7, 0, 0);
    rig.rightFoot.rotation.set(0.3, 0, 0);

    rig.tailBase.rotation.set(-0.25 + rise * 0.2, Math.sin(t * 6) * 0.08, 0);
    rig.tailMid.rotation.set(-0.1, Math.sin(t * 6 - 0.5) * 0.12, 0);
    rig.tailTip.rotation.set(0.05, 0, 0);
  }

  private applyCrouchPose(rig: DinoRig, phase: number, blend: number): void {
    const s = Math.sin(phase * 1.15);
    const b = THREE.MathUtils.clamp(blend, 0, 1);

    // Lower pelvis and lean torso sharply forward so visual top fits cleanly beneath y = 0.92 bar!
    rig.pelvis.position.set(0, THREE.MathUtils.lerp(0.41, 0.21, b), 0);
    rig.pelvis.rotation.set(THREE.MathUtils.lerp(0.16, 0.72, b), 0, 0);
    rig.torso.rotation.set(THREE.MathUtils.lerp(0.14, 0.36, b), 0, 0);
    rig.head.rotation.set(THREE.MathUtils.lerp(-0.2, -0.78, b), 0, 0);
    rig.jaw.rotation.x = 0.04;

    // Tuck arms low and back like a sleek slide / low dash
    rig.leftShoulder.rotation.set(0.55 * b, 0, 0.22);
    rig.leftElbow.rotation.set(-0.85 * b, 0, 0);
    rig.rightShoulder.rotation.set(0.55 * b, 0, -0.22);
    rig.rightElbow.rotation.set(-0.85 * b, 0, 0);

    // Deep knee bend with fast low scramble
    rig.leftHip.rotation.set(-0.85 * b + s * 0.45, 0, 0);
    rig.leftKnee.rotation.set(1.25 * b, 0, 0);
    rig.leftFoot.rotation.set(-0.35 * b, 0, 0);

    rig.rightHip.rotation.set(-0.85 * b - s * 0.45, 0, 0);
    rig.rightKnee.rotation.set(1.25 * b, 0, 0);
    rig.rightFoot.rotation.set(-0.35 * b, 0, 0);

    // Extend tail straight back for low horizontal profile
    rig.tailBase.rotation.set(-0.65 * b, s * 0.1, 0);
    rig.tailMid.rotation.set(-0.15 * b, 0, 0);
    rig.tailTip.rotation.set(0, 0, 0);
  }

  private applyCrashPose(rig: DinoRig, crashTimer: number): void {
    const t = Math.min(1, crashTimer / 0.35);
    const ease = 1 - Math.pow(1 - t, 3);

    // Harmless toy tumble/stumble backward & power-down slump
    rig.pelvis.position.set(0, 0.42 - ease * 0.16, -ease * 0.14);
    rig.pelvis.rotation.set(-ease * 0.55, 0, ease * 0.22);
    rig.torso.rotation.set(-ease * 0.22, 0, 0);
    rig.head.rotation.set(ease * 0.32, 0, -ease * 0.18);
    rig.jaw.rotation.x = 0.28 * ease;

    rig.leftShoulder.rotation.set(-0.6 * ease, 0, 0.7 * ease);
    rig.leftElbow.rotation.set(-0.4, 0, 0);
    rig.rightShoulder.rotation.set(-0.5 * ease, 0, -0.7 * ease);
    rig.rightElbow.rotation.set(-0.4, 0, 0);

    rig.leftHip.rotation.set(-0.7 * ease, 0, 0);
    rig.leftKnee.rotation.set(0.35 * ease, 0, 0);
    rig.rightHip.rotation.set(-0.4 * ease, 0, 0);
    rig.rightKnee.rotation.set(0.6 * ease, 0, 0);

    rig.tailBase.rotation.set(0.35 * ease, 0, 0);
    rig.tailMid.rotation.set(0.15 * ease, 0, 0);
    rig.tailTip.rotation.set(0, 0, 0);
  }
}
