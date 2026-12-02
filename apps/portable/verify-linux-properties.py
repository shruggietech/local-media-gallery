# SPDX-License-Identifier: Apache-2.0
"""Read visible AT-SPI labels from the isolated Nautilus Properties dialog."""

import json
import sys
import time

import gi

gi.require_version("Atspi", "2.0")
from gi.repository import Atspi, GLib


def children(node):
    for index in range(node.get_child_count()):
        child = node.get_child_at_index(index)
        if child is not None:
            yield child


def showing_text(node):
    if node.get_state_set().contains(Atspi.StateType.SHOWING):
        name = " ".join((node.get_name() or "").split())
        if name:
            yield name
    for child in children(node):
        yield from showing_text(child)


def observe(pid, executable):
    deadline = time.monotonic() + 12
    while time.monotonic() < deadline:
        try:
            for application in children(Atspi.get_desktop(0)):
                if application.get_process_id() != pid:
                    continue
                for window in children(application):
                    if window.get_name() != "Properties":
                        continue
                    labels = list(dict.fromkeys(showing_text(window)))
                    if executable in labels and any("Permissions" in label for label in labels):
                        return labels
        except GLib.Error:
            # GTK can replace accessible objects while the dialog appears.
            pass
        time.sleep(0.125)
    raise SystemExit("Could not read the named executable and permissions in Nautilus Properties")


if __name__ == "__main__":
    Atspi.init()
    print(json.dumps(observe(int(sys.argv[1]), sys.argv[2])))
