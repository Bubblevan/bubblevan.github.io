"""Build a reviewed, credential-free release archive from an explicit file allowlist."""
from pathlib import Path
import argparse
import hashlib
import io
import json
import tarfile


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--release-id',required=True)
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[3]
    files=[]
    for directory in ['scripts/reading_service','scripts/intelligence','scripts/pkb']:
        files.extend(p for p in (root/directory).rglob('*.py')
                     if '__pycache__' not in p.parts and not p.name.startswith('test') and 'fixtures' not in p.parts)
    files+=list((root/'scripts/reading_service/web').glob('*'))+list((root/'schemas/intelligence').glob('*.json'))
    files += [root/p for p in ['assets/css/components.css','assets/css/reading.css','requirements-reading.txt','data/reading_catalog.json','data/intelligence/topics.yaml']]
    files=sorted(set(p for p in files if p.is_file()))
    manifest={'release_id':args.release_id,'files':{str(p.relative_to(root)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
    args.out.parent.mkdir(parents=True,exist_ok=True)
    with tarfile.open(args.out,'w:gz') as archive:
        for p in files:archive.add(p,arcname=p.relative_to(root))
        data=json.dumps(manifest,sort_keys=True,indent=2).encode()
        info=tarfile.TarInfo('release.json');info.size=len(data);archive.addfile(info,io.BytesIO(data))
    print(json.dumps({'release_id':args.release_id,'files':len(files),'archive_sha256':hashlib.sha256(args.out.read_bytes()).hexdigest()}))


if __name__=='__main__':main()
