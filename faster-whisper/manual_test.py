import os
from faster_whisper import WhisperModel

def main():
    print("Initializing Whisper model ('tiny') on CPU...")
    # Using tiny model on CPU with int8 quantization for speed and low footprint
    model = WhisperModel("tiny", device="cpu", compute_type="int8")

    audio_path = os.path.join("tests", "data", "jfk.flac")
    print(f"Transcribing audio file: {audio_path}...")

    if not os.path.exists(audio_path):
        print(f"Error: Audio file not found at {audio_path}")
        return

    segments, info = model.transcribe(audio_path, beam_size=5)

    print("\n--- Transcription Info ---")
    print(f"Detected language: {info.language} (probability: {info.language_probability:.2f})")
    print(f"Duration: {info.duration:.2f}s")
    print("--------------------------\n")

    print("--- Transcription Text ---")
    for segment in segments:
        print(f"[{segment.start:.2f}s -> {segment.end:.2f}s]: {segment.text}")
    print("--------------------------")

if __name__ == "__main__":
    main()
