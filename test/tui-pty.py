"""Linux integration smoke test: genuine PTY, no external dependencies."""
import os, pty, subprocess, select, time, termios, fcntl, struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def session(args, steps, exit_key=b'q'):
    master, slave = pty.openpty()
    fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack('HHHH', 30, 100, 0, 0))
    original = termios.tcgetattr(slave)
    process = subprocess.Popen(['node','bin/afr.js',*args], cwd=ROOT, stdin=slave, stdout=slave, stderr=slave,
                               env={**os.environ,'TERM':'xterm-256color','NO_COLOR':'1'})
    def wait_for(marker):
        data = b''
        deadline = time.monotonic()+5
        while time.monotonic()<deadline:
            if select.select([master],[],[],0.1)[0]:
                data += os.read(master,65536)
                if marker in data: return data
            if process.poll() is not None: break
        raise AssertionError(f'Missing {marker!r}; tail={data[-500:]!r}')
    try:
        wait_for(b'AFR / FLIGHT RECORDER')
        for key, marker in steps:
            os.write(master,key)
            wait_for(marker)
        os.write(master,exit_key)
        wait_for(b'\x1b[?1049l')
        assert process.wait(timeout=5)==0
        assert termios.tcgetattr(slave)==original, 'Terminal attributes not restored'
    finally:
        if process.poll() is None:
            process.kill(); process.wait()
        os.close(master); os.close(slave)

if __name__=='__main__':
    session(['tui','examples/swarm/incident.jsonl'],[(b'2',b'[FINDINGS]'),(b'\r',b'Evidence 1/4'),(b'n',b'Evidence 2/4'),(b'b',b'[FINDINGS]'),(b'1',b'[TIMELINE]'),(b'f',b'errors only')])
    print('PASS: PTY finding navigation, evidence cycling, filter, quit and terminal restoration')
    session(['tui-regression','examples/swarm/recovery.jsonl','examples/swarm/incident.jsonl','examples/regression/swarm-policy.json'],[(b'5',b'[POLICY]'),(b'\r',b'Evidence 1/1')],b'\x03')
    print('PASS: PTY policy evidence, Ctrl-C and terminal restoration')
