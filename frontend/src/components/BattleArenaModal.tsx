import React, { useEffect, useState } from 'react';
import { CREATURE_MAP } from '../data/creatures';
import { ITEMS_DB } from '../data/items';
import { MOVES_DB } from '../data/moves';
import { getTypeEffectiveness, TYPE_COLORS } from '../data/typesChart';
import { audioEngine } from '../engine/audioSynth';
import { calculateDamage, determineTurnOrder, selectAIMove } from '../engine/battleEngine';
import { attemptCapture, calculateCaptureProbability } from '../engine/captureEngine';
import { grantEvomonXp } from '../engine/creatureFactory';
import { getEligibleEvolutions } from '../engine/evolutionEngine';
import { SeededRNG } from '../engine/prng';
import { useGameStore } from '../stores/gameStore';
import { EvomonInstance } from '../types/game';
import { CreatureSprite } from './SpriteFrame';

export const BattleArenaModal: React.FC = () => {
  const battle = useGameStore((s) => s.battle);
  const team = useGameStore((s) => s.team);
  const inventory = useGameStore((s) => s.inventory);
  const trainerLevel = useGameStore((s) => s.trainerLevel);
  const battleSpeed = useGameStore((s) => s.battleSpeed);
  const cameraShakeEnabled = useGameStore((s) => s.cameraShakeEnabled);
  const setBattleSpeed = useGameStore((s) => s.setBattleSpeed);
  const consumeItem = useGameStore((s) => s.consumeItem);
  const endBattle = useGameStore((s) => s.endBattle);
  const updateTeam = useGameStore((s) => s.updateTeam);
  const triggerEvolutionSequence = useGameStore((s) => s.triggerEvolutionSequence);

  const [entering, setEntering] = useState(true);
  const [localTeam, setLocalTeam] = useState<EvomonInstance[]>(() =>
    team.map((m) => ({ ...m, moves: m.moves.map((mv) => ({ ...mv })) }))
  );
  const [activePlayerIdx, setActivePlayerIdx] = useState(() =>
    Math.max(0, team.findIndex((m) => m.currentHp > 0))
  );
  const [enemyTeam, setEnemyTeam] = useState<EvomonInstance[]>(() =>
    (battle?.enemyTeam ?? []).map((m) => ({ ...m, moves: m.moves.map((mv) => ({ ...mv })) }))
  );
  const [activeEnemyIdx, setActiveEnemyIdx] = useState(0);
  const [turnCount, setTurnCount] = useState(1);
  const [befriendCount, setBefriendCount] = useState(0);
  const [menuTab, setMenuTab] = useState<'main' | 'fight' | 'bag' | 'team'>('main');
  const [busy, setBusy] = useState(false);

  // Animation Queue Visual States
  const [playerPose, setPlayerPose] = useState<'idle' | 'attack' | 'hit' | 'faint'>('idle');
  const [enemyPose, setEnemyPose] = useState<'idle' | 'attack' | 'hit' | 'faint'>('idle');
  const [arenaShake, setArenaShake] = useState(false);
  const [fxFrame, setFxFrame] = useState<number | null>(null);
  const [orbPhase, setOrbPhase] = useState<'none' | 'throw' | 'absorb' | 'shake' | 'caught'>('none');
  const [popupDmg, setPopupDmg] = useState<{ target: 'player' | 'enemy'; text: string } | null>(null);
  const [logs, setLogs] = useState<string[]>([
    battle ? `${battle.enemyName} appeared!` : 'Battle started!',
  ]);

  useEffect(() => {
    if (!battle) return;
    setEntering(true);
    const t = window.setTimeout(() => setEntering(false), battleSpeed === 3 ? 60 : 380);
    return () => window.clearTimeout(t);
  }, [battle, battleSpeed]);

  if (!battle) return null;

  const playerMon = localTeam[activePlayerIdx];
  const enemyMon = enemyTeam[activeEnemyIdx];
  const playerSp = CREATURE_MAP[playerMon.speciesId];
  const enemySp = CREATURE_MAP[enemyMon.speciesId];
  const delayMs = battleSpeed === 3 ? 40 : battleSpeed === 2 ? 220 : 480;

  const pushLog = (msg: string) => setLogs((prev) => [msg, ...prev].slice(0, 6));
  const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

  const applyPlayerVictory = async (
    nextTeam: EvomonInstance[],
    defeatedEnemy: EvomonInstance
  ) => {
    const xpGain = Math.floor(defeatedEnemy.level * 22 + (battle.mode === 'Gym' ? 35 : 15));
    const res = grantEvomonXp(nextTeam[activePlayerIdx], xpGain, 'attack');
    nextTeam[activePlayerIdx] = res.updated;
    pushLog(`${playerSp.name} gained ${xpGain} XP!`);
    if (res.leveledUp) {
      audioEngine.playSfx('levelup');
      pushLog(`${playerSp.name} reached Level ${res.updated.level}!`);
    }
    if (res.newMoves.length > 0) {
      pushLog(`Learned ${res.newMoves.join(', ')}!`);
    }

    const nextAliveEnemy = enemyTeam.findIndex((e, idx) => idx > activeEnemyIdx && e.currentHp > 0);
    if (nextAliveEnemy >= 0) {
      setLocalTeam(nextTeam);
      setActiveEnemyIdx(nextAliveEnemy);
      setEnemyPose('idle');
      pushLog(`${battle.enemyName} sent out ${CREATURE_MAP[enemyTeam[nextAliveEnemy].speciesId].name}!`);
      setBusy(false);
      return;
    }

    updateTeam(nextTeam);
    useGameStore.getState().addBattleReplay({
      id: `rep_${Date.now()}`,
      timestamp: Date.now(),
      mode: battle.mode,
      opponent: battle.enemyName,
      won: true,
      turns: turnCount,
      highlights: logs.slice(0, 4),
    });
    await wait(delayMs);
    endBattle('win', nextTeam);

    const ownedIds = inventory.map((i) => i.itemId);
    const eligible = getEligibleEvolutions(res.updated, battle.biome, ownedIds);
    if (eligible.length > 0) {
      triggerEvolutionSequence(res.updated.uid, eligible[0].targetSpeciesId);
    }
  };

  const executeMove = async (moveId: string) => {
    if (busy || playerMon.currentHp <= 0) return;
    setBusy(true);
    setMenuTab('main');

    const rng = new SeededRNG(battle.seed + turnCount * 97);
    const pMove = MOVES_DB[moveId] ?? MOVES_DB.tackle;
    const aiDifficulty =
      battle.mode === 'Gym' || battle.mode === 'Boss'
        ? 'Expert'
        : battle.mode === 'Rival'
        ? 'Advanced'
        : 'Intermediate';
    const eMoveId = selectAIMove(enemyMon, playerMon, aiDifficulty, rng);
    const eMove = MOVES_DB[eMoveId] ?? MOVES_DB.tackle;

    const first = determineTurnOrder(playerMon, pMove, enemyMon, eMove, rng);
    const nextTeam = localTeam.map((m) => ({ ...m, moves: m.moves.map((mv) => ({ ...mv })) }));
    const nextEnemies = enemyTeam.map((m) => ({ ...m, moves: m.moves.map((mv) => ({ ...mv })) }));

    const runAttack = async (isPlayer: boolean) => {
      const atk = isPlayer ? nextTeam[activePlayerIdx] : nextEnemies[activeEnemyIdx];
      const def = isPlayer ? nextEnemies[activeEnemyIdx] : nextTeam[activePlayerIdx];
      const mv = isPlayer ? pMove : eMove;
      if (atk.currentHp <= 0 || def.currentHp <= 0) return;

      if (atk.status === 'Sleep') {
        if (rng.next() < 0.45) {
          atk.status = 'None';
          pushLog(`${CREATURE_MAP[atk.speciesId].name} woke up!`);
        } else {
          pushLog(`${CREATURE_MAP[atk.speciesId].name} is fast asleep!`);
          return;
        }
      }

      const slot = atk.moves.find((s) => s.moveId === mv.id);
      if (slot && slot.currentPp > 0) slot.currentPp -= 1;

      // Step 1 & 2: Announce + Anticipation/Attack pose
      pushLog(`${CREATURE_MAP[atk.speciesId].name} used ${mv.name}!`);
      if (isPlayer) setPlayerPose('attack');
      else setEnemyPose('attack');
      await wait(delayMs * 0.45);

      // Step 3 & 4: Elemental Effect + Controlled Screen Shake
      const typeFxMap: Record<string, number> = {
        Fire: 0, Water: 1, Electric: 2, Nature: 3, Ice: 4, Earth: 5, Shadow: 6, Light: 7, Cosmic: 7,
      };
      setFxFrame(typeFxMap[mv.type] ?? 7);
      if (cameraShakeEnabled && battleSpeed !== 3) setArenaShake(true);
      audioEngine.playSfx('hit');

      const calc = calculateDamage(atk, def, mv, battle.weather, rng);
      if (calc.missed) {
        pushLog(`${CREATURE_MAP[atk.speciesId].name}'s attack missed!`);
      } else {
        if (calc.damage > 0) {
          def.currentHp = Math.max(0, def.currentHp - calc.damage);
          if (isPlayer) setEnemyPose('hit');
          else setPlayerPose('hit');
          setPopupDmg({
            target: isPlayer ? 'enemy' : 'player',
            text: `-${calc.damage}${calc.isCritical ? ' CRIT!' : ''}`,
          });
          const effText =
            calc.effectiveness >= 2
              ? " It's super effective!"
              : calc.effectiveness <= 0.5
              ? " It's not very effective..."
              : '';
          pushLog(`Dealt ${calc.damage} dmg${calc.isCritical ? ' (CRIT!)' : ''}!${effText}`);
        }
        if (calc.statusApplied && def.status === 'None') {
          def.status = calc.statusApplied;
          pushLog(`${CREATURE_MAP[def.speciesId].name} was afflicted with ${calc.statusApplied}!`);
        }
      }

      setLocalTeam([...nextTeam]);
      setEnemyTeam([...nextEnemies]);
      await wait(delayMs * 0.8);
      setArenaShake(false);
      setFxFrame(null);
      setPopupDmg(null);
      setPlayerPose(nextTeam[activePlayerIdx].currentHp <= 0 ? 'faint' : 'idle');
      setEnemyPose(nextEnemies[activeEnemyIdx].currentHp <= 0 ? 'faint' : 'idle');
    };

    if (first === 'player') {
      await runAttack(true);
      if (nextEnemies[activeEnemyIdx].currentHp > 0) await runAttack(false);
    } else {
      await runAttack(false);
      if (nextTeam[activePlayerIdx].currentHp > 0) await runAttack(true);
    }

    for (const mon of [nextTeam[activePlayerIdx], nextEnemies[activeEnemyIdx]]) {
      if (mon.currentHp > 0 && (mon.status === 'Burn' || mon.status === 'Poison')) {
        const dot = Math.max(1, Math.floor(mon.maxHp / 10));
        mon.currentHp = Math.max(0, mon.currentHp - dot);
        pushLog(`${CREATURE_MAP[mon.speciesId].name} took ${dot} ${mon.status} damage.`);
      }
    }

    setLocalTeam([...nextTeam]);
    setEnemyTeam([...nextEnemies]);
    setTurnCount((t) => t + 1);

    if (nextEnemies[activeEnemyIdx].currentHp <= 0) {
      setEnemyPose('faint');
      pushLog(`${enemySp.name} fainted!`);
      await applyPlayerVictory(nextTeam, nextEnemies[activeEnemyIdx]);
      return;
    }

    if (nextTeam[activePlayerIdx].currentHp <= 0) {
      setPlayerPose('faint');
      pushLog(`${playerSp.name} fainted!`);
      const nextAlive = nextTeam.findIndex((m) => m.currentHp > 0);
      if (nextAlive >= 0) {
        setActivePlayerIdx(nextAlive);
        setPlayerPose('idle');
        pushLog(`Go, ${CREATURE_MAP[nextTeam[nextAlive].speciesId].name}!`);
      } else {
        pushLog('All Evomons fainted! Returning safely to Willowbrook...');
        await wait(delayMs);
        endBattle('lose', nextTeam);
      }
    }

    setBusy(false);
  };

  const throwCaptureOrb = async (orbId: string) => {
    if (battle.mode !== 'Wild') {
      pushLog("You can't capture another trainer's Evomon!");
      return;
    }
    if (!consumeItem(orbId, 1)) {
      pushLog('Out of those orbs!');
      return;
    }
    setBusy(true);
    setMenuTab('main');

    // Cinematic Capture Sequence
    setOrbPhase('throw');
    audioEngine.playSfx('capture');
    pushLog(`Threw ${ITEMS_DB[orbId].name}!`);
    await wait(delayMs * 0.7);

    setOrbPhase('absorb');
    setFxFrame(8);
    await wait(delayMs * 0.6);

    setOrbPhase('shake');
    const res = attemptCapture({
      target: enemyMon,
      orbId,
      trainerLevel,
      weather: battle.weather,
      befriendCount,
      seed: battle.seed + turnCount * 131,
    });
    await wait(delayMs * 1.1);

    setFxFrame(null);
    pushLog(res.reason);

    if (res.caught) {
      setOrbPhase('caught');
      audioEngine.playSfx('catch_ok');
      await wait(delayMs * 1.1);
      setOrbPhase('none');
      endBattle('caught', localTeam, enemyMon);
      return;
    }
    setOrbPhase('none');
    setBusy(false);
  };

  const feedWildBerry = async () => {
    if (!consumeItem('berry_treat', 1)) {
      pushLog('No Sweet Berries left!');
      return;
    }
    setBusy(true);
    setMenuTab('main');
    setBefriendCount((c) => c + 1);
    audioEngine.playSfx('heal');
    pushLog(`${enemySp.name} happily ate the Sweet Berry! Capture resonance increased!`);
    await wait(delayMs);
    setBusy(false);
  };

  const catchOdds = Math.round(
    calculateCaptureProbability({
      target: enemyMon,
      orbId: 'evo_orb',
      trainerLevel,
      weather: battle.weather,
      befriendCount,
    }) * 100
  );

  const biomeBg: Record<string, string> = {
    Village: 'from-sky-700 via-emerald-700 to-emerald-900',
    Grasslands: 'from-sky-600 via-lime-700 to-emerald-900',
    Forest: 'from-emerald-900 via-green-900 to-slate-950',
    Coast: 'from-cyan-600 via-blue-700 to-amber-800',
    Volcano: 'from-red-900 via-stone-800 to-neutral-950',
    Snowpeak: 'from-slate-400 via-sky-700 to-slate-900',
    Ruins: 'from-indigo-900 via-purple-900 to-slate-950',
    Cave: 'from-slate-800 via-zinc-900 to-indigo-950',
    SurvivalIsland: 'from-teal-700 via-emerald-800 to-amber-900',
    Settlement: 'from-sky-700 via-emerald-700 to-stone-800',
  };

  const speedLabel = battleSpeed === 1 ? 'NORMAL' : battleSpeed === 2 ? 'FAST' : 'INSTANT';

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-4">
      <div
        className={`rpg-box max-w-4xl w-full overflow-hidden flex flex-col transition-transform ${
          arenaShake ? 'translate-x-1 -translate-y-1' : ''
        }`}
      >
        <div className="bg-[#22283a] text-[#f8f4e4] px-4 py-2 flex items-center justify-between border-b-4 border-[#111520]">
          <div className="font-pixel-title text-[10px] sm:text-xs flex items-center gap-3">
            <span>{battle.mode.toUpperCase()} BATTLE</span>
            <span className="text-amber-300">• {battle.biome}</span>
            <span className="text-sky-300">• {battle.weather}</span>
          </div>
          <button
            onClick={() => setBattleSpeed(battleSpeed === 1 ? 2 : battleSpeed === 2 ? 3 : 1)}
            className="rpg-btn px-2 py-0.5 font-pixel-title text-[9px]"
          >
            FX: {speedLabel}
          </button>
        </div>

        <div
          className={`relative h-64 sm:h-80 bg-gradient-to-b ${
            biomeBg[battle.biome] ?? biomeBg.Grasslands
          } p-4 flex flex-col justify-between overflow-hidden`}
        >
          {/* Battle Entry Shutter Overlay */}
          {entering && <div className="absolute inset-0 z-30 bg-black animate-pulse" />}

          {/* Enemy Status & Front-Facing Sprite */}
          <div className="flex justify-between items-start gap-4">
            <div className="rpg-box p-2.5 w-56 sm:w-64">
              <div className="flex justify-between items-center font-pixel-title text-[10px]">
                <span>{enemySp.name}</span>
                <span>Lv.{enemyMon.level}</span>
              </div>
              <div className="flex items-center gap-1 my-1">
                <span
                  className="text-xs px-1.5 font-bold border"
                  style={{
                    backgroundColor: TYPE_COLORS[enemySp.primaryType].bg,
                    color: TYPE_COLORS[enemySp.primaryType].text,
                    borderColor: TYPE_COLORS[enemySp.primaryType].border,
                  }}
                >
                  {enemySp.primaryType}
                </span>
                {enemyMon.status !== 'None' && (
                  <span className="text-xs px-1.5 bg-purple-700 text-white font-bold">
                    {enemyMon.status}
                  </span>
                )}
                {battle.mode === 'Wild' && (
                  <span className="ml-auto text-sm font-bold text-emerald-800">
                    Catch ~{catchOdds}%
                  </span>
                )}
              </div>
              <div className="w-full h-3 bg-slate-800 border border-slate-950">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(enemyMon.currentHp / enemyMon.maxHp) * 100}%`,
                    backgroundColor:
                      enemyMon.currentHp / enemyMon.maxHp > 0.5
                        ? '#4ade80'
                        : enemyMon.currentHp / enemyMon.maxHp > 0.22
                        ? '#facc15'
                        : '#ef4444',
                  }}
                />
              </div>
              <div className="text-sm text-right font-bold">
                {enemyMon.currentHp}/{enemyMon.maxHp} HP
              </div>
            </div>

            <div className="relative flex flex-col items-center mr-4 sm:mr-12 mt-2">
              <div className="w-28 h-7 bg-black/30 rounded-full -mb-4" />
              {orbPhase === 'shake' || orbPhase === 'caught' ? (
                <div
                  className={`w-16 h-16 my-6 ${orbPhase === 'shake' ? 'animate-bounce' : ''}`}
                  style={{
                    backgroundImage: 'url(/assets/effects/effects_sheet.png)',
                    backgroundSize: '1000% 100%',
                    backgroundPosition: `${(8 / 9) * 100}% 0%`,
                    imageRendering: 'pixelated',
                  }}
                />
              ) : (
                <CreatureSprite
                  spriteKey={enemySp.spriteKey}
                  pose={enemyPose}
                  size={120}
                  className={orbPhase === 'absorb' ? 'scale-50 opacity-50 transition-all' : 'transition-all'}
                />
              )}
              {fxFrame !== null && (
                <div
                  className="absolute inset-0 m-auto w-16 h-16 animate-ping"
                  style={{
                    backgroundImage: 'url(/assets/effects/effects_sheet.png)',
                    backgroundSize: '1000% 100%',
                    backgroundPosition: `${(fxFrame / 9) * 100}% 0%`,
                    imageRendering: 'pixelated',
                  }}
                />
              )}
              {popupDmg?.target === 'enemy' && (
                <div className="absolute -top-2 font-pixel-title text-xs text-amber-200 drop-shadow">
                  {popupDmg.text}
                </div>
              )}
            </div>
          </div>

          {/* Player Back-Facing Foreground Sprite & Status */}
          <div className="flex justify-between items-end gap-4">
            <div className="relative flex flex-col items-center ml-4 sm:ml-12">
              <CreatureSprite spriteKey={playerSp.spriteKey} backFacing pose={playerPose} size={124} />
              <div className="w-28 h-7 bg-black/35 rounded-full -mt-4" />
              {popupDmg?.target === 'player' && (
                <div className="absolute -top-2 font-pixel-title text-xs text-rose-200 drop-shadow">
                  {popupDmg.text}
                </div>
              )}
            </div>

            <div className="rpg-box p-2.5 w-56 sm:w-64">
              <div className="flex justify-between items-center font-pixel-title text-[10px]">
                <span>{playerSp.name}</span>
                <span>Lv.{playerMon.level}</span>
              </div>
              <div className="flex items-center gap-1 my-1">
                <span
                  className="text-xs px-1.5 font-bold border"
                  style={{
                    backgroundColor: TYPE_COLORS[playerSp.primaryType].bg,
                    color: TYPE_COLORS[playerSp.primaryType].text,
                    borderColor: TYPE_COLORS[playerSp.primaryType].border,
                  }}
                >
                  {playerSp.primaryType}
                </span>
                {playerMon.status !== 'None' && (
                  <span className="text-xs px-1.5 bg-purple-700 text-white font-bold">
                    {playerMon.status}
                  </span>
                )}
              </div>
              <div className="w-full h-3 bg-slate-800 border border-slate-950">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(playerMon.currentHp / playerMon.maxHp) * 100}%`,
                    backgroundColor:
                      playerMon.currentHp / playerMon.maxHp > 0.5
                        ? '#4ade80'
                        : playerMon.currentHp / playerMon.maxHp > 0.22
                        ? '#facc15'
                        : '#ef4444',
                  }}
                />
              </div>
              <div className="flex justify-between text-sm font-bold">
                <span>XP {playerMon.xp}/{playerMon.nextLevelXp}</span>
                <span>{playerMon.currentHp}/{playerMon.maxHp} HP</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 bg-[#1c2233] text-[#f8f4e4] border-t-4 border-[#111520] p-3 gap-3">
          <div className="bg-[#111624] border-2 border-[#3b4563] p-2.5 h-36 overflow-y-auto pixel-scroll space-y-1">
            {logs.map((line, i) => (
              <div key={i} className={`text-lg leading-tight ${i === 0 ? 'text-amber-300' : 'text-slate-300'}`}>
                ▸ {line}
              </div>
            ))}
          </div>

          <div className="h-36 flex flex-col justify-between">
            {menuTab === 'main' && (
              <div className="grid grid-cols-2 gap-2 h-full">
                <button disabled={busy} onClick={() => setMenuTab('fight')} className="rpg-btn-primary font-pixel-title text-xs">
                  ▶ FIGHT
                </button>
                <button disabled={busy} onClick={() => setMenuTab('bag')} className="rpg-btn font-pixel-title text-xs">
                  BAG / CAPTURE
                </button>
                <button disabled={busy} onClick={() => setMenuTab('team')} className="rpg-btn font-pixel-title text-xs">
                  SWITCH TEAM
                </button>
                <button
                  disabled={busy || battle.mode !== 'Wild'}
                  onClick={() => {
                    audioEngine.playSfx('blip');
                    endBattle('fled', localTeam);
                  }}
                  className="rpg-btn font-pixel-title text-xs"
                >
                  {battle.mode === 'Wild' ? 'RUN' : 'NO FLEE'}
                </button>
              </div>
            )}

            {menuTab === 'fight' && (
              <div className="flex flex-col h-full gap-1.5">
                <div className="grid grid-cols-2 gap-1.5 flex-1">
                  {playerMon.moves.map((slot) => {
                    const mv = MOVES_DB[slot.moveId];
                    if (!mv) return null;
                    const eff = getTypeEffectiveness(mv.type, enemySp.primaryType, enemySp.secondaryType);
                    return (
                      <button
                        key={slot.moveId}
                        disabled={busy || slot.currentPp <= 0}
                        onClick={() => executeMove(slot.moveId)}
                        className="rpg-btn px-2 py-1 text-left flex flex-col justify-center"
                      >
                        <div className="flex justify-between items-center text-base font-bold leading-none">
                          <span>{mv.name}</span>
                          {mv.power > 0 && eff !== 1 && (
                            <span className={`text-xs px-1 ${eff >= 2 ? 'bg-emerald-700 text-white' : 'bg-rose-700 text-white'}`}>
                              {eff}x
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-slate-600 leading-none mt-0.5">
                          {mv.type} • Pwr {mv.power} • PP {slot.currentPp}/{slot.maxPp}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => setMenuTab('main')} className="rpg-btn text-sm py-0.5">← Back</button>
              </div>
            )}

            {menuTab === 'bag' && (
              <div className="flex flex-col h-full gap-1.5">
                <div className="grid grid-cols-2 gap-1.5 overflow-y-auto pixel-scroll flex-1">
                  {inventory
                    .filter((i) => ['evo_orb', 'great_orb', 'ultra_orb', 'berry_treat', 'potion', 'super_potion'].includes(i.itemId))
                    .map((slot) => {
                      const item = ITEMS_DB[slot.itemId];
                      if (!item) return null;
                      return (
                        <button
                          key={slot.itemId}
                          disabled={busy}
                          onClick={() => {
                            if (item.category === 'Capture') throwCaptureOrb(slot.itemId);
                            else if (slot.itemId === 'berry_treat') feedWildBerry();
                            else if (item.healHp && consumeItem(slot.itemId, 1)) {
                              const healed = localTeam.map((m, idx) =>
                                idx === activePlayerIdx ? { ...m, currentHp: Math.min(m.maxHp, m.currentHp + item.healHp!) } : m
                              );
                              setLocalTeam(healed);
                              audioEngine.playSfx('heal');
                              pushLog(`Used ${item.name} on ${playerSp.name}!`);
                              setMenuTab('main');
                            }
                          }}
                          className="rpg-btn px-2 py-1 text-left text-base leading-tight"
                        >
                          {item.name} (x{slot.quantity})
                        </button>
                      );
                    })}
                </div>
                <button onClick={() => setMenuTab('main')} className="rpg-btn text-sm py-0.5">← Back</button>
              </div>
            )}

            {menuTab === 'team' && (
              <div className="flex flex-col h-full gap-1.5">
                <div className="grid grid-cols-2 gap-1.5 overflow-y-auto pixel-scroll flex-1">
                  {localTeam.map((m, idx) => (
                    <button
                      key={m.uid}
                      disabled={busy || m.currentHp <= 0 || idx === activePlayerIdx}
                      onClick={() => {
                        setActivePlayerIdx(idx);
                        setPlayerPose('idle');
                        pushLog(`Switched to ${CREATURE_MAP[m.speciesId].name}!`);
                        setMenuTab('main');
                      }}
                      className="rpg-btn px-2 py-1 text-left text-base leading-tight"
                    >
                      {CREATURE_MAP[m.speciesId].name} Lv.{m.level} ({m.currentHp}/{m.maxHp})
                    </button>
                  ))}
                </div>
                <button onClick={() => setMenuTab('main')} className="rpg-btn text-sm py-0.5">← Back</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
