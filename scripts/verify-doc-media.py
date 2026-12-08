"""Validate localized README media, real-capture provenance, GIFs and local links."""
from pathlib import Path
from PIL import Image
import hashlib,json,re
root=Path(__file__).resolve().parent.parent
manifests=[json.loads((root/'docs/assets/current'/f'{p}-capture.json').read_text()) for p in ['desktop','android','notebook']]
records={r['file']:r for m in manifests for r in m['captures']}
assert len(records)==63
for m in manifests:
    assert m['syntheticData'] is True and m['modelCalls']==0
for file,r in records.items():
    p=root/file
    assert hashlib.sha256(p.read_bytes()).hexdigest()==r['sha256'],file
    with Image.open(p) as im:
        assert im.width>=600 and im.height>=400,file
        if p.suffix=='.gif':assert im.n_frames>=3 and p.stat().st_size<3*1024*1024,file
    if p.suffix=='.webp':assert r['htmlLanguage']==('zh-CN' if r['uiLanguage']=='zh' else r['uiLanguage']),file
for name,locale in [('README.md','en'),('README.ja.md','ja'),('README.zh-CN.md','zh')]:
    text=(root/name).read_text();refs=re.findall(r'<img\b[^>]*src="([^"]+)"',text)
    assert len(refs)==21 and sum(ref.endswith('.gif') for ref in refs)==3,name
    for ref in refs:
        assert ref.startswith(f'docs/assets/current/{locale}/'),(name,ref)
        assert records[ref]['uiLanguage']==locale,(name,ref)
    assert 'docs/user-guide.' in text,name
for locale in ['en','ja','zh']:
    for name in ['notebook-highlight.webp','notebook-collections.webp','notebook-android.webp','notebook-pdf.webp','notebook-tour.gif']:
        r=records[f'docs/assets/current/{locale}/{name}']
        assert r['productVersion']==('0.3.0-preview.13' if name=='notebook-android.webp' else '0.14.0')
files=[root/name for name in ['README.md','README.ja.md','README.zh-CN.md','android-reader/README.md','docs/user-guide.en.md','docs/user-guide.ja.md','docs/user-guide.zh-CN.md','docs/visual-assets.md']]
for p in files:
    text=p.read_text();targets=re.findall(r'(?:!?\[[^\]]*\])\(([^\s)]+)\)',text)+re.findall(r'<img\b[^>]*src="([^"]+)"',text)
    for target in targets:
        if target.startswith(('http://','https://','#','mailto:')):continue
        path=(p.parent/target.split('#',1)[0]).resolve()
        assert path.is_relative_to(root) and path.exists(),(p.name,target)
print('PASS: 54 localized WebP images + 9 real-UI GIFs; README locale, capture hashes, dimensions, GIF frames/size and local links verified.')
