"""Run as administrator on the target, after extracting a reviewed release archive.

Does not change Caddy. The separate enable-route command is run after local health tests.
"""
from pathlib import Path
import os
import pwd
import subprocess
import sys

release=Path(sys.argv[1]).resolve()
if not str(release).startswith('/opt/bubblevan-reading/releases/'):
    raise SystemExit('release must be inside reading releases')
base=Path('/opt/bubblevan-reading')
data=Path('/var/lib/bubblevan-reading')
account='bubblevan-reading'
try: pwd.getpwnam(account)
except KeyError:
    subprocess.run(['useradd','--system','--home-dir',str(data),'--shell','/usr/sbin/nologin',account],check=True)
data.mkdir(parents=True,exist_ok=True)
os.chown(data,pwd.getpwnam(account).pw_uid,pwd.getpwnam(account).pw_gid)
os.chmod(data,0o700)
Path('/etc/bubblevan-reading').mkdir(mode=0o700,exist_ok=True)
venv=base/'venv'
if not venv.exists(): subprocess.run(['python3','-m','venv',str(venv)],check=True)
subprocess.run([str(venv/'bin/python'),'-m','pip','install','-r',str(release/'requirements-reading.txt')],check=True,stdout=subprocess.DEVNULL)
current=base/'current'
temp=base/'next'
if temp.is_symlink(): temp.unlink()
temp.symlink_to(release,target_is_directory=True)
temp.replace(current)
common=f'''[Unit]
After=network-online.target
Wants=network-online.target
[Service]
User={account}
Group={account}
WorkingDirectory={current}
Environment=PYTHONUNBUFFERED=1
Environment=PYTHONDONTWRITEBYTECODE=1
EnvironmentFile=/etc/bubblevan-reading/service.env
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths={data}
UMask=0077
Slice=bubblevan-reading.slice
CPUQuota=50%
Restart=on-failure
RestartSec=5
'''
units=Path('/etc/systemd/system')
(units/'bubblevan-reading.slice').write_text('[Unit]\nDescription=Bubblevan reading resource boundary\n[Slice]\nMemoryMax=576M\nCPUQuota=75%\n')
(units/'bubblevan-reading-api.service').write_text(common+f'''MemoryMax=128M
ExecStart={venv}/bin/python -m uvicorn scripts.reading_service.app:make_app --factory --host 127.0.0.1 --port 8787 --workers 1 --no-access-log --proxy-headers --forwarded-allow-ips 127.0.0.1
[Install]
WantedBy=multi-user.target
''')
(units/'bubblevan-reading-worker.service').write_text(common+f'''MemoryMax=192M
ExecStart={venv}/bin/python -m scripts.reading_service.cli worker --root {data}
[Install]
WantedBy=multi-user.target
''')
(units/'bubblevan-reading-collect.service').write_text(f'''[Unit]
Description=Enqueue reading collection
[Service]
Type=oneshot
User={account}
WorkingDirectory={current}
UMask=0077
ExecStart={venv}/bin/python -m scripts.reading_service.cli collect --root {data}
''')
(units/'bubblevan-reading-collect.timer').write_text('''[Unit]
Description=Check selected RSS sources every two hours
[Timer]
OnBootSec=3min
OnUnitActiveSec=2h
RandomizedDelaySec=180
Persistent=true
[Install]
WantedBy=timers.target
''')
backup=base/'backup.sh'
backup.write_text(f'''#!/bin/sh
set -eu
systemctl stop bubblevan-reading-worker.service
trap 'systemctl start bubblevan-reading-worker.service' EXIT
runuser -u {account} -- {venv}/bin/python -m scripts.reading_service.cli backup --root {data} --out /var/backups/bubblevan-reading
find /var/backups/bubblevan-reading -maxdepth 1 -name 'reading-*.tar.gz' -mtime +14 -delete
''')
os.chmod(backup,0o700)
backupdir=Path('/var/backups/bubblevan-reading')
backupdir.mkdir(mode=0o700,exist_ok=True)
os.chown(backupdir,pwd.getpwnam(account).pw_uid,pwd.getpwnam(account).pw_gid)
(units/'bubblevan-reading-backup.service').write_text(f'''[Unit]
Description=Consistent reading backup
[Service]
Type=oneshot
WorkingDirectory={current}
ExecStart={backup}
''')
(units/'bubblevan-reading-backup.timer').write_text('''[Unit]
Description=Daily private reading backup
[Timer]
OnCalendar=*-*-* 04:15:00 Asia/Shanghai
Persistent=true
[Install]
WantedBy=timers.target
''')
subprocess.run(['systemctl','daemon-reload'],check=True)
print('provisioned; environment and route activation are separate')
