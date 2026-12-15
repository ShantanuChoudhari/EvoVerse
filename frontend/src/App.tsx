import React from 'react';
import { BattleArenaModal } from './components/BattleArenaModal';
import { CoreModals } from './components/CoreModals';
import { EvolutionSequenceModal } from './components/EvolutionSequenceModal';
import { GameHUD } from './components/GameHUD';
import { CharacterCreator, TitleScreen } from './components/TitleAndCreator';
import { WorldSystemsModals } from './components/WorldSystemsModals';
import { PhaserCanvas } from './game/PhaserCanvas';
import { useGameStore } from './stores/gameStore';

export function App() {
  const screen = useGameStore((s) => s.screen);

  if (screen === 'title') {
    return <TitleScreen />;
  }

  if (screen === 'creator') {
    return <CharacterCreator />;
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#10141f]">
      <PhaserCanvas />
      <GameHUD />
      <CoreModals />
      <WorldSystemsModals />
      <BattleArenaModal />
      <EvolutionSequenceModal />
    </div>
  );
}

export default App;
