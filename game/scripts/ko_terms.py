"""Korean term normaliser: Warhammer proper nouns follow the Total War: WARHAMMER I-II Korean
localisation (transliteration), as the user decided on 2026-12-09.

    python3 scripts/ko_terms.py FILE...      # rewrite files in place, print what changed
    from ko_terms import normalize           # used by the build scripts for generated text

Only Korean text is matched, so code identifiers are never touched. Context-dependent words
(요새 = fortress vs. dwarf hold, 혼돈 = chaos alignment vs. the Chaos powers) are listed with
the exact phrases that mean the proper noun; everything else is left alone on purpose.
"""
import re
import sys
from pathlib import Path

PARTICLES = [("으로", "로"), ("은", "는"), ("이", "가"), ("을", "를"), ("과", "와"), ("이다", "다"), ("이었", "였"), ("이라", "라"), ("이나", "나")]


def batchim(ch: str) -> bool:
    o = ord(ch) - 0xAC00
    return 0 <= o < 11172 and o % 28 != 0


def swap(src: str, dst: str):
    """Replace a word whose last syllable changes from/to having a final consonant, fixing the particle after it."""
    stems = "으로|로|이었|였|이다|다|이라|라|이나|나"          # may be followed by more syllables (으로는, 이었다)
    single = "은|는|이|가|을|를|과|와"                       # whole particles: next char must not be Hangul
    pat = re.compile(re.escape(src) + rf"(?:({stems})|({single})(?![가-힣]))?")
    want = batchim(dst[-1])

    def fix(m):
        p = m.group(1) or m.group(2) or ""
        for hard, soft in PARTICLES:
            if p in (hard, soft):
                p = hard if want else soft
                break
        return dst + p
    return pat, fix


RULES = [
    # Karak Eight Peaks: TWW1 "카라크 여덟 봉우리" (user chose it over 팔봉산)
    swap("팔봉산", "카라크 여덟 봉우리"),
    # Queek's epithet "Headtaker"
    swap("머리 사냥꾼", "헤드테이커"),
    swap("마녀사냥꾼", "위치 헌터"),
    (re.compile(r"울쑤안"), "울수안"),
    (re.compile(r"섀도 워리어"), "쉐도우 워리어"),
    (re.compile(r"섀도 워커"), "쉐도우 워커"),
    (re.compile(r"블랙오크"), "블랙 오크"),
    (re.compile(r"아이언브레이커"), "아이언 브레이커"),
    (re.compile(r"미노타우르(?!스)"), "미노타우르스"),
    (re.compile(r"노르트란트|노르틀란트"), "노르틀란드"),
    (re.compile(r"회색 예언자"), "그레이 시어"),
    (re.compile(r"마슬란의 후예"), "마슬란의 자손"),
    (re.compile(r"드워프 대왕"), "드워프 하이킹"),
    (re.compile(r"하이 킹"), "하이킹"),
    (re.compile(r"하얀 탑"), "백색탑"),
    (re.compile(r"바다 수비대"), "시 가드"),
    (re.compile(r"해군 수비대 표식"), "시 가드 표식"),
    (re.compile(r"드워프 병사\(쇠뇌병\)"), "드워프 병사(쿼렐러)"),
    (re.compile(r"카오스 전사"), "카오스 워리어"),
    (re.compile(r'"title": "은빛 투구"'), '"title": "실버 헬름"'),
    # Thane: 테인 (데인 was a wrong transliteration)
    (re.compile(r"데인(?=이 된다|의 이름|\")"), "테인"),
    # the Chaos powers (not the law/chaos alignment axis, which stays 혼돈)
    (re.compile(r"혼돈이 세상을 삼켰다"), "카오스가 세상을 삼켰다"),
    (re.compile(r"Chaos\|혼돈"), "Chaos|카오스"),
    (re.compile(r"혼돈 (마법|학파|주문)"), r"카오스 \1"),
    (re.compile(r"드워프 요새(?!화)"), "드워프 홀드"),
    (re.compile(r"산채"), "홀드"),
]


# Applied once to the existing data (2026-12-09): phrases where 요새 means a dwarf hold. Not part of
# normalize(), because the same words can mean a human fortress in new text.
ONE_OFF = [
    (re.compile(r"(다른|작은|가난한|이름난|슬레이어|같은|산맥 아래) 요새(?!화)"), r"\1 홀드"),
    (re.compile(r"요새의 관문"), "홀드의 관문"),
    (re.compile(r"산맥 아래 홀드 도시"), "산맥 아래 홀드"),
]


def normalize(text: str, one_off: bool = False) -> str:
    for pat, rep in RULES + (ONE_OFF if one_off else []):
        text = pat.sub(rep, text)
    return text


def main(paths):
    one_off = "--one-off" in paths
    for p in map(Path, [x for x in paths if x != "--one-off"]):
        old = p.read_text(encoding="utf-8")
        new = normalize(old, one_off)
        if new != old:
            p.write_text(new, encoding="utf-8")
            changed = sum(1 for a, b in zip(old.splitlines(), new.splitlines()) if a != b)
            print(f"{p}: {changed}줄 바뀜")


if __name__ == "__main__":
    main(sys.argv[1:])
