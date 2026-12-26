"""Install the daily public evidence scan under the signed-in macOS user."""
from pathlib import Path
import os
import plistlib
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
label = 'app.moonshot.lung'
domain = f'gui/{os.getuid()}'
path = Path.home() / 'Library/LaunchAgents' / (label + '.plist')
program = [shutil.which('node'), '--env-file=.local/hosted.env', 'tools/lung/scan.mjs']
if not program[0] or not (root / '.local/hosted.env').is_file():
    raise SystemExit('The local Moonshot worker must be configured first.')
if path.exists():
    if plistlib.loads(path.read_bytes()).get('WorkingDirectory') != str(root):
        raise SystemExit('Existing scan belongs to another checkout.')
    subprocess.run(['/bin/launchctl', 'bootout', domain + '/' + label], check=False)
    path.unlink()
if '--remove' in sys.argv:
    subprocess.run([*program, '--disable'], cwd=root, check=True)
    sys.exit()
path.parent.mkdir(parents=True, exist_ok=True)
(root / '.local/lung').mkdir(parents=True, exist_ok=True)
config = dict(Label=label, WorkingDirectory=str(root), ProgramArguments=[*program,'--scheduled'],
    RunAtLoad=True, StartCalendarInterval=dict(Hour=8, Minute=15),
    StandardErrorPath=str(root / '.local/lung/scan-error.log'),
    StandardOutPath=str(root / '.local/lung/scan.log'))
path.write_bytes(plistlib.dumps(config))
subprocess.run(['/bin/launchctl', 'bootstrap', domain, str(path)],check=True)
