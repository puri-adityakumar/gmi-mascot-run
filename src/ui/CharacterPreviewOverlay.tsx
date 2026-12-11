import React, { useState } from 'react';
import { PreviewPose } from '../render/animator';
import { PreviewConfig } from '../game/Game';

interface CharacterPreviewOverlayProps {
  onChange: (patch: Partial<PreviewConfig>) => void;
}

const ANGLES: { label: string; yaw: number; pitch: number }[] = [
  { label: 'Front', yaw: 0.0, pitch: 0.1 },
  { label: '3/4 View', yaw: 0.62, pitch: 0.14 },
  { label: 'Side', yaw: Math.PI / 2, pitch: 0.1 },
  { label: 'Back', yaw: Math.PI, pitch: 0.12 },
];

const POSES: PreviewPose[] = ['idle', 'run', 'jump', 'crouch', 'crash'];

/**
 * Dev-only character turnaround inspection overlay (?preview=character).
 * Never rendered during normal gameplay.
 */
export const CharacterPreviewOverlay: React.FC<CharacterPreviewOverlayProps> = ({ onChange }) => {
  const [angleIdx, setAngleIdx] = useState(1);
  const [pose, setPose] = useState<PreviewPose>('idle');

  return (
    <div className="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 pointer-events-none">
      <div className="bg-[#101216]/92 border border-white/15 px-4 py-3 flex flex-wrap items-center gap-3 pointer-events-auto text-[#f5f5f5]">
        <span className="font-mono-num text-xs font-bold tracking-widest text-[#ddea4d]">
          DEV TURNAROUND
        </span>
        <div className="flex items-center gap-1.5">
          {ANGLES.map((a, idx) => (
            <button
              key={a.label}
              type="button"
              onClick={() => {
                setAngleIdx(idx);
                onChange({ yaw: a.yaw, pitch: a.pitch });
              }}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                angleIdx === idx ? 'bg-[#ddea4d] text-[#0a0a0a]' : 'bg-white/10 text-white'
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="h-5 w-px bg-white/15" />
        <div className="flex items-center gap-1.5">
          {POSES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPose(p);
                onChange({ pose: p });
              }}
              className={`px-3 py-1.5 text-xs font-semibold uppercase cursor-pointer ${
                pose === p ? 'bg-[#f5f5f5] text-[#0a0a0a]' : 'bg-white/10 text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
