"""Make or verify one local author input. No model/session launch or network."""
from pathlib import Path
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
import argparse,hashlib,json
ROOT=Path(__file__).resolve().parents[1]
def contents(brief,root=ROOT):
    brief=Path(brief)
    if brief.is_symlink() or not brief.is_file() or brief.suffix.lower()!='.md':
        raise ValueError('one regular Markdown brief required')
    data=brief.read_bytes()
    if not data.decode('utf-8').strip():raise ValueError('empty brief')
    root=Path(root).resolve(strict=True)
    members={'brief.md':data}
    for path in [root/'SKILL.md',root/'cases/index.md',*sorted((root/'references').iterdir())]:
        if path.name.startswith('.') or path.name=='__pycache__':continue
        if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(root):
            raise ValueError('unexpected path inside skill')
        if path.suffix not in {'.py','.js','.cjs','.md'} and path.name!='budget-example.json':
            raise ValueError('unexpected input file')
        members['frontend-design-fusion/'+path.relative_to(root).as_posix()]=path.read_bytes()
    return members
def digest(buf):return hashlib.sha256(buf).hexdigest()
def run(brief,archive,create=False,root=ROOT):
    files=contents(brief,root)
    archive=Path(archive)
    if create:
        with ZipFile(archive,'x') as z:
            for name,data in files.items():
                member=ZipInfo(name)
                member.create_system=3
                member.external_attr=0o100644<<16
                z.writestr(member,data,compress_type=ZIP_DEFLATED)
    with ZipFile(archive) as z:
        if z.comment or z.namelist()!=list(files):raise ValueError('unexpected input inventory')
        for name,expected in files.items():
            info=z.getinfo(name)
            if info.comment or info.extra or info.file_size!=len(expected) or info.external_attr!=0o100644<<16 or z.read(name)!=expected:
                raise ValueError('input mismatch')
    return {'files':len(files),'brief_sha256':digest(files['brief.md']),'archive_sha256':digest(archive.read_bytes())}
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=['create','verify'])
    parser.add_argument('brief',type=Path)
    parser.add_argument('archive',type=Path)
    args=parser.parse_args()
    print(json.dumps(run(args.brief,args.archive,args.mode=='create')))
