"""Carry the already-verified desktop environment into isolated offline queue fixtures."""
import json
import os
from pathlib import Path
import sys


def setup(resources, site):
    from backend import runtime_entry
    root = Path(resources).resolve()
    site = Path(site).resolve()
    sys.path.insert(0, str(site))
    sys.path.insert(0, str(root))
    info = runtime_entry.info()
    runtime_entry.CONTEXT = dict(site=str(site), mode='builtin', generation=site.name, path='',
                                 version=info['version'], arch=info['arch'])
    os.environ.update(PIXFLOW_FIXTURE_SITE=str(site), PIXFLOW_FIXTURE_RESOURCES=str(root))


def server_args(stub=''):
    if not os.environ.get('PIXFLOW_FIXTURE_SITE'):
        return [sys.executable, '-B', *(['-c', stub] if stub else ['server.py']), '--desktop']
    from backend import runtime_entry
    if not stub:
        return runtime_entry.child_args('server')
    # Partial-export coverage replaces Finder's reveal, just as in source mode.
    prefix = ("import sys;sys.path[:0]=sys.argv[1:3];del sys.argv[1:3];"
              "import json;from backend import runtime_entry;"
              "runtime_entry.CONTEXT=json.loads(sys.argv.pop(1))\n")
    return [sys.executable, *runtime_entry.FLAGS, '-c', prefix + stub,
            os.environ['PIXFLOW_FIXTURE_RESOURCES'], os.environ['PIXFLOW_FIXTURE_SITE'],
            json.dumps(runtime_entry.CONTEXT), '--desktop']
