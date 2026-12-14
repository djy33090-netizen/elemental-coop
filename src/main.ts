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

// 홈 화면 앱(PWA): 배포본에서만 오프라인 캐시를 켠다. 다른 페이지 안에 끼워져 있으면 건너뛴다.
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.self === window.top) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* 캐시 없이도 게임은 동작 */ });
  });
}
