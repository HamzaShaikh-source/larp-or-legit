import { useCallback, useState } from 'react';
import { useShift } from './lib/useShift';
import { sound } from './lib/sound';
import { Lobby } from './components/Lobby';
import { Shift } from './components/Shift';
import { Results } from './components/Results';
import { HowTo } from './components/HowTo';
import { DeskCurtain } from './components/DeskCurtain';

export default function App() {
  const game = useShift();
  const [howto, setHowto] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());

  const toggleSound = useCallback(() => {
    const next = !sound.isMuted();
    sound.setMuted(next);
    setMuted(next);
    if (!next) sound.click();
  }, []);
  const openHowTo = useCallback(() => setHowto(true), []);
  const closeHowTo = useCallback(() => setHowto(false), []);

  return (
    <>
      <div className="paper-grain" aria-hidden="true" />
      <DeskCurtain />
      {game.state.screen === 'lobby' && (
        <Lobby game={game} onHowTo={openHowTo} muted={muted} onToggleSound={toggleSound} />
      )}
      {game.state.screen === 'shift' && <Shift game={game} muted={muted} onToggleSound={toggleSound} />}
      {game.state.screen === 'results' && <Results game={game} onHowTo={openHowTo} />}
      {howto && <HowTo onClose={closeHowTo} />}
    </>
  );
}
