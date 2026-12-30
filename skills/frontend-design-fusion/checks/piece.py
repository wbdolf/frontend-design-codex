"""A disposable optical framing test. Does not use any existing scene or external assets."""
from pathlib import Path
import sys,json
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'kit'))
import studio as st

target = Path(sys.argv[sys.argv.index('--') + 1])
if target.exists():
    raise FileExistsError("Choose a new directory.")
st.begin(12)
clay = st.surface("Unfired", "99482a", rough=.34, coat=.16)
st.grain(clay, .002, strength=.16, height=.000036)
linen = st.surface("Cloth", "d9d2c6", rough=.8)
st.block("Table", (0, 0, -.02), (3, 3, .04), linen)
pot = st.revolve("Test piece", [(0,0),(.058,0),(.061,.004),(.072,.081),(.072,.083),(.07,.085),(.065,.085),(.064,.082),(.056,.015),(0,.015)], clay)
st.sky("ede6df", .32)
st.area("Window", (-.31,-.26,.37), (0,0,.02), 5.7,"fff7ef",(.26,.43))
st.area("Kicker", (.37,.11,.26), (0,0,.05), 2.4,"fff8de",(.1,.31))
points = {"rim":(0,0,.085), "heel":(0,-.056,0), "left":(-.072,0,.081),"right":(.072,0,.081)}
st.camera((.08,-.49,.236), (0,0,.048), 235)
assert not st.footprint([pot], (240,240))['inside']
try:
    st.shoot(target / "reject.png", (240,240), anchors=points, protect=points)
except ValueError as e:
    if "Reframe" not in str(e):
        raise
    print("EXPECTED: outside", e)
else:
    raise AssertionError("A crop was accepted")
st.camera((.08,-.49,.236), (-.032,0,.048), 70)
shape=st.footprint([pot],(640,480),protect=True)
assert shape['bounds'][3] > st.project(st.b.context.scene, (0,0,0))[1]
print('SUBJECT',shape['bounds'],shape['vertices'])
st.shoot(target / "piece.png", (640,480), anchors=points, protect=points)
study={'title':'陶器　／　口沿和足底','shots':[{'title':'轮廓与取景','src':'piece.png','camera':'piece.shot.json',
    'hull':shape['hull'],'windows':[{'size':[1280,810],'text':[[.03,.19,.24,.52]]},
    {'size':[390,800],'text':[[.04,.75,.9,.22]]}]}]}
(target/'frames.json').write_text(json.dumps(study,ensure_ascii=False),encoding='utf8')
