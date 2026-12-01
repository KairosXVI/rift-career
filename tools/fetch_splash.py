"""Descarga el splash art (ilustración) de cada campeón desde Riot Data Dragon y lo guarda en WebP reducido."""
import io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
champs = json.load(open(os.path.join(ROOT, 'data/champions.json')))['champions']
out = os.path.join(ROOT, 'assets/splash')
os.makedirs(out, exist_ok=True)

def one(cid):
    path = os.path.join(out, cid + '.webp')
    if os.path.exists(path):
        return cid, 'ok'
    url = f'https://ddragon.leagueoflegends.com/cdn/img/champion/splash/{cid}_0.jpg'
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'rift-career-fan-game/1.0'}), timeout=40).read()
        im = Image.open(io.BytesIO(raw)).convert('RGB')
        im.thumbnail((960, 960), Image.LANCZOS)
        im.save(path, 'WEBP', quality=60, method=6)
        return cid, 'ok'
    except Exception as e:
        return cid, str(e)

with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(one, champs))
bad = [r for r in res if r[1] != 'ok']
print('total', len(res), 'fallos', bad)
