// 자동 검사 실행기: vite로 TypeScript 모듈을 불러와 Node에서 돌린다. 하나라도 실패하면 종료 코드 1.
// npm test
import { createServer } from 'vite';

// 빙결 얼음 무늬처럼 캔버스를 쓰는 코드가 Node에서도 돌도록 아주 작은 대용품
if (typeof globalThis.document === 'undefined') {
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
}

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
let failed = false;
try {
  const seeds = Number(process.env.SEEDS ?? 200);
  const { runPassabilityTest } = await server.ssrLoadModule('/src/test/passability.ts');
  const t0 = Date.now();
  const r = runPassabilityTest(seeds);
  console.log(`[지형] 15개 짝 × 시드 ${seeds}개 = 던전 ${r.checked}개 검사 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  if (r.fails.length) {
    failed = true;
    console.log(`  ✗ 막힌 던전 ${r.fails.length}개`);
    for (const f of r.fails.slice(0, 30)) console.log('   ', f);
  } else console.log('  ✓ 모든 짝이 보스방·모든 보물방까지 갈 수 있다');

  const { runReactionTest } = await server.ssrLoadModule('/src/test/reactionsTest.ts').catch(() => ({}));
  if (runReactionTest) {
    const rr = runReactionTest();
    console.log(`[반응] ${rr.checked}개 경우 검사`);
    if (rr.fails.length) { failed = true; for (const f of rr.fails) console.log('   ✗', f); }
    else console.log('  ✓ 모든 짝·순서에서 반응이 터진다');
  }
  // 🎬 모든 장면 × 15쌍: 빈 줄·채워지지 않은 이름·조사 괄호·띄어쓰기·괄호 짝
  const { auditScenes } = await server.ssrLoadModule('/src/story/Director.ts');
  const { CHARACTERS } = await server.ssrLoadModule('/src/content/characters/index.ts');
  const ids = CHARACTERS.map((c) => c.id), pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = 0; j < ids.length; j++) if (i !== j) pairs.push([ids[i], ids[j]]);
  const iss = auditScenes(pairs);
  console.log(`[대사] 모든 장면 × 짝 ${pairs.length}가지 (순서 포함) 검사`);
  if (iss.length) { failed = true; for (const f of iss.slice(0, 40)) console.log('   ✗', f); console.log(`   … 모두 ${iss.length}개`); }
  else console.log('  ✓ 빠진 대사·채워지지 않은 이름·조사 괄호·띄어쓰기 문제 없음');
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await server.close();
}
process.exit(failed ? 1 : 0);
