"""Expire staging report video copies. Dry-run unless explicitly passed --apply."""
import argparse
import errno
import json
import os
from pathlib import Path
import re
import stat
import sys
import time

FIVE_DAYS = 5 * 24 * 60 * 60
SCAN_DIR = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}')
OPEN_DIR = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW


def latest(st):
    return max(st.st_mtime, getattr(st, 'st_birthtime', 0))


def sweep(root, now, apply=False):
    if root.resolve(strict=True) != root:
        raise ValueError('Refusing redirected media root')
    result = dict(copies=0, eligible=0, deleted=0, eligible_bytes=0, errors=0)
    cutoff = now - FIVE_DAYS
    root_fd = os.open(root, OPEN_DIR)
    try:
        for name in os.listdir(root_fd):
            if not SCAN_DIR.fullmatch(name):
                continue
            try:
                fd = os.open(name, OPEN_DIR, dir_fd=root_fd)
                try:
                    info = os.stat('video.mp4', dir_fd=fd, follow_symlinks=False)
                    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                        continue
                    result['copies'] += 1
                    if max(latest(info), latest(os.fstat(fd))) > cutoff:
                        continue
                    result['eligible'] += 1
                    result['eligible_bytes'] += info.st_size
                    if apply:
                        os.unlink('video.mp4', dir_fd=fd)
                        result['deleted'] += 1
                finally:
                    os.close(fd)
            except OSError as exc:
                if exc.errno not in (errno.ENOENT, errno.ENOTDIR, errno.ELOOP):
                    result['errors'] += 1
    finally:
        os.close(root_fd)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    checkout = Path.home() / 'skys-prepost-staging'
    if Path(__file__).resolve() != checkout / 'scripts/staging_video_retention.py':
        parser.error('This command may only run from the designated staging checkout')
    result = sweep(checkout / 'server/tmp', time.time(), args.apply)
    print(json.dumps(result))
    return int(result['errors'] != 0)


if __name__ == '__main__':
    sys.exit(main())
