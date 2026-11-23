"""Prepare pinned, checksum-verified upstream Kokoro assets; never commit binaries."""
from pathlib import Path
import hashlib, tarfile, urllib.request, shutil
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'android/.voice-downloads'
CACHE.mkdir(parents=True, exist_ok=True)

def fetch(name, url, digest):
    target = CACHE / name
    if not target.exists() or hashlib.file_digest(target.open('rb'), 'sha256').hexdigest() != digest:
        partial = target.with_suffix('.partial')
        print('Downloading', name, flush=True)
        with urllib.request.urlopen(url, timeout=120) as src, partial.open('wb') as dst:
            shutil.copyfileobj(src, dst)
        if hashlib.file_digest(partial.open('rb'), 'sha256').hexdigest() != digest:
            partial.unlink(); raise RuntimeError('Upstream checksum mismatch: ' + name)
        partial.replace(target)
    return target

def extract_selected(archive, destination, select):
    with tarfile.open(archive, 'r:bz2') as tar:
        for member in tar:
            relative = select(member.name)
            if relative is None or not member.isfile(): continue
            target = (destination / relative).resolve()
            if not target.is_relative_to(destination.resolve()): raise RuntimeError('Unsafe archive path')
            target.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as src, target.open('wb') as dst: shutil.copyfileobj(src, dst)

native = fetch('native.tar.bz2', 'https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.21/sherpa-onnx-v1.12.21-android.tar.bz2', '3ef3cb567669c274c896692821d47ee92b7ab7f11c2da566fc77a10c2ead57b5')
model = fetch('model.tar.bz2', 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2', '60703707bc05ccd48d60e1eb723f38b07d6e474795a0b6a588d7220400e0f7a4')
extract_selected(native, ROOT / 'android/app/src/main/jniLibs', lambda n: 'arm64-v8a/' + n.split('/arm64-v8a/',1)[1] if '/arm64-v8a/' in n and n.endswith('.so') else None)
extract_selected(model, ROOT / 'android/app/src/main/assets/kokoro', lambda n: n.removeprefix('kokoro-multi-lang-v1_0/') if n.startswith('kokoro-multi-lang-v1_0/') else None)
assert (ROOT/'android/app/src/main/jniLibs/arm64-v8a/libsherpa-onnx-jni.so').is_file()
assert (ROOT/'android/app/src/main/assets/kokoro/model.onnx').is_file()
print('Offline Bella / Onyx assets ready (arm64).')
