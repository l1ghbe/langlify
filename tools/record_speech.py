"""Records the texts that the app reads aloud. Runs on a Mac, by hand, after new texts are added.

It is free and works without the network: Piper reads the texts, `afconvert` makes small files.
Only texts without a recording are read. Recordings of removed texts are deleted.

    python3 -m venv ~/.piper && ~/.piper/bin/pip install piper-tts==1.9.2
    # Put the .onnx and .onnx.json files of VOICES into one folder, from
    # https://huggingface.co/rhasspy/piper-voices
    docker compose run --rm app python -m scripts.list_speech > speech.jsonl
    ~/.piper/bin/python tools/record_speech.py speech.jsonl <folder with voices>

Then pack and publish the recordings: see tools/audio.py.

Only voices with a free origin are used, including the voice they were trained from:
gosia and kerstin start from Hi-Fi TTS (CC BY 4.0), darkman, thorsten and davefx from rdh (CC0).
The woman of sharvard is from the Sharvard Corpus by V. Aubanel, M. L. García Lecumberri and
M. Cooke (CC BY 3.0, https://datashare.ed.ac.uk/handle/10283/574).
"""

import json
import re
import subprocess
import sys
import tempfile
import unicodedata
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from piper_tts import PiperVoice, SynthesisConfig

CONTENT = Path(__file__).resolve().parents[1] / "content"
# The first one is a woman, the second one is a man. A number picks a person if a voice has several.
VOICES = {
    "pl": (("pl_PL-gosia-medium", None), ("pl_PL-darkman-medium", None)),
    "de": (("de_DE-kerstin-medium", None), ("de_DE-thorsten-medium", None)),
    "es": (("es_ES-sharvard-medium", 1), ("es_ES-davefx-medium", None)),
}
# The names of men in the texts of each language. A new language needs its own line.
MEN = {
    "pl": {
        "On", "Robert", "Kasjer", "Kelner", "Marek", "Klient", "Gość", "Pan przy oknie", "Sprzedawca", "B", "D",
        "Janek", "Kuba", "Kurier", "Olek", "Pan Nowak", "Paweł", "Pudełko", "Sąsiad", "Tomek",
        "Weterynarz", "Wujek", "Zawiadowca",
    },
    "de": {
        "Alter Mann", "Arzthelfer", "Busfahrer", "Caruso", "Dieter", "Gast", "Herr Brandt", "Herr Krüger",
        "Herr Lang", "Herr Otto", "Herr Yilmaz", "Jonas", "Kellner", "Kollege", "Lehrer",
        "Mann", "Moderator", "Murat", "Paul", "Peter", "Pizzabote", "Techniker", "Verkäufer", "B", "D",
    },
    "es": {
        "Camarero", "Cliente", "Dueño", "Ernesto", "Hugo", "Loro", "Marcos", "Óscar", "Pablo", "Pastelero",
        "Ramón", "Recepcionista", "Taxista", "Voz",
    },
}
# "Byłem w domu", "Estoy cansado": a man says it about himself. German has no such forms.
SAID_BY_A_MAN = {
    "pl": re.compile(r"łem\b"),
    "es": re.compile(r"\b(?:soy|estoy)(?: muy)? \w+o\b|\bme llamo (?:Pablo|Luis)\b", re.IGNORECASE),
}
# A learner needs a little more time than a native speaker.
PACE = 1.12
SILENCE = 0.12


def read_aloud(voice, person, text, pace=PACE):
    """Some voices know "ç" as one sign, others as a letter with a mark. A sign that the voice
    does not know would be left out silently, and "ich" would be said wrong."""
    known = voice.config.phoneme_id_map
    config = SynthesisConfig(speaker_id=person, length_scale=pace, noise_scale=0.5, noise_w_scale=0.333)
    audio = b""
    for sentence in voice.phonemize(text):
        if any(sign not in known for sign in sentence):
            sentence = list(unicodedata.normalize("NFC", "".join(sentence)))
        if unknown := [sign for sign in sentence if sign not in known]:
            raise ValueError(f"{text!r}: the voice does not know {unknown}")
        samples = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(sentence), config)
        audio += (samples.clip(-1, 1) * 32767).astype("int16").tobytes()
        audio += b"\0\0" * int(voice.config.sample_rate * SILENCE)
    return audio


def save(audio, rate, target):
    with tempfile.NamedTemporaryFile(suffix=".wav") as sound:
        with wave.open(sound.name, "wb") as file:
            file.setnchannels(1)
            file.setsampwidth(2)
            file.setframerate(rate)
            file.writeframes(audio)
        command = ["afconvert", "-f", "m4af", "-d", "aac", "-b", "32000", "--no-filler", sound.name, str(target)]
        subprocess.run(command, check=True)


def main():
    lines = [json.loads(line) for line in Path(sys.argv[1]).read_text("utf-8").splitlines()]
    if not lines:
        raise SystemExit("No texts: list_speech has failed. Nothing is changed.")
    folder = Path(sys.argv[2])
    for language, names in VOICES.items():
        audio_dir = CONTENT / language / "audio"
        audio_dir.mkdir(exist_ok=True)
        mine = [line for line in lines if line["language"] == language]
        for extra in {path.name for path in audio_dir.glob("*.m4a")} - {i["file"] for i in mine}:
            (audio_dir / extra).unlink()
        new = [line for line in mine if not (audio_dir / line["file"]).exists()]
        voices = [(PiperVoice.load(folder / f"{name}.onnx"), person) for name, person in names]

        def record(line):
            form = SAID_BY_A_MAN.get(language)
            is_man = line["speaker"] in MEN[language] or bool(form and form.search(line["text"]))
            voice, person = voices[is_man]
            pace = 1.0 if line.get("is_natural") else PACE
            speech = read_aloud(voice, person, line["text"], pace)
            save(speech, voice.config.sample_rate, audio_dir / line["file"])

        with ThreadPoolExecutor(4) as pool:
            list(pool.map(record, new))
        print(f"{language}: {len(new)} new of {len(mine)}")


if __name__ == "__main__":
    main()
