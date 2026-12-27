"""Turns a sentence into sound with one of the chosen voices, and fetches the voice files."""
import glob
import os
import urllib.request
from pathlib import Path

import numpy as np
import onnxruntime
from huggingface_hub import hf_hub_download
from piper import PiperVoice, SynthesisConfig

KOKORO_FILES = ('kokoro-v1.0.onnx', 'voices-v1.0.bin')
KOKORO_URL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'


def session(model):
    """Runs a model on VOICE_THREADS processors, so that several jobs can share a computer."""
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = int(os.environ.get('VOICE_THREADS', 0))
    return onnxruntime.InferenceSession(str(model), sess_options=options, providers=['CPUExecutionProvider'])


class Voices:
    """voice is 'piper:<model>[:speaker number]' or 'kokoro:<name>:<language>'."""

    def __init__(self, folder):
        self.folder = Path(folder)
        self.piper = {}
        self.kokoro = None

    def fetch(self, voice):
        engine, name, *_ = voice.split(':')
        if engine == 'kokoro':
            target = self.folder / 'kokoro'
            target.mkdir(parents=True, exist_ok=True)
            for file in KOKORO_FILES:
                if not (target / file).exists():
                    urllib.request.urlretrieve(KOKORO_URL + file, target / file)
            return
        locale, speaker, quality = name.split('-')
        for end in ('onnx', 'onnx.json'):
            path = f'{locale.split("_")[0]}/{locale}/{speaker}/{quality}/{name}.{end}'
            hf_hub_download('rhasspy/piper-voices', path, local_dir=self.folder / 'piper')

    def say(self, voice, text):
        """The sentence as samples between -1 and 1, and how many samples make a second."""
        engine, name, *rest = voice.split(':')
        if engine == 'kokoro':
            if self.kokoro is None:
                from kokoro_onnx import Kokoro
                model, names = (self.folder / 'kokoro' / file for file in KOKORO_FILES)
                self.kokoro = Kokoro.from_session(session(model), str(names))
            samples, rate = self.kokoro.create(text, voice=name, lang=rest[0])
            return np.asarray(samples, dtype=np.float32), rate
        if name not in self.piper:
            path = glob.glob(f'{self.folder}/piper/**/{name}.onnx', recursive=True)[0]
            self.piper[name] = PiperVoice.load(path)
            self.piper[name].session = session(path)
        model = self.piper[name]
        config = SynthesisConfig(speaker_id=int(rest[0]) if rest else None, normalize_audio=True)
        chunks = list(model.synthesize(text, syn_config=config))
        if not chunks:
            return np.zeros(0, dtype=np.float32), model.config.sample_rate
        return np.concatenate([c.audio_float_array for c in chunks]).astype(np.float32), chunks[0].sample_rate
