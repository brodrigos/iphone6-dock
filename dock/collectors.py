"""Read CPU, GPU, memory, disk and network metrics on the PC."""

from __future__ import annotations

import glob
import os
import subprocess
import time
from collections import deque
from pathlib import Path

import psutil

HISTORY_LEN = 60
DMI_DUMP = Path("/var/lib/iphone6-dock/dmi.bin")

_NVIDIA_QUERY = (
    "name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,power.limit"
)

_DISK_FSTYPES = {
    "ext2", "ext3", "ext4", "btrfs", "xfs", "vfat", "exfat", "ntfs", "ntfs3",
    "fuseblk", "cifs", "smb3", "nfs", "nfs4", "f2fs", "udf", "iso9660",
}
_NET_FSTYPES = {"cifs", "smb3", "nfs", "nfs4"}
_SKIP_MOUNTS = (
    "/boot", "/snap", "/var/lib/docker", "/var/lib/containers", "/tmp",
    "/run/user", "/dev", "/proc", "/sys",
)
_DISK_ORDER = {"usb": 0, "disk": 1, "net": 2}

_ram_cache: dict = {"mtime": None, "slots": None}


def _cpu_temp() -> float | None:
    try:
        sensors = psutil.sensors_temperatures()
    except (AttributeError, OSError):
        return None
    if not sensors:
        return None
    preferred = ("coretemp", "k10temp", "zenpower", "cpu_thermal", "cpu-thermal", "acpitz")
    chips = [sensors[name] for name in preferred if name in sensors] or list(sensors.values())
    values = []
    for entries in chips:
        for entry in entries:
            if entry.current is not None and entry.current > 0:
                values.append(float(entry.current))
    return round(max(values), 1) if values else None


def _rapl_source() -> tuple[str, str, str] | None:
    """Energy (uJ) and max-range files of the first CPU package (Intel RAPL)."""
    for folder in sorted(glob.glob("/sys/class/powercap/intel-rapl:*")):
        if os.path.basename(folder).count(":") > 1:
            continue
        try:
            with open(os.path.join(folder, "name"), encoding="utf-8") as fh:
                name = fh.read().strip()
        except OSError:
            continue
        if name.startswith("package"):
            return (
                os.path.join(folder, "energy_uj"),
                os.path.join(folder, "max_energy_range_uj"),
                folder,
            )
    return None


def rapl_watts(prev_uj, prev_t, cur_uj, cur_t, max_uj):
    """Average CPU package power in watts from two RAPL energy readings."""
    if prev_uj is None or prev_t is None or cur_uj is None or cur_t is None:
        return None
    dt = cur_t - prev_t
    if dt <= 0:
        return None
    delta = cur_uj - prev_uj
    if delta < 0:
        if not max_uj:
            return None
        delta += max_uj
    return round(delta / 1e6 / dt, 1)


def _read_int(path: str) -> int | None:
    try:
        with open(path, encoding="utf-8") as fh:
            return int(fh.read().strip())
    except (OSError, ValueError):
        return None


def _gpu_info(name_cache: dict) -> dict | None:
    try:
        out = subprocess.run(
            [
                "nvidia-smi",
                f"--query-gpu={_NVIDIA_QUERY}",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=1.5,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    line = (out.stdout or "").strip().splitlines()
    if out.returncode != 0 or not line:
        return None
    parts = [p.strip() for p in line[0].split(",")]
    if len(parts) < 7:
        return None

    def num(text):
        try:
            return round(float(text), 1)
        except ValueError:
            return None

    used = num(parts[2])
    total = num(parts[3])
    return {
        "name": parts[0],
        "util": num(parts[1]),
        "mem_used_mb": used,
        "mem_total_mb": total,
        "mem_percent": round(used / total * 100, 1) if used is not None and total else None,
        "temp": num(parts[4]),
        "power": num(parts[5]),
        "power_limit": num(parts[6]),
    }


def _parse_dmidecode_memory(text: str) -> list[dict]:
    """Parse `dmidecode -t memory` text into one entry per RAM slot."""
    blocks = []
    cur = None
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith("Handle "):
            if cur:
                blocks.append(cur)
            cur = None
            continue
        if line == "Memory Device":
            if cur:
                blocks.append(cur)
            cur = {}
            continue
        if cur is not None and ":" in line:
            key, val = line.split(":", 1)
            cur[key.strip()] = val.strip()
    if cur:
        blocks.append(cur)

    slots = []
    for block in blocks:
        size = block.get("Size", "")
        used = bool(size) and "No Module" not in size and "Unknown" not in size
        size_gb = None
        if used:
            parts = size.split()
            try:
                num = float(parts[0])
            except (ValueError, IndexError):
                num = None
            if num is not None:
                unit = parts[1].lower() if len(parts) > 1 else "mb"
                if unit.startswith("kb"):
                    size_gb = num / 1024 / 1024
                elif unit.startswith("mb"):
                    size_gb = num / 1024
                elif unit.startswith("tb"):
                    size_gb = num * 1024
                else:
                    size_gb = num
                size_gb = round(size_gb, 1) if size_gb < 10 else round(size_gb)
        slots.append(
            {
                "label": block.get("Locator", ""),
                "type": block.get("Type", ""),
                "speed": block.get("Speed", ""),
                "used": used,
                "size_gb": size_gb,
            }
        )
    return slots


def _ram_slots() -> list[dict] | None:
    """RAM slot map from a world-readable SMBIOS dump written at boot."""
    try:
        mtime = DMI_DUMP.stat().st_mtime
    except OSError:
        return None
    if _ram_cache["mtime"] == mtime and _ram_cache["slots"] is not None:
        return _ram_cache["slots"]
    try:
        out = subprocess.run(
            ["dmidecode", "--from-dump", str(DMI_DUMP), "-t", "memory"],
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    text = out.stdout or ""
    if out.returncode != 0 or "Memory Device" not in text:
        return None
    slots = _parse_dmidecode_memory(text)
    if not slots:
        return None
    _ram_cache["mtime"] = mtime
    _ram_cache["slots"] = slots
    return slots


def _is_usb_device(device: str) -> bool:
    name = os.path.basename(device or "")
    if not name:
        return False
    base = name.rstrip("0123456789")
    if base.endswith("p"):
        base = base.rstrip("p")
    for cand in (base, name):
        path = f"/sys/block/{cand}"
        if not os.path.isdir(path):
            continue
        try:
            with open(path + "/removable", encoding="utf-8") as fh:
                if fh.read().strip() == "1":
                    return True
        except OSError:
            pass
        try:
            with open(path + "/device/transport", encoding="utf-8") as fh:
                if fh.read().strip() == "usb":
                    return True
        except OSError:
            pass
    return False


def _disk_label(device: str) -> str | None:
    try:
        for link in glob.glob("/dev/disk/by-label/*"):
            if os.path.realpath(link) == os.path.realpath(device):
                return os.path.basename(link)
    except OSError:
        pass
    return None


def _disks() -> list[dict]:
    """Local disks, USB drives (auto when mounted) and network shares."""
    try:
        parts = psutil.disk_partitions(all=True)
    except OSError:
        parts = []
    result = []
    seen = set()
    for part in parts:
        mp = part.mountpoint
        if mp in seen:
            continue
        fstype = (part.fstype or "").lower()
        if fstype not in _DISK_FSTYPES:
            continue
        if mp.startswith(_SKIP_MOUNTS):
            continue
        device = part.device or ""
        if fstype not in _NET_FSTYPES and device and not device.startswith("/dev/"):
            continue
        if fstype in _NET_FSTYPES:
            kind = "net"
        elif mp.startswith(("/run/media", "/media")) or _is_usb_device(device):
            kind = "usb"
        else:
            kind = "disk"
        try:
            usage = psutil.disk_usage(mp)
        except OSError:
            continue
        if usage.total <= 0:
            continue
        seen.add(mp)
        if kind == "net":
            name = os.path.basename(mp) or os.path.basename(device.rstrip("/"))
        elif kind == "usb":
            name = _disk_label(device) or os.path.basename(mp)
        else:
            name = "ROOT" if mp == "/" else os.path.basename(mp).upper()
        result.append(
            {
                "name": name,
                "mount": mp,
                "kind": kind,
                "source": device,
                "total_gb": round(usage.total / 1e9, 1),
                "used_gb": round(usage.used / 1e9, 1),
                "percent": round(usage.percent, 1),
            }
        )
    result.sort(key=lambda d: (_DISK_ORDER.get(d["kind"], 9), d["mount"]))
    return result[:14]


class Collector:
    """Keeps short history so a new screen shows graphs right away."""

    def __init__(self):
        self.history: dict[str, deque] = {
            "cpu": deque(maxlen=HISTORY_LEN),
            "ram": deque(maxlen=HISTORY_LEN),
            "gpu": deque(maxlen=HISTORY_LEN),
            "temp": deque(maxlen=HISTORY_LEN),
            "down": deque(maxlen=HISTORY_LEN),
            "up": deque(maxlen=HISTORY_LEN),
        }
        self._last_net = psutil.net_io_counters()
        self._last_net_time = time.monotonic()
        self._rapl = _rapl_source()
        self._rapl_max = _read_int(self._rapl[1]) if self._rapl else None
        self._rapl_energy = _read_int(self._rapl[0]) if self._rapl else None
        self._rapl_time = time.monotonic()
        self._gpu_cache: dict = {}
        # First call primes psutil counters.
        psutil.cpu_percent(interval=None, percpu=True)
        self._cpu_freq_warned = False

    def sample(self) -> dict:
        now = time.monotonic()
        per_cpu = psutil.cpu_percent(interval=None, percpu=True)
        cpu_total = round(sum(per_cpu) / len(per_cpu), 1) if per_cpu else 0.0

        ram = psutil.virtual_memory()
        swap = psutil.swap_memory()

        freq_mhz = None
        try:
            freq = psutil.cpu_freq()
            if freq and freq.current:
                freq_mhz = round(freq.current, 0)
        except (AttributeError, OSError):
            freq_mhz = None

        temp = _cpu_temp()
        gpu = _gpu_info(self._gpu_cache)
        cpu_power = None
        cur_energy = _read_int(self._rapl[0]) if self._rapl else None
        if cur_energy is not None:
            cpu_power = rapl_watts(self._rapl_energy, self._rapl_time, cur_energy, now, self._rapl_max)
        self._rapl_energy = cur_energy
        self._rapl_time = now

        net = psutil.net_io_counters()
        dt = max(now - self._last_net_time, 0.001)
        down_bps = max(0.0, (net.bytes_recv - self._last_net.bytes_recv) / dt)
        up_bps = max(0.0, (net.bytes_sent - self._last_net.bytes_sent) / dt)
        self._last_net = net
        self._last_net_time = now

        try:
            load = [round(x, 2) for x in psutil.getloadavg()]
        except (AttributeError, OSError):
            load = None

        uptime = max(0, int(time.time() - psutil.boot_time()))

        self.history["cpu"].append(cpu_total)
        self.history["ram"].append(round(ram.percent, 1))
        self.history["gpu"].append(gpu["util"] if gpu and gpu["util"] is not None else 0.0)
        self.history["temp"].append(temp if temp is not None else 0.0)
        self.history["down"].append(round(down_bps / 1e6, 3))
        self.history["up"].append(round(up_bps / 1e6, 3))

        slots = _ram_slots() or []
        slot_total = sum(s["size_gb"] for s in slots if s.get("used") and s.get("size_gb"))
        total_gib = slot_total if slot_total > 0 else ram.total / (1024 ** 3)

        return {
            "cpu": {
                "percent": cpu_total,
                "per_core": [round(v, 1) for v in per_cpu],
                "cores": len(per_cpu),
                "temp": temp,
                "power": cpu_power,
                "freq_mhz": freq_mhz,
                "load": load,
            },
            "ram": {
                "percent": round(ram.percent, 1),
                "used_gb": round(ram.used / (1024 ** 3), 1),
                "total_gb": round(total_gib, 1),
                "swap_percent": round(swap.percent, 1),
                "slots": slots,
            },
            "gpu": gpu,
            "disks": _disks(),
            "net": {
                "down_mbps": round(down_bps / 1e6, 2),
                "up_mbps": round(up_bps / 1e6, 2),
            },
            "uptime": uptime,
            "processes": len(psutil.pids()),
        }

    def history_snapshot(self) -> dict:
        return {key: list(values) for key, values in self.history.items()}
