import React, { useEffect, useState } from 'react';
import { CREATURE_MAP } from '../data/creatures';
import { REGIONS } from '../data/worldData';
import { virtualInput } from '../game/OverworldScene';
import { useGameStore } from '../stores/gameStore';

export const GameHUD: React.FC = () => {
  const playerName = useGameStore((s) => s.playerName);
  const trainerLevel = useGameStore((s) => s.trainerLevel);
  const playerX = useGameStore((s) => s.playerX);
  const playerY = useGameStore((s) => s.playerY);
  const gold = useGameStore((s) => s.gold);
  const badges = useGameStore((s) => s.badges);
  const region = useGameStore((s) => s.region);
  const interior = useGameStore((s) => s.interior);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const dayCount = useGameStore((s) => s.dayCount);
  const weather = useGameStore((s) => s.weather);
  const team = useGameStore((s) => s.team);
  const survival = useGameStore((s) => s.survival);
  const quests = useGameStore((s) => s.quests);
  const dialogueQueue = useGameStore((s) => s.dialogueQueue);
  const advanceDialogue = useGameStore((s) => s.advanceDialogue);
  const notifications = useGameStore((s) => s.notifications);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const battle = useGameStore((s) => s.battle);

  const [showTouchPad, setShowTouchPad] = useState(false);
  const [typedLen, setTypedLen] = useState(0);
  const currentDialogue = dialogueQueue[0];

  // Retro letter-by-letter RPG dialogue typewriter
  useEffect(() => {
    if (!currentDialogue) {
      setTypedLen(0);
      return;
    }
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((n) => {
        if (n >= currentDialogue.text.length) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [currentDialogue]);

  const handleDialogueAdvance = () => {
    if (!currentDialogue) return;
    if (typedLen < currentDialogue.text.length) {
      setTypedLen(currentDialogue.text.length);
    } else {
      advanceDialogue();
    }
  };

  // Global keyboard shortcuts (I, M, Q, P, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (battle) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'p') setActiveModal(activeModal === 'team' ? null : 'team');
      else if (k === 'i') setActiveModal(activeModal === 'inventory' ? null : 'inventory');
      else if (k === 'm') setActiveModal(activeModal === 'map' ? null : 'map');
      else if (k === 'q') setActiveModal(activeModal === 'quests' ? null : 'quests');
      else if (k === 'h') setActiveModal(activeModal === 'guide' ? null : 'guide');
      else if (k === 'escape') setActiveModal(null);
      else if ((k === ' ' || k === 'enter') && dialogueQueue.length > 0) {
        e.preventDefault();
        handleDialogueAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, battle, dialogueQueue.length, setActiveModal, typedLen, currentDialogue]);

  const hours = Math.floor(timeMinutes / 60);
  const mins = timeMinutes % 60;
  const timeStr = `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  const regionMeta = REGIONS.find((r) => r.id === region);
  const activeQuest = quests.find((q) => q.status === 'Active');

  const menuButtons: { label: string; modal: NonNullable<typeof activeModal> }[] = [
    { label: 'Team [P]', modal: 'team' },
    { label: 'Bag [I]', modal: 'inventory' },
    { label: 'Map [M]', modal: 'map' },
    { label: 'Quests [Q]', modal: 'quests' },
    { label: 'Dex', modal: 'catalogue' },
    { label: 'Evolve', modal: 'evolution' },
    { label: 'Craft', modal: 'crafting' },
    { label: 'Build', modal: 'settlement' },
    { label: 'Tycoon', modal: 'tycoon' },
    { label: 'Arena', modal: 'multiplayer' },
    { label: 'Awards', modal: 'achievements' },
    { label: 'Guide [H]', modal: 'guide' },
    { label: 'Save', modal: 'save' },
    { label: 'Menu', modal: 'settings' },
  ];

  const nextObjective =
    team.length === 0
      ? "Enter Alder's Lab (North-West teal roof) to choose your Starter Evomon!"
      : team.length === 1
      ? 'Walk into NE Tall Grass to battle & catch wild Evomons, or press E/Space near Rival Kai!'
      : 'Use Map [M] to explore Forest/Coast/Cave/Survival Island, or Build & Tycoon below!';

  const miniDotX = Math.min(92, Math.max(8, (playerX / (40 * 16)) * 100));
  const miniDotY = Math.min(90, Math.max(10, (playerY / (30 * 16)) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-2 sm:p-3">
      {/* Top Status Strip: Top-Left Trainer Stats | Top-Right Mini-Map, Location, Time, Weather */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto rpg-box-dark px-3 py-1.5 flex items-center gap-3 text-lg">
          <span className="font-pixel-title text-[10px] text-emerald-300">
            {playerName} Lv.{trainerLevel}
          </span>
          <span className="text-amber-300 font-bold">{gold}G</span>
          <span className="text-sky-300">Badges: {badges.length}/3</span>
          <button
            onClick={() => setShowTouchPad((v) => !v)}
            className="rpg-btn px-2 py-0.5 text-sm md:hidden"
          >
            Pad
          </button>
        </div>

        <div className="pointer-events-auto flex items-start gap-2">
          <div className="rpg-box-dark px-3 py-1.5 flex items-center gap-3 text-lg">
            <span className="font-pixel-title text-[10px] text-amber-300">
              {interior !== 'none'
                ? `${regionMeta?.name ?? region} (${interior.toUpperCase()})`
                : regionMeta?.name ?? region}
            </span>
            <span className="text-slate-300">•</span>
            <span>
              Day {dayCount} {timeStr}
            </span>
            <span className="text-sky-300">• {weather}</span>
          </div>
          {/* Compact Pixel Mini-Map */}
          <button
            onClick={() => setActiveModal('map')}
            title="Open World Map [M]"
            className="relative w-14 h-11 bg-[#26543b] border-2 border-[#4d5878] hidden sm:block cursor-pointer overflow-hidden"
          >
            <div className="absolute inset-x-0 top-1/2 h-1 bg-[#a88c5c]/70" />
            <div className="absolute inset-y-0 left-1/2 w-1 bg-[#a88c5c]/70" />
            <div
              className="absolute w-2 h-2 bg-amber-300 border border-black -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${miniDotX}%`, top: `${miniDotY}%` }}
            />
          </button>
        </div>
      </div>

      {/* Guided Next-Step Banner */}
      {!currentDialogue && (
        <div className="pointer-events-auto self-center rpg-box px-3 py-1 text-base sm:text-lg font-bold flex items-center gap-3 shadow-md">
          <span className="text-[#2563eb] font-pixel-title text-[9px]">NEXT:</span>
          <span>{nextObjective}</span>
          <button
            onClick={() => setActiveModal('guide')}
            className="rpg-btn px-2 py-0.5 text-sm shrink-0"
          >
            How to Play
          </button>
        </div>
      )}

      {/* Survival Hazard Bars (only active on Survival Island / Frostpeak) */}
      {(region === 'SurvivalIsland' || region === 'Snowpeak') && (
        <div className="pointer-events-auto rpg-box-dark p-2 w-60 text-base space-y-1 self-start mt-1">
          <div className="font-pixel-title text-[9px] text-amber-300">SURVIVAL VITALS</div>
          <div>Hunger: {survival.hunger}% | Thirst: {survival.thirst}%</div>
          <div>Warmth: {survival.temperature}° | Stamina: {survival.stamina}%</div>
        </div>
      )}

      {/* Active Quest Mini-Tracker */}
      {activeQuest && !currentDialogue && (
        <div className="self-end rpg-box-dark px-3 py-1.5 max-w-xs text-base hidden sm:block">
          <div className="font-pixel-title text-[9px] text-amber-300">ACTIVE QUEST</div>
          <div className="text-white leading-tight">{activeQuest.title}</div>
          <div className="text-slate-300 text-sm">
            {activeQuest.objectives[0]?.description} ({activeQuest.objectives[0]?.current}/
            {activeQuest.objectives[0]?.target})
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="fixed top-14 right-3 z-40 flex flex-col gap-1.5 items-end">
        {notifications.map((n) => (
          <div
            key={n.id}
            className="rpg-box px-3 py-1.5 text-lg font-bold animate-fade-in max-w-xs"
          >
            {n.text}
          </div>
        ))}
      </div>

      {/* Bottom Area: Dialogue OR Party + Dock */}
      <div className="flex flex-col gap-2">
        {currentDialogue && (
          <div
            onClick={handleDialogueAdvance}
            className="pointer-events-auto rpg-box max-w-3xl w-full mx-auto p-4 cursor-pointer"
          >
            <div className="font-pixel-title text-[10px] text-[#2563eb] mb-1">
              {currentDialogue.speaker.toUpperCase()}
            </div>
            <div className="text-2xl leading-snug text-[#1f2433] min-h-[2.5rem]">
              {currentDialogue.text.slice(0, typedLen)}
            </div>
            <div className="text-right font-pixel-title text-[9px] text-[#6b7280] mt-2 animate-pulse">
              {typedLen < currentDialogue.text.length ? 'TYPING...' : 'PRESS [E] / CLICK TO CONTINUE ▼'}
            </div>
          </div>
        )}

        <div className="flex items-end justify-between gap-2">
          {/* Mini Party Strip */}
          <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
            {team.length === 0 ? (
              <div className="rpg-box-dark px-3 py-1.5 text-base text-amber-200">
                No Evomon yet — enter Prof. Alder’s Lab north-west!
              </div>
            ) : (
              team.map((mon) => {
                const sp = CREATURE_MAP[mon.speciesId];
                const pct = Math.max(0, Math.round((mon.currentHp / mon.maxHp) * 100));
                return (
                  <button
                    key={mon.uid}
                    onClick={() => setActiveModal('team')}
                    className="rpg-box-dark px-2 py-1 flex items-center gap-1.5 hover:border-amber-300 cursor-pointer"
                  >
                    <img
                      src={`/assets/creatures/${sp.spriteKey}.png`}
                      alt={sp.name}
                      className="w-7 h-7"
                    />
                    <div className="text-left leading-none">
                      <div className="text-sm font-bold">{sp.name}</div>
                      <div className="w-12 h-1.5 bg-slate-800 mt-0.5">
                        <div
                          className="h-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct > 45 ? '#4ade80' : '#ef4444',
                          }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Touch Controls for Mobile */}
          {showTouchPad && (
            <div className="pointer-events-auto flex items-center gap-3 mr-2">
              <div className="grid grid-cols-3 gap-1">
                <div />
                <button
                  onPointerDown={() => (virtualInput.up = true)}
                  onPointerUp={() => (virtualInput.up = false)}
                  className="rpg-btn w-9 h-9 font-bold"
                >
                  ▲
                </button>
                <div />
                <button
                  onPointerDown={() => (virtualInput.left = true)}
                  onPointerUp={() => (virtualInput.left = false)}
                  className="rpg-btn w-9 h-9 font-bold"
                >
                  ◀
                </button>
                <button
                  onPointerDown={() => (virtualInput.down = true)}
                  onPointerUp={() => (virtualInput.down = false)}
                  className="rpg-btn w-9 h-9 font-bold"
                >
                  ▼
                </button>
                <button
                  onPointerDown={() => (virtualInput.right = true)}
                  onPointerUp={() => (virtualInput.right = false)}
                  className="rpg-btn w-9 h-9 font-bold"
                >
                  ▶
                </button>
              </div>
              <button
                onClick={() => (virtualInput.interactPressed = true)}
                className="rpg-btn-primary w-12 h-12 rounded-full font-pixel-title text-[10px]"
              >
                ACT
              </button>
            </div>
          )}

          {/* Retro Menu Dock */}
          <div className="pointer-events-auto rpg-box-dark p-1.5 flex flex-wrap gap-1 justify-end max-w-xl">
            {menuButtons.map((btn) => (
              <button
                key={btn.modal}
                onClick={() => setActiveModal(activeModal === btn.modal ? null : btn.modal)}
                className={`px-2 py-1 text-base font-bold border-2 cursor-pointer ${
                  activeModal === btn.modal
                    ? 'bg-amber-300 text-slate-950 border-white'
                    : 'bg-[#2a324b] text-slate-100 border-[#4d5878] hover:bg-[#3a4566]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
