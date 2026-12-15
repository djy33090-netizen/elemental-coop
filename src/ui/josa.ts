/**
 * 한국어 조사: 이름 끝 글자에 받침이 있는지 보고 고른다.
 * josa('빙냥', '이/가') → '빙냥이', josa('불멍', '이/가') → '불멍이', josa('곰돌', '은/는') → '곰돌은'
 * '으로/로'는 받침 ㄹ이면 '로'.
 */
export function josa(word: string, pair: '이/가' | '은/는' | '을/를' | '과/와' | '으로/로' | '아/야'): string {
  const ch = word.charCodeAt(word.length - 1);
  // 한글이 아니면 (숫자·영문) 괄호 표기
  const [withB, without] = pair.split('/');
  if (!(ch >= 0xac00 && ch <= 0xd7a3)) return `${word}${withB}(${without})`;
  const jong = (ch - 0xac00) % 28;
  if (pair === '으로/로') return word + (jong === 0 || jong === 8 ? without : withB);
  return word + (jong ? withB : without);
}
