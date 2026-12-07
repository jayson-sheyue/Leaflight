"""Encode actual UI screenshots as GIF; no synthetic UI or captions are drawn."""
from PIL import Image
from pathlib import Path
import json, sys
spec=json.loads(Path(sys.argv[1]).read_text())
for clip in spec['clips']:
    frames=[]
    for f in clip['frames']:
        im=Image.open(f['path']).convert('RGB')
        width=clip['width'];height=round(im.height*width/im.width)
        frames.append(im.resize((width,height),Image.Resampling.LANCZOS))
    # One palette per clip keeps static paper grain from flickering between frames.
    thumbnails=[im.resize((240,round(im.height*240/im.width))) for im in frames]
    h=max(im.height for im in thumbnails);atlas=Image.new('RGB',(240*len(thumbnails),h))
    for i,im in enumerate(thumbnails):atlas.paste(im,(i*240,0))
    palette=atlas.quantize(colors=256,method=Image.Quantize.MEDIANCUT)
    encoded=[im.quantize(palette=palette,dither=Image.Dither.NONE) for im in frames]
    out=Path(clip['output']);out.parent.mkdir(parents=True,exist_ok=True)
    encoded[0].save(out,save_all=True,append_images=encoded[1:],duration=[f['duration'] for f in clip['frames']],loop=0,optimize=True,disposal=1)
    print(str(out),out.stat().st_size,'bytes',len(encoded),'frames')

# Lossless WebP preserves the screenshot's pixels while reducing transfer size.
from PIL import ImageChops
for filename in spec['stills']:
    p=Path(filename);im=Image.open(p).convert('RGB');out=p.with_suffix('.webp')
    im.save(out,format='WEBP',lossless=True,method=6)
    assert ImageChops.difference(im,Image.open(out).convert('RGB')).getbbox() is None
    p.unlink()
