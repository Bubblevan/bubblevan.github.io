"""Add only /reading paths inside the existing domain block, retaining all other routes."""
from pathlib import Path
from datetime import datetime,timezone
import subprocess
import sys

domain=sys.argv[1]
path=Path('/etc/caddy/stablepay-mvp.caddy')
original=path.read_text()
marker='# Bubblevan reading managed route'
if marker in original:
    print('reading route already present'); raise SystemExit(0)
anchor=domain+' {'
if original.count(anchor)!=1:
    raise SystemExit('expected exactly one existing domain block')
route='''
    # Bubblevan reading managed route
    handle /reading {
        redir /reading/ 308
    }
    handle /reading/* {
        request_body {
            max_size 16KB
        }
        reverse_proxy 127.0.0.1:8787
    }
'''
backup=path.with_name('stablepay-mvp.caddy.reading-backup-'+datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S'))
backup.write_text(original)
path.write_text(original.replace(anchor,anchor+'\n'+route))
try:
    subprocess.run(['caddy','validate','--config','/etc/caddy/Caddyfile'],check=True,capture_output=True)
    subprocess.run(['systemctl','reload','caddy'],check=True)
except BaseException:
    path.write_text(original)
    raise
print('reading route enabled; prior configuration backed up')
