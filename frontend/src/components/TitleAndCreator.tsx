import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../engine/audioSynth';
import { GameState, useGameStore } from '../stores/gameStore';
import { CreatureSprite } from './SpriteFrame';

const AVATARS: { key: GameState['avatarKey']; label: string; color: string }[] = [
  { key: 'player_azure', label: 'Azure Ranger', color: '#3b82d6' },
  { key: 'player_crimson', label: 'Crimson Ace', color: '#d04448' },
  { key: 'player_emerald', label: 'Emerald Scout', color: '#36a25c' },
  { key: 'player_amber', label: 'Amber Pioneer', color: '#de8630' },
];

/**
 * Animated pixel-art landscape canvas for the Title Screen
 * featuring scrolling pixel clouds, shimmering ocean waves, and oak trees.
 */
const TitlePixelBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    const render = () => {
      t += 0.02;
      const w = 240;
      const h = 135;
      // Sky bands
      ctx.fillStyle = '#1b3b6f';
      ctx.fillRect(0, 0, w, 45);
      ctx.fillStyle = '#2d62a3';
      ctx.fillRect(0, 45, w, 30);
      ctx.fillStyle = '#5390d9';
      ctx.fillRect(0, 75, w, 20);

      // Scrolling pixel clouds
      ctx.fillStyle = '#e0f2fe';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 72 + t * 14) % (w + 48)) - 32;
        const cy = 14 + (i % 2) * 18;
        ctx.fillRect(Math.floor(cx), cy, 26, 8);
        ctx.fillRect(Math.floor(cx) + 4, cy - 4, 16, 4);
      }

      // Rolling distant hills & grass
      ctx.fillStyle = '#2d6a4f';
      ctx.fillRect(0, 88, w, 18);
      ctx.fillStyle = '#40916c';
      ctx.fillRect(0, 96, w, 14);

      // Animated shimmering water at bottom
      ctx.fillStyle = '#2b70c9';
      ctx.fillRect(0, 110, w, 25);
      ctx.fillStyle = '#90e0ef';
      for (let y = 114; y < 132; y += 6) {
        for (let x = 0; x < w; x += 24) {
          const shift = Math.sin(t * 2 + y) * 6;
          ctx.fillRect(Math.floor((x + shift + w) % w), y, 8, 1);
        }
      }

      // Pixel pine/oak silhouettes on hill
      for (let x = 10; x < w; x += 38) {
        ctx.fillStyle = '#1b4332';
        ctx.fillRect(x, 82, 10, 10);
        ctx.fillRect(x + 2, 76, 6, 6);
        ctx.fillStyle = '#582f0e';
        ctx.fillRect(x + 4, 92, 2, 5);
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={135}
      className="absolute inset-0 w-full h-full object-cover opacity-80"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export const TitleScreen: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const loadGame = useGameStore((s) => s.loadGame);
  const setAuth = useGameStore((s) => s.setAuth);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const [panel, setPanel] = useState<'none' | 'auth' | 'credits' | 'settings'>('none');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [vols, setVols] = useState(() => audioEngine.getVolumes());

  const handleAuth = async (mode: 'login' | 'register') => {
    setAuthMsg('');
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMsg(data.detail || 'Authentication failed');
        return;
      }
      setAuth(data.access_token, username);
      setAuthMsg(`Signed in as ${username}!`);
      setPanel('none');
    } catch {
      setAuthMsg('Backend offline — Guest local play works 100%!');
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#101c33] overflow-hidden p-4">
      <TitlePixelBackdrop />

      <div className="relative z-10 max-w-2xl w-full flex flex-col items-center text-center gap-5">
        {/* Animated Starter & Guardian Evomon Showcase */}
        <div className="flex items-end gap-4">
          <CreatureSprite spriteKey="001_pyrokit" pose="idle" size={64} />
          <CreatureSprite spriteKey="007_sproutling" pose="idle" size={64} />
          <CreatureSprite spriteKey="030_aetherion" pose="attack" size={84} />
          <CreatureSprite spriteKey="004_aquafin" pose="idle" size={64} />
        </div>

        <div className="rpg-box px-6 py-4 w-full">
          <p className="font-pixel-title text-[10px] text-[#265ea6] tracking-widest mb-2">
            AUTONOMOUS OPEN-WORLD MONSTER RPG
          </p>
          <h1 className="font-pixel-title text-2xl sm:text-4xl text-[#1f2433] tracking-tight mb-2">
            EVOVERSE
          </h1>
          <p className="font-pixel-body text-2xl text-[#4a5168]">
            The Living Universe — Explore • Battle • Evolve • Survive • Build • Trade
          </p>
        </div>

        {/* Classic 5-Option Main Menu */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 w-full">
          <button
            onClick={() => {
              audioEngine.playMusic('title');
              audioEngine.playSfx('select');
              setScreen('creator');
            }}
            className="rpg-btn-primary font-pixel-title text-[10px] py-3.5 col-span-2 sm:col-span-1"
          >
            NEW ADVENTURE
          </button>
          <button
            onClick={async () => {
              audioEngine.playSfx('select');
              const ok = await loadGame('slot1');
              if (!ok) setScreen('creator');
            }}
            className="rpg-btn font-pixel-title text-[10px] py-3.5"
          >
            CONTINUE
          </button>
          <button
            onClick={async () => {
              audioEngine.playSfx('select');
              const ok = await loadGame('slot1');
              if (!ok) setScreen('creator');
              else setActiveModal('multiplayer');
            }}
            className="rpg-btn font-pixel-title text-[10px] py-3.5"
          >
            MULTIPLAYER
          </button>
          <button
            onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')}
            className="rpg-btn font-pixel-title text-[10px] py-3.5"
          >
            SETTINGS
          </button>
          <button
            onClick={() => setPanel(panel === 'credits' ? 'none' : 'credits')}
            className="rpg-btn font-pixel-title text-[10px] py-3.5"
          >
            CREDITS
          </button>
        </div>

        <button
          onClick={() => setPanel(panel === 'auth' ? 'none' : 'auth')}
          className="rpg-box-dark px-4 py-1 text-base text-amber-300 hover:text-white cursor-pointer"
        >
          Account Sign-In / Register (Optional — Guest Play Ready)
        </button>

        {panel === 'auth' && (
          <div className="rpg-box-dark p-4 w-full max-w-md text-left space-y-2.5">
            <div className="font-pixel-title text-[10px] text-amber-300">TRAINER CLOUD ACCOUNT</div>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Trainer Username"
              className="w-full px-3 py-1.5 bg-[#10141f] border-2 border-[#4d5878] text-lg"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3 py-1.5 bg-[#10141f] border-2 border-[#4d5878] text-lg"
            />
            {authMsg && <div className="text-amber-200 text-lg">{authMsg}</div>}
            <div className="flex gap-2">
              <button onClick={() => handleAuth('login')} className="rpg-btn-primary px-4 py-1 text-lg">Sign In</button>
              <button onClick={() => handleAuth('register')} className="rpg-btn px-4 py-1 text-lg">Register</button>
            </div>
          </div>
        )}

        {panel === 'settings' && (
          <div className="rpg-box-dark p-4 w-full max-w-md text-left space-y-2 text-lg">
            <div className="font-pixel-title text-[10px] text-amber-300">AUDIO CONTROLS</div>
            <label className="block">
              Music ({Math.round(vols.music * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={vols.music}
                onChange={(e) => {
                  const next = { ...vols, music: Number(e.target.value) };
                  setVols(next);
                  audioEngine.setVolumes(next.music, next.sfx, next.ambience, next.muted);
                }}
                className="w-full"
              />
            </label>
            <label className="block">
              SFX ({Math.round(vols.sfx * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={vols.sfx}
                onChange={(e) => {
                  const next = { ...vols, sfx: Number(e.target.value) };
                  setVols(next);
                  audioEngine.setVolumes(next.music, next.sfx, next.ambience, next.muted);
                }}
                className="w-full"
              />
            </label>
          </div>
        )}

        {panel === 'credits' && (
          <div className="rpg-box-dark p-4 w-full max-w-md text-left space-y-1.5 text-lg">
            <div className="font-pixel-title text-[10px] text-amber-300">EVOVERSE CREDITS</div>
            <p>Engine: Phaser 3 + React + TypeScript + FastAPI</p>
            <p>Art &amp; Sprites: 100% Original Procedural Pixel-Art Pipeline</p>
            <p>Audio: Original Web Audio Chiptune Synthesizer</p>
          </div>
        )}
      </div>
    </div>
  );
};

export const CharacterCreator: React.FC = () => {
  const startNewAdventure = useGameStore((s) => s.startNewAdventure);
  const setScreen = useGameStore((s) => s.setScreen);
  const [name, setName] = useState('Alex');
  const [avatar, setAvatar] = useState<GameState['avatarKey']>('player_azure');

  return (
    <div className="w-full h-full flex items-center justify-center bg-[#152236] p-4">
      <div className="rpg-box max-w-xl w-full p-6 space-y-5">
        <div className="flex items-center justify-between border-b-2 border-[#c8bd9f] pb-3">
          <h2 className="font-pixel-title text-base text-[#1f2433]">TRAINER REGISTRATION</h2>
          <button
            onClick={() => setScreen('title')}
            className="rpg-btn px-3 py-1 font-pixel-title text-[10px]"
          >
            BACK
          </button>
        </div>

        <div className="space-y-2">
          <label className="block font-pixel-title text-[10px] text-[#4a5168]">
            CHOOSE YOUR NAME
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={16}
            className="w-full px-3 py-2 bg-white border-3 border-[#262b3d] text-2xl font-bold text-[#1f2433]"
            placeholder="Trainer Name"
          />
        </div>

        <div className="space-y-2">
          <label className="block font-pixel-title text-[10px] text-[#4a5168]">
            SELECT TRAINER STYLE
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {AVATARS.map((av) => {
              const selected = avatar === av.key;
              return (
                <button
                  key={av.key}
                  onClick={() => {
                    audioEngine.playSfx('blip');
                    setAvatar(av.key);
                  }}
                  className={`p-3 border-3 flex flex-col items-center gap-2 cursor-pointer ${
                    selected
                      ? 'bg-[#e6f0ff] border-[#2563eb]'
                      : 'bg-[#eee5cd] border-[#262b3d]'
                  }`}
                >
                  <div
                    className="w-12 h-12 overflow-hidden flex items-center justify-center"
                    style={{
                      backgroundImage: `url(/assets/sprites/${av.key}.png)`,
                      backgroundSize: '600% 600%',
                      backgroundPosition: '0% 0%',
                    }}
                  />
                  <span className="text-lg font-bold text-[#1f2433]">{av.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-[#e8dfc3] border-2 border-[#b5a782] p-3 text-xl text-[#2d3448]">
          You will awaken in <strong>Willowbrook Village</strong>. Visit Professor Alder’s Research
          Lab to choose between <strong>Pyrokit</strong> (Fire), <strong>Aquafin</strong> (Water),
          or <strong>Sproutling</strong> (Nature).
        </div>

        <button
          onClick={() => {
            audioEngine.playSfx('select');
            startNewAdventure(name, avatar);
          }}
          className="w-full rpg-btn-primary font-pixel-title text-xs py-4"
        >
          BEGIN JOURNEY IN WILLOWBROOK
        </button>
      </div>
    </div>
  );
};
