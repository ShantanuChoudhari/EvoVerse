import React, { useEffect, useState } from 'react';
import { CREATURE_MAP } from '../data/creatures';
import { audioEngine } from '../engine/audioSynth';
import { useGameStore } from '../stores/gameStore';
import { CreatureSprite } from './SpriteFrame';

export const EvolutionSequenceModal: React.FC = () => {
  const pendingEvolution = useGameStore((s) => s.pendingEvolution);
  const team = useGameStore((s) => s.team);
  const reducedFlashing = useGameStore((s) => s.reducedFlashing);
  const finishEvolutionSequence = useGameStore((s) => s.finishEvolutionSequence);

  const [stage, setStage] = useState<'glow' | 'morph' | 'reveal'>('glow');

  useEffect(() => {
    if (!pendingEvolution) return;
    setStage('glow');
    audioEngine.playMusic('victory');
    const t1 = window.setTimeout(() => setStage('morph'), 1200);
    const t2 = window.setTimeout(() => {
      setStage('reveal');
      audioEngine.playSfx('levelup');
    }, 2400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pendingEvolution]);

  if (!pendingEvolution) return null;

  const mon = team.find((m) => m.uid === pendingEvolution.monUid);
  if (!mon) return null;

  const oldSp = CREATURE_MAP[mon.speciesId];
  const newSp = CREATURE_MAP[pendingEvolution.targetSpeciesId];
  if (!oldSp || !newSp) return null;

  const auraColors: Record<string, string> = {
    Fire: 'from-orange-950 via-red-900 to-amber-950',
    Water: 'from-blue-950 via-cyan-900 to-slate-950',
    Electric: 'from-amber-950 via-yellow-900 to-slate-950',
    Nature: 'from-emerald-950 via-green-900 to-slate-950',
    Cosmic: 'from-indigo-950 via-purple-900 to-slate-950',
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
      <div
        className={`rpg-box-dark max-w-xl w-full p-6 flex flex-col items-center text-center gap-5 bg-gradient-to-b ${
          auraColors[newSp.primaryType] ?? 'from-indigo-950 via-slate-900 to-black'
        }`}
      >
        <div className="font-pixel-title text-xs text-amber-300">
          {stage === 'reveal' ? 'EVOLUTION COMPLETE!' : 'DYNAMIC EVOLUTION AWAKENING...'}
        </div>

        <div className="relative w-44 h-44 flex items-center justify-center">
          <div
            className={`absolute inset-2 rounded-full border-4 border-amber-300/60 ${
              reducedFlashing ? '' : 'animate-ping'
            }`}
          />
          {stage === 'reveal' ? (
            <CreatureSprite spriteKey={newSp.spriteKey} pose="attack" size={140} />
          ) : (
            <CreatureSprite
              spriteKey={oldSp.spriteKey}
              pose={stage === 'morph' ? 'attack' : 'idle'}
              size={140}
              className={stage === 'morph' && !reducedFlashing ? 'brightness-200 contrast-200' : ''}
            />
          )}
        </div>

        <div className="text-2xl text-white">
          {stage === 'reveal'
            ? `${oldSp.name} evolved into ${newSp.name} (${newSp.primaryType}${newSp.secondaryType ? `/${newSp.secondaryType}` : ''})!`
            : `${oldSp.name} is resonating with ${newSp.primaryType} energy...`}
        </div>

        <div className="flex gap-3">
          {stage === 'reveal' ? (
            <button
              onClick={finishEvolutionSequence}
              className="rpg-btn-primary font-pixel-title text-xs px-6 py-3"
            >
              CONTINUE
            </button>
          ) : (
            <button
              onClick={finishEvolutionSequence}
              className="rpg-btn font-pixel-title text-[10px] px-4 py-2"
            >
              SKIP ANIMATION
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
