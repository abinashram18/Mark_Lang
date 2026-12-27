"""
Makes the sound files that ship with the app.

    python3 -m venv .voice && .voice/bin/pip install piper-tts==1.9.2 kokoro-onnx huggingface_hub
    node scripts/voice/collect.mjs > sentences.json
    .voice/bin/python scripts/voice/generate.py sentences.json <folder for voice files> [language ...]

Only sentences without a file are spoken, and files no sentence needs are removed. After changing
a voice in src/audio/voices.json, raise its version: phones then fetch the new files. Needs ffmpeg.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

from synth import Voices

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'public' / 'voice'


def quiet_ends(samples, rate):
    """Cuts long silence at both ends, so that the lips and the sound start together."""
    loud = np.nonzero(np.abs(samples) > 0.01)[0]
    if not len(loud):
        return samples
    pad = int(rate * 0.08)
    return samples[max(0, loud[0] - pad): loud[-1] + pad]


def save(samples, rate, path):
    # Written under another name first: a stopped run never leaves half a file behind.
    part = path.with_suffix('.part')
    peak = float(np.max(np.abs(samples)))
    pcm = (samples * (0.95 / peak) * 32767).astype('<i2').tobytes()
    subprocess.run(
        ['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0',
         '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', '-f', 'ipod', str(part)],
        input=pcm, check=True,
    )
    part.replace(path)


def make(lang, setting, sentences, voices):
    folder = OUT / lang
    folder.mkdir(parents=True, exist_ok=True)
    listed = OUT / f'{lang}.json'
    old = json.loads(listed.read_text()) if listed.exists() else {}
    if old.get('version') != setting['version']:
        for file in folder.glob('*.m4a'):
            file.unlink()
    voices.fetch(setting['voice'])
    keys, silent = [], []
    for at, sentence in enumerate(sentences, 1):
        path = folder / f'{sentence["key"]}.m4a'
        if not path.exists():
            samples, rate = voices.say(setting['voice'], sentence['text'])
            # Nothing to hear (a lone sign, say): leave it to the phone's voice.
            if len(samples) < rate // 10 or float(np.max(np.abs(samples))) < 0.01:
                silent.append(sentence['text'])
                continue
            save(quiet_ends(samples, rate), rate, path)
        keys.append(sentence['key'])
        if at % 100 == 0:
            print(lang, f'{at}/{len(sentences)}', flush=True)
    for file in folder.glob('*.m4a'):
        if file.stem not in keys:
            file.unlink()
    size = sum((folder / f'{key}.m4a').stat().st_size for key in keys)
    listed.write_text(json.dumps({'version': setting['version'], 'bytes': size, 'keys': sorted(keys)}) + '\n')
    print(lang, f'done: {len(keys)} files, {size / 1e6:.1f} MB, no sound for {silent}', flush=True)


def main():
    sentences = json.loads(Path(sys.argv[1]).read_text())
    settings = json.loads((HERE.parent.parent / 'src' / 'audio' / 'voices.json').read_text())
    voices = Voices(sys.argv[2])
    for lang in sys.argv[3:] or settings:
        make(lang, settings[lang], sentences[lang], voices)


if __name__ == '__main__':
    main()
