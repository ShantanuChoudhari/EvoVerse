import React, { useState } from 'react';
import { CREATURES_DB, CREATURE_MAP, STARTER_IDS } from '../data/creatures';
import { ITEMS_DB } from '../data/items';
import { TYPE_COLORS } from '../data/typesChart';
import { computeDynamicPrice } from '../engine/economyEngine';
import { generateCreatureBio, getEligibleEvolutions, getTrainingFocus } from '../engine/evolutionEngine';
import { useGameStore } from '../stores/gameStore';

export const CoreModals: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const team = useGameStore((s) => s.team);
  const storage = useGameStore((s) => s.storage);
  const seenSpecies = useGameStore((s) => s.seenSpecies);
  const caughtSpecies = useGameStore((s) => s.caughtSpecies);
  const inventory = useGameStore((s) => s.inventory);
  const gold = useGameStore((s) => s.gold);
  const region = useGameStore((s) => s.region);
  const weather = useGameStore((s) => s.weather);
  const market = useGameStore((s) => s.market);
  const chooseStarter = useGameStore((s) => s.chooseStarter);
  const swapTeamOrder = useGameStore((s) => s.swapTeamOrder);
  const useHealingItemOnMon = useGameStore((s) => s.useHealingItemOnMon);
  const useSurvivalItem = useGameStore((s) => s.useSurvivalItem);
  const triggerEvolutionSequence = useGameStore((s) => s.triggerEvolutionSequence);
  const breedMembers = useGameStore((s) => s.breedMembers);
  const buyItem = useGameStore((s) => s.buyItem);
  const sellItem = useGameStore((s) => s.sellItem);

  const [selectedMonIdx, setSelectedMonIdx] = useState(0);
  const [dexFilter, setDexFilter] = useState<'all' | 'caught'>('all');
  const [dexSearch, setDexSearch] = useState('');
  const [dexTypeFilter, setDexTypeFilter] = useState('All');
  const [breedParentA, setBreedParentA] = useState<string>('');
  const [breedParentB, setBreedParentB] = useState<string>('');

  if (!activeModal) return null;

  if (activeModal === 'starter') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-6 space-y-4">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm text-[#1f2433]">
              PROFESSOR ALDER: CHOOSE YOUR STARTER EVOMON
            </h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">
              Close
            </button>
          </div>
          <p className="text-xl text-[#374151]">
            Each partner has branching evolutions, combat strengths, and unique survival/settlement abilities!
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STARTER_IDS.map((id) => {
              const sp = CREATURE_MAP[id];
              return (
                <div key={id} className="bg-[#ece3c8] border-3 border-[#262b3d] p-4 flex flex-col justify-between gap-3">
                  <div className="flex flex-col items-center text-center">
                    <img src={`/assets/creatures/${sp.spriteKey}.png`} alt={sp.name} className="w-20 h-20" />
                    <h3 className="font-pixel-title text-xs mt-2">{sp.name}</h3>
                    <span
                      className="text-sm px-2 font-bold mt-1 border"
                      style={{
                        backgroundColor: TYPE_COLORS[sp.primaryType].bg,
                        color: TYPE_COLORS[sp.primaryType].text,
                        borderColor: TYPE_COLORS[sp.primaryType].border,
                      }}
                    >
                      {sp.primaryType}
                    </span>
                    <p className="text-lg text-[#374151] mt-2 leading-tight">{sp.description}</p>
                    <p className="text-base text-emerald-800 font-bold mt-2">
                      Skill: {sp.survivalSkill}
                    </p>
                  </div>
                  <button
                    onClick={() => chooseStarter(id)}
                    className="rpg-btn-primary font-pixel-title text-[10px] py-3"
                  >
                    CHOOSE {sp.name.toUpperCase()}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'team') {
    const mon = team[selectedMonIdx] ?? team[0];
    const sp = mon ? CREATURE_MAP[mon.speciesId] : null;
    const ownedIds = inventory.map((i) => i.itemId);
    const eligibleEvos = mon ? getEligibleEvolutions(mon, region, ownedIds) : [];

    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-4xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">EVOMON PARTY ({team.length}/6) • BOX ({storage.length})</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">
              Close [ESC]
            </button>
          </div>

          {team.length === 0 ? (
            <p className="text-xl">No Evomons yet! Visit Professor Alder inside the Research Lab.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                {team.map((m, idx) => {
                  const mSp = CREATURE_MAP[m.speciesId];
                  return (
                    <div
                      key={m.uid}
                      onClick={() => setSelectedMonIdx(idx)}
                      className={`p-2 border-2 flex items-center justify-between cursor-pointer ${
                        idx === selectedMonIdx ? 'bg-[#dbeafe] border-[#2563eb]' : 'bg-[#ece3c8] border-[#262b3d]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <img src={`/assets/creatures/${mSp.spriteKey}.png`} alt={mSp.name} className="w-12 h-12" />
                        <div>
                          <div className="font-bold text-xl">
                            {idx === 0 ? '★ ' : ''}
                            {mSp.name} <span className="text-base">Lv.{m.level}</span>
                          </div>
                          <div className="text-base text-slate-700">
                            HP {m.currentHp}/{m.maxHp} • {m.personality} • {mSp.jobSkill}
                          </div>
                        </div>
                      </div>
                      {idx > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            swapTeamOrder(0, idx);
                            setSelectedMonIdx(0);
                          }}
                          className="rpg-btn px-2 py-1 text-sm"
                        >
                          Make Lead
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {mon && sp && (
                <div className="bg-[#ece3c8] border-3 border-[#262b3d] p-4 space-y-2">
                  <div className="flex items-center gap-3">
                    <img src={`/assets/creatures/${sp.spriteKey}.png`} alt={sp.name} className="w-16 h-16" />
                    <div>
                      <h3 className="font-pixel-title text-sm">
                        {sp.name} {mon.genetics.shiny ? '✦ SHINY' : ''}
                      </h3>
                      <div className="text-lg">
                        {sp.primaryType}{sp.secondaryType ? ` / ${sp.secondaryType}` : ''} • Friendship {mon.friendship}/100
                      </div>
                      <div className="text-base text-slate-700">
                        Training Focus: {getTrainingFocus(mon)} • Survival: {sp.survivalSkill}
                      </div>
                      <div className="text-sm text-indigo-900 italic mt-1">
                        {generateCreatureBio(mon)}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-lg bg-[#f8f4e4] p-2 border border-[#b5a782]">
                    <div>ATK: {mon.attack} <span className="text-xs text-slate-500">({mon.genetics.atkIv})</span></div>
                    <div>DEF: {mon.defence} <span className="text-xs text-slate-500">({mon.genetics.defIv})</span></div>
                    <div>SPD: {mon.speed} <span className="text-xs text-slate-500">({mon.genetics.spdIv})</span></div>
                    <div>SPA: {mon.spAttack}</div>
                    <div>SPD: {mon.spDefence}</div>
                    <div>HP: {mon.maxHp}</div>
                  </div>
                  {eligibleEvos.length > 0 && (
                    <div className="bg-amber-100 border-2 border-amber-500 p-2 space-y-1">
                      <div className="font-pixel-title text-[10px] text-amber-900">EVOLUTION READY!</div>
                      {eligibleEvos.map((ev) => (
                        <button
                          key={ev.targetSpeciesId}
                          onClick={() => triggerEvolutionSequence(mon.uid, ev.targetSpeciesId)}
                          className="rpg-btn-primary px-3 py-1 text-base w-full"
                        >
                          Evolve into {CREATURE_MAP[ev.targetSpeciesId].name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeModal === 'evolution') {
    const ownedIds = inventory.map((i) => i.itemId);
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">DYNAMIC EVOLUTION &amp; BREEDING LAB</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          <div className="space-y-3">
            {team.map((mon) => {
              const sp = CREATURE_MAP[mon.speciesId];
              const ready = getEligibleEvolutions(mon, region, ownedIds);
              return (
                <div key={mon.uid} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <img src={`/assets/creatures/${sp.spriteKey}.png`} alt={sp.name} className="w-12 h-12" />
                    <div>
                      <div className="font-bold text-xl">{sp.name} Lv.{mon.level} (Friend: {mon.friendship})</div>
                      <div className="text-base text-slate-700">
                        {sp.evolutions.length === 0
                          ? 'Final evolutionary form.'
                          : sp.evolutions.map((e) => e.description).join(' | ')}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {ready.map((ev) => (
                      <button
                        key={ev.targetSpeciesId}
                        onClick={() => triggerEvolutionSequence(mon.uid, ev.targetSpeciesId)}
                        className="rpg-btn-primary px-3 py-1.5 font-bold text-base"
                      >
                        Evolve → {CREATURE_MAP[ev.targetSpeciesId].name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {team.length >= 2 && (
            <div className="bg-[#e4dac0] border-2 border-[#262b3d] p-3 space-y-2">
              <div className="font-pixel-title text-[10px]">GENETIC BREEDING CHAMBER</div>
              <p className="text-lg">Combine two party Evomons to hatch a Lv.1 offspring inheriting their IV genetics and rare mutations.</p>
              <div className="flex flex-wrap gap-2 items-center">
                <select value={breedParentA} onChange={(e) => setBreedParentA(e.target.value)} className="bg-white border-2 border-[#262b3d] px-2 py-1 text-lg">
                  <option value="">Parent A</option>
                  {team.map((m) => <option key={m.uid} value={m.uid}>{CREATURE_MAP[m.speciesId].name} Lv.{m.level}</option>)}
                </select>
                <select value={breedParentB} onChange={(e) => setBreedParentB(e.target.value)} className="bg-white border-2 border-[#262b3d] px-2 py-1 text-lg">
                  <option value="">Parent B</option>
                  {team.map((m) => <option key={m.uid} value={m.uid}>{CREATURE_MAP[m.speciesId].name} Lv.{m.level}</option>)}
                </select>
                <button
                  disabled={!breedParentA || !breedParentB || breedParentA === breedParentB}
                  onClick={() => breedMembers(breedParentA, breedParentB)}
                  className="rpg-btn-primary px-4 py-1 text-lg"
                >
                  Hatch Offspring
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeModal === 'catalogue') {
    const list = CREATURES_DB.filter((c) => {
      if (dexFilter === 'caught' && !caughtSpecies.includes(c.id)) return false;
      if (dexTypeFilter !== 'All' && c.primaryType !== dexTypeFilter && c.secondaryType !== dexTypeFilter) return false;
      if (dexSearch.trim() && !c.name.toLowerCase().includes(dexSearch.toLowerCase())) return false;
      return true;
    });
    const types = ['All', 'Fire', 'Water', 'Nature', 'Electric', 'Ice', 'Earth', 'Wind', 'Metal', 'Light', 'Shadow', 'Poison', 'Psychic', 'Dragon', 'Spirit', 'Cosmic'];
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-4xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto pixel-scroll">
          <div className="flex flex-wrap justify-between items-center gap-2 border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">
              EVODEX ({caughtSpecies.length}/30 CAUGHT • {seenSpecies.length}/30 SEEN)
            </h2>
            <div className="flex flex-wrap gap-2">
              <input
                value={dexSearch}
                onChange={(e) => setDexSearch(e.target.value)}
                placeholder="Search Evomon..."
                className="bg-white border-2 border-[#262b3d] px-2 py-0.5 text-base"
              />
              <select
                value={dexTypeFilter}
                onChange={(e) => setDexTypeFilter(e.target.value)}
                className="bg-white border-2 border-[#262b3d] px-2 py-0.5 text-base"
              >
                {types.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <button onClick={() => setDexFilter('all')} className="rpg-btn px-2 py-1 text-base">All (30)</button>
              <button onClick={() => setDexFilter('caught')} className="rpg-btn px-2 py-1 text-base">Caught</button>
              <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {list.map((sp) => {
              const caught = caughtSpecies.includes(sp.id);
              const seen = seenSpecies.includes(sp.id) || caught;
              return (
                <div key={sp.id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex gap-3 items-start">
                  <img
                    src={`/assets/creatures/${sp.spriteKey}.png`}
                    alt={sp.name}
                    className={`w-14 h-14 shrink-0 ${seen ? '' : 'brightness-0 opacity-60'}`}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-lg">
                      #{sp.dexNumber.toString().padStart(3, '0')} {seen ? sp.name : '???'} {caught ? '★' : ''}
                    </div>
                    <div className="text-sm font-bold text-slate-700">
                      {sp.primaryType}{sp.secondaryType ? `/${sp.secondaryType}` : ''} • {sp.rarity}
                    </div>
                    <div className="text-sm text-slate-600 leading-tight mt-1">
                      {seen ? sp.description : 'Undiscovered species — explore matching habitats to catalog.'}
                    </div>
                    <div className="text-xs text-emerald-800 mt-1">
                      Habitats: {sp.habitats.join(', ')}
                      {sp.evolutions.length > 0 && ` • Evolves → ${sp.evolutions.map((e) => CREATURE_MAP[e.targetSpeciesId]?.name).join(', ')}`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'inventory') {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">TRAINER BAG • {gold}G</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close [ESC]</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {inventory.map((slot) => {
              const item = ITEMS_DB[slot.itemId];
              if (!item) return null;
              return (
                <div key={slot.itemId} className="bg-[#ece3c8] border-2 border-[#262b3d] p-3 flex justify-between items-center gap-2">
                  <div>
                    <div className="font-bold text-xl">{item.name} x{slot.quantity}</div>
                    <div className="text-base text-slate-700">{item.description}</div>
                  </div>
                  <div className="flex flex-col gap-1">
                    {(item.healHp || item.cureStatus) && team[0] && (
                      <button
                        onClick={() => useHealingItemOnMon(item.id, team[0].uid)}
                        className="rpg-btn-primary px-2 py-1 text-sm"
                      >
                        Use Lead
                      </button>
                    )}
                    {(item.hungerRestore || item.thirstRestore || item.warmthRestore) && (
                      <button
                        onClick={() => useSurvivalItem(item.id)}
                        className="rpg-btn px-2 py-1 text-sm"
                      >
                        Consume
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'shop') {
    const shopStock = ['evo_orb', 'great_orb', 'ultra_orb', 'potion', 'super_potion', 'panacea_herb', 'berry_treat', 'trail_ration', 'spring_flask'];
    return (
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div className="rpg-box max-w-3xl w-full p-5 space-y-4 max-h-[88vh] overflow-y-auto pixel-scroll">
          <div className="flex justify-between items-center border-b-2 border-[#c8bd9f] pb-2">
            <h2 className="font-pixel-title text-sm">SUPPLY MART • {gold}G</h2>
            <button onClick={() => setActiveModal(null)} className="rpg-btn px-3 py-1 text-base">Close</button>
          </div>
          <div className="bg-amber-100 border-2 border-amber-500 px-3 py-1.5 text-lg">
            Dynamic Economy: {market.eventBanner} (Weather: {weather})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {shopStock.map((id) => {
              const item = ITEMS_DB[id];
              const buyP = computeDynamicPrice(id, market, weather, false);
              const owned = inventory.find((s) => s.itemId === id)?.quantity ?? 0;
              return (
                <div key={id} className="bg-[#ece3c8] border-2 border-[#262b3d] p-2.5 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-xl">{item.name} (Bag: {owned})</div>
                    <div className="text-base text-slate-700">{buyP}G each</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => buyItem(id, 1)} className="rpg-btn-primary px-2.5 py-1 text-base">Buy</button>
                    {owned > 0 && (
                      <button onClick={() => sellItem(id, 1)} className="rpg-btn px-2.5 py-1 text-base">Sell</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
