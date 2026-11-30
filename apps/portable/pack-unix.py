# SPDX-License-Identifier: Apache-2.0
"""Pack one Linux executable from Windows build staging."""

import pathlib
import sys
import tarfile


def pack(source: pathlib.Path, output: pathlib.Path, executable: str) -> None:
    file = source / executable
    with tarfile.open(output, "w:gz", format=tarfile.USTAR_FORMAT) as archive:
        info = archive.gettarinfo(str(file), executable)
        if not info.isreg():
            raise ValueError("Linux portable executable must be a regular file")
        info.mode = 0o755
        info.uid = info.gid = 0
        info.uname = info.gname = ""
        with file.open("rb") as data:
            archive.addfile(info, data)


if __name__ == "__main__":
    pack(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3])
