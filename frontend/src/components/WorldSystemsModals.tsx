import React, { useEffect, useState } from 'react';
import { CREATURE_MAP } from '../data/creatures';
import { CRAFTING_RECIPES, ITEMS_DB } from '../data/items';
import { REGIONS } from '../data/worldData';
import { audioEngine } from '../engine/audioSynth';
import { getTeamRecommendations } from '../engine/battleEngine';
import { createEvomonInstance } from '../engine/creatureFactory';
import { useGameStore } from '../stores/gameStore';
import { BiomeType, SettlementBuilding } from '../types/game';

export const WorldSystemsModals: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const region = useGameStore((s) => s.region);
  const discoveredRegions = useGameStore((s) => s.discoveredRegions);
  const setLocation = useGameStore((s) => s.setLocation);
  const npcs = useGameStore((s) => s.npcs);
  const quests = useGameStore((s) => s.quests);
  const inventory = useGameStore((s) => s.inventory);
  const gold = useGameStore((s) => s.gold);
  const team = useGameStore((s) => s.team);
  const craftItem = useGameStore((s) => s.craftItem);
  const settlementBuildings = useGameStore((s) => s.settlementBuildings);
  const settlementLevel = useGameStore((s) => s.settlementLevel);
  const settlementPopulation = useGameStore((s) => s.settlementPopulation);
  const settlementFood = useGameStore((s) => s.settlementFood);
  const settlementElectricity = useGameStore((s) => s.settlementElectricity);
  const settlementSecurity = useGameStore((s) => s.settlementSecurity);
  const constructBuilding = useGameStore((s) => s.constructBuilding);
  const assignEvomonToBuilding = useGameStore((s) => s.assignEvomonToBuilding);
  const collectSettlementYields = useGameStore((s) => s.collectSettlementYields);
  const tradeWithNeighbor = useGameStore((s) => s.tradeWithNeighbor);
  const defendSettlementRaid = useGameStore((s) => s.defendSettlementRaid);
  const businesses = useGameStore((s) => s.businesses);
  const openBusiness = useGameStore((s) => s.openBusiness);
  const hireTrainer = useGameStore((s) => s.hireTrainer);
  const organizeTournament = useGameStore((s) => s.organizeTournament);
  const stockBusiness = useGameStore((s) => s.stockBusiness);
  const runBusinessCycle = useGameStore((s) => s.runBusinessCycle);
  const battleReplays = useGameStore((s) => s.battleReplays);
  const market = useGameStore((s) => s.market);
  const achievements = useGameStore((s) => s.achievements);
  const elo = useGameStore((s) => s.elo);
  const playerName = useGameStore((s) => s.playerName);
  const saveGame = useGameStore((s) => s.saveGame);
  const loadGame = useGameStore((s) => s.loadGame);
  const battleSpeed = useGameStore((s) => s.battleSpeed);
  const setBattleSpeed = useGameStore((s) => s.setBattleSpeed);
  const cameraShakeEnabled = useGameStore((s) => s.cameraShakeEnabled);
  const reducedFlashing = useGameStore((s) => s.reducedFlashing);
  const setVisualSettings = useGameStore((s) => s.setVisualSettings);
  const startBattle = useGameStore((s) => s.startBattle);
  const emitUniverseEvent = useGameStore((s) => s.emitUniverseEvent);

  const [bizName, setBizName] = useState("Willow's Trading Co.");
  const [bizType, setBizType] = useState<'Shop' | 'Clinic' | 'TrainingCenter' | 'FarmCo' | 'Gym'>('Shop');
  const [bizRegion, setBizRegion] = useState<BiomeType>('Village');
  const [vols, setVols] = useState(() => audioEngine.getVolumes());
  const [leaders, setLeaders] = useState<{ username: string; elo: number; badges_count: number; caught_count: number }[]>([]);
  const [wsStatus, setWsStatus] = useState<'Disconnected' | 'Connected'>('Disconnected');
  const [onlineCount, setOnlineCount] = useState(1);

  useEffect(() => {
    if (activeModal !== 'multiplayer' && activeModal !== 'leaderboard') return;
    fetch('/api/leaderboard')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows)) setLeaders(rows);
      })
      .catch(() => {});
  }, [activeModal]);

  if (!activeModal) return null;

  if (activeModal === 'map') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-4xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">WORLD MAP OF AETHERIA &amp; AUTONOMOUS RIVALS</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close [ESC]</button>
          </div>

          <div className="relative h-64 bg-gradient-to-br from-[#2d6a4f] via-[#40916c] to-[#1d3557] border-3 border-[#262b3d] overflow-hidden">
            {REGIONS.map((reg) => {
              const isHere = reg.id === region;
              const unlocked =
                discoveredRegions.includes(reg.id) ||
                reg.id === 'Grasslands' ||
                reg.id === 'Settlement' ||
                reg.id === 'SurvivalIsland' ||
                reg.id === 'Cave';
              return (
                <button
                  key={reg.id}
                  onClick={() => {
                    if (!unlocked) return;
                    setLocation(reg.id, 'none', 19 * 16, 15 * 16);
                    setActiveModal(null);
                  }}
                  style={{ left: `${reg.mapX}%`, top: `${reg.mapY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 border-2 text-sm font-bold cursor-pointer ${
                    isHere
                      ? 'bg-amber-300 text-slate-950 border-white scale-110'
                      : unlocked
                      ? 'bg-[#f8f4e4] text-slate-900 border-[#262b3d] hover:bg-sky-100'
                      : 'bg-slate-800/80 text-slate-400 border-slate-600'
                  }`}
                >
                  {reg.name}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="font-pixel-title text-[10px]">AUTONOMOUS NPC TRAINERS (LIVE SCHEDULE &amp; MEMORY)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {npcs.map((n) => (
                <div key={n.id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-2.5 text-base">
                  <div className="font-bold text-lg">{n.name} • Location: {n.currentRegion}</div>
                  <div className="text-slate-700">Goal: {n.goal}</div>
                  <div className="text-sm text-emerald-800">
                    Team Lv.{n.team.map((t) => t.level).join('/')} • Relation: {n.relationship}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'quests') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">QUEST JOURNAL</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close [ESC]</button>
          </div>
          <div className="space-y-3">
            {quests.map((q) => (
              <div key={q.id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-xl">[{q.category}] {q.title}</span>
                  <span className={`px-2 py-0.5 text-sm font-bold ${q.status === 'Completed' ? 'bg-emerald-700 text-white' : 'bg-amber-300 text-slate-900'}`}>
                    {q.status}
                  </span>
                </div>
                <p className="text-lg text-slate-700 mt-1">{q.description}</p>
                <div className="mt-2 space-y-1">
                  {q.objectives.map((o) => (
                    <div key={o.id} className="text-base font-bold">
                      {o.completed ? '☑' : '☐'} {o.description}: {o.current}/{o.target}
                    </div>
                  ))}
                </div>
                <div className="text-sm text-indigo-800 mt-1">Reward: {q.rewardGold}G, {q.rewardXp} XP</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'crafting') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">SURVIVAL &amp; FIELD CRAFTING</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CRAFTING_RECIPES.map((rec) => {
              const out = ITEMS_DB[rec.outputItemId];
              const canCraft = rec.ingredients.every(
                (ing) => (inventory.find((i) => i.itemId === ing.itemId)?.quantity ?? 0) >= ing.quantity
              );
              return (
                <div key={rec.id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex flex-col justify-between gap-2">
                  <div>
                    <div className="font-bold text-xl">{rec.outputQty}x {out.name}</div>
                    <div className="text-base text-slate-700">
                      Needs: {rec.ingredients.map((i) => `${i.quantity}x ${ITEMS_DB[i.itemId].name}`).join(', ')}
                    </div>
                  </div>
                  <button
                    disabled={!canCraft}
                    onClick={() => craftItem(rec.id)}
                    className="rpg-btn-primary py-1.5 text-lg"
                  >
                    Craft
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'settlement') {
    const tiers = ['Camp', 'Village', 'Town', 'City', 'Regional Capital'];
    const wood = inventory.find((i) => i.itemId === 'wood')?.quantity ?? 0;
    const stone = inventory.find((i) => i.itemId === 'stone')?.quantity ?? 0;
    const buildTypes: { type: SettlementBuilding['type']; label: string; cost: string }[] = [
      { type: 'Farm', label: 'Berry Farm', cost: '4 Wood, 2 Stone, 200G' },
      { type: 'PowerMill', label: 'Power Mill', cost: '3 Wood, 4 Stone, 280G' },
      { type: 'Market', label: 'Trading Post', cost: '5 Wood, 3 Stone, 320G' },
      { type: 'Clinic', label: 'Clinic', cost: '3 Wood, 4 Stone, 300G' },
      { type: 'Dojo', label: 'Training Dojo', cost: '4 Wood, 4 Stone, 350G' },
      { type: 'Cottage', label: 'Settler Cottage', cost: '4 Wood, 2 Stone, 150G' },
    ];
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-4xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">
              HORIZON HAVEN ({tiers[settlementLevel - 1]}) • Wood:{wood} Stone:{stone} Gold:{gold}G
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setLocation('Settlement', 'none', 19 * 16, 15 * 16);
                  setActiveModal(null);
                }}
                className="rpg-btn-primary px-3 py-1 text-base"
              >
                Visit Settlement
              </button>
              <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#ece3c8] border-2 border-[#262b3d] p-2.5 text-lg font-bold">
            <div>👥 Population: {settlementPopulation}</div>
            <div>🌾 Food: {settlementFood}</div>
            <div>⚡ Power: {settlementElectricity}</div>
            <div>🛡 Security: {settlementSecurity}</div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {buildTypes.map((bt) => (
              <button
                key={bt.type}
                onClick={() => constructBuilding(bt.type)}
                className="rpg-btn p-2.5 text-left"
              >
                <div className="font-bold text-lg">+ Build {bt.label}</div>
                <div className="text-sm text-slate-700">{bt.cost}</div>
              </button>
            ))}
          </div>

          <div className="bg-[#e4dac0] border-2 border-[#262b3d] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-pixel-title text-[10px]">NEIGHBOR TRADE &amp; DEFENSE</span>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => tradeWithNeighbor('Suncrest Port')} className="rpg-btn px-2 py-1 text-sm">
                Trade Suncrest (2 Wood→Flasks+90G)
              </button>
              <button onClick={() => tradeWithNeighbor('Ember Forge')} className="rpg-btn px-2 py-1 text-sm">
                Trade Ember (2 Stone→Crystal+110G)
              </button>
              <button onClick={defendSettlementRaid} className="rpg-btn-primary px-2.5 py-1 text-sm">
                ⚔ Repel Rival Raid
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center">
            <div className="font-pixel-title text-[10px]">CONSTRUCTED BUILDINGS ({settlementBuildings.length})</div>
            {settlementBuildings.length > 0 && (
              <button onClick={collectSettlementYields} className="rpg-btn-primary px-4 py-1 text-lg">
                Collect Production Yields
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {settlementBuildings.map((b) => (
              <div key={b.id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-2.5 flex justify-between items-center">
                <div>
                  <div className="font-bold text-lg">{b.name} (Lv.{b.level})</div>
                  <div className="text-sm text-slate-700">
                    Worker: {b.assignedEvomonUid ? CREATURE_MAP[team.find((m) => m.uid === b.assignedEvomonUid)?.speciesId ?? '001_pyrokit']?.name ?? 'Assigned' : 'None'}
                  </div>
                </div>
                <select
                  value={b.assignedEvomonUid ?? ''}
                  onChange={(e) => assignEvomonToBuilding(b.id, e.target.value || undefined)}
                  className="bg-white border-2 border-[#262b3d] px-2 py-1 text-base"
                >
                  <option value="">Unassigned</option>
                  {team.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {CREATURE_MAP[m.speciesId].name} ({CREATURE_MAP[m.speciesId].jobSkill})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'tycoon') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[88vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">TRAINER TYCOON &amp; REGIONAL ECONOMY</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          <div className="bg-amber-100 border-2 border-amber-500 p-2.5 text-lg">
            Market Condition: <strong>{market.eventBanner}</strong>
          </div>
          <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex flex-wrap gap-2 items-center">
            <input
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              className="bg-white border-2 border-[#262b3d] px-2 py-1 text-lg flex-1"
            />
            <select
              value={bizType}
              onChange={(e) => setBizType(e.target.value as typeof bizType)}
              className="bg-white border-2 border-[#262b3d] px-2 py-1 text-lg"
            >
              <option value="Shop">Evo-Orb &amp; Gear Shop</option>
              <option value="Clinic">Evomon Hospital</option>
              <option value="TrainingCenter">Training Center</option>
              <option value="FarmCo">Agri-Farm Co.</option>
              <option value="Gym">Player Gym (500G)</option>
            </select>
            <select
              value={bizRegion}
              onChange={(e) => setBizRegion(e.target.value as BiomeType)}
              className="bg-white border-2 border-[#262b3d] px-2 py-1 text-lg"
            >
              <option value="Village">Willowbrook</option>
              <option value="Coast">Suncrest Harbor</option>
              <option value="Volcano">Ember Ridge</option>
              <option value="Ruins">Astral Ruins</option>
            </select>
            <button onClick={() => openBusiness(bizType, bizName, bizRegion)} className="rpg-btn-primary px-3 py-1 text-lg">
              Expand ({bizType === 'Gym' ? '500G' : '350G'})
            </button>
          </div>
          <div className="text-base text-slate-700 bg-[#e4dac0] border border-[#262b3d] px-3 py-1.5">
            Rival Competitors: <strong>Obsidian Gear Co.</strong> (1,420G/day) • <strong>Suncrest Mart</strong> (980G/day) — Hire trainers &amp; host tournaments to outgrow rivals!
          </div>
          {businesses.length > 0 && (
            <button onClick={runBusinessCycle} className="rpg-btn-primary w-full py-2 font-pixel-title text-xs">
              SETTLE NPC CUSTOMER SALES CYCLE
            </button>
          )}
          <div className="space-y-2">
            {businesses.map((b) => (
              <div key={b.id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <div className="font-bold text-xl">{b.name} [{b.type} • {b.region}]</div>
                  <div className="text-base text-slate-700">
                    Trainers: {b.hiredTrainers} • Rev: {b.totalRevenue}G • Exp: {b.totalExpenses}G • Stock: {b.stock.map((s) => `${s.quantity}x ${ITEMS_DB[s.itemId]?.name}`).join(', ') || 'Empty'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => hireTrainer(b.id)} className="rpg-btn px-2 py-1 text-sm">
                    +Hire Trainer (180G)
                  </button>
                  <button onClick={() => organizeTournament(b.id)} className="rpg-btn-primary px-2 py-1 text-sm">
                    Host Tournament
                  </button>
                  <button onClick={() => stockBusiness(b.id, 'berry_treat', 1)} className="rpg-btn px-2 py-1 text-sm">
                    +Stock Berry
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'achievements') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">ACHIEVEMENTS &amp; RANKINGS ({playerName} ELO: {elo})</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {achievements.map((a) => (
              <div
                key={a.id}
                className={`p-3 border-2 ${a.unlocked ? 'bg-amber-100 border-amber-500' : 'bg-[#ece3c8] border-[#262b3d] opacity-70'}`}
              >
                <div className="font-bold text-xl">{a.unlocked ? '🏆 ' : '🔒 '}{a.title}</div>
                <div className="text-base text-slate-700">{a.description}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'save') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-md w-full p-5 space-y-4">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">SAVE &amp; LOAD PROGRESS</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          {['slot1', 'slot2'].map((slot) => (
            <div key={slot} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex justify-between items-center">
              <span className="font-bold text-xl uppercase">{slot}</span>
              <div className="flex gap-2">
                <button onClick={() => saveGame(slot)} className="rpg-btn-primary px-3 py-1 text-base">Save</button>
                <button onClick={() => loadGame(slot)} className="rpg-btn px-3 py-1 text-base">Load</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeModal === 'settings') {
    const updateVol = (key: 'music' | 'sfx' | 'ambience', val: number) => {
      const next = { ...vols, [key]: val };
      setVols(next);
      audioEngine.setVolumes(next.music, next.sfx, next.ambience, next.muted);
    };
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-md w-full p-5 space-y-4">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">AUDIO &amp; GAME SETTINGS</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          <div className="space-y-3 text-lg">
            <label className="block">
              Music Volume ({Math.round(vols.music * 100)}%)
              <input type="range" min={0} max={1} step={0.05} value={vols.music} onChange={(e) => updateVol('music', Number(e.target.value))} className="w-full" />
            </label>
            <label className="block">
              SFX Volume ({Math.round(vols.sfx * 100)}%)
              <input type="range" min={0} max={1} step={0.05} value={vols.sfx} onChange={(e) => updateVol('sfx', Number(e.target.value))} className="w-full" />
            </label>
            <label className="block">
              Ambience Volume ({Math.round(vols.ambience * 100)}%)
              <input type="range" min={0} max={1} step={0.05} value={vols.ambience} onChange={(e) => updateVol('ambience', Number(e.target.value))} className="w-full" />
            </label>
            <button
              onClick={() => {
                const next = { ...vols, muted: !vols.muted };
                setVols(next);
                audioEngine.setVolumes(next.music, next.sfx, next.ambience, next.muted);
              }}
              className="rpg-btn w-full py-2"
            >
              {vols.muted ? 'Unmute Audio' : 'Mute All Audio'}
            </button>

            <div className="border-t-2 border-[#c8bd9f] pt-3 space-y-2">
              <div className="font-pixel-title text-[10px]">VISUAL &amp; ACCESSIBILITY</div>
              <div className="flex items-center justify-between">
                <span>Battle Animation Speed</span>
                <button
                  onClick={() => setBattleSpeed(battleSpeed === 1 ? 2 : battleSpeed === 2 ? 3 : 1)}
                  className="rpg-btn px-3 py-1 text-base"
                >
                  {battleSpeed === 1 ? 'Normal (1x)' : battleSpeed === 2 ? 'Fast (2x)' : 'Instant'}
                </button>
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Camera Shake Effects</span>
                <input
                  type="checkbox"
                  checked={cameraShakeEnabled}
                  onChange={(e) => setVisualSettings({ cameraShakeEnabled: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Reduced Flashing</span>
                <input
                  type="checkbox"
                  checked={reducedFlashing}
                  onChange={(e) => setVisualSettings({ reducedFlashing: e.target.checked })}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'guide') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-3 max-h-[88vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">HOW TO PLAY EVOVERSE</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close [ESC]</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-lg">
            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3">
              <div className="font-pixel-title text-[10px] text-[#2563eb] mb-1">CONTROLS</div>
              <p>• <strong>Move:</strong> WASD or Arrow Keys (Hold Shift to Run)</p>
              <p>• <strong>Interact / Talk / Gather:</strong> Press <strong>E</strong>, <strong>Space</strong>, <strong>Enter</strong>, or <strong>Click</strong> nearby NPCs/doors</p>
              <p>• <strong>Menus:</strong> P (Team), I (Bag), M (World Map), Q (Quests), H (Guide)</p>
            </div>
            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3">
              <div className="font-pixel-title text-[10px] text-emerald-800 mb-1">1. STARTER &amp; BATTLES</div>
              <p>Walk into <strong>Alder’s Lab</strong> (NW teal roof) to pick Pyrokit, Aquafin, or Sproutling. Then step into the <strong>NE Tall Grass</strong> for wild encounters, weaken foes, feed Sweet Berries, and throw Evo Orbs!</p>
            </div>
            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3">
              <div className="font-pixel-title text-[10px] text-amber-800 mb-1">2. OPEN WORLD &amp; GYMS</div>
              <p>Walk off North/West/East/South roads or click <strong>Map [M]</strong> to fast-travel to Verdant Plains, Emerald Woods, Suncrest Harbor, Whispering Cavern, Ember Ridge, Frostpeak, and Astral Ruins.</p>
            </div>
            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3">
              <div className="font-pixel-title text-[10px] text-purple-900 mb-1">3. SURVIVAL, BUILD &amp; TYCOON</div>
              <p>Gather Berries/Herbs/Stone/Crystals in the world, craft items in <strong>Craft</strong>, build Horizon Haven in <strong>Build</strong> (assigning Evomon workers!), and run shops/gyms in <strong>Tycoon</strong>.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {team.length === 0 && (
              <button
                onClick={() => setActiveModal('starter')}
                className="rpg-btn-primary px-4 py-2 text-lg"
              >
                Pick Starter Now
              </button>
            )}
            <button onClick={() => setActiveModal('map')} className="rpg-btn px-4 py-2 text-lg">
              Open World Map
            </button>
            <button onClick={() => setActiveModal('quests')} className="rpg-btn px-4 py-2 text-lg">
              View Quests
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'multiplayer' || activeModal === 'leaderboard') {
    const connectWs = () => {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
        const ws = new WebSocket(`${proto}://${window.location.host}/ws/arena/${encodeURIComponent(playerName)}`);
        ws.onopen = () => {
          setWsStatus('Connected');
          ws.send(JSON.stringify({ event: 'ping' }));
        };
        ws.onmessage = (ev) => {
          const data = JSON.parse(ev.data);
          if (typeof data.online_players === 'number') setOnlineCount(data.online_players);
        };
        ws.onclose = () => setWsStatus('Disconnected');
      } catch {
        setWsStatus('Disconnected');
      }
    };

    const launchTournamentMatch = () => {
      const topRival = npcs[npcs.length - 1];
      const enemyTeam = topRival.team.map((t, idx) =>
        createEvomonInstance(t.speciesId, t.level, 'Ruins', Date.now() + idx * 53)
      );
      emitUniverseEvent({ type: 'TournamentCompleted', champion: playerName });
      startBattle({
        mode: 'Arena',
        seed: Date.now(),
        enemyName: `Championship: ${topRival.name}`,
        enemyNpcId: topRival.id,
        enemyTeam,
        activeEnemyIndex: 0,
        biome: 'Ruins',
        weather: 'Clear',
      });
    };

    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-4xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">COMPETITIVE ARENA, TOURNAMENTS &amp; MULTIPLAYER</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close [ESC]</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 space-y-2">
              <div className="font-pixel-title text-[10px] text-[#2563eb]">REGIONAL CHAMPIONSHIP ARENA</div>
              <p className="text-lg">Test your team against Aetheria’s highest-ranked autonomous trainers to raise your ELO ({elo}).</p>
              <button onClick={launchTournamentMatch} className="rpg-btn-primary px-4 py-2 text-lg w-full">
                Enter Championship Match
              </button>
            </div>

            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 space-y-2">
              <div className="font-pixel-title text-[10px] text-emerald-800">WEBSOCKET ARENA LOBBY</div>
              <div className="text-lg">Status: <strong>{wsStatus}</strong> • Online Trainers: {onlineCount}</div>
              <button onClick={connectWs} className="rpg-btn px-4 py-2 text-lg w-full">
                Connect to Live Arena Relay
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 space-y-1.5">
              <div className="font-pixel-title text-[10px] text-[#2563eb]">TEAM-BUILDING ADVISOR</div>
              {getTeamRecommendations(team).map((tip, i) => (
                <div key={i} className="text-base text-slate-800">• {tip}</div>
              ))}
            </div>

            <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 space-y-1.5">
              <div className="font-pixel-title text-[10px] text-emerald-800">BATTLE REPLAYS &amp; ANALYSIS</div>
              {battleReplays.length === 0 ? (
                <div className="text-base text-slate-600">Complete a battle to record replay analytics.</div>
              ) : (
                battleReplays.slice(0, 3).map((rep) => (
                  <div key={rep.id} className="text-base border-b border-[#c8bd9f] pb-1">
                    <strong>{rep.won ? 'WIN' : 'LOSS'}</strong> vs {rep.opponent} ({rep.turns} turns) — {rep.highlights[0]}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 space-y-2">
            <div className="font-pixel-title text-[10px]">GLOBAL LEADERBOARD</div>
            <div className="space-y-1 text-lg">
              <div className="flex justify-between font-bold border-b border-[#b5a782] pb-1">
                <span>You ({playerName})</span>
                <span>ELO {elo}</span>
              </div>
              {leaders.map((l, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>#{idx + 1} {l.username} (Badges: {l.badges_count}, Dex: {l.caught_count})</span>
                  <span>ELO {l.elo}</span>
                </div>
              ))}
              {leaders.length === 0 && (
                <div className="text-slate-600">Sign in from Title Menu to post ranked scores to the cloud leaderboard.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
