"""Apply OWC public reputation story edits after the integrated campaign is built."""
# (event id, award, the people who tell the story)
DEEDS = {
    'u05': (12, '술집에서 빠져나온 손님들이 항구로 돌아가 그날 누가 문을 지켰는지 이야기했다.'),
    'u08': (10, '심리를 지켜본 상인들이 모험단의 증언을 조합 회의에서 다시 읽었다.'),
    'u15': (14, '구출된 하인들이 수비대 앞에서 제 이름과 구조자의 이름을 차례로 밝혔다.'),
    'u16': (10, '하인들이 받은 품삯이 부두 게시판에 붙었다. 지급 명부 맨 아래에 모험단의 인장이 있었다.'),
    'u22': (12, '양쪽 초소가 모험단의 봉쇄 신호를 받았다고 항만에 보고했다.'),
    'u23': (24, '물을 길으러 나온 주민들 앞에서 수문장이 봉쇄를 지켜 낸 이들의 이름을 불렀다.'),
    'u24': (10, '보상금을 받은 집들이 항구 회관에 모험단 이름을 새긴 등불을 걸었다.'),
    'k01': (10, '홀에 도착한 수레꾼들이 문 앞에 남아 있던 모험단의 이름을 건배사에 넣었다.'),
    'k12': (12, '구조된 광부가 홀에서 누가 들것의 다른 쪽을 들었는지 말했다.'),
    'k16': (10, '정찰대장이 원정대 앞에서 모험단에게 지도를 받아 펼쳤다.'),
    'k21': (12, '행렬 끝에서 건너온 가족들이 문지기와 모험단에게 첫 잔을 돌렸다.'),
    'k22': (15, '수비대의 방패에 그날 함께 버틴 이들의 표식이 하나씩 찍혔다.'),
    'e05': (10, '두 신전의 부상자 명단에 같은 구조자의 이름이 올랐다.'),
    'e13': (18, '궁정 경비가 백작을 구해 낸 이들의 이름을 성문에 알렸다.'),
    'e16': (14, '다리를 건넌 수레꾼들이 다음 장터에서 교량을 지킨 모험단 이야기를 꺼냈다.'),
    'e21': (10, '봉화지기들이 이튿날 점호에서 누가 불을 되살렸는지 증언했다.'),
    'e22': (12, '피난민들이 성문 안에서 자기들을 기다려 준 사람들의 이름을 물었다.'),
    'e23': (12, '돌파구에서 돌아온 병사들이 연대기를 쓰는 서기 앞에 줄을 섰다.'),
}
def apply(events):
    by = {e['id']: e for e in events}
    for eid,(points,news) in DEEDS.items():
        e=by[eid]
        choices=[e['choices'][0]]
        if eid=='e13': choices.append(e['choices'][2])
        for choice in choices:
            result=choice['ok']
            if 'fight' in result['fx']: result=result['fx']['fight']['win']
            result['fx']['rep']=[{'elf':points},{'dwarf':points},{'human':points}]['uke'.index(eid[0])]
            result['fx']['publicDeed']=True
            if news not in result['text']: result['text']+=' '+news
    for eid in ('u12','u16'):
        c=by[eid]['choices'][1]
        c.update(label='아리안의 전표를 봉하고, 가문의 공개 보증을 받는다.',align='E',stance='patron')
        c['ok']['text']='전표는 아리안의 금고로 돌아갔다. 이튿날 항구에서 가문의 문장이 찍힌 추천장이 낭독됐다. 짐꾼의 이름은 한 번도 나오지 않았다.'
        c['ok']['fx'].update(rep={'elf':10},publicDeed=True)
        c['ok']['fx'].pop('gold',None)
    e=by['k23']
    if '은제 측량추' not in e['text']:
        e['text']+=' 회수품 가운데 은제 측량추가 있다. 엘프 사절은 만든 이의 서명을, 홀의 측량사는 대대로 써 온 수리 자국을 짚었다. 양쪽 모두 인수증을 들고 기다렸다.'
    for side,label,body in [
        ('elf','측량추를 만든 가문의 상속인에게 넘긴다.','엘프 사절이 부두 회의에서 모험단의 이름으로 반환을 선포했다. 홀의 측량사는 빈 연장함을 닫았다.'),
        ('dwarf','마지막까지 측량추를 쓴 홀의 측량조에 돌려준다.','홀의 서기가 인수증을 낭독했다. 엘프 사절은 빈손으로 돌아간 까닭을 항구의 동족에게 알렸다.')]:
        if not any(c.get('stance')==side for c in e['choices']):
            other='elf' if side=='dwarf' else 'dwarf'
            e['choices'].append(dict(label=label,align='L',stance=side,ok=dict(text=body,fx=dict(rep={side:10,other:-5},publicDeed=True,flag='measure-'+side))))
    hearing=by['u08']
    if '압류된 화물' not in hearing['text']:
        hearing['text']+=' 심리장 밖에는 압류된 화물 수레가 서 있다. 항구 관리에게는 개봉 검사 영장이 있고, 드워프 상단에게는 봉인을 뜯지 않는다는 통행장이 있다. 둘 다 이 항구에서 발급한 것이다.'
    for side,label,why,align in [
        ('elf','부두에서 수레를 열고 검사 내역을 모두에게 읽어 준다.','항구의 짐꾼들이 검사대 앞으로 모였다. 관리가 공개 장부에 모험단의 이름을 올리는 동안 드워프 상단주는 잘려 나간 통행장 봉인을 챙겼다.','L'),
        ('dwarf','상단의 통행장을 내보이고 봉인한 채 수레를 통과시킨다.','상단주는 고향 홀로 보내는 납품서에 보증인의 이름을 적었다. 부두 사람들은 자기들 앞에서 검사를 면한 수레를 오래 지켜봤다.','LG')]:
        if not any(c.get('stance')==side for c in hearing['choices']):
            other='elf' if side=='dwarf' else 'dwarf'
            hearing['choices'].append(dict(label=label,align=align,stance=side,ok=dict(text=why,fx=dict(publicDeed=True,rep={side:8,other:-4},flag='harbour-writ-'+side))))
    by['u16']['choices'][1]['label']='후원 장부에서 아리안의 이름을 빼고 구호 선단의 보증을 맡는다.'
    by['u16']['choices'][1]['ok']['text']='아리안의 서명이 든 장은 따로 봉했다. 부두에 모인 하인들은 가문의 문장 아래 자기 품삯을 보증한 모험단의 이름을 읽었다.'
