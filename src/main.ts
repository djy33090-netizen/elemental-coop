import './style.css';
import { Game } from './core/Game';

// ?test=lava 로 그래픽 테스트 방을 연다 (본 게임과 분리, 따로 불러옴)
const params = new URLSearchParams(location.search);
const test = params.get('test');
if (test) {
  const q = params.get('q');
  const t = params.get('t');
  import('./test/TestRoom').then((m) =>
    m.runTestRoom(document.getElementById('app')!, test === 'ice' || test === 'forest' ? test : 'lava', q === 'low' || q === 'mid' ? q : 'high', t ? Number(t) : null),
  );
} else {
  new Game(document.getElementById('app')!);
}
